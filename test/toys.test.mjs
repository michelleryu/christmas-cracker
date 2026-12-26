import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

// These files share the same enclosing function in the shipped page.
const source = ['content.js', 'toys.js']
  .map(file => readFileSync(new URL('../src/' + file, import.meta.url), 'utf8')).join('\n');
// Exercise both render paths without a DOM or a GPU. No pixel assertions.
function flatContext() {
  return new Proxy({
    createRadialGradient() { return { addColorStop() {} }; },
  }, { get: (target, key) => target[key] ?? (() => {}) });
}
function load({ random = () => 0.5, reduce = false } = {}) {
  const sounds = [];
  const env = {
    Math: Object.assign(Object.create(Math), { random }),
    Snd: new Proxy({}, { get: (_, name) => () => sounds.push(name) }),
    window: new EventTarget(), matchMedia: () => ({ matches: reduce }),
    document: { createElement: () => ({ getContext: flatContext }) },
    performance, requestAnimationFrame: () => 1, cancelAnimationFrame() {},
  };
  const api = runInNewContext(source + '\nreturn { GAMES, BOX_TOYS, THEMES, toyGuide, handleToyKey, advanceToyGame, createToy };})();', env);
  return { ...api, sounds };
}
function start(kind, options) {
  const api = load(options), results = [];
  const spec = api.BOX_TOYS.find(t => t.kind === kind);
  const game = api.GAMES[kind](spec, { W: 360, H: 480, end: (...args) => results.push(args) });
  const key = (name, pressed = true, repeat = false) => api.handleToyKey(game, name, pressed, repeat);
  const tap = name => { assert.ok(key(name)); assert.ok(key(name, false)); };
  const run = (seconds, rate = 60) => {
    for (let i = 0; i < Math.round(seconds * rate); i++) api.advanceToyGame(game, 1 / rate);
  };
  function pieces(type) {
    const calls = [];
    game.ents(new Proxy({}, { get: (_, name) => (...args) => { if (name === type) calls.push(args); } }));
    return calls;
  }
  return { ...api, game, key, tap, run, pieces, results };
}

test('all 6 standard and 30 themed cards have short instructions and valid render data', () => {
  const { BOX_TOYS, THEMES, GAMES, toyGuide } = load();
  assert.equal(BOX_TOYS.length, 6);
  assert.equal(THEMES.length, 30);
  for (const spec of [...BOX_TOYS, ...THEMES.map(th => th.toy)]) {
    for (const touch of [true, false]) {
      const hint = toyGuide(spec, touch);
      assert.ok(hint.length && Array.from(hint).length <= 35, hint);
      assert.doesNotMatch(hint, /undefined|:sprout:|:pud:/);
      if (touch) assert.doesNotMatch(hint, /方向键|空格/);
    }
    const game = GAMES[spec.kind](spec, { W: 360, H: 480 });
    assert.equal(game.hud().length, 3);
    game.draw(flatContext());
    let objects = 0;
    game.ents(new Proxy({}, { get: () => (...args) => {
      objects++;
      for (const arg of args) if (typeof arg === 'number') assert.ok(Number.isFinite(arg));
    } }));
    assert.ok(objects > 0);
  }
});

test('the review’s three strokes finish all three holes at 20–144 Hz', () => {
  for (const rate of [20, 24, 30, 60, 90, 120, 144]) {
    const { game, results, run } = start('putt');
    for (const [x, y] of [[92, 339], [212, 367], [148, 343]]) {
      game.down(180, 250); game.move(x, y); game.up(x, y);
      run(4, rate);
    }
    assert.deepEqual(results, [[true, '三洞共 3 杆']], rate + ' Hz');
  }
});

test('putt tutorial respects reduced motion, stops on input and never spends a stroke', () => {
  for (const reduce of [true, false]) {
    const { run, key, game, pieces } = start('putt', { reduce });
    run(1);
    assert.equal(pieces('dot').length, reduce ? 0 : 7);
    game.down(180, 250); game.move(92, 339); key('', false); game.up();
    assert.equal(pieces('dot').length, 0);
    assert.match(game.hud()[1], /^0 /);
  }
});

test('putt keyboard aims, charges, cancels on blur and fires only on release', () => {
  const { game, run, key, tap, pieces } = start('putt');
  tap('ArrowRight');
  assert.ok(pieces('dot')[0][0] > 180);
  key(' '); run(0.5); key('', false); key(' ', false);
  assert.match(game.hud()[1], /^0 /);
  key('Enter'); key('Enter', true, true); run(1);
  assert.match(game.hud()[2], /力度 88%/);
  key('Enter', false); run(0.1);
  assert.match(game.hud()[1], /^1 /);
  assert.ok(pieces('ball')[0][1] < 428);
});

test('catch requires both 12 items and survival, and releases movement on blur', () => {
  const { game, key, run, results, pieces } = start('catch');
  key('ArrowLeft'); run(0.5); key('', false); run(0.5);
  assert.ok(pieces('disc')[0][0] < 35);
  game.move(180); run(18);
  assert.match(game.hud()[2], /坚持住/);
  assert.equal(results.length, 0);
  run(11, 20);
  assert.equal(results.length, 1); assert.equal(results[0][0], true);
  const loss = start('catch', { random: () => 0.1 });
  loss.game.move(57); loss.run(30);
  assert.equal(loss.results.length, 1); assert.equal(loss.results[0][0], false);
  assert.match(loss.results[0][1], /爱心用完/);
});

function gridPlayer(tap, columns, pos) {
  return index => {
    while (pos % columns !== index % columns) {
      const dir = pos % columns < index % columns ? 1 : -1;
      tap(dir > 0 ? 'ArrowRight' : 'ArrowLeft'); pos += dir;
    }
    while (pos !== index) {
      const dir = pos < index ? 1 : -1;
      tap(dir > 0 ? 'ArrowDown' : 'ArrowUp'); pos += columns * dir;
    }
    tap(' ');
  };
}

test('whack keyboard traverses the grid, scores 12 and finishes exactly at 25 s', () => {
  const { pieces, tap, run, game, results } = start('whack');
  const hit = gridPlayer(tap, 3, 4);
  hit(0); assert.match(game.hud()[2], /第 1 格/);
  hit(8); assert.match(game.hud()[2], /第 9 格/);
  for (let i = 0; i < 250; i++) {
    run(0.1, 20);
    for (const [glyph, x, y] of pieces('glyph')) {
      if (glyph === ':sprout:') hit((x - 70) / 110 + (y - 150) / 112 * 3);
    }
  }
  assert.equal(results.length, 1);
  assert.equal(results[0][0], true);
});

test('stack allows single space presses, rejects auto-repeat and ends at 10 layers', () => {
  const { pieces, run, key, tap, results } = start('stack');
  for (let n = 0; n < 10; n++) {
    for (let i = 0; i < 120 && Math.abs(pieces('box').at(-1)[0] - 100) >= 5; i++) run(1 / 60);
    tap(' '); key(' ', true, true);
  }
  run(2); assert.deepEqual(results, [[true, '叠满 10 层']]);
});

test('dash has two jumps and a single finish on both collision and survival', () => {
  const miss = start('dash');
  miss.tap('ArrowUp'); miss.tap(' '); miss.tap('Enter');
  assert.equal(miss.sounds.filter(s => s === 'blip').length, 2);
  miss.run(31); assert.equal(miss.results.length, 1); assert.equal(miss.results[0][0], false);
  const race = start('dash');
  for (let i = 0; i < 30 * 20; i++) {
    const obj = race.pieces('glyph');
    if (obj.some(([g, x]) => g === '🎄' && x < 152 && x > 100) && obj.at(-1)[2] === 370) race.tap(' ');
    race.run(0.05, 20);
  }
  assert.equal(race.results.length, 1); assert.equal(race.results[0][0], true);
});

test('pairs keyboard reaches all rows, celebrates at 14 moves and awards the extra title at 13', () => {
  for (const misses of [7, 8]) {
    const { tap, run, game, results } = start('pairs');
    const flip = gridPlayer(tap, 4, 0);
    // Equal random keys preserve deck order, so cards i and i+6 match.
    for (let i = 0; i < misses; i++) { flip(0); flip(1); run(1); }
    for (let i = 0; i < 6; i++) { flip(i); flip(i + 6); }
    run(1);
    assert.equal(results.length, 1); assert.equal(results[0][0], true);
    assert.equal(results[0][1].includes('记忆高手'), misses === 7);
    assert.equal(game.hud()[0], '第 ' + (6 + misses) + ' 步');
    assert.equal(game.hud()[1], '剩 0 对');
  }
});

test('flat canvas handles fitted coordinates, pointer cancellation, restart and listener cleanup', () => {
  const { createToy, BOX_TOYS } = load();
  const canvas = Object.assign(new EventTarget(), {
    getContext: flatContext, focus() {}, setPointerCapture() {},
    getBoundingClientRect() { return { left: 10, top: 50, width: 500, height: 240 }; },
  });
  const toy = createToy(canvas, BOX_TOYS[0], assert.fail);
  const send = (type, x, y, id = 1) => canvas.dispatchEvent(Object.assign(new Event(type), {
    clientX: x, clientY: y, pointerId: id,
  }));
  send('pointerdown', 30, 100); // Left letterbox.
  send('pointerup', 200, 180);
  for (const cancel of ['pointercancel', 'lostpointercapture', 'blur']) {
    send('pointerdown', 260, 175); send('pointermove', 216, 220); send(cancel);
    send('pointerup', 216, 220); assert.match(toy.game.hud()[1], /^0 /);
  }
  send('pointerdown', 260, 175); send('pointerup', 225, 200, 2);
  assert.match(toy.game.hud()[1], /^0 /);
  send('pointerup', 216, 219.5); assert.match(toy.game.hud()[1], /^1 /);
  for (let frame = 0; frame < 80; frame++) toy.step(0.05);
  assert.match(toy.game.hud()[0], /2\/3/);
  toy.restart(); toy.stop();
  send('pointerdown', 260, 175); send('pointerup', 216, 220);
  assert.match(toy.game.hud()[1], /^0 /);
});
