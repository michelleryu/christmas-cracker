import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('../src/sound.js', import.meta.url), 'utf8');

// Drive the real scheduler with an independent audio clock. No output device needed.
function musicBox() {
  let tick;
  const starts = [];
  const checkTime = t => assert.ok(Number.isFinite(t) && t >= ac.currentTime,
    'scheduled at ' + t + ' with audio clock at ' + ac.currentTime);
  const gainEvent = (_, t) => checkTime(t);
  const ac = {
    currentTime: 0, state: 'running', sampleRate: 100,
    createDynamicsCompressor: () => ({
      threshold: {}, knee: {}, ratio: {}, attack: {}, release: {}, connect() {},
    }),
    createBuffer: (_, size) => ({ getChannelData: () => new Float32Array(size) }),
    createConvolver: () => ({ connect() {} }),
    createGain: () => ({
      connect() {},
      gain: { setValueAtTime: gainEvent, linearRampToValueAtTime: gainEvent, exponentialRampToValueAtTime: gainEvent },
    }),
    createOscillator: () => ({
      connect() {}, frequency: {}, start(t) { checkTime(t); starts.push(t); }, stop: checkTime,
    }),
  };
  const sound = runInNewContext(source + '\nSnd', {
    window: { AudioContext: function () { return ac; } },
    Math: Object.assign(Object.create(Math), { random: () => 0 }), // maximum early jitter
    setInterval(callback) { assert.equal(tick, undefined); tick = callback; return 1; },
  });
  sound.unlock();
  sound.musicStart();
  return { sound, starts, advance(t) { ac.currentTime = t; tick(); } };
}

test('music box starts safely while the audio clock is still at zero', () => {
  const { starts, advance } = musicBox();
  advance(0);
  assert.ok(starts.length && starts[0] < 0.45);
  const count = starts.length;
  advance(0);
  assert.equal(starts.length, count, 'no duplicate starts while the clock is stationary');
  advance(30);
  assert.ok(starts.length > count, 'scheduler resumes after a delayed timer');
});

test('music deferred by a table interaction stays silent until due or a tune change', () => {
  const { sound, starts, advance } = musicBox();
  sound.pauseForPlay();
  advance(3);
  assert.equal(starts.length, 0);
  advance(4);
  assert.ok(starts.length);
  const count = starts.length;
  sound.pauseForPlay();
  sound.cycleTune();
  advance(4.04);
  assert.ok(starts.length > count);
});

test('music respects mute and manual pause even when candle lighting calls start again', () => {
  const { sound, starts, advance } = musicBox();
  sound.setMuted(true);
  advance(1);
  sound.setMuted(false);
  sound.musicStop();
  sound.musicStart();
  advance(2);
  assert.equal(starts.length, 0);
  sound.cycleTune();
  advance(2.1);
  assert.ok(starts.length);
});
