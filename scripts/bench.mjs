// Load generator for the Prometheus/Grafana demo. Node 18+, no dependencies.
//   USERS_URL=http://localhost:8081 RECS_URL=http://localhost:8083 \
//   DURATION=120 CONCURRENCY=20 USERS=3 node scripts/bench.mjs
// Optional: PROM_URL=http://<ip>:<nodeport> and GRAFANA_URL=... add a monitoring summary
// (queried from Prometheus after the run) to the output.
const USERS_URL = process.env.USERS_URL ?? 'http://localhost:8081';
const RECS_URL = process.env.RECS_URL ?? 'http://localhost:8083';
const DURATION = Number(process.env.DURATION ?? 120) * 1000;
const CONCURRENCY = Number(process.env.CONCURRENCY ?? 20);
const N_USERS = Number(process.env.USERS ?? 3);
const PROM_URL = process.env.PROM_URL;
const GRAFANA_URL = process.env.GRAFANA_URL;

const stats = {}; // name -> { ms: [], ok, fail }
async function call(name, url, opts = {}, timeoutMs = 30000) {
  const s = (stats[name] ??= { ms: [], ok: 0, fail: 0 });
  const t0 = performance.now();
  try {
    const res = await fetch(url, { ...opts, signal: AbortSignal.timeout(timeoutMs) });
    const body = await res.json().catch(() => ({}));
    s.ms.push(performance.now() - t0);
    res.ok ? s.ok++ : s.fail++;
    return { res, body };
  } catch {
    s.fail++;
    return {};
  }
}
const json = (token, method, body) => ({
  method,
  headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
  body: body && JSON.stringify(body),
});

// setup: N users with profiles; warm their recommendation cache (slow LLM call, tolerate failure)
const run = Date.now();
const users = [];
for (let i = 0; i < N_USERS; i++) {
  const creds = { email: `bench${run}-${i}@test.dev`, password: 'pw12345678' };
  await call('setup', `${USERS_URL}/auth/register`, json(null, 'POST', creds));
  const { body } = await call('setup', `${USERS_URL}/auth/login`, json(null, 'POST', creds));
  if (!body?.token) { console.error('login failed; are the port-forwards up?'); process.exit(1); }
  await call('setup', `${USERS_URL}/profiles/me`, json(body.token, 'PUT',
    { display_name: `Bench ${i}`, bio: 'I like thoughtful films', interests: [['drama', 'sci-fi', 'noir'][i % 3]] }));
  users.push({ creds, token: body.token });
}
console.log(`warming recommendation cache for ${N_USERS} users (LLM, can take a minute)...`);
// Ollama serves one generation at a time and recs-svc gives up after 30s, so retry until the cache is filled
for (const u of users)
  for (let try_ = 0; try_ < 3; try_++) {
    const { res } = await call('warmup (LLM miss)', `${RECS_URL}/recommendations/me`, json(u.token), 120000);
    if (res?.ok) break;
  }

// one forced regeneration so the Ollama latency histogram gets a sample; done before loadStart so it stays out of the measured window
await call('POST /recommendations/refresh (LLM)', `${RECS_URL}/recommendations/refresh`, json(users[0].token, 'POST'), 120000);

// mixed workload: weights sum to 100
const mix = [
  [45, 'GET /profiles/me', (u) => call('GET /profiles/me', `${USERS_URL}/profiles/me`, json(u.token))],
  [15, 'GET /profiles', (u) => call('GET /profiles', `${USERS_URL}/profiles`, json(u.token))],
  [30, 'GET /recommendations/me (cached)', (u) => call('GET /recommendations/me (cached)', `${RECS_URL}/recommendations/me`, json(u.token))],
  [10, 'POST /auth/login (bcrypt, CPU)', (u) => call('POST /auth/login (bcrypt, CPU)', `${USERS_URL}/auth/login`, json(null, 'POST', u.creds))],
];
const pick = () => { let r = Math.random() * 100; for (const m of mix) if ((r -= m[0]) < 0) return m[2]; return mix[0][2]; };

console.log(`load: ${CONCURRENCY} workers for ${DURATION / 1000}s. Watch Grafana now.`);
const loadStart = Date.now(); // measurement window starts here, not at script start
const end = loadStart + DURATION;
await Promise.all(Array.from({ length: CONCURRENCY }, async (_, w) => {
  const u = users[w % users.length];
  while (Date.now() < end) await pick()(u);
}));

const q = (a, p) => (a.length ? [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))].toFixed(0) : '-');
console.log('\nendpoint'.padEnd(40), 'ok'.padStart(7), 'fail'.padStart(6), 'p50ms'.padStart(7), 'p95ms'.padStart(7));
const isPrep = (name) => /^(setup|warmup|POST \/recommendations\/refresh)/.test(name);
const row = ([name, s]) => console.log(name.padEnd(39), String(s.ok).padStart(7), String(s.fail).padStart(6), q(s.ms, 0.5).padStart(7), q(s.ms, 0.95).padStart(7));
Object.entries(stats).filter(([n]) => !isPrep(n)).forEach(row);
console.log('\npreparation (not part of the measured load):');
Object.entries(stats).filter(([n]) => isPrep(n)).forEach(row);

// monitoring summary: what Prometheus recorded during this run (read-only queries)
if (PROM_URL) {
  console.log('\nwaiting 20s for the last Prometheus scrape...');
  await new Promise((r) => setTimeout(r, 20000));
  const win = `${Math.ceil((Date.now() - loadStart) / 1000)}s`;
  const prom = async (query) => {
    try {
      const res = await fetch(`${PROM_URL}/api/v1/query?query=${encodeURIComponent(query)}`, { signal: AbortSignal.timeout(15000) });
      return (await res.json()).data.result.map((x) => [x.metric.job ?? '-', Number(x.value[1])]);
    } catch { return []; }
  };
  const sub = (expr) => `max_over_time((${expr})[${win}:15s])`;
  const rows = {
    'targets UP now': 'sum(up) by (job)',
    'peak replicas scraped': sub('count(up) by (job)'),
    'peak req/s': sub('sum(rate(http_requests_total[1m])) by (job)'),
    'peak p95 latency (s)': sub('histogram_quantile(0.95, sum(rate(http_request_duration_seconds_bucket[1m])) by (le, job))'),
    'peak CPU (cores, all pods)': sub('sum(rate(process_cpu_user_seconds_total[1m]) + rate(process_cpu_system_seconds_total[1m])) by (job)'),
    'counter resets (0 = scraping ok)': `sum(resets(http_requests_total[${win}])) by (job)`,
  };
  const results = {};
  for (const [label, expr] of Object.entries(rows)) results[label] = Object.fromEntries(await prom(expr));
  const jobs = ['users-svc', 'recs-svc', 'inference-svc'];
  console.log(`\nPrometheus (window ${win})`.padEnd(40), ...jobs.map((j) => j.padStart(14)));
  for (const [label, byJob] of Object.entries(results))
    console.log(label.padEnd(39), ...jobs.map((j) => (byJob[j] === undefined ? '-' : +byJob[j].toFixed(2)).toString().padStart(14)));
  const [[, ratio] = []] = await prom(`sum(increase(recs_cache_hits_total[${win}])) / (sum(increase(recs_cache_hits_total[${win}])) + sum(increase(recs_cache_misses_total[${win}])))`);
  console.log('recs cache hit ratio'.padEnd(39), ratio === undefined ? '-' : `${(ratio * 100).toFixed(1)}%`);
}
if (GRAFANA_URL) {
  try {
    const h = await (await fetch(`${GRAFANA_URL}/api/health`, { signal: AbortSignal.timeout(15000) })).json();
    console.log(`grafana: database=${h.database} version=${h.version}`);
  } catch { console.log('grafana: unreachable'); }
}
