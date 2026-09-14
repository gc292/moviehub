const express = require('express');
const pool = require('./db/pool');
const authRoutes = require('./routes/auth');
const profileRoutes = require('./routes/profiles');

const app = express();
app.use(express.json());

app.get('/health/live', (req, res) => res.sendStatus(200));

app.get('/health/ready', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.sendStatus(200);
  } catch {
    res.sendStatus(503);
  }
});

app.use('/auth', authRoutes);
app.use('/profiles', profileRoutes);

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => console.log(`users-svc listening on ${PORT}`));
