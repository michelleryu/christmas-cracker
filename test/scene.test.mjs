import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

// Real Three.js meshes, camera, transforms, raycasting, animation and input.
// The renderer only updates world matrices. No GPU, pixel or audio assertions.
const three = createRequire(import.meta.url)('../vendor/build/three.min.js');
const read = name => readFileSync(new URL('../src/' + name + '.js', import.meta.url), 'utf8');
const source = read('scene');
const init = new Function('window', 'document', 'Snd', 'setTimeout', [
  read('content').replace(/^\(function\(\)\{/, ''), read('toys'),
  // Private helpers are visible to this test only. The shipped page stays unchanged.
  source.replace('    init, frame, layout,', '    test: { mkBody, stepBody, P, Slip, hitProp, toScreen, discover, prizes, updateProps, pokeProp, gagTargets, get spilled() { return spilledSprouts; } }, init, frame, layout,'),
  'return { scene: Scene, games: BOX_TOYS };'
].join('\n'));

const noop = () => {};
function canvasStub() {
  const gradient = () => ({ addColorStop: noop });
  const image = (w, h) => ({ data: new Uint8ClampedArray(4 * w * h) });
  const ctx = new Proxy({
    createRadialGradient: gradient, createLinearGradient: gradient,
    measureText: s => ({ width: s.length * 12 }),
    createImageData: image, getImageData: (x, y, w, h) => image(w, h)
  }, { get: (target, k) => target[k] ?? noop });
  return { getContext: () => ctx };
}
const doc = { createElement: canvasStub };
class Renderer {
  capabilities = { isWebGL2: false };
  shadowMap = {};
  getContext() { return {}; }
  setPixelRatio() {}
  setSize(w, h) { this.w = w; this.h = h; }
  getDrawingBufferSize(out) { return out.set(this.w, this.h); }
  setRenderTarget() {}
  render(scene, camera) { scene.updateMatrixWorld(); camera.updateMatrixWorld(); }
}
function setup(width = 1280, height = 720) {
  const T = {
    ...three, WebGLRenderer: Renderer,
    PMREMGenerator: class { fromScene() { return {}; } dispose() {} }
  };
  const sounds = {};
  const snd = new Proxy({}, { get: (_, key) => () => { sounds[key] = (sounds[key] || 0) + 1; } });
  const rect = { width, height, top: 0, left: 0 };
  const { scene, games } = init({ THREE: T }, doc, snd, noop);
  assert.ok(scene.init({ getBoundingClientRect: () => rect }));
  scene.render();
  return { scene, games, sounds, rect };
}

const gift = JSON.parse(readFileSync(new URL('../src/shell.html', import.meta.url), 'utf8')
  .match(/<template id="giftData">([\s\S]*?)<\/template>/)[1]);

function paperBounds(scene) {
  const { Slip, toScreen } = scene.test;
  const points = [], p = new three.Vector3();
  const pos = Slip.mesh.geometry.attributes.position;
  for (let i=0; i<pos.count; i++) points.push(toScreen(Slip.mesh.localToWorld(p.fromBufferAttribute(pos,i)), {}));
  assert.ok(points[0].x < points[Slip.COLS].x && points[0].y < points.at(-1).y, 'upright, left to right');
  return [
    Math.min(...points.map(p=>p.x)), Math.min(...points.map(p=>p.y)),
    Math.max(...points.map(p=>p.x)), Math.max(...points.map(p=>p.y))
  ].map(Math.round);
}

for (const revealed of [false,true]) {
  test('the open ' + (revealed ? 'answer' : 'question') + ' fits after rotating to and from portrait', () => {
    const {scene, rect} = setup(812,375);
    const { Slip } = scene.test;
    scene.jokeStart(gift.joke.q, gift.joke.a);
    if (revealed) scene.jokeReveal();
    const settle = () => {
      for(let i=0; i<90; i++) scene.frame(1/30, {render:false});
      scene.render();
    };
    settle();
    let texture = Slip.tex, disposed = 0;
    texture.addEventListener('dispose', () => disposed++);
    for (const [width,height] of [[375,812],[320,568],[430,932],[390,700],[568,320],[812,375]]) {
      Object.assign(rect, {width,height});
      scene.layout(); settle();
      const box = paperBounds(scene);
      const [l,t,r,b] = box;
      const message = width+'×'+height+' projected bounds '+box.join(',');
      assert.ok(l >= 6 && r <= width-6 && t >= (height>width ? 84 : 4) && b <= height-76, message);
      if (height>width) assert.ok(r-l > width*.79, message);
      assert.equal(Slip.aT, revealed ? 1 : .5);
      assert.equal(Slip.port, height>width);
      assert.ok(Math.abs(Slip.cv.width/Slip.cv.height - Slip.w/Slip.h) < .003, message);
      assert.equal(Slip.mesh.material.map, Slip.tex);
      assert.equal(Slip.mesh.material.emissiveMap, Slip.tex);
      texture = Slip.tex;
      scene.layout();
      assert.equal(Slip.tex, texture, 'unchanged layout reuses the paper');
    }
    assert.equal(disposed, 1, 'release the old texture when its size changes');
  });
}

test('portrait slip keeps the name together and fits long text and punctuation inside the rules', () => {
  const {scene} = setup(375,812);
  scene.setSpec({...scene.spec, to:gift.to});
  const {Slip} = scene.test, ctx = Slip.cv.getContext('2d'), lines = [];
  // Model the full-width glyph advance of CJK system fonts.
  ctx.measureText = s => ({ width: Array.from(s).length * Number(ctx.font.match(/(\d+)px/)[1]) });
  ctx.fillText = (s,x,y) => {
    assert.ok(ctx.measureText(s).width <= Slip.cv.width*.8, 'text too wide: ' + s);
    assert.ok(!/^[。？！，、]/.test(s), s);
    lines.push({text:s, answer:y>Slip.cv.height*.515});
  };
  scene.jokeStart(gift.joke.q, gift.joke.a);
  for (const answer of [false,true]) {
    const group = lines.filter(l=>l.answer===answer).map(l=>l.text);
    assert.equal(group.join(''), answer ? gift.joke.a : gift.joke.q);
    assert.ok(group.some(l=>l.includes(gift.to)), group.join(' / '));
  }
  lines.length=0;
  scene.jokeStart('A'.repeat(159)+'？','雪'.repeat(11)+'，'+'福'.repeat(107)+'！');
  assert.equal(lines.map(l=>l.text).join(''),Slip.q + Slip.ans);
});

test('portrait slip can wrap a string of punctuation wider than the sheet', () => {
  const {scene} = setup(320,568);
  const {Slip} = scene.test, ctx = Slip.cv.getContext('2d'), lines = [];
  ctx.measureText = s => ({width: Array.from(s).length * parseInt(ctx.font.match(/\d+px/)[0])});
  ctx.fillText = s => {
    assert.ok(ctx.measureText(s).width <= Slip.cv.width * .8, 'ink extends past the rule');
    lines.push(s);
  };
  scene.jokeStart('雪' + '！'.repeat(159), gift.joke.a);
  assert.equal(lines.join(''), Slip.q + Slip.ans);
});

test('the flat card can start without Three.js or with an unavailable WebGL context', () => {
  const flat = init({}, null, null, noop).scene;
  assert.equal(flat.init(), false);
  flat.on.grab = noop;
  const broken = { ...three, WebGLRenderer: class { getContext() { return null; } } };
  assert.equal(init({ THREE: broken }, doc, null, noop).scene.init({}), false);
});

test('resting shells stay quiet, genuine drops land, and grabbing wakes them', () => {
  const { scene, sounds } = setup();
  const { mkBody, stepBody } = scene.test;
  scene.sim.phase = 'after';
  for (const fps of [60, 40, 30, 20]) {
    const body = mkBody({ side: 1, tidy: { x: 0, z: 0, yaw: 0 }, yaw0: 0 });
    body.p.y = body.Rr;
    const advance = sec => { for (let i = 0; i < fps * sec; i++) stepBody(body, 1 / fps); };
    sounds.thud = 0;
    advance(10);
    assert.equal(sounds.thud, 0, 'idle at ' + fps + ' Hz');
    assert.ok(body.sleeping);
    body.held = { wx: 0, wz: 0, ox: 0, oz: 0 };
    advance(1);
    assert.ok(!body.sleeping && body.p.y > body.Rr + 0.5);
    body.held = null;
    advance(5);
    assert.ok(sounds.thud >= 1 && sounds.thud <= 4, 'impact at ' + fps + ' Hz');
    assert.ok(body.sleeping);
  }
});

test('cutlery cannot restart its own bounce and clink indefinitely at low frame rates', () => {
  const { scene, sounds } = setup();
  const { P, updateProps } = scene.test;
  for (const fps of [60, 40, 30, 20]) {
    const advance = sec => {
      for (let i = 0; i < fps * sec; i++) updateProps(Math.min(1 / fps, 1 / 30));
    };
    sounds.clink = 0;
    P.spoon.vy = 3.8;
    advance(3);
    assert.ok(sounds.clink > 0, 'impact at ' + fps + ' Hz');
    assert.equal(P.spoon.vy, 0);
    const landed = sounds.clink;
    advance(5);
    assert.equal(sounds.clink, landed, 'idle at ' + fps + ' Hz');
  }
});

test('the last egg grants one fresh golden round without leaving old prizes active', () => {
  const { scene, sounds } = setup();
  const { P, pokeProp, discover, prizes } = scene.test;
  const pull = () => {
    scene.keyPull(true);
    for (let i = 0; i < 200 && scene.sim.phase !== 'after'; i++) scene.frame(1 / 30, { render: false });
    assert.equal(scene.sim.phase, 'after');
    assert.ok(prizes.every(p => p.live && p.mesh.visible && !p.opened));
  };
  const events = [];
  scene.on.egg = (n, total, done) => { if (done) events.push(n + '/' + total); };
  scene.on.golden = () => events.push('gold');
  pull();
  scene.openPrize(0);
  for (const key of ['candle', 'cutlery', 'plate', 'holly', 'glass', 'pud', 'sprout']) discover(key);
  assert.match(scene.eggSummary(), /7\/8/);
  for (const i of [0, 0, 0, 1, 2, 3, 0]) pokeProp(P.baubles[i]);
  assert.equal(sounds.handbell, 7);
  assert.equal(sounds.pauseForPlay, 7);
  assert.equal(scene.spec.golden, true);
  assert.equal(scene.sim.phase, 'ready');
  assert.ok(prizes.every(p => !p.live && !p.mesh.visible && !p.halo.visible));
  assert.equal(scene.pulls, 1);
  pull();
  assert.equal(scene.pulls, 2);
  discover('bauble');
  assert.deepEqual(events, ['gold', '8/8']);
});

for (const [width, height] of [[1280, 720], [375, 812]]) {
  test('real projected pull, cancel, regrab and prize hits at ' + width + '×' + height, () => {
    const { scene } = setup(width, height);
    const sim = scene.sim, notices = [], hits = [];
    scene.on.grab = (side, two) => notices.push([side, two]);
    scene.on.prize = i => hits.push(i);
    let bang;
    scene.on.bang = data => { bang = data; };
    const a = scene.endScreen(0, {}), b = scene.endScreen(1, {});
    assert.equal(scene.pointerDown(11, a.x, a.y), 'end');
    assert.equal(scene.hitEnd(a.x, a.y), -1);
    assert.equal(scene.pointerDown(22, b.x, b.y), 'end');
    scene.pointerUp(11, true);
    assert.equal(sim.grabs[1].id, 22);
    assert.equal(sim.twoUp, false);
    scene.pointerUp(22);
    assert.equal(sim.phase, 'ready');
    assert.equal(scene.pointerDown(22, b.x, b.y), 'end');
    assert.equal(scene.pointerDown(33, a.x, a.y), 'end');
    assert.deepEqual(notices, [[0, false], [1, true], [1, false], [0, true]]);
    scene.pointerMove(22, b.x + (b.x - a.x) / 3, b.y + (b.y - a.y) / 3);
    scene.pointerMove(33, a.x + (a.x - b.x) / 3, a.y + (a.y - b.y) / 3);
    for (let i = 0; i < 24 && !bang; i++) scene.frame(1 / 30);
    assert.ok(bang && bang.two && [0, 1].includes(bang.winner));
    scene.pointerUp(22); scene.pointerUp(33);
    assert.ok(!sim.small.held && !sim.big.held);
    for (let i = 0; i < 155; i++) scene.frame(1 / 30, { render: false });
    scene.render();
    assert.equal(sim.phase, 'after');
    for (let i = 0; i < 3; i++) {
      const p = scene.prizeScreen(i, {});
      assert.equal(scene.pointerDown(9, p.x, p.y), 'prize');
      scene.pointerUp(9);
    }
    assert.deepEqual(hits, [0, 1, 2]);
    scene.test.prizes[0].mesh.visible = false;
    const old = scene.prizeScreen(0, {});
    assert.notEqual(scene.pointerDown(9, old.x, old.y), 'prize');
    scene.pointerUp(9, true);
    scene.resetSim();
    assert.equal(scene.sim.phase, 'ready');
    assert.equal(scene.sim.pulls, 1);
    assert.ok(scene.test.prizes.every(p => !p.live && !p.mesh.visible));
  });
}

test('switching games, rotating and lowering resolution restore only playable objects', () => {
  const { scene, games, rect } = setup();
  const { P, hitProp, toScreen } = scene.test;
  const table = [...P.baubles, ...P.loose, ...P.sprigs];
  assert.equal(table.length, 9);
  const toy = scene.__toy();
  for (const portrait of [false, true]) {
    Object.assign(rect, portrait ? { width: 375, height: 812 } : { width: 1280, height: 720 });
    scene.layout();
    scene.toyStart(games[0]);
    const first = toy.hid;
    for (const game of games.slice(1)) {
      scene.toyStart(game);
      assert.equal(toy.hid, first);
      assert.ok(table.every(p => !p.mesh.visible));
      scene.frame(0.05);
    }
    scene.lowerQuality();
    assert.ok(table.every(p => !p.mesh.visible));
    scene.toyStop(); scene.render();
    assert.ok(table.every(p => p.mesh.visible));
    const ball = P.baubles[1], screen = toScreen(ball.mesh.position, {});
    assert.equal(hitProp(screen.x, screen.y), ball);
  }
  const sprout = P.loose[1];
  sprout._eaten = true; sprout.mesh.visible = false;
  scene.toyStart(games[1]);
  assert.equal(P.pud.mesh.visible, false);
  scene.toggleLayoutMode();
  assert.equal(P.pud.mesh.visible, true);
  assert.ok(table.every(p => !p.mesh.visible));
  scene.toyStart(games[2]);
  scene.toggleLayoutMode();
  assert.equal(P.pud.mesh.visible, false);
  scene.toyStop();
  assert.equal(table.filter(p => p.mesh.visible).length, 8);
  assert.equal(sprout.mesh.visible, false);
  assert.ok(P.pud.mesh.visible && P.pudLight.visible);
});

test('spilled sprouts return to the current table after a rotation and crown skips eaten sprouts', () => {
  const { scene, games, rect } = setup();
  const { P, pokeProp, gagTargets } = scene.test;
  for (let i = 0; i < 5; i++) pokeProp(P.bowl);
  const spilled = scene.test.spilled;
  assert.equal(spilled.length, 6);
  for (const p of P.loose) { p.mesh.visible = false; p._eaten = true; }
  scene.toyStart(games[1]);
  Object.assign(rect, { width: 375, height: 812 });
  scene.layout();
  scene.toyStart(games[2]);
  assert.ok(spilled.every(p => !p.mesh.visible));
  scene.toyStop();
  assert.ok(spilled.every(p => p.mesh.visible && Math.hypot(p.base.x - P.bowl.base.x, p.base.z - P.bowl.base.z) < 2));
  const target = gagTargets()[0].p;
  assert.ok(spilled.some(p => p.base.x === target.x && p.base.z === target.z));
  assert.ok(P.loose.every(p => !p.mesh.visible));
});
