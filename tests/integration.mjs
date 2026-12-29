import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';

const host = 'http://127.0.0.1';
const ready = host + ':8082/health/ready';

async function waitFor(url, status) {
  for (let i = 0; i < 30; i++) {
    const response = await fetch(url, { signal: AbortSignal.timeout(2000) }).catch(() => null);
    if (response?.status === status) return;
    await sleep(500);
  }
  assert.fail(`Expected ${status} from ${url}`);
}

await waitFor(host + ':11434/api/tags', 200);
await waitFor(ready, 503);
assert.ok((await fetch(host + ':11434/install', { method: 'POST' })).ok);
await waitFor(ready, 200);
await waitFor(host + ':8081/health/ready', 200);
await waitFor(host + ':8083/health/ready', 200);

let token;
async function api(path, method = 'GET', body) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  const response = await fetch(host + ':8080/api' + path, {
    method, headers, body: JSON.stringify(body), signal: AbortSignal.timeout(10000),
  });
  assert.ok(response.ok, `${method} ${path} returned ${response.status}`);
  return response.json();
}

const account = { email: randomUUID() + '@example.com', password: randomUUID() };
await api('/auth/register', 'POST', account);
token = (await api('/auth/login', 'POST', account)).token;
for (const [interest, movie] of [['space', 'Arrival'], ['cooking', 'Ratatouille']]) {
  await api('/profiles/me', 'PUT', { display_name: 'Alex', bio: '', interests: [interest] });
  for (const cached of [false, true]) {
    const result = await api('/recommendations/me');
    assert.equal(result.cached, cached);
    assert.deepEqual(result.recommendations.map(item => item.title), [movie]);
  }
}
console.log('PASS model readiness, account creation, login, generation, cache reuse and invalidation');
