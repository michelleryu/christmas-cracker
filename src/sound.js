// ---------- audio: everything is synthesized, nothing is loaded ----------
const Snd = (() => {
  let fireN = null, ac = null, master = null, wet = null, noiseBuf = null, muted = false, lastCrinkle = 0, lastPat = 0;
  function init() {
    if (ac) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
      ac = new AC();
      const comp = ac.createDynamicsCompressor();
      comp.threshold.value = -14; comp.knee.value = 18; comp.ratio.value = 6; comp.attack.value = 0.002; comp.release.value = 0.18;
      master = ac.createGain(); master.gain.value = muted ? 0 : 0.9;
      master.connect(comp); comp.connect(ac.destination);
      // a small dining room: decaying noise as the impulse
      const len = Math.floor(ac.sampleRate * 1.7), ir = ac.createBuffer(2, len, ac.sampleRate);
      for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) { const t = i / len; d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 3.2) * (i < 400 ? i / 400 : 1); } }
      const conv = ac.createConvolver(); conv.buffer = ir;
      wet = ac.createGain(); wet.gain.value = 0.5; wet.connect(conv); conv.connect(master);
      const nl = ac.sampleRate * 2; noiseBuf = ac.createBuffer(1, nl, ac.sampleRate);
      const nd = noiseBuf.getChannelData(0); for (let i = 0; i < nl; i++) nd[i] = Math.random() * 2 - 1;
      return true;
    } catch (e) { ac = null; return false; }
  }
  function unlock() { if (!init()) return; if (ac.state === 'suspended') ac.resume().catch(() => {}); }
  const ok = () => ac && ac.state === 'running' && !muted;
  function out(node, pan, send) {
    let n = node;
    if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); n.connect(p); n = p; }
    n.connect(master);
    if (send) { const s = ac.createGain(); s.gain.value = send; n.connect(s); s.connect(wet); }
  }
  // filtered noise burst
  function noise(o) {
    if (!ok()) return;
    const t0 = ac.currentTime + (o.at || 0), src = ac.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    src.playbackRate.value = o.rate || 1;
    const f = ac.createBiquadFilter(); f.type = o.type || 'bandpass'; f.frequency.setValueAtTime(o.freq || 2000, t0); f.Q.value = o.q || 0.8;
    if (o.freqTo) f.frequency.exponentialRampToValueAtTime(o.freqTo, t0 + o.dur);
    const g = ac.createGain(); const a = o.attack || 0.002;
    g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(o.gain || 0.3, t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + o.dur);
    src.connect(f); f.connect(g); out(g, o.pan, o.send);
    src.start(t0, Math.random() * 1.5); src.stop(t0 + a + o.dur + 0.05);
  }
  function tone(o) {
    if (!ok() || o.freq > 15000) return;
    const t0 = ac.currentTime + (o.at || 0), osc = ac.createOscillator(); osc.type = o.wave || 'sine';
    osc.frequency.setValueAtTime(o.freq, t0); if (o.freqTo) osc.frequency.exponentialRampToValueAtTime(o.freqTo, t0 + o.dur);
    const g = ac.createGain(); const a = o.attack || 0.003;
    g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(o.gain || 0.2, t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + o.dur);
    let n = osc;
    if (o.lp) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; osc.connect(f); n = f; }
    n.connect(g); out(g, o.pan, o.send); osc.start(t0); osc.stop(t0 + a + o.dur + 0.05);
  }
  const R = (a, b) => a + Math.random() * (b - a);
  // [midi note, beats]; both tunes are traditional
  const WISH = [[62,1],[67,1],[67,.5],[69,.5],[67,.5],[66,.5],[64,1],[64,1],[64,1],[69,1],[69,.5],[71,.5],[69,.5],[67,.5],[66,1],[62,1],[62,1],[71,1],[71,.5],[72,.5],[71,.5],[69,.5],[67,1],[64,1],[62,.5],[62,.5],[64,1],[69,1],[66,1],[67,2],
    [62,1],[67,1],[67,1],[67,1],[66,2],[66,1],[67,1],[66,1],[64,1],[62,2],[69,1],[71,1],[69,1],[67,1],[74,1],[62,1],[62,.5],[62,.5],[64,1],[69,1],[66,1],[67,3]];
  const A1 = [[67,1.5],[65,.5],[64,1],[62,1],[60,1],[62,1],[64,1],[60,1],[62,.5],[64,.5],[65,.5],[62,.5],[64,1.5],[62,.5],[60,1],[59,1],[60,2]];
  const DECK = A1.concat(A1, [[62,1.5],[64,.5],[65,1],[62,1],[64,1.5],[65,.5],[67,1],[62,1],[64,.5],[66,.5],[67,1],[69,.5],[71,.5],[72,1],[71,1],[69,1],[67,2],
    [67,1.5],[65,.5],[64,1],[62,1],[60,1],[62,1],[64,1],[60,1],[69,.5],[69,.5],[69,.5],[69,.5],[67,1.5],[65,.5],[64,1],[62,1],[60,3]]);
  // Full-length traditional Jingle Bells: Verse 1 + Chorus + Verse 2 + Chorus
  const JB_V = [
    [55,1],[64,1],[62,1],[60,1],[55,3],[55,.5],[55,.5],
    [55,1],[64,1],[62,1],[60,1],[57,4],
    [57,1],[65,1],[64,1],[62,1],[59,4],
    [67,1],[67,1],[65,1],[62,1],[64,4],
    [55,1],[64,1],[62,1],[60,1],[55,4],
    [55,1],[64,1],[62,1],[60,1],[57,3],[57,1],
    [57,1],[65,1],[64,1],[62,1],[67,1],[67,1],[67,1],[67,1],
    [69,1],[67,1],[65,1],[62,1],[60,3],[67,1],
  ];
  const JB_C = [
    [64,1],[64,1],[64,2],[64,1],[64,1],[64,2],[64,1],[67,1],[60,1.5],[62,.5],[64,4],
    [65,1],[65,1],[65,1.5],[65,.5],[65,1],[64,1],[64,1],[64,.5],[64,.5],[64,1],[62,1],[62,1],[64,1],[62,2],[67,2],
    [64,1],[64,1],[64,2],[64,1],[64,1],[64,2],[64,1],[67,1],[60,1.5],[62,.5],[64,4],
    [65,1],[65,1],[65,1.5],[65,.5],[65,1],[64,1],[64,1],[64,.5],[64,.5],[67,1],[67,1],[65,1],[62,1],[60,4]
  ];
  const JINGLE = JB_V.concat(JB_C, JB_V, JB_C);
  // Silent Night (传统圣诞圣歌《平安夜》) - unlocked by the 3-candle wish ritual!
  const SILENT = [
    [67,1.5],[69,.5],[67,1],[64,3],[67,1.5],[69,.5],[67,1],[64,3],
    [74,2],[74,1],[71,3],[72,2],[72,1],[67,3],
    [69,2],[69,1],[72,1.5],[71,.5],[69,1],[67,1.5],[69,.5],[67,1],[64,3],
    [69,2],[69,1],[72,1.5],[71,.5],[69,1],[67,1.5],[69,.5],[67,1],[64,3],
    [74,2],[74,1],[77,1.5],[74,.5],[71,1],[72,3],[76,3],
    [72,1.5],[67,.5],[64,1],[67,1.5],[65,.5],[62,1],[60,5]
  ];
  const TUNES = [
    { name: '祝你圣诞快乐', notes: WISH, beat: 0.42, up: 12 },
    { name: '装饰大厅', notes: DECK, beat: 0.4, up: 12 },
    { name: '铃儿响叮当', notes: JINGLE, beat: 0.28, up: 12 },
    { name: '平安夜', notes: SILENT, beat: 0.52, up: 12 },
  ];
  const music = { on: false, paused: false, timer: 0, next: 0, tune: 0, i: 0, duckUntil: 0, unlocked: [true, true, false, false] };
  function pluck(midi, t, vel) {
    const f = 440 * Math.pow(2, (midi - 69) / 12), g = ac.createGain(), k = (ac.currentTime < music.duckUntil ? 0.25 : 1) * vel;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.05 * k, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);
    [[1, 1], [2.005, 0.32], [3.01, 0.1], [5.4, 0.04]].forEach(([m, a]) => { if (f * m > 12000) return; const o = ac.createOscillator(), og = ac.createGain(); o.type = 'sine'; o.frequency.value = f * m; og.gain.value = a; o.connect(og); og.connect(g); o.start(t); o.stop(t + 1.6); });
    g.connect(master); const s = ac.createGain(); s.gain.value = 0.5; g.connect(s); s.connect(wet);
  }
  function musicTick() {
    if (!music.on || !ok()) return; const now = ac.currentTime; if (music.next < now) music.next = now + 0.1;
    while (music.next < now + 0.45) {
      const tu = TUNES[music.tune], n = tu.notes[music.i];
      // Early jitter must never put the first event before the audio clock starts.
      const t = Math.max(now, music.next + (Math.random() - 0.5) * 0.012);
      pluck(n[0] + tu.up, t, 0.8 + Math.random() * 0.3); if (n[1] >= 1 && music.i % 2 === 0) pluck(n[0] + tu.up - 12, t + 0.01, 0.4);
      music.next += n[1] * tu.beat; music.i++; if (music.i >= tu.notes.length) { music.i = 0; do { music.tune = (music.tune + 1) % TUNES.length; } while (!music.unlocked[music.tune]); music.next += 3.5; } }
  }
  return {
    unlock, get muted() { return muted; },
    setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : 0.9; },
    // foil being handled: a spray of tiny bright grains
    crinkle(amount, pan) {
      if (!ok()) return; const now = ac.currentTime; if (now - lastCrinkle < 0.035) return; lastCrinkle = now;
      const n = 1 + Math.floor(amount * 5);
      for (let i = 0; i < n; i++) noise({ at: R(0, 0.06), dur: R(0.006, 0.03), freq: R(2600, 8200), q: R(0.7, 3), gain: R(0.03, 0.11) * (0.5 + amount), pan: (pan || 0) + R(-0.3, 0.3) });
    },
    // one paper fibre giving way
    tick(strain, pan) { noise({ dur: 0.012, type: 'highpass', freq: 1800 + strain * 2600, gain: 0.05 + strain * 0.1, pan }); if (Math.random() < 0.3) tone({ freq: R(500, 900) * (1 + strain), dur: 0.03, gain: 0.02, wave: 'triangle', pan }); },
    bang(pan) {
      noise({ dur: 0.004, type: 'highpass', freq: 800, gain: 1.4, pan, send: 0.8 });
      noise({ dur: 0.09, type: 'highpass', freq: 1700, gain: 1.0, pan, send: 0.9 });
      noise({ dur: 0.28, type: 'lowpass', freq: 1100, freqTo: 240, gain: 0.9, pan, send: 0.7 });
      tone({ freq: 150, freqTo: 42, dur: 0.24, gain: 0.9, send: 0.3 });
      // the slow-motion aftermath: ears ringing, air rushing back
      tone({ at: 0.03, freq: 3150, dur: 1.9, gain: 0.018, attack: 0.02 });
      tone({ at: 0.03, freq: 4320, dur: 1.4, gain: 0.009, attack: 0.02 });
      noise({ at: 0.05, dur: 2.0, type: 'lowpass', freq: 420, freqTo: 90, gain: 0.22, attack: 0.25, send: 0.5 });
    },
    // time snapping back to normal speed
    whoosh() { noise({ dur: 0.5, type: 'bandpass', freq: 220, freqTo: 2400, q: 1.2, gain: 0.16, attack: 0.3 }); },
    // cutlery, plates, glass
    clink(kind, vel, pan) {
      if (!ok()) return; const v = Math.min(1, vel);
      if (kind === 'glass') { const f = R(1900, 2300); tone({ freq: f, dur: 0.9, gain: 0.07 * v, pan, send: 0.6 }); tone({ freq: f * 2.71, dur: 0.5, gain: 0.03 * v, pan, send: 0.5 }); return; }
      if (kind === 'plate') { const f = R(700, 950); tone({ freq: f, dur: 0.22, gain: 0.12 * v, pan, send: 0.4 }); tone({ freq: f * 2.3, dur: 0.14, gain: 0.07 * v, pan }); noise({ dur: 0.03, freq: 3000, gain: 0.08 * v, pan }); return; }
      if (kind === 'soft') { noise({ dur: 0.06, type: 'lowpass', freq: 500, gain: 0.25 * v, pan }); return; }
      const f = R(2100, 3900);
      [1, 2.76, 5.4, 8.93].forEach((m, i) => tone({ freq: f * m, dur: R(0.12, 0.4) / (1 + i * 0.6), gain: (0.09 / (1 + i)) * v, pan, send: 0.5 }));
      noise({ dur: 0.012, type: 'highpass', freq: 4000, gain: 0.12 * v, pan });
    },
    patter() { if (!ok()) return; const now = ac.currentTime; if (now - lastPat < 0.05) return; lastPat = now; noise({ dur: 0.012, freq: R(3000, 6000), q: 2, gain: R(0.008, 0.02), pan: R(-0.6, 0.6) }); },
    thud(v) { noise({ dur: 0.07, type: 'lowpass', freq: 380, gain: 0.3 * Math.min(1, v) }); noise({ dur: 0.03, freq: 4200, gain: 0.05 * Math.min(1, v) }); },
    strike() { noise({ dur: 0.22, type: 'bandpass', freq: 1500, freqTo: 5200, q: 0.8, gain: 0.12, attack: 0.02 }); noise({ at: 0.2, dur: 0.5, type: 'lowpass', freq: 900, gain: 0.07, attack: 0.03 }); },
    puff() { noise({ dur: 0.3, type: 'lowpass', freq: 700, freqTo: 150, gain: 0.2, attack: 0.03 }); },
    pop() { tone({ freq: 420, freqTo: 880, dur: 0.09, gain: 0.16, wave: 'triangle' }); },
    paper() { noise({ dur: 0.22, type: 'bandpass', freq: 3200, freqTo: 1400, q: 0.7, gain: 0.12, attack: 0.04 }); },
    boing() { tone({ freq: 180, freqTo: 620, dur: 0.28, gain: 0.2, wave: 'triangle' }); tone({ at: 0.02, freq: 360, freqTo: 1240, dur: 0.22, gain: 0.06 }); },
    flump() { noise({ dur: 0.16, type: 'lowpass', freq: 600, gain: 0.3 }); tone({ freq: 220, freqTo: 90, dur: 0.18, gain: 0.12 }); },
    rip() { noise({ dur: 0.34, type: 'bandpass', freq: 5200, freqTo: 900, q: 1.1, gain: 0.34, attack: 0.01 }); for (let i = 0; i < 9; i++) noise({ at: i * 0.03, dur: 0.012, type: 'highpass', freq: 2400, gain: 0.12 }); },
    stamp() { noise({ dur: 0.09, type: 'lowpass', freq: 300, gain: 0.6 }); tone({ freq: 90, freqTo: 50, dur: 0.12, gain: 0.4 }); },
    // the sound a joke deserves
    trombone() {
      [[233, 0, 0.3], [220, 0.32, 0.3], [208, 0.64, 0.3], [196, 0.96, 0.9]].forEach(([f, at, dur], i) => {
        tone({ at, freq: f, freqTo: i === 3 ? f * 0.93 : f, dur, gain: 0.11, wave: 'sawtooth', lp: 900, attack: 0.03, send: 0.25 });
        tone({ at, freq: f * 2.01, dur: dur * 0.8, gain: 0.025, wave: 'square', lp: 1400, attack: 0.03 });
      });
    },
    blip(f, g) { tone({ freq: f || 660, dur: 0.07, gain: g || 0.12, wave: 'triangle' }); },
    good() { tone({ freq: 660, dur: 0.07, gain: 0.12, wave: 'triangle' }); tone({ at: 0.06, freq: 990, dur: 0.1, gain: 0.12, wave: 'triangle' }); },
    bad() { tone({ freq: 190, freqTo: 120, dur: 0.2, gain: 0.16, wave: 'sawtooth', lp: 700 }); },
    bounce(v) { tone({ freq: 300 + 300 * Math.min(1, v), freqTo: 200, dur: 0.07, gain: 0.1 * Math.min(1, 0.3 + v), wave: 'triangle' }); },
    win() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone({ at: i * 0.09, freq: f, dur: 0.22, gain: 0.12, wave: 'triangle', send: 0.4 })); },
    lose() { [392, 330, 262].forEach((f, i) => tone({ at: i * 0.14, freq: f, dur: 0.24, gain: 0.12, wave: 'triangle', lp: 1200 })); },
    ignite(pan) { noise({ dur: 0.2, type: 'lowpass', freq: 900, freqTo: 220, gain: 0.16, attack: 0.015, pan }); tone({ freq: 240, freqTo: 420, dur: 0.12, gain: 0.03, pan }); },
    // a steady roar under the crackle, for as long as something is burning
    fire(k) { if (!ac) return; if (!fireN) { if (!(k > 0.01) || !ok()) return; const src = ac.createBufferSource(); src.buffer = noiseBuf; src.loop = true; src.playbackRate.value = 0.55; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 380; const g = ac.createGain(); g.gain.value = 0; src.connect(f); f.connect(g); g.connect(master); src.start(); fireN = { src, f, g }; }
      const t = ac.currentTime; fireN.g.gain.setTargetAtTime(Math.max(0, k) * 0.13, t, 0.07); fireN.f.frequency.setTargetAtTime(300 + 800 * Math.max(0, k), t, 0.1);
      if (!(k > 0.01)) { const n = fireN; fireN = null; setTimeout(() => { try { n.src.stop(); n.g.disconnect(); } catch (e) {} }, 700); } },
    ember() { noise({ dur: 0.5, type: 'bandpass', freq: 2400, freqTo: 900, q: 0.8, gain: 0.07, attack: 0.05 }); for (let i = 0; i < 5; i++) noise({ at: R(0, 0.5), dur: 0.01, type: 'highpass', freq: 3000, gain: 0.07 }); },
    firework(pan) { noise({ dur: 0.05, type: 'highpass', freq: 1200, gain: 0.5, pan, send: 0.9 }); noise({ dur: 0.5, type: 'bandpass', freq: 3800, freqTo: 1600, q: 0.6, gain: 0.2, attack: 0.02, pan, send: 0.8 }); tone({ freq: 110, freqTo: 50, dur: 0.2, gain: 0.35, pan }); },
    // a music box playing two old carols, quietly, for as long as the candles are lit
    musicStart() { if (music.on || music.paused) return; music.on = true; if (!music.timer) music.timer = setInterval(musicTick, 140); },
    musicStop() { music.on = false; music.paused = true; },
    musicDuck(sec) { music.duckUntil = Math.max(music.duckUntil, (ac ? ac.currentTime : 0) + sec); },
    unlockTune(idx) { music.unlocked[idx] = true; },
    setTune(idx) {
      music.unlocked[idx] = true;
      music.tune = ((idx % TUNES.length) + TUNES.length) % TUNES.length;
      music.i = 0; music.next = ac ? ac.currentTime + 0.08 : 0; music.duckUntil = 0;
      this.musicStart();
      return TUNES[music.tune].name;
    },
    cycleTune() {
      const avail = []; for (let i = 0; i < TUNES.length; i++) if (music.unlocked[i]) avail.push(i);
      if (!music.on) { music.paused = false; return this.setTune(avail[0]); }
      const pos = avail.indexOf(music.tune);
      if (pos < 0 || pos === avail.length - 1) { this.musicStop(); return '背景音乐已暂停'; }
      return this.setTune(avail[pos + 1]);
    },
    // Defer the next note, including during candle lighting. A tune change replaces this deadline.
    pauseForPlay() { if (ac) music.next = ac.currentTime + 4; },
    bell() { const f = R(2400, 2700); [1, 1.5, 2.02].forEach((m, i) => tone({ freq: f * m, dur: 0.7 / (i + 1), gain: 0.03 / (i + 1), send: 0.6 })); },
    handbell(f, pan) { const p = Math.max(-0.35, Math.min(0.35, pan || 0)); [1, 2.0, 2.98].forEach((m, i) => tone({ freq: f * m, dur: 1.15 / (i + 1), gain: (i === 0 ? 0.16 : 0.055 / i), wave: 'sine', pan: p, send: 0.62 })); },
    crunch(pan) { for (let i = 0; i < 4; i++) noise({ at: i * 0.045, dur: 0.03, type: 'bandpass', freq: R(1400, 3200), q: 1.4, gain: R(0.14, 0.24), pan: pan || 0 }); tone({ at: 0.04, freq: 340, freqTo: 520, dur: 0.09, gain: 0.08, wave: 'triangle', pan: pan || 0 }); },
    pour(pan, fill) {
      const p = pan || 0, f = Math.max(0, Math.min(1, fill || 0)), baseF = 380 + f * 240;
      // Soft continuous velvety wine stream (gentle low-mid fluid noise)
      noise({ at: 0, dur: 0.72, type: 'bandpass', freq: 520 + f * 220, q: 0.62, gain: 0.042, pan: p, send: 0.18 });
      noise({ at: 0.03, dur: 0.65, type: 'bandpass', freq: 1180 + f * 480, q: 1.15, gain: 0.014, pan: p, send: 0.2 });
      // Gentle irregular soft bubbles/glugs (natural pitch-shift as glass fills)
      let t = 0.02;
      for (let i = 0; i < 4; i++) {
        const bf = baseF * (0.76 + Math.random() * 0.22);
        tone({ at: t, freq: bf * 0.85, freqTo: bf * 1.16, dur: 0.08 + Math.random() * 0.035, gain: 0.022 + Math.random() * 0.01, wave: 'sine', pan: p, send: 0.22 });
        t += 0.13 + Math.random() * 0.09;
      }
    },
  };
})();

