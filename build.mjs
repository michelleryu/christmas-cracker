// Run from any working directory with Node.js. No package install or network required.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Script } from 'node:vm';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const output = new URL('./docs/index.html', import.meta.url);

function inlineScript(source, filename) {
  // HTML parsing takes precedence over JavaScript strings and comments.
  if (/<\/script\b|<!--/i.test(source)) throw new Error(`Unsafe inline script delimiter in ${filename}`);
  new Script(source, { filename });
  return `<script>\n${source}\n</script>`;
}

// An incomplete shell can pass JavaScript syntax checks and fail at the first
// event binding. Check the literal UI references before replacing the output.
function checkShell(shell, app) {
  const ids = new Set();
  for (const [, id] of shell.matchAll(/\sid=["']([\w-]+)["']/g)) {
    if (ids.has(id)) throw new Error('Duplicate element ID: ' + id);
    ids.add(id);
  }
  const missing = new Set();
  for (const [, id] of app.matchAll(/(?:\$|openModal|showStep)\(['"]([\w-]+)['"]\)/g)) {
    if (!ids.has(id)) missing.add(id);
  }
  if (missing.size) throw new Error('Missing UI elements: ' + [...missing].join(', '));
  const gift = shell.match(/<template id="giftData">([\s\S]*?)<\/template>/);
  if (!gift) throw new Error('Missing gift template');
  JSON.parse(gift[1]);
}

export function buildCard() {
  const shell = read('src/shell.html').trimEnd();
  if (/<script\b|<\/(?:body|html)>|(?:url\(\s*|\b(?:src|href)\s*=\s*)["']?(?:https?:)?\/\/|@import\b/i.test(shell)) {
    throw new Error('Expected an offline HTML shell ending just before the inline scripts');
  }
  const license = read('vendor/LICENSE').trim();
  const three = `/*! Three.js r160\n${license}\n*/\n${read('vendor/build/three.min.js')}`;
  // content.js opens the shared scope and app.js closes it.
  const app = ['content', 'sound', 'toys', 'scene', 'app'].map(name => read(`src/${name}.js`)).join('\n');
  checkShell(shell, app);
  return [
    shell,
    inlineScript(three, 'three.min.js'),
    inlineScript(app, 'cracker.js'),
    '</body>',
    '</html>',
    '',
  ].join('\n');
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const html = buildCard();
  mkdirSync(new URL('.', output), { recursive: true });
  writeFileSync(output, html);
  console.log(`${fileURLToPath(output)} (${Buffer.byteLength(html)} bytes)`);
}
