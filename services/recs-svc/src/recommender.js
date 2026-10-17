const pool = require('./db/pool');

const INFERENCE_SVC_URL = process.env.INFERENCE_SVC_URL || 'http://inference-svc:8080';

async function generateRecommendations(profile, exclude, query = '') {
  const r = await fetch(`${INFERENCE_SVC_URL}/infer`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      interests: profile.interests || [],
      bio: profile.bio || '',
      exclude,
      ...(query && { query }),
    }),
    signal: AbortSignal.timeout(60000),
  });
  if (!r.ok) throw new Error(`inference-svc returned ${r.status}`);
  const data = await r.json();
  return data.recommendations || [];
}

async function storeRecommendations(userId, recommendations) {
  for (const rec of recommendations) {
    await pool.query(
      `INSERT INTO cached_recommendations (user_id, movie_title, reason)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE reason = VALUES(reason), generated_at = CURRENT_TIMESTAMP`,
      [userId, rec.title, rec.reason]
    );
  }
}

module.exports = { generateRecommendations, storeRecommendations };
