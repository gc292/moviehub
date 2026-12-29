import { createServer } from 'node:http';

const models = [{ name: 'another-model:latest' }];
createServer(async (req, res) => {
  res.setHeader('Content-Type', 'application/json');
  if (req.url === '/api/tags') return res.end(JSON.stringify({ models }));
  if (req.url === '/install' && req.method === 'POST') {
    models.push({ name: 'llama3.2:3b' });
    return res.end('{}');
  }
  if (req.url === '/api/generate') {
    let body = '';
    for await (const chunk of req) body += chunk;
    const { prompt } = JSON.parse(body);
    const title = prompt.includes('space') ? 'Arrival' : 'Ratatouille';
    return res.end(JSON.stringify({ response: JSON.stringify([{ title, reason: 'fixture' }]) }));
  }
  res.writeHead(404).end();
}).listen(11434);
