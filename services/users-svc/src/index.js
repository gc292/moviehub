const express = require('express');
const pool = require('./db/pool');
const authRoutes = require('./routes/auth');
const profileRoutes = require('./routes/profiles');
const { register, metricsMiddleware } = require('./metrics');

const app = express();
app.use(express.json());
app.use(metricsMiddleware);

app.get('/metrics', async (req, res) => {
  res.set('Content-Type', register.contentType);
  res.end(await register.metrics());
});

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

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'internal error' });
});

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => console.log(`users-svc listening on ${PORT}`));
