const express = require('express');
const pool = require('../db/pool');
const { requireAuth, asyncRoute } = require('../middleware/auth');
const { recsCacheHitsTotal, recsCacheMissesTotal } = require('../metrics');
const { generateRecommendations, storeRecommendations } = require('../recommender');

const router = express.Router();

const USERS_SVC_URL = process.env.USERS_SVC_URL || 'http://users-svc:8080';

async function fetchProfile(token) {
  const r = await fetch(`${USERS_SVC_URL}/profiles/me`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(5000),
  });
  if (!r.ok) throw new Error(`users-svc returned ${r.status}`);
  return r.json();
}

// cached recs, generate on the fly if empty (cold-start; background agent normally pre-fills this)
router.get('/me', requireAuth, asyncRoute(async (req, res) => {
  const userId = req.user.sub;
  const [rows] = await pool.query(
    'SELECT movie_title AS title, reason, generated_at FROM cached_recommendations WHERE user_id = ? ORDER BY generated_at DESC',
    [userId]
  );

  if (rows.length > 0) {
    recsCacheHitsTotal.inc();
    return res.json({ recommendations: rows, cached: true });
  }

  recsCacheMissesTotal.inc();
  try {
    const profile = await fetchProfile(req.token);
    const recommendations = await generateRecommendations(profile, []);
    await storeRecommendations(userId, recommendations);
    res.json({ recommendations, cached: false });
  } catch (err) {
    res.status(502).json({ error: 'could not generate recommendations', detail: err.message });
  }
}));

// force a fresh batch (optionally steered by body.query), avoiding movies already cached for this user
router.post('/refresh', requireAuth, asyncRoute(async (req, res) => {
  const userId = req.user.sub;

  const [existing] = await pool.query(
    'SELECT movie_title FROM cached_recommendations WHERE user_id = ?',
    [userId]
  );
  const exclude = existing.map((r) => r.movie_title);

  try {
    const profile = await fetchProfile(req.token);
    const query = typeof req.body?.query === 'string' ? req.body.query.trim().slice(0, 300) : '';
    const recommendations = await generateRecommendations(profile, exclude, query);
    await storeRecommendations(userId, recommendations);
    res.json({ recommendations });
  } catch (err) {
    res.status(502).json({ error: 'could not refresh recommendations', detail: err.message });
  }
}));

// drop this user's cached recs; the next GET /me regenerates them (called by users-svc when the profile changes)
router.delete('/me', requireAuth, asyncRoute(async (req, res) => {
  await pool.query('DELETE FROM cached_recommendations WHERE user_id = ?', [req.user.sub]);
  res.sendStatus(204);
}));

module.exports = router;
