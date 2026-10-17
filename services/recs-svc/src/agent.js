const HOUR_MS = 3600 * 1000;

const log = (msg) => console.log(`[agent] ${new Date().toISOString()} ${msg}`);

function numberFromEnv(name, fallback) {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value)) throw new Error(`${name} must be a number`);
  return value;
}

function isEligible(profile) {
  const hasBio = typeof profile.bio === 'string' && profile.bio.trim() !== '';
  const hasInterests = Array.isArray(profile.interests) && profile.interests.length > 0;
  return hasBio || hasInterests;
}

// Never-cached users first (by id), then stale ones (stalest first); staleHours 0 disables refreshing.
function selectUsers(profiles, newestByUser, { now, staleHours, maxUsers }) {
  const staleBefore = now - staleHours * HOUR_MS;
  const uncached = [];
  const stale = [];
  for (const profile of profiles) {
    if (!isEligible(profile)) continue;
    const newest = newestByUser.get(Number(profile.id));
    if (newest === undefined) {
      uncached.push({ profile, reason: 'new' });
    } else if (staleHours > 0 && new Date(newest).getTime() < staleBefore) {
      stale.push({ profile, reason: 'stale', newest: new Date(newest).getTime() });
    }
  }
  uncached.sort((a, b) => a.profile.id - b.profile.id);
  stale.sort((a, b) => a.newest - b.newest);
  // ponytail: the cap counts attempts, so >= maxUsers permanently failing users would starve the rest; track failures if that matters
  return [...uncached, ...stale].slice(0, maxUsers).map(({ profile, reason }) => ({ profile, reason }));
}

async function runOnce() {
  // required lazily so tests can import selectUsers without opening a DB pool
  const jwt = require('jsonwebtoken');
  const pool = require('./db/pool');
  const { generateRecommendations, storeRecommendations } = require('./recommender');

  const usersUrl = process.env.USERS_SVC_URL || 'http://users-svc:8080';
  const opts = {
    now: Date.now(),
    staleHours: numberFromEnv('AGENT_STALE_HOURS', 24),
    maxUsers: numberFromEnv('AGENT_MAX_USERS', 5),
  };

  // sub 0 matches no real user, so the profile list (which excludes only the caller) returns everyone
  const token = jwt.sign({ sub: 0, svc: 'recs-agent' }, process.env.JWT_SECRET, { expiresIn: '5m' });
  const res = await fetch(`${usersUrl}/profiles`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`users-svc returned ${res.status}`);
  const profiles = await res.json();

  const [rows] = await pool.query(
    'SELECT user_id, MAX(generated_at) AS newest FROM cached_recommendations GROUP BY user_id'
  );
  const newestByUser = new Map(rows.map((row) => [Number(row.user_id), row.newest]));

  const selected = selectUsers(profiles, newestByUser, opts);
  log(`profiles=${profiles.length} selected=${selected.length}`);

  let ok = 0;
  let failed = 0;
  for (const { profile, reason } of selected) {
    try {
      let exclude = [];
      if (reason === 'stale') {
        const [existing] = await pool.query(
          'SELECT movie_title FROM cached_recommendations WHERE user_id = ?',
          [profile.id]
        );
        exclude = existing.map((row) => row.movie_title);
      }
      const recommendations = await generateRecommendations(profile, exclude);
      await storeRecommendations(profile.id, recommendations);
      ok++;
      log(`user=${profile.id} reason=${reason} stored=${recommendations.length}`);
    } catch (err) {
      failed++;
      log(`user=${profile.id} reason=${reason} failed: ${err.message}`);
    }
  }
  log(`run done: ok=${ok} failed=${failed}`);
  if (failed > 0) process.exitCode = 1; // surface partial failure in the Job status
}

async function main() {
  const intervalSeconds = numberFromEnv('AGENT_INTERVAL_SECONDS', 0);
  if (intervalSeconds > 0) {
    process.on('SIGTERM', () => process.exit(0));
    for (;;) {
      try {
        await runOnce();
      } catch (err) {
        log(`run failed: ${err.message}`);
      }
      await new Promise((resolve) => setTimeout(resolve, intervalSeconds * 1000));
    }
  }

  try {
    await runOnce();
  } catch (err) {
    log(`run failed: ${err.message}`);
    process.exitCode = 1;
  } finally {
    await require('./db/pool').end();
  }
}

if (require.main === module) main();

module.exports = { selectUsers };
