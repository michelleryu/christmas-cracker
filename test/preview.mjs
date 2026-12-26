// Serve only the built gift and local browser checks. No arbitrary file routes.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
const file = new URL('../docs/index.html', import.meta.url);
const server = createServer((req, res) => {
  const path = req.url.split('?')[0];
  if (req.method !== 'GET' || !['/', '/index.html', '/paper', '/no-webgl', '/check'].includes(path)) {
    res.writeHead(404).end();
    return;
  }
  const card = readFileSync(file, 'utf8');
  let page = card;
  if (path === '/check') page = readFileSync(new URL('browser.html', import.meta.url));
  if (path === '/paper') page = card.replace(/<script>[\s\S]*?<\/script>/, '');
  if (path === '/no-webgl') page = card.replace('<script>', '<script>document.getElementById("gl").getContext = () => null;<\/script><script>');
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(page);
});
server.listen(0, '127.0.0.1', () => console.log('http://127.0.0.1:' + server.address().port + '/   /paper   /no-webgl   /check   /check?slip'));
process.stdin.on('data', data => { if (String(data).trim() === 'stop') server.close(); });
