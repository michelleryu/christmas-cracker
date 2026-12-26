import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { readFileSync } from 'node:fs';

// Use the actual shell, gift and application handlers. No animation frames or GPU needed.
const read = path => readFileSync(new URL('../src/' + path, import.meta.url), 'utf8');
const shell = read('shell.html');
const noop = () => {};
function card(t, gl = true, hash = '', location = { protocol: 'file:', hash }) {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  class Element extends EventEmitter {
    constructor(id) { super(); this.id = id; }
    isConnected = true;
    style = { setProperty: noop };
    dataset = {};
    children = [];
    captured = new Set();
    classes = new Set();
    classList = {
      contains: name => this.classes.has(name),
      add: (...names) => names.forEach(n => this.classes.add(n)),
      remove: (...names) => names.forEach(n => this.classes.delete(n)),
      toggle: (n, on) => on ? this.classes.add(n) : this.classes.delete(n),
    };
    addEventListener(...args) { this.on(...args); }
    removeEventListener(...args) { this.off(...args); }
    fire(type, data) { this.emit(type, { type, target: this, currentTarget: this, preventDefault: noop, ...data }); }
    click() { if (!this.disabled) this.fire('click'); }
    focus() { document.activeElement = this; }
    append(...nodes) { this.children.push(...nodes); }
    setAttribute(name, value) { this[name] = value; }
    querySelector() { return this.child ??= new Element(); }
    getContext() { return {}; }
    setPointerCapture(id) { this.captured.add(id); }
    hasPointerCapture(id) { return this.captured.has(id); }
    releasePointerCapture(id) { this.captured.delete(id); }
  }
  const ui = Object.fromEntries([...shell.matchAll(/\bid="([^"]+)"/g)].map(([, id]) => [id, new Element(id)]));
  ui.giftData.content = { textContent: shell.match(/<template[^>]*id="giftData"[^>]*>([\s\S]*?)<\/template>/)[1] };
  const document = {
    body: new Element(), documentElement: { outerHTML: shell },
    createElement: () => new Element(), getElementById: id => ui[id],
    querySelectorAll: selector => selector === '.veil' ? Object.values(ui).filter(e => e.id.startsWith('veil')) : [],
  };
  const window = new Element(), calls = [];
  const scene = {
    on: {}, init: () => true, setSpec(s) { this.spec = s; }, pulls: 1,
    light: noop, snuff: noop, keyPull: noop, openPrize: noop, toyKey: noop, toyStop: noop,
    crownStart: noop, crownStop: noop, crownTry: () => true,
    jokeStart: noop, jokeStop: noop, jokeReveal: noop,
    toyStart: game => calls.push(game.kind),
    hitEnd: x => x === 100 ? 0 : x === 300 ? 1 : -1,
    pointerDown(id, x) {
      if (this.hitEnd(x) < 0) return null;
      this.on.grab(this.hitEnd(x));
      calls.push(['down', id]);
      return 'end';
    },
    pointerMove: (id, x) => calls.push(['move', id, x]),
    pointerUp: (id, cancelled) => calls.push(['up', id, cancelled]),
    orbitBy: () => calls.push('orbit'), wheelZoom: () => calls.push('zoom'),
  };
  if (gl) window.THREE = {};
  const run = new Function('window', 'document', 'location', 'scene', 'requestAnimationFrame', 'cancelAnimationFrame',
    [read('content.js'), read('sound.js'), read('toys.js'), gl ? 'const Scene = scene;' : read('scene.js'), read('app.js')].join('\n'));
  run(window, document, location, scene, noop, noop);
  assert.equal(window.__cracker.App.gl, gl);
  if (gl) { window.fire('pointerdown'); t.mock.timers.tick(2000); }
  return { window, document, ui, calls, ...window.__cracker };
}

for (const path of ['/christmas-cracker/', '/christmas-cracker/index.html']) {
  test('Pages links keep the repository path and replace prior card and query at ' + path, t => {
    const page = new URL('https://example.github.io' + path + '?source=chat#section');
    const {ui, decodeSpec} = card(t, true, '', page);
    ui.fTo.value = '收信人';
    ui.fFrom.value = '寄件人';
    ui.fAbout.value = '滑雪';
    ui.fNote.value = '记得带手套';
    ui.fillBtn.click();
    ui.sealBtn.click();
    assert.equal(ui.copyBtn.textContent, '复制链接');
    const url = new URL(ui.linkOut.value);
    assert.equal(url.origin + url.pathname, 'https://example.github.io' + path);
    assert.equal(url.search, '');
    assert.match(url.hash, /^#c-/);
    const {spec} = decodeSpec(url.href);
    assert.equal(spec.to, '收信人');
    assert.equal(spec.from, '寄件人');
    assert.equal(spec.note, '记得带手套');
  });
}

test('two ends pull without zoom, and cancelled, lost and blurred contacts can be reused', t => {
  const { window, ui: { gl }, calls } = card(t);
  const touch = (type, pointerId, clientX) => gl.fire(type, { pointerId, clientX, clientY: 80, pointerType: 'touch' });
  touch('pointerdown', 1, 100); touch('pointerdown', 2, 300);
  touch('pointermove', 1, 55); touch('pointermove', 2, 345);
  touch('pointercancel', 1, 55); touch('lostpointercapture', 1, 55);
  touch('pointerdown', 3, 100); touch('lostpointercapture', 2, 345);
  window.fire('blur');
  assert.deepEqual(calls, [
    ['down', 1], ['down', 2], ['move', 1, 55], ['move', 2, 345],
    ['up', 1, true], ['down', 3], ['up', 2, true], ['up', 3, true],
  ]);
  assert.equal(gl.captured.size, 0);
  calls.length = 0;
  touch('pointerdown', 1, 160); touch('pointerdown', 2, 240);
  touch('pointermove', 2, 290); touch('pointerup', 1, 160); touch('pointerup', 2, 290);
  touch('pointerdown', 1, 100); touch('pointerup', 1, 100);
  assert.deepEqual(calls, ['zoom', ['down', 1], ['up', 1, false]]);
});

for (const [i, stage] of ['crown', 'joke', 'toy'].entries()) {
  test('returning from ' + stage + ' shows the letter once, allows rereading and resets on replay', async t => {
    const { ui, window, document, App, Scene, calls } = card(t);
    const prize = ui['prize' + i];
    Scene.on.prizes();
    assert.ok(ui.againBtn.disabled);
    prize.click();
    assert.equal(App.stage, stage);
    if (stage === 'toy') {
      ui.thNext.click(); ui.thNext.click();
      assert.deepEqual(calls, ['putt', 'catch', 'whack']);
      ui.thX.click();
    } else ui.barX.click();
    assert.equal(App.modal, 'veilNote');
    assert.equal(ui.noteText.textContent, App.gift.note);
    assert.equal(ui.after['aria-hidden'], 'false');
    window.fire('keydown', { key: 'Escape' });
    assert.equal(document.activeElement, prize);
    ui.prize1.click(); ui.barGo.click(); ui.barX.click();
    assert.equal(App.modal, null);
    ui.readNote.click();
    assert.equal(App.modal, 'veilNote');
    window.fire('keydown', { key: 'Escape' });
    assert.equal(document.activeElement, ui.readNote);
    ui.againBtn.click(); t.mock.timers.tick(1000);
    await Promise.resolve();  // freshCracker resumes after the candle fade
    assert.equal(App.mode, 'box');
    assert.equal(ui.after['aria-hidden'], 'true');
    assert.ok(!App.opened.some(Boolean));
    for (const p of [ui.prize0, ui.prize1, ui.prize2]) assert.ok(!p.classes.has('on') && !p.classes.has('done'));
  });
}

test('a golden cracker invalidates old prize actions and the delayed verdict', t => {
  const { ui, App, Scene } = card(t);
  Scene.on.bang({ two: false, winner: -3 });
  Scene.on.prizes();
  Scene.spec.golden = true;
  Scene.on.golden();
  Scene.on.egg(8, 8, true);
  t.mock.timers.tick(2500);
  assert.ok(App.partyDone && App.spec.golden);
  assert.ok(!ui.verdictA.classes.has('on'));
  assert.ok(!ui.prize1.classes.has('on'));
  ui.prize1.click();
  assert.equal(App.stage, null);
  assert.ok(!App.opened.some(Boolean));
});

test('a late crown animation cannot replace the joke controls or take focus', t => {
  const { ui, Scene, document } = card(t);
  Scene.on.prizes();
  ui.prize0.click(); ui.barGo.click(); ui.barX.click();
  ui.veilNote.fire('pointerdown');
  ui.prize1.click();
  const question = ui.barSay.textContent;
  Scene.on.crown('done', 'sprout');
  assert.equal(ui.barSay.textContent, question);
  assert.equal(document.activeElement, ui.barGo);
  assert.equal(ui.barGo.hidden, false);
});

test('changing table orientation keeps the current joke open until the reader closes it', t => {
  const { ui, App, Scene } = card(t);
  Scene.toggleLayoutMode = t.mock.fn(() => '切换布局');
  const stop = t.mock.method(Scene, 'jokeStop');
  Scene.on.prizes();
  ui.prize1.click();
  for (const revealed of [false, true]) {
    if (revealed) ui.barGo.click();
    ui.orientBtn.click();
    assert.equal(App.stage, 'joke');
    assert.equal(App.modal, null);
    assert.equal(App.greeted, false);
    assert.equal(stop.mock.callCount(), 0);
    assert.equal(ui.barGo.hidden, revealed);
    assert.equal(ui.barSay.textContent, revealed ? App.spec.joke.a : App.spec.joke.q);
    assert.ok(!ui.toast.classes.has('on'));
  }
  assert.equal(Scene.toggleLayoutMode.mock.callCount(), 2);
  ui.barX.click();
  assert.equal(stop.mock.callCount(), 1);
  assert.equal(App.modal, 'veilNote');
});

for (const revealed of [false, true]) {
  test('WebGL loss keeps the ' + (revealed ? 'answer' : 'question') + ' open on paper', t => {
    const { ui, Scene, App, document } = card(t);
    Scene.on.prizes();
    ui.prize1.click();
    if (revealed) ui.barGo.click();
    ui.gl.fire('webglcontextlost');
    assert.equal(App.gl, false);
    assert.equal(App.stage, null);
    assert.equal(App.modal, 'veilJoke');
    assert.equal(ui.jokeBtn.hidden, revealed);
    assert.equal(ui.slip.classes.has('told'), revealed);
    assert.ok(document.body.classes.has('banged'));
    assert.ok(App.opened[1]);
    assert.ok(!App.greeted);
    ui.veilJoke.fire('pointerdown');
    assert.equal(App.modal, 'veilNote');
    ui.veilNote.fire('pointerdown');
    assert.equal(document.activeElement, ui.prize1);
    ui.prize1.click();
    assert.ok(!ui.slip.classes.has('told'));
    ui.veilJoke.fire('pointerdown');
    assert.equal(App.modal, null);
  });
}

test('losing the WebGL context during a game keeps the gift playable on paper', t => {
  const { ui, Scene, App } = card(t);
  Scene.on.prizes();
  ui.prize2.click();
  ui.gl.fire('webglcontextlost');
  assert.equal(App.gl, false);
  assert.equal(App.stage, null);
  assert.equal(App.modal, null);
  ui.flatPull.click(); t.mock.timers.tick(1000);
  ui.prize1.click(); ui.veilJoke.fire('pointerdown');
  assert.equal(App.modal, 'veilNote');
  assert.equal(ui.noteText.textContent, App.gift.note);
});

test('a WebGL loss mid-replay cannot swallow the first paper pull', async t => {
  const { ui, Scene, App } = card(t);
  Scene.on.prizes();
  ui.prize0.click(); ui.barX.click(); ui.veilNote.fire('pointerdown');
  ui.againBtn.click();
  t.mock.timers.tick(200);
  ui.gl.fire('webglcontextlost');
  assert.equal(App.mode, 'box');
  assert.equal(App.spec.to, '');
  ui.flatPull.click();
  t.mock.timers.tick(400);
  await Promise.resolve(); // the old candle fade ends here
  t.mock.timers.tick(600);
  assert.ok(ui.prize1.classes.has('on'));
  ui.prize1.click(); ui.veilJoke.fire('pointerdown');
  assert.equal(App.modal, null);
  ui.readNote.click();
  assert.equal(ui.noteText.textContent, App.gift.note);
});

test('switching to paper stops the crown fire and clears the second-player hint', t => {
  const { ui, Snd } = card(t);
  const fire = t.mock.method(Snd, 'fire');
  Snd.fire(1);
  ui.hintTop.classList.remove('off');
  ui.gl.fire('webglcontextlost');
  assert.deepEqual(fire.mock.calls.map(call => call.arguments[0]), [1, 0]);
  assert.ok(ui.hintTop.classes.has('off'));
});

test('an incomplete link opens an unsigned box and never shows the private letter', t => {
  const { ui, App } = card(t, false, '#c-broken');
  assert.equal(App.mode, 'box');
  assert.equal(App.gift, null);
  ui.flatPull.click(); t.mock.timers.tick(1000);
  ui.prize1.click(); ui.veilJoke.fire('pointerdown');
  assert.equal(App.modal, null);
  assert.ok(ui.readNote.hidden);
  assert.equal(ui.after['aria-hidden'], 'false');
});

test('without Three.js the signed card opens all gifts and can be pulled again', t => {
  const { ui, document, App } = card(t, false);
  assert.ok(document.body.classes.has('nogl'));
  assert.equal(ui.tagTo.textContent, '小松果');
  assert.equal(App.spec.wrap, 'sprout');
  ui.flatPull.click(); t.mock.timers.tick(1000);
  assert.deepEqual(ui.prizeRow.children, [ui.prize0, ui.prize1, ui.prize2]);
  ui.prize1.click(); ui.jokeBtn.click();
  assert.ok(ui.slip.classes.has('told'));
  ui.veilJoke.fire('pointerdown');
  assert.equal(App.modal, 'veilNote');
  ui.veilNote.fire('pointerdown');
  ui.prize0.click(); ui.crownBtn.click(); ui.veilCrown.fire('pointerdown');
  ui.prize2.click(); ui.toyNext.click();
  assert.match(ui.toyH.textContent, /培根/);
  ui.veilToy.fire('pointerdown');
  assert.equal(App.modal, null);
  assert.ok(App.opened.every(Boolean));
  ui.againBtn.click();
  assert.ok(!document.body.classes.has('banged'));
  ui.flatPull.click(); t.mock.timers.tick(1000);
  assert.ok(ui.prize0.classes.has('on'));
});
