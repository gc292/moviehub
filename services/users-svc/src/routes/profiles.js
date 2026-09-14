const express = require('express');
const pool = require('../db/pool');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// current user's own profile
router.get('/me', requireAuth, async (req, res) => {
  const [rows] = await pool.query(
    'SELECT u.id, u.email, p.display_name, p.interests, p.bio FROM users u JOIN profiles p ON p.user_id = u.id WHERE u.id = ?',
    [req.user.sub]
  );
  if (rows.length === 0) return res.status(404).json({ error: 'not found' });
  res.json(rows[0]);
});

router.put('/me', requireAuth, async (req, res) => {
  const { display_name, interests, bio } = req.body;
  await pool.query(
    'UPDATE profiles SET display_name = ?, interests = ?, bio = ? WHERE user_id = ?',
    [display_name, JSON.stringify(interests || []), bio, req.user.sub]
  );
  res.json({ ok: true });
});

// browse other users' profiles
router.get('/', requireAuth, async (req, res) => {
  const [rows] = await pool.query(
    'SELECT u.id, p.display_name, p.interests, p.bio FROM users u JOIN profiles p ON p.user_id = u.id WHERE u.id != ?',
    [req.user.sub]
  );
  res.json(rows);
});

router.get('/:id', requireAuth, async (req, res) => {
  const [rows] = await pool.query(
    'SELECT u.id, p.display_name, p.interests, p.bio FROM users u JOIN profiles p ON p.user_id = u.id WHERE u.id = ?',
    [req.params.id]
  );
  if (rows.length === 0) return res.status(404).json({ error: 'not found' });
  res.json(rows[0]);
});

module.exports = router;
