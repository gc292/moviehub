const express = require('express');
const pool = require('./db/pool');
const recommendationRoutes = require('./routes/recommendations');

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

app.use('/recommendations', recommendationRoutes);

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => console.log(`recs-svc listening on ${PORT}`));
