const express = require('express');
const { register, metricsMiddleware, ollamaRequestDuration } = require('./metrics');

const app = express();
app.use(express.json());
app.use(metricsMiddleware);

app.get('/metrics', async (req, res) => {
  res.set('Content-Type', register.contentType);
  res.end(await register.metrics());
});

const OLLAMA_URL = process.env.OLLAMA_URL || 'http://ollama:11434';
const MODEL = process.env.OLLAMA_MODEL || 'llama3.2:3b';
const OLLAMA_TIMEOUT_MS = Number(process.env.OLLAMA_TIMEOUT_MS) || 55000; // just under recs-svc's 60s client timeout

app.get('/health/live', (req, res) => res.sendStatus(200));

app.get('/health/ready', async (req, res) => {
  try {
    const response = await fetch(`${OLLAMA_URL}/api/tags`, { signal: AbortSignal.timeout(3000) });
    if (!response.ok) return res.sendStatus(503);
    const { models } = await response.json();
    const available = models.some(({ name }) => name === MODEL);
    res.sendStatus(available ? 200 : 503);
  } catch {
    res.sendStatus(503);
  }
});

function buildPrompt({ interests = [], bio = '', exclude = [], query = '' }) {
  const avoid = exclude.length ? `Do not recommend these movies again: ${exclude.join(', ')}.` : '';
  const format = `Reply with ONLY a JSON array, no other text, no markdown fences, in this exact shape:
[{"title": "Movie Title", "reason": "short reason tied to the request"}]`;

  // an explicit request must win: llama3.2:3b keeps echoing the bio even when told to prioritise
  // the request (seen on the cluster), so the profile is left out of the prompt entirely
  if (query) {
    return `You are a movie recommendation engine.
Recommend 5 movies for this request: ${JSON.stringify(query)}. Every movie must clearly fit it.
${avoid}

${format}`;
  }

  return `You are a movie recommendation engine. Recommend 5 movies for a user with these interests: ${interests.join(', ') || 'none specified'}.
Bio: ${bio || 'none'}.
${avoid}

${format}`;
}

function parseModelOutput(raw) {
  const cleaned = raw.trim().replace(/^```json?/i, '').replace(/```$/, '').trim();
  const parsed = JSON.parse(cleaned);
  if (!Array.isArray(parsed)) throw new Error('not an array');
  const recs = parsed
    .filter((r) => r && typeof r.title === 'string')
    .map((r) => ({ title: r.title, reason: r.reason || '' }));
  if (recs.length === 0) throw new Error('no valid recommendations');
  return recs;
}

app.post('/infer', async (req, res) => {
  const prompt = buildPrompt(req.body || {});
  const start = process.hrtime.bigint();
  const recordDuration = (outcome) => {
    ollamaRequestDuration.observe({ outcome }, Number(process.hrtime.bigint() - start) / 1e9);
  };

  try {
    const r = await fetch(`${OLLAMA_URL}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: MODEL, prompt, stream: false }),
      signal: AbortSignal.timeout(OLLAMA_TIMEOUT_MS), // aborts the Ollama request too, so it stops generating
    });

    if (!r.ok) {
      recordDuration('backend_error');
      return res.status(502).json({ error: 'inference backend error' });
    }

    const data = await r.json();
    const recommendations = parseModelOutput(data.response || '');
    recordDuration('success');
    res.json({ recommendations });
  } catch (err) {
    recordDuration('exception');
    res.status(502).json({ error: 'inference failed', detail: err.message });
  }
});

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => console.log(`inference-svc listening on ${PORT}`));
