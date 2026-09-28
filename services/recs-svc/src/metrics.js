const client = require('prom-client');

const register = new client.Registry();
client.collectDefaultMetrics({ register });

const httpRequestsTotal = new client.Counter({
  name: 'http_requests_total',
  help: 'Total HTTP requests',
  labelNames: ['method', 'route', 'status'],
  registers: [register],
});

const httpRequestDuration = new client.Histogram({
  name: 'http_request_duration_seconds',
  help: 'HTTP request duration in seconds',
  labelNames: ['method', 'route', 'status'],
  registers: [register],
});

function metricsMiddleware(req, res, next) {
  const start = process.hrtime.bigint();
  res.on('finish', () => {
    const route = (req.baseUrl || '') + (req.route ? req.route.path : req.path);
    const labels = { method: req.method, route, status: res.statusCode };
    httpRequestsTotal.inc(labels);
    const durationSeconds = Number(process.hrtime.bigint() - start) / 1e9;
    httpRequestDuration.observe(labels, durationSeconds);
  });
  next();
}

const recsCacheHitsTotal = new client.Counter({
  name: 'recs_cache_hits_total',
  help: 'Recommendation requests served from the SQL cache',
  registers: [register],
});

const recsCacheMissesTotal = new client.Counter({
  name: 'recs_cache_misses_total',
  help: 'Recommendation requests that had no cached rows and were generated on the fly',
  registers: [register],
});

module.exports = { register, metricsMiddleware, recsCacheHitsTotal, recsCacheMissesTotal };
