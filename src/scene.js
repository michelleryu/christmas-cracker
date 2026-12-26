// ---------- scene: the candlelit table, the cracker, the pull, the bang ----------
const Scene = (() => {
  const T = window.THREE;
  // The flat card still installs its event handlers before deciding which renderer to use.
  if (!T || !T.Matrix4) return { on: {}, init: () => false };
  const V = (x, y, z) => new T.Vector3(x, y, z);
  const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const R = (a, b) => a + Math.random() * (b - a);
  const damp = (k, dt) => 1 - Math.exp(-k * dt);
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function seeded(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  const QUALITY = [2, 1.5, 1.15, 0.9]; let qLevel = (window.matchMedia && window.matchMedia('(pointer:coarse)').matches) ? 1 : 0;
  let renderer, scene, camera, canvas, W = 1, H = 1, portrait = false, inset = { right: 0, bottom: 0 };
  let exposure = 1.0, dimK = 1, dimTarget = 1, simT = 0, realT = 0;
  const on = { bang() {}, prizes() {}, prize() {}, grab() {}, verdict() {}, crown() {}, toy() {} };

  // cracker dimensions, in table units (the cracker is 6 long)
  const CR = { L: 3.0, N0: 1.2, N1: 1.8, SEAM: 1.5, RB: 0.46, RE: 0.45, Y: 0.47, NA: 96 };

  // ---------- textures ----------
  function canvasTex(cv, srgb) { const t = new T.CanvasTexture(cv); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; }
  let crinkleT = null;
  function crinkleNormals() {
    const N = 512, h = new Float32Array(N * N), rnd = seeded(77);
    const oct = (period, amp, ridged) => {
      const g = new Float32Array(period * period); for (let i = 0; i < g.length; i++) g[i] = rnd();
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const fx = x / N * period, fy = y / N * period, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
        const x1 = (x0 + 1) % period, y1 = (y0 + 1) % period;
        let v = lerp(lerp(g[y0 * period + x0], g[y0 * period + x1], tx), lerp(g[y1 * period + x0], g[y1 * period + x1], tx), ty);
        if (ridged) v = 1 - Math.abs(v * 2 - 1);
        h[y * N + x] += v * amp;
      }
    };
    oct(5, 0.6, true); oct(11, 0.45, true); oct(23, 0.22, true); oct(53, 0.08, false);
    // sharp creases
    const cv = document.createElement('canvas'); cv.width = cv.height = N; const c = cv.getContext('2d');
    c.fillStyle = '#808080'; c.fillRect(0, 0, N, N); c.lineCap = 'round';
    for (let i = 0; i < 70; i++) {
      const x = rnd() * N, y = rnd() * N, a = rnd() * 6.28, l = 40 + rnd() * 170, b = rnd() < 0.5 ? 255 : 0;
      c.strokeStyle = 'rgba(' + b + ',' + b + ',' + b + ',' + (0.08 + rnd() * 0.16) + ')'; c.lineWidth = 2 + rnd() * 5;
      for (let ox = -N; ox <= N; ox += N) for (let oy = -N; oy <= N; oy += N) { c.beginPath(); c.moveTo(x + ox, y + oy); c.lineTo(x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); c.stroke(); }
    }
    const cd = c.getImageData(0, 0, N, N).data; for (let i = 0; i < N * N; i++) h[i] += (cd[i * 4] / 255 - 0.5) * 0.9;
    const img = c.createImageData(N, N), d = img.data, k = 5.5;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const xl = h[y * N + (x + N - 1) % N], xr = h[y * N + (x + 1) % N], yu = h[((y + N - 1) % N) * N + x], yd = h[((y + 1) % N) * N + x];
      let nx = (xl - xr) * k, ny = (yu - yd) * k, nz = 1; const il = 1 / Math.hypot(nx, ny, nz); const o = (y * N + x) * 4;
      d[o] = (nx * il * 0.5 + 0.5) * 255; d[o + 1] = (ny * il * 0.5 + 0.5) * 255; d[o + 2] = (nz * il * 0.5 + 0.5) * 255; d[o + 3] = 255;
    }
    c.putImageData(img, 0, 0);
    const t = canvasTex(cv, false); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(3, 1.5); return t;
  }
  function dotTex(kind) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d');
    if (kind === 'flame') { cv.height = 256; const g = c.createRadialGradient(64, 170, 4, 64, 150, 96);
      g.addColorStop(0, 'rgba(255,255,240,1)'); g.addColorStop(0.25, 'rgba(255,214,120,1)'); g.addColorStop(0.6, 'rgba(255,128,30,.75)'); g.addColorStop(1, 'rgba(255,80,0,0)');
      c.fillStyle = g; c.beginPath(); c.moveTo(64, 6); c.bezierCurveTo(88, 90, 112, 150, 100, 196); c.bezierCurveTo(90, 240, 38, 240, 28, 196); c.bezierCurveTo(16, 150, 44, 90, 64, 6); c.fill();
      const b = c.createRadialGradient(64, 222, 2, 64, 222, 30); b.addColorStop(0, 'rgba(90,140,255,.8)'); b.addColorStop(1, 'rgba(60,90,255,0)'); c.fillStyle = b; c.fillRect(20, 190, 90, 60);
    } else if (kind === 'star') { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.12, 'rgba(255,250,230,.9)'); g.addColorStop(0.4, 'rgba(255,230,180,.12)'); g.addColorStop(1, 'rgba(255,230,180,0)');
      c.fillStyle = g; c.fillRect(0, 0, 128, 128); c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 2; c.beginPath(); c.moveTo(64, 4); c.lineTo(64, 124); c.moveTo(4, 64); c.lineTo(124, 64); c.stroke();
    } else if (kind === 'bokeh') { const g = c.createRadialGradient(64, 64, 0, 64, 64, 62); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(0.8, 'rgba(255,255,255,.6)'); g.addColorStop(0.9, 'rgba(255,255,255,.85)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128);
    } else { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }
    return canvasTex(cv, true);
  }

  // ---------- the wrapping: colour + roughness/metal maps painted to match ----------
  const wrapCv = { c: document.createElement('canvas'), m: document.createElement('canvas') };
  wrapCv.c.width = wrapCv.m.width = 1024; wrapCv.c.height = wrapCv.m.height = 512;
  let wrapTexC, wrapTexM;
  const DISPLAY_FONT = '"Abril Fatface","Playfair Display","Noto Serif SC",Georgia,serif';
  function paintWrap(w, label) {
    if (label && label.golden) w = { id: 'golden', base: '#c9921e', deep: '#8f5f06', accent: '#fff3a8', pattern: 'stars', rough: 0.22, metal: 1 };
    const CW = 1024, CH = 512, C = wrapCv.c.getContext('2d'), M = wrapCv.m.getContext('2d'), rnd = seeded(Math.max(0, WRAPS.indexOf(w)) * 31 + 7);
    const PX = (x) => (x + 3) / 6 * CW;
    const sty = (k, col, rough, metal) => k === 'c' ? col : 'rgb(0,' + Math.round(rough * 255) + ',' + Math.round(metal * 255) + ')';
    const both = (fn) => { fn(C, 'c'); fn(M, 'm'); };
    both((c, k) => { c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.fillStyle = sty(k, w.base, w.rough, w.metal); c.fillRect(0, 0, CW, CH); });
    const gold = [w.accent, 0.2, 1];
    const pts = []; for (let i = 0; i < 70; i++) pts.push([rnd() * CW, rnd() * CH, rnd()]);
    both((c, k) => {
      if (w.pattern === 'stars') { c.fillStyle = sty(k, ...gold); for (const [x, y, s] of pts) for (let oy = -CH; oy <= CH; oy += CH) { const r = 5 + s * 9; c.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + s * 3, rr = i % 2 ? r * 0.42 : r; c.lineTo(x + Math.cos(a) * rr, y + oy + Math.sin(a) * rr); } c.fill(); } }
      if (w.pattern === 'holly') { for (const [x, y, s] of pts.slice(0, 46)) for (let oy = -CH; oy <= CH; oy += CH) { c.save(); c.translate(x, y + oy); c.rotate(s * 6);
        c.fillStyle = sty(k, w.deep, 0.5, 0.5); c.beginPath(); c.ellipse(-9, 0, 11, 5, 0.3, 0, 7); c.fill(); c.beginPath(); c.ellipse(9, 0, 11, 5, -0.3, 0, 7); c.fill();
        c.fillStyle = sty(k, '#d5202c', 0.35, 0.3); c.beginPath(); c.arc(0, -3, 4, 0, 7); c.arc(-3, 3, 3.5, 0, 7); c.arc(4, 3, 3.5, 0, 7); c.fill(); c.restore(); } }
      if (w.pattern === 'diamond') { c.strokeStyle = sty(k, w.deep, 0.45, 1); c.lineWidth = 2.5; for (let i = -CH; i < CW + CH; i += 64) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + CH, CH); c.stroke(); c.beginPath(); c.moveTo(i + CH, 0); c.lineTo(i, CH); c.stroke(); }
        c.fillStyle = sty(k, w.accent, 0.15, 1); for (let x = 0; x < CW; x += 64) for (let y = 0; y <= CH; y += 64) { c.beginPath(); c.arc(x, y, 4, 0, 7); c.fill(); } }
      if (w.pattern === 'snow') { c.fillStyle = sty(k, w.accent, 0.2, 1); c.strokeStyle = sty(k, w.accent, 0.2, 1); c.lineWidth = 2; for (const [x, y, s] of pts) for (let oy = -CH; oy <= CH; oy += CH) { if (s < 0.6) { c.beginPath(); c.arc(x, y + oy, 2 + s * 5, 0, 7); c.fill(); } else { const r = 7 + s * 8; for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3 + s; c.beginPath(); c.moveTo(x - Math.cos(a) * r, y + oy - Math.sin(a) * r); c.lineTo(x + Math.cos(a) * r, y + oy + Math.sin(a) * r); c.stroke(); } } } }
      if (w.pattern === 'stripe') { c.strokeStyle = sty(k, w.accent, 0.4, 0.55); c.lineWidth = 22; for (let i = -CH; i < CW + CH; i += 128) { c.beginPath(); c.moveTo(i, -8); c.lineTo(i + CH, CH + 8); c.stroke(); } }
      if (w.pattern === 'tartan') { const band = (horiz, pos, wd, col, a) => { c.globalAlpha = k === 'c' ? a : 0; c.fillStyle = col; horiz ? c.fillRect(0, pos, CW, wd) : c.fillRect(pos, 0, wd, CH); c.globalAlpha = 1; };
        for (let p = 0; p < CW; p += 128) { band(false, p + 18, 44, w.deep, 0.62); band(false, p + 86, 6, '#f2d27a', 0.75); band(false, p + 104, 3, '#f5efe0', 0.7); }
        for (let p = 0; p < CH; p += 128) { band(true, p + 18, 44, w.deep, 0.62); band(true, p + 86, 6, '#f2d27a', 0.75); band(true, p + 104, 3, '#f5efe0', 0.7); }
        if (k === 'c') { c.strokeStyle = 'rgba(0,0,0,.1)'; c.lineWidth = 1; for (let i = -CH; i < CW; i += 5) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + CH, CH); c.stroke(); } } }
      if (w.pattern === 'trees') { if (k === 'c') { for (let i = 0; i < 1500; i++) { c.fillStyle = rnd() < 0.5 ? 'rgba(70,40,10,.07)' : 'rgba(255,230,190,.06)'; c.fillRect(rnd() * CW, rnd() * CH, 6 + rnd() * 26, 1); } }
        for (const [x, y, s] of pts.slice(0, 40)) for (let oy = -CH; oy <= CH; oy += CH) { const hh = 16 + s * 14; c.fillStyle = sty(k, s < 0.5 ? '#1d5a34' : '#f4ead2', 0.8, 0);
          c.beginPath(); c.moveTo(x, y + oy - hh); c.lineTo(x + hh * 0.6, y + oy + hh * 0.5); c.lineTo(x - hh * 0.6, y + oy + hh * 0.5); c.fill(); c.fillRect(x - 2, y + oy + hh * 0.5, 4, 5); } }
    });
    // bands at the crimps and trims at the rims
    both((c, k) => {
      const kraft = w.id === 'kraft';
      for (const s of [-1, 1]) {
        const stripe = (x0, x1, col) => { c.fillStyle = col; const a = PX(Math.min(s * x0, s * x1)), b = PX(Math.max(s * x0, s * x1)); c.fillRect(a, 0, b - a, CH); };
        if (kraft) { stripe(1.44, 1.56, sty(k, '#b3202a', 0.8, 0)); if (k === 'c') { c.fillStyle = '#f2e9d6'; for (let y = 0; y < CH; y += 12) c.fillRect(PX(s * 1.5) - 10, y, 20, 4); } stripe(2.86, 3.0, sty(k, w.deep, 0.85, 0)); }
        else { stripe(1.1, 1.2, sty(k, ...gold)); stripe(1.24, 1.27, sty(k, ...gold)); stripe(1.8, 1.9, sty(k, ...gold)); stripe(1.73, 1.76, sty(k, ...gold));
          stripe(2.78, 3.0, sty(k, w.metal ? w.deep : w.accent, w.metal ? w.rough : 0.22, 1)); stripe(2.72, 2.75, sty(k, ...gold)); }
      }
    });
    // the gift tag around the middle
    both((c, k) => {
      const put = (cy) => {
        c.save(); c.translate(CW / 2, cy); if (portrait) c.rotate(Math.PI / 2);
        const lw = portrait ? 176 : 330, lh = portrait ? 176 : 150;
        c.fillStyle = sty(k, '#f6edd8', 0.78, 0); c.beginPath(); c.roundRect ? c.roundRect(-lw / 2, -lh / 2, lw, lh, 14) : c.rect(-lw / 2, -lh / 2, lw, lh); c.fill();
        if (k === 'c') {
          c.strokeStyle = '#b3202a'; c.lineWidth = 3; c.beginPath(); c.roundRect ? c.roundRect(-lw / 2 + 9, -lh / 2 + 9, lw - 18, lh - 18, 8) : c.rect(-lw / 2 + 9, -lh / 2 + 9, lw - 18, lh - 18); c.stroke();
          c.fillStyle = '#2b1810'; c.textAlign = 'center'; c.textBaseline = 'middle';
          const fit = (txt, mk, size, max) => { c.font = mk(size); const m = c.measureText(txt).width; if (m > max) c.font = mk(Math.max(12, Math.floor(size * max / m))); };
          const disp = (z) => z + 'px ' + DISPLAY_FONT, ital = (z) => 'italic ' + z + 'px "Noto Serif SC",Georgia,serif';
          if (label.to) {
            c.font = ital(19); c.fillText('TO', 0, -lh / 2 + 30);
            fit(label.to, disp, portrait ? 42 : 52, lw - 36); c.fillText(label.to, 0, portrait ? 2 : 4);
            if (label.from) { fit('from ' + label.from, ital, 19, lw - 36); c.fillText('from ' + label.from, 0, lh / 2 - 28); }
          } else {
            const l1 = label.golden ? '黄金' : 'Merry', l2 = label.golden ? '拉炮' : 'Christmas';
            fit(l1, disp, portrait ? 40 : 50, lw - 40); c.fillText(l1, 0, -22);
            fit(l2, disp, portrait ? 34 : 44, lw - 44); c.fillText(l2, 0, 26);
          }
        }
        c.restore();
      };
      const cy = portrait ? 0 : 41; put(cy); put(cy + CH); put(cy - CH);
    });
    if (wrapTexC) { wrapTexC.needsUpdate = true; wrapTexM.needsUpdate = true; }
  }

  // ---------- the cracker mesh: three strips that stretch, rip and part ----------
  const strips = []; let matFront = [], matBack, innerTube, snapStrip, crackerGroup;
  const RIP = [new Float32Array(CR.NA + 1), new Float32Array(CR.NA + 1)], JAG = [new Float32Array(CR.NA + 1), new Float32Array(CR.NA + 1), new Float32Array(CR.NA + 1), new Float32Array(CR.NA + 1)];
  function profile(ax, th) {
    let r;
    if (ax <= CR.N0) r = CR.RB - 0.014 * smooth((ax - 0.95) / 0.25);
    else if (ax < CR.N1) { const t = (ax - CR.N0) / (CR.N1 - CR.N0), base = lerp(CR.RB - 0.014, CR.RE, t); r = base - (base - 0.135) * Math.pow(Math.sin(Math.PI * t), 1.4); }
    else r = CR.RE + 0.05 * Math.pow((ax - CR.N1) / (CR.L - CR.N1), 2);
    const pw = Math.exp(-Math.pow((ax - CR.SEAM) / 0.4, 2));
    r += 0.034 * pw * (Math.abs(Math.cos(9 * th + 0.4)) * 2 - 1) * (0.4 + 0.6 * Math.min(1, r / 0.3));
    return r;
  }
  function buildStrip(xs, own) {
    const NA = CR.NA, rings = xs.length, n = rings * (NA + 1);
    const g = new T.BufferGeometry(), pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx = [];
    const d = { X0: new Float32Array(n), R0: new Float32Array(n), TH: new Float32Array(n), S: new Float32Array(n), NK: new Int8Array(n), NB: new Float32Array(n), SW: new Float32Array(n), DIR: new Int8Array(n), RN: new Float32Array(n), RN2: new Float32Array(n), J: new Uint16Array(n) };
    const rnd = seeded(own * 99 + 3);
    for (let i = 0; i < rings; i++) for (let j = 0; j <= NA; j++) {
      const k = i * (NA + 1) + j, th = j / NA * Math.PI * 2; let x = xs[i]; const ax = Math.abs(x);
      const rim = ax > CR.L - 0.001; if (rim) x += Math.sign(x) * (j % 2 ? 0.075 : -0.02);
      d.X0[k] = x; d.TH[k] = th; d.R0[k] = profile(ax, th); d.J[k] = j;
      const inNeck = ax > CR.N0 && ax < CR.N1; d.NK[k] = inNeck || Math.abs(ax - CR.SEAM) < 0.31 ? (x < 0 ? 0 : 1) : -1;
      const dist = Math.abs(ax - CR.SEAM);
      d.S[k] = d.NK[k] >= 0 ? 0.5 * smooth(1 - dist / 0.3) : 0;
      d.NB[k] = d.NK[k] >= 0 ? smooth(1 - dist / 0.32) : 0;
      d.SW[k] = dist < 0.001 ? 1 : dist < 0.05 ? 0.62 : dist < 0.09 ? 0.3 : 0;
      const side = own === 0 ? -1 : own === 2 ? 1 : (x < 0 ? 1 : -1); // which way is "away from the seam" for this vertex
      d.DIR[k] = side;
      const rj = j === NA ? 0 : 1; d.RN[k] = rj ? rnd() * 2 - 1 : 0; d.RN2[k] = rj ? rnd() * 2 - 1 : 0;
      if (j === NA) { d.RN[k] = d.RN[i * (NA + 1)]; d.RN2[k] = d.RN2[i * (NA + 1)]; }
      uv[k * 2] = (xs[i] + CR.L) / (2 * CR.L); uv[k * 2 + 1] = 1 - j / NA;
    }
    for (let i = 0; i < rings - 1; i++) for (let j = 0; j < NA; j++) { const a = i * (NA + 1) + j, b = a + NA + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setIndex(idx);
    g.setAttribute('normal', new T.BufferAttribute(new Float32Array(n * 3), 3));
    return { g, d, n, rings, own, pos };
  }
  function span(a, b, n) { const o = []; for (let i = 0; i <= n; i++) o.push(lerp(a, b, i / n)); return o; }
  function buildCracker() {
    crackerGroup = new T.Group(); scene.add(crackerGroup);
    const L = span(-3.0, -1.8, 9).concat(span(-1.8, -1.5, 8).slice(1));
    const Mid = span(-1.5, -1.2, 8).concat(span(-1.2, 1.2, 12).slice(1), span(1.2, 1.5, 8).slice(1));
    const Rr = span(1.5, 1.8, 8).concat(span(1.8, 3.0, 9).slice(1));
    const nrm = crinkleT = crinkleNormals();
    wrapTexC = canvasTex(wrapCv.c, true); wrapTexM = canvasTex(wrapCv.m, false);
    matBack = new T.MeshStandardMaterial({ color: 0xf1e8d6, roughness: 0.92, metalness: 0, side: T.BackSide });
    [L, Mid, Rr].forEach((xs, i) => {
      const s = buildStrip(xs, i);
      const mf = new T.MeshStandardMaterial({ map: wrapTexC, roughnessMap: wrapTexM, metalnessMap: wrapTexM, normalMap: nrm, metalness: 1, roughness: 1, envMapIntensity: 1.5, normalScale: new T.Vector2(0.55, 0.55) });
      matFront.push(mf);
      s.front = new T.Mesh(s.g, mf); s.back = new T.Mesh(s.g, matBack);
      for (const m of [s.front, s.back]) { m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; crackerGroup.add(m); }
      strips.push(s);
    });
    innerTube = new T.Mesh(new T.CylinderGeometry(0.405, 0.405, 2.32, 40, 1, true), new T.MeshStandardMaterial({ color: 0x8b6a45, roughness: 0.95, side: T.DoubleSide }));
    innerTube.geometry.rotateZ(Math.PI / 2); innerTube.matrixAutoUpdate = false; crackerGroup.add(innerTube);
    snapStrip = new T.Mesh(new T.BoxGeometry(5.5, 0.012, 0.085), new T.MeshStandardMaterial({ color: 0x6d5a46, roughness: 0.9 }));
    snapStrip.matrixAutoUpdate = false; crackerGroup.add(snapStrip);
  }
  function rollRips() {
    const NA = CR.NA;
    for (let k = 0; k < 2; k++) { const bumps = []; const nb = 3 + Math.floor(Math.random() * 3); for (let i = 0; i < nb; i++) bumps.push([Math.random() * 6.283, 0.25 + Math.random() * 0.45, 0.5 + Math.random() * 0.5]);
      for (let j = 0; j <= NA; j++) { const th = (j % NA) / NA * 6.283; let v = 0; for (const [c, wd, am] of bumps) { let dd = Math.abs(th - c); dd = Math.min(dd, 6.283 - dd); v = Math.max(v, am * Math.exp(-(dd * dd) / (wd * wd))); } RIP[k][j] = v; } }
    for (let k = 0; k < 4; k++) { let v = 0; for (let j = 0; j < NA; j++) { v = v * 0.45 + (Math.random() * 2 - 1) * 0.8; JAG[k][j] = clamp(v + (Math.random() < 0.14 ? 1.1 : 0), -0.7, 1.6); } JAG[k][NA] = JAG[k][0]; }
  }

  // ---------- simulation state ----------
  const sim = {
    phase: 'ready', grabs: [null, null], a: [0, 0], aT: [0, 0], z: [0, 0], zT: [0, 0], lift: 0, roll: 0, rollV: 0, lag: 0, lagV: 0,
    S: 0, strain: 0, damage: 0, tear: [0, 0], crush: [0, 0], grip: [0, 0], gripX: [-2.4, 2.4], stretch: [0, 0],
    torn: -1, conn: [1, 1], open: [0, 0], tornT: 0, relax: 0, relaxV: 0, fate: 0.5, noise: [0, 0], power: [0, 0],
    small: null, big: null, dirty: true, bangReal: -1, bangSim: 0, prizeShown: false, keyPull: 0, tickAcc: 0, pulls: 0, idleT: 0, winner: -1, twoUp: false, whooshed: false,
  };
  const M = [new Float64Array(12), new Float64Array(12), new Float64Array(12)];
  const m4 = new T.Matrix4(), m4b = new T.Matrix4(), eul = new T.Euler(0, 0, 0, 'YZX'), q1 = new T.Quaternion(), v1 = V(0, 0, 0), v2 = V(0, 0, 0), one = V(1, 1, 1);
  function setM(i, px, py, pz, yaw, pitch, roll, offx) {
    eul.set(roll, yaw, pitch, 'YZX'); q1.setFromEuler(eul); m4.compose(v1.set(px, py, pz), q1, one);
    if (offx) { m4b.makeTranslation(offx, 0, 0); m4.multiply(m4b); }
    const e = m4.elements, o = M[i]; o[0] = e[0]; o[1] = e[4]; o[2] = e[8]; o[3] = e[12]; o[4] = e[1]; o[5] = e[5]; o[6] = e[9]; o[7] = e[13]; o[8] = e[2]; o[9] = e[6]; o[10] = e[10]; o[11] = e[14];
    return m4;
  }
  function apply(i, x, y, z, out) { const o = M[i]; out.x = o[0] * x + o[1] * y + o[2] * z + o[3]; out.y = o[4] * x + o[5] * y + o[6] * z + o[7]; out.z = o[8] * x + o[9] * y + o[10] * z + o[11]; return out; }

  function mkBody(o) { return Object.assign({ p: V(0, 0, 0), v: V(0, 0, 0), yaw: 0, pitch: 0, roll: 0, wy: 0, wp: 0, wr: 0, Rr: 0.46, half: 1, held: null, tidy: null, air: true, sleeping: false }, o); }
  function stepBody(b, dt) {
    if (b.sleeping && !b.held) return;
    b.sleeping = false;
    // Resting contact already supports the paper. Gravity alone must not count as a fresh impact.
    const falling = b.air || b.p.y > b.Rr + Math.abs(Math.sin(b.pitch)) * b.half * 0.9 + 0.02;
    if (b.held) {
      const g = b.held, tx = g.wx + g.ox, tz = g.wz + g.oz, ty = CR.Y + 0.75;
      b.v.x += ((tx - b.p.x) * 220 - b.v.x * 22) * dt; b.v.z += ((tz - b.p.z) * 220 - b.v.z * 22) * dt; b.v.y += ((ty - b.p.y) * 160 - b.v.y * 18) * dt;
      b.wp += ((clamp(-b.v.y * 0.03 + b.v.x * 0.02 * b.side, -0.5, 0.5) - b.pitch) * 90 - b.wp * 12) * dt; b.wy += ((b.yaw0 - b.yaw) * 60 - b.wy * 10) * dt; b.wr *= Math.exp(-3 * dt); b.air = true;
    } else if (b.tidy && sim.phase === 'after') {
      const k = damp(3.2, dt); b.p.x = lerp(b.p.x, b.tidy.x, k); b.p.z = lerp(b.p.z, b.tidy.z, k); b.yaw = lerp(b.yaw, b.tidy.yaw, k);
      b.v.x *= 0.8; b.v.z *= 0.8; b.v.y -= 60 * dt; b.wy *= 0.8; b.wr *= Math.exp(-4 * dt);
      b.wp += (-b.pitch * 140 - b.wp * 16) * dt;
    } else {
      b.v.y -= 60 * dt; if (!b.air) { const f = Math.exp(-5 * dt); b.v.x *= f; b.v.z *= f; b.wy *= Math.exp(-5 * dt); b.wr *= Math.exp(-2.5 * dt); b.wp += (-b.pitch * 140 - b.wp * 14) * dt; }
    }
    b.p.addScaledVector(b.v, dt); b.yaw += b.wy * dt; b.pitch += b.wp * dt; b.roll += b.wr * dt;
    const floor = b.Rr + Math.abs(Math.sin(b.pitch)) * b.half * 0.9;
    if (b.p.y < floor) {
      b.p.y = floor;
      if (falling && b.v.y < -Math.max(1.6, 60 * dt)) {
        Snd.thud(-b.v.y / 14);
        b.v.y *= -0.3; b.v.x *= 0.8; b.v.z *= 0.8; b.wp *= -0.4; b.wr += b.v.z * 0.6;
        b.air = b.v.y > 60 * dt;
      }
      else { b.v.y = Math.max(0, b.v.y); b.air = false; }
    } else if (b.p.y > floor + 0.02) b.air = true;
    const bx = portrait ? 2.85 : 6.2, bz = portrait ? 1.55 : 3.2;
    if (!b.held) { if (Math.abs(b.p.x) > bx) { b.p.x = Math.sign(b.p.x) * bx; b.v.x *= -0.4; } if (b.p.z > bz) { b.p.z = bz; b.v.z *= -0.4; } if (b.p.z < -bz) { b.p.z = -bz; b.v.z *= -0.4; } }
    if (sim.phase === 'after' && b.tidy && !b.air && !b.held &&
        Math.max(Math.abs(b.p.x - b.tidy.x), Math.abs(b.p.z - b.tidy.z), Math.abs(b.p.y - b.Rr),
          Math.abs(b.yaw - b.tidy.yaw), Math.abs(b.pitch)) < 0.001 &&
        Math.max(Math.abs(b.v.x), Math.abs(b.v.y), Math.abs(b.v.z), Math.abs(b.wp), Math.abs(b.wy), Math.abs(b.wr)) < 0.01) {
      b.p.set(b.tidy.x, b.Rr, b.tidy.z); b.v.set(0, 0, 0);
      b.yaw = b.tidy.yaw; b.pitch = b.wp = b.wy = b.wr = 0;
      b.sleeping = true;
    }
  }

  // ---------- frames: where each third of the cracker is ----------
  function frames() {
    const s = sim;
    if (s.torn < 0) {
      const yaw = Math.asin(clamp((s.z[0] - s.z[1]) / 4.8, -0.5, 0.5)), cz = (s.z[0] + s.z[1]) / 2;
      const tremble = s.strain > 0.25 ? (Math.sin(simT * 91) + Math.sin(simT * 57.3)) * 0.006 * s.strain * s.strain : 0;
      const cy = CR.Y + s.lift + tremble, offB = (s.a[1] - s.a[0]) / 2 + s.lag;
      setM(0, 0, cy, cz, yaw, 0, s.roll - s.strain * 0.05, -s.a[0]); setM(2, 0, cy, cz, yaw, 0, s.roll + s.strain * 0.05, s.a[1]);
      const mb = setM(1, 0, cy, cz, yaw, 0, s.roll, offB); innerTube.matrix.copy(mb); snapStrip.matrix.copy(mb);
      s.stretch[0] = Math.max(0, offB + s.a[0]); s.stretch[1] = Math.max(0, s.a[1] - offB);
    } else {
      const sm = s.small, bg = s.big, fs = s.torn === 0 ? 0 : 2, fo = s.torn === 0 ? 2 : 0;
      setM(fs, sm.p.x, sm.p.y, sm.p.z, sm.yaw, sm.pitch, sm.roll, -sm.piv);
      const mb = setM(1, bg.p.x, bg.p.y, bg.p.z, bg.yaw, bg.pitch, bg.roll, -bg.piv); innerTube.matrix.copy(mb);
      setM(fo, bg.p.x, bg.p.y, bg.p.z, bg.yaw, bg.pitch, bg.roll, -bg.piv + s.relax);
      s.stretch[s.torn] *= 0.0; s.stretch[1 - s.torn] = Math.abs(s.relax);
    }
  }
  const tmpA = { x: 0, y: 0, z: 0 }, tmpB = { x: 0, y: 0, z: 0 };
  function deform() {
    const s = sim, NA = CR.NA;
    for (const st of strips) {
      const d = st.d, pos = st.pos, own = st.own;
      for (let k = 0; k < st.n; k++) {
        let x = d.X0[k], r = d.R0[k]; const th = d.TH[k], nk = d.NK[k], j = d.J[k]; let w = 0, other = own;
        if (nk >= 0) {
          const nb = d.NB[k], str = Math.min(1.3, s.stretch[nk]), op = s.open[nk];
          r *= 1 - 0.46 * nb * Math.min(1, str * 1.15);
          r += nb * (str * 0.035 + s.tear[nk] * 0.02) * d.RN[k];
          const sw = d.SW[k];
          if (sw > 0) {
            let gap = RIP[nk][j] * s.tear[nk] * 0.34;
            if (op > 0) { const jg = JAG[nk * 2 + (d.DIR[k] > 0 ? 1 : 0)][j]; gap += op * (0.06 + jg * 0.13) * (sw > 0.9 ? 1 : 0.35); r += op * sw * 0.05 * d.RN2[k]; }
            x += d.DIR[k] * gap * sw;
          }
          if (op > 0) r = lerp(r, (own === 1 ? 0.37 : 0.33) + 0.03 * d.RN[k], op * nb * 0.85);
          w = d.S[k] * s.conn[nk]; other = nk === 0 ? (own === 0 ? 1 : 0) : (own === 2 ? 1 : 2);
        }
        let y = r * Math.cos(th), z = r * Math.sin(th);
        if (own !== 1) {
          const side = own === 0 ? 0 : 1, g = s.grip[side], cr = s.crush[side];
          if (cr > 0) { const rr = 1 + cr * 0.03 * d.RN2[k]; y *= rr; z *= rr; }
          if (g > 0) { const dx = (x - s.gripX[side]) / 0.6, kk = Math.exp(-dx * dx) * g; y *= 1 - 0.34 * kk; z *= 1 + 0.1 * kk; }
        }
        apply(own, x, y, z, tmpA);
        if (w > 0.0005 || w < -0.0005) { apply(other, x, y, z, tmpB); tmpA.x += (tmpB.x - tmpA.x) * w; tmpA.y += (tmpB.y - tmpA.y) * w; tmpA.z += (tmpB.z - tmpA.z) * w; }
        pos[k * 3] = tmpA.x; pos[k * 3 + 1] = tmpA.y; pos[k * 3 + 2] = tmpA.z;
      }
      st.g.attributes.position.needsUpdate = true; st.g.computeVertexNormals();
      // close the wrap-around seam in the normals
      const nr = st.g.attributes.normal.array;
      for (let i = 0; i < st.rings; i++) { const a = (i * (NA + 1)) * 3, b = (i * (NA + 1) + NA) * 3; for (let c = 0; c < 3; c++) { const v = nr[a + c] + nr[b + c]; nr[a + c] = nr[b + c] = v; } }
    }
    // and the joins between strips while they are still attached
    const join = (A, ringA, B, ringB) => { const na = A.g.attributes.normal.array, nb = B.g.attributes.normal.array; for (let j = 0; j <= NA; j++) { const a = (ringA * (NA + 1) + j) * 3, b = (ringB * (NA + 1) + j) * 3; for (let c = 0; c < 3; c++) { const v = na[a + c] + nb[b + c]; na[a + c] = nb[b + c] = v; } } };
    if (s.conn[0] > 0.98 && s.open[0] === 0) join(strips[0], strips[0].rings - 1, strips[1], 0);
    if (s.conn[1] > 0.98 && s.open[1] === 0) join(strips[1], strips[1].rings - 1, strips[2], 0);
    for (const st of strips) { const nr = st.g.attributes.normal.array; for (let i = 0; i < nr.length; i += 3) { const l = Math.hypot(nr[i], nr[i + 1], nr[i + 2]) || 1; nr[i] /= l; nr[i + 1] /= l; nr[i + 2] /= l; } st.g.attributes.normal.needsUpdate = true; }
  }


  // ---------- post: HDR scene -> bloom pyramid -> depth of field, grade, grain ----------
  const Post = { ok: false, flash: 0, ca: 0, shockR: 9, shockK: 0, radial: 0, shockC: new T.Vector2(0.5, 0.5), focus: V(0, 0.45, 0), focusT: V(0, 0.45, 0), dof: 1, bloom: 0.085, msaa: 4, heatUp: 1, adapt: 1, streak: 0.05, ao: 1, aoOn: true, slip: 0, heat: [0, 1, 2, 3, 4].map(() => new T.Vector4(0, 0, 0.1, 0)) };
  let rtScene = null, rtDown = [], rtUp = [], rtAO = null, rtAO2 = null, fsScene, fsCam, fsMesh, matDown, matUp, matComp, matAO, matAOB; const LEVELS = 6, bufSize = new T.Vector2(), invVP = new T.Matrix4();
  const FS_VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  function initPost() {
    if (!renderer.capabilities.isWebGL2 || !(renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float'))) return false;
    fsScene = new T.Scene(); fsCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    fsMesh = new T.Mesh(new T.PlaneGeometry(2, 2), null); fsMesh.frustumCulled = false; fsScene.add(fsMesh);
    const sm = (frag, uniforms) => new T.ShaderMaterial({ vertexShader: FS_VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false });
    matDown = sm(`
      uniform sampler2D tSrc; uniform vec2 texel; uniform float first; varying vec2 vUv;
      vec3 S(vec2 o){ return min(texture2D(tSrc, vUv + o * texel).rgb, vec3(48.0)); }
      void main(){
        vec3 e = S(vec2(0.0));
        vec3 col = e * 0.125 + (S(vec2(-2.0, 2.0)) + S(vec2(2.0, 2.0)) + S(vec2(-2.0, -2.0)) + S(vec2(2.0, -2.0))) * 0.03125
          + (S(vec2(0.0, 2.0)) + S(vec2(-2.0, 0.0)) + S(vec2(2.0, 0.0)) + S(vec2(0.0, -2.0))) * 0.0625
          + (S(vec2(-1.0, 1.0)) + S(vec2(1.0, 1.0)) + S(vec2(-1.0, -1.0)) + S(vec2(1.0, -1.0))) * 0.125;
        gl_FragColor = vec4(col, 1.0);
      }`, { tSrc: { value: null }, texel: { value: new T.Vector2() }, first: { value: 0 } });
    matUp = sm(`
      uniform sampler2D tSrc; uniform sampler2D tAdd; uniform vec2 texel; varying vec2 vUv;
      void main(){
        vec2 t = texel; vec3 s = texture2D(tSrc, vUv).rgb * 4.0;
        s += (texture2D(tSrc, vUv + vec2(t.x, 0.0)).rgb + texture2D(tSrc, vUv - vec2(t.x, 0.0)).rgb + texture2D(tSrc, vUv + vec2(0.0, t.y)).rgb + texture2D(tSrc, vUv - vec2(0.0, t.y)).rgb) * 2.0;
        s += texture2D(tSrc, vUv + t).rgb + texture2D(tSrc, vUv - t).rgb + texture2D(tSrc, vUv + vec2(t.x, -t.y)).rgb + texture2D(tSrc, vUv + vec2(-t.x, t.y)).rgb;
        gl_FragColor = vec4(texture2D(tAdd, vUv).rgb + s / 16.0, 1.0);
      }`, { tSrc: { value: null }, tAdd: { value: null }, texel: { value: new T.Vector2() } });
    // corners and contacts are darker than open surfaces: for every pixel, look at the depth around it and count how much of the half-sphere above the surface is blocked
    matAO = sm(`
      uniform sampler2D tDepth; uniform mat4 proj, projInv; uniform vec2 texel; uniform float radius; varying vec2 vUv;
      float viewZ(vec2 uv){ float d = texture2D(tDepth, uv).x; return -proj[3][2] / (d * 2.0 - 1.0 + proj[2][2]); }
      vec3 viewPos(vec2 uv){ float d = texture2D(tDepth, uv).x; vec4 v = projInv * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); return v.xyz / v.w; }
      float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
      void main(){
        float d0 = texture2D(tDepth, vUv).x; if (d0 >= 0.9999) { gl_FragColor = vec4(1.0, 1.0, 0.0, 1.0); return; }
        vec3 p = viewPos(vUv);
        vec3 a1 = viewPos(vUv + vec2(texel.x, 0.0)) - p, a2 = p - viewPos(vUv - vec2(texel.x, 0.0)), b1 = viewPos(vUv + vec2(0.0, texel.y)) - p, b2 = p - viewPos(vUv - vec2(0.0, texel.y));
        vec3 n = normalize(cross(abs(a1.z) < abs(a2.z) ? a1 : a2, abs(b1.z) < abs(b2.z) ? b1 : b2));
        vec3 t = normalize(cross(n, abs(n.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0))), b = cross(n, t);
        float rot = ign(gl_FragCoord.xy) * 6.2832, occ = 0.0;
        for (int i = 0; i < 12; i++) { float fi = (float(i) + 0.5) / 12.0, an = float(i) * 2.39996 + rot, rr = sqrt(fi);
          vec3 dir = t * (cos(an) * rr) + b * (sin(an) * rr) + n * sqrt(1.0 - fi * 0.92);
          vec3 sp = p + dir * radius * mix(0.18, 1.0, fi * fi);
          vec4 q = proj * vec4(sp, 1.0); vec2 suv = q.xy / q.w * 0.5 + 0.5;
          float sz = viewZ(suv), dz = sz - sp.z;
          occ += step(0.015, dz) * smoothstep(radius * 2.2, radius * 0.4, dz); }
        gl_FragColor = vec4(1.0 - occ / 12.0, clamp(-p.z / 60.0, 0.0, 1.0), 0.0, 1.0);
      }`, { tDepth: { value: null }, proj: { value: new T.Matrix4() }, projInv: { value: new T.Matrix4() }, texel: { value: new T.Vector2() }, radius: { value: 0.42 } });
    matAOB = sm(`
      uniform sampler2D tSrc; uniform vec2 texel; varying vec2 vUv;
      void main(){ vec2 c = texture2D(tSrc, vUv).xy; float s = 0.0, w = 0.0;
        for (int y = -2; y <= 1; y++) for (int x = -2; x <= 1; x++) { vec2 v = texture2D(tSrc, vUv + (vec2(float(x), float(y)) + 0.5) * texel).xy; float k = 1.0 / (0.0004 + abs(v.y - c.y) * 60.0 / (1.0 + c.y * 60.0)); k = min(k, 2500.0); s += v.x * k; w += k; }
        gl_FragColor = vec4(s / w, c.y, 0.0, 1.0); }`, { tSrc: { value: null }, texel: { value: new T.Vector2() } });
    matComp = sm(`
      uniform sampler2D tScene, tB0, tB1, tB2, tBloom, tAO; uniform float aoK, slipK;
      uniform vec2 res, shockC; uniform mat4 invVP;
      uniform float time, exposure, bloomK, flash, ca, shockR, shockK, radial, aspect, focusD, dofK, levels, grainK;
      varying vec2 vUv;
      vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
      float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      uniform vec2 tx0; uniform vec4 heat[5]; uniform float heatUp, streakK;
      float hvn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
      vec3 T4(sampler2D s, vec2 uv, vec2 t){ return (texture2D(s, uv + t).rgb + texture2D(s, uv - t).rgb + texture2D(s, uv + vec2(t.x, -t.y)).rgb + texture2D(s, uv + vec2(-t.x, t.y)).rgb) * 0.25; }
      void main(){
        vec2 uv = vUv;
        // the joke slip marks itself in the alpha channel: it is always in focus, and the air does not wobble in front of it
        float slip = step(32.0, texture2D(tScene, vUv).a);
        // hot air bends light: the picture wobbles in a column over every flame
        float hz = 0.0;
        for (int i = 0; i < 5; i++) { vec4 h = heat[i]; if (h.w > 0.001) { vec2 q = uv - h.xy; q.x *= aspect;
          float col = exp(-q.x * q.x / (h.z * h.z)) * smoothstep(-0.3 * h.z, 0.7 * h.z, q.y) * exp(-max(q.y, 0.0) / (h.z * 5.0));
          hz += h.w * (heatUp > 0.5 ? col : exp(-dot(q, q) / (h.z * h.z * 2.5))); } }
        if (hz > 0.003 && slip < 0.5) { vec2 hp = uv * vec2(aspect, 1.0) * 52.0 + vec2(0.0, -time * 3.4); uv += (vec2(hvn(hp), hvn(hp + 19.7)) - 0.5) * min(hz, 2.0) * 0.0075; }
        // the bang's pressure wave bends the picture as it passes
        vec2 d = uv - shockC; d.x *= aspect; float r = length(d);
        float ring = exp(-pow((r - shockR) / 0.07, 2.0));
        uv += (d / max(r, 1e-4)) * ring * shockK * vec2(1.0 / aspect, 1.0);
        // how far is the table under this pixel? that sets the blur
        vec4 p0 = invVP * vec4(uv * 2.0 - 1.0, -1.0, 1.0), p1 = invVP * vec4(uv * 2.0 - 1.0, 1.0, 1.0);
        vec3 ro = p0.xyz / p0.w, rd = normalize(p1.xyz / p1.w - ro);
        float t = rd.y < -0.0005 ? min((0.25 - ro.y) / rd.y, 70.0) : 70.0;
        float off = t - focusD;
        float coc = off > 0.0 ? smoothstep(0.12, 1.0, off / (focusD * 1.05)) : smoothstep(0.2, 0.9, -off / (focusD * 0.55));
        coc = clamp(max(coc * dofK, slipK * 0.62), 0.0, 1.0) * (1.0 - step(32.0, texture2D(tScene, uv).a));
        vec3 sharp = texture2D(tScene, uv).rgb;
        if (ca > 0.0005) { vec2 o = (uv - 0.5) * ca; sharp.r = texture2D(tScene, uv + o).r; sharp.b = texture2D(tScene, uv - o).b; }
        if (radial > 0.0005) { vec2 dir = (uv - shockC) * radial; sharp = (sharp + texture2D(tScene, uv - dir * 0.33).rgb + texture2D(tScene, uv - dir * 0.66).rgb + texture2D(tScene, uv - dir).rgb) * 0.25; }
        vec3 b0 = T4(tB0, uv, tx0), b1 = T4(tB1, uv, tx0 * 2.0), b2 = T4(tB2, uv, tx0 * 4.0);
        float c3 = coc * 3.0;
        vec3 col = c3 < 1.0 ? mix(sharp, b0, c3) : c3 < 2.0 ? mix(b0, b1, c3 - 1.0) : mix(b1, b2, c3 - 2.0);
        if (aoK > 0.001) { float ao = texture2D(tAO, uv).r; ao = mix(1.0, ao * ao, aoK * (1.0 - smoothstep(1.4, 4.0, max(col.r, max(col.g, col.b))))); col *= mix(vec3(0.72, 0.42, 0.3), vec3(1.0), ao) * ao; }
        vec3 bloom = texture2D(tBloom, uv).rgb / levels;
        col = mix(col, bloom, bloomK) + bloom * bloomK * 0.6;
        // the lens: anything very bright smears sideways into a thin line
        if (streakK > 0.002) { vec3 st = vec3(0.0); for (int i = -12; i <= 12; i++) { float fi = float(i); st += max(texture2D(tB1, uv + vec2(fi * 0.008, 0.0)).rgb - 1.3, 0.0) * exp(-fi * fi / 40.0); }
          col += st * (1.0 / 11.2) * vec3(0.62, 0.78, 1.0) * streakK; }
        col *= exposure * (1.0 + flash);
        vec2 q = vUv - 0.5; float v = smoothstep(0.92, 0.2, length(q * vec2(1.05, 1.15)));
        col *= mix(0.22, 1.0, v);
        col = aces(col);
        col = mix(col, col * col * (3.0 - 2.0 * col), 0.22);
        col = pow(col, vec3(1.0 / 2.2));
        col *= vec3(1.02, 1.0, 0.965);
        col += (hash(vUv * res + fract(time) * 91.7) - 0.5) * grainK;
        gl_FragColor = vec4(col, 1.0);
      }`, { tScene: { value: null }, tB0: { value: null }, tB1: { value: null }, tB2: { value: null }, tBloom: { value: null }, res: { value: new T.Vector2() }, shockC: { value: Post.shockC }, invVP: { value: invVP },
      time: { value: 0 }, exposure: { value: 1 }, bloomK: { value: 0.08 }, flash: { value: 0 }, ca: { value: 0 }, shockR: { value: 9 }, shockK: { value: 0 }, radial: { value: 0 }, aspect: { value: 1 }, focusD: { value: 10 }, dofK: { value: 1 }, levels: { value: LEVELS }, grainK: { value: 0.035 }, tx0: { value: new T.Vector2() }, heat: { value: Post.heat }, heatUp: { value: 1 }, streakK: { value: 0 }, tAO: { value: null }, aoK: { value: 0 }, slipK: { value: 0 } });
    Post.ok = true; return true;
  }
  function sizePost() {
    if (!Post.ok) return; renderer.getDrawingBufferSize(bufSize); const w = Math.max(8, bufSize.x), h = Math.max(8, bufSize.y);
    // Depth of field needs the first three levels. Reserve the wider glow for faster GPUs.
    const levels = qLevel >= 3 ? 3 : qLevel >= 2 ? 4 : LEVELS;
    if (rtScene && rtScene.width === w && rtScene.height === h && rtScene.samples === Post.msaa && rtDown.length === levels) return;
    if (rtScene) { Post.aoChecked = false; rtScene.dispose(); if (rtScene.depthTexture) rtScene.depthTexture.dispose(); rtDown.forEach(r => r.dispose()); rtUp.forEach(r => r.dispose()); rtAO.dispose(); rtAO2.dispose(); }
    rtScene = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, samples: Post.msaa, depthBuffer: true });
    if (Post.aoOn && qLevel < 2) { rtScene.depthTexture = new T.DepthTexture(w, h); rtScene.depthTexture.type = T.UnsignedIntType; rtScene.depthTexture.minFilter = rtScene.depthTexture.magFilter = T.NearestFilter; }
    { const o = { depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter }; rtAO = new T.WebGLRenderTarget(Math.max(4, w >> 1), Math.max(4, h >> 1), o); rtAO2 = new T.WebGLRenderTarget(Math.max(4, w >> 1), Math.max(4, h >> 1), o); }
    rtDown = []; rtUp = []; let cw = w, ch = h;
    for (let i = 0; i < levels; i++) { cw = Math.max(2, cw >> 1); ch = Math.max(2, ch >> 1); const o = { type: T.HalfFloatType, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter };
      rtDown.push(new T.WebGLRenderTarget(cw, ch, o)); if (i < levels - 1) rtUp.push(new T.WebGLRenderTarget(cw, ch, o)); }
    matComp.uniforms.levels.value = levels;
  }
  function fsPass(mat, target) { fsMesh.material = mat; renderer.setRenderTarget(target); renderer.render(fsScene, fsCam); }
  function renderPost() {
    sizePost();
    renderRefl();
    renderer.setRenderTarget(rtScene); renderer.render(scene, camera);
    let src = rtScene;
    for (let i = 0; i < rtDown.length; i++) { matDown.uniforms.tSrc.value = src.texture; matDown.uniforms.texel.value.set(1 / src.width, 1 / src.height); fsPass(matDown, rtDown[i]); src = rtDown[i]; }
    let prev = src;
    for (let i = rtUp.length - 1; i >= 0; i--) { matUp.uniforms.tSrc.value = prev.texture; matUp.uniforms.tAdd.value = rtDown[i].texture; matUp.uniforms.texel.value.set(1 / prev.width, 1 / prev.height); fsPass(matUp, rtUp[i]); prev = rtUp[i]; }
    const aoGo = Post.aoOn && rtScene.depthTexture && Post.ao > 0.01 && qLevel < 2;
    if (aoGo) { const a = matAO.uniforms; a.tDepth.value = rtScene.depthTexture; a.proj.value.copy(camera.projectionMatrix); a.projInv.value.copy(camera.projectionMatrixInverse); a.texel.value.set(1 / rtAO.width, 1 / rtAO.height); fsPass(matAO, rtAO);
      matAOB.uniforms.tSrc.value = rtAO.texture; matAOB.uniforms.texel.value.set(1 / rtAO.width, 1 / rtAO.height); fsPass(matAOB, rtAO2); }
    const u = matComp.uniforms; u.tAO.value = rtAO2.texture; u.aoK.value = aoGo ? Post.ao : 0; u.slipK.value = Post.slip; u.tScene.value = rtScene.texture; u.tB0.value = rtDown[0].texture; u.tB1.value = rtDown[1].texture; u.tB2.value = rtDown[2].texture; u.tBloom.value = rtUp[0].texture;
    u.tx0.value.set(1 / rtDown[0].width, 1 / rtDown[0].height); u.res.value.set(rtScene.width, rtScene.height); u.aspect.value = rtScene.width / rtScene.height; u.time.value = realT; u.exposure.value = exposure * dimK * Post.adapt; u.bloomK.value = Post.bloom;
    u.heatUp.value = Post.heatUp; u.streakK.value = qLevel < 2 ? Post.streak : 0; u.flash.value = Post.flash; u.ca.value = Post.ca; u.shockR.value = Post.shockR; u.shockK.value = Post.shockK; u.radial.value = Post.radial; u.dofK.value = Post.dof * (portrait ? 0.45 : 1);
    invVP.copy(camera.matrixWorld).multiply(camera.projectionMatrixInverse); u.focusD.value = camera.position.distanceTo(Post.focus);
    fsPass(matComp, null);
    // once, after the first frame: if this GPU cannot give us the depth the occlusion pass reads, do without it rather than draw nothing
    if (rtScene.depthTexture && !Post.aoChecked) { Post.aoChecked = true; try { const gl = renderer.getContext(), fb = renderer.properties.get(rtScene).__webglFramebuffer; let bad = gl.getError() !== gl.NO_ERROR;
        if (fb) { gl.bindFramebuffer(gl.FRAMEBUFFER, fb); bad = bad || gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE; gl.bindFramebuffer(gl.FRAMEBUFFER, null); renderer.resetState(); }
        if (bad) { Post.aoOn = false; rtScene.depthTexture.dispose(); rtScene.dispose(); rtDown.forEach(r => r.dispose()); rtUp.forEach(r => r.dispose()); rtAO.dispose(); rtAO2.dispose(); rtScene = null; } } catch (e) {} }
  }

  // ---------- the table is varnished: it shows the room upside down ----------
  // the scene is drawn a second time, at half size, from where the camera would be if it were under the table looking up
  const Refl = { on: true, rt: null, cam: null, primed: false, tex: { value: null }, m: { value: new T.Matrix4() }, k: { value: 0 }, hide: [] };
  const rfA = V(0, 0, 0), rfB = V(0, 0, 0), rfBias = new T.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  function renderRefl() {
    if (!Refl.on || portrait || qLevel > 1) { Refl.k.value = 0; return; }
    renderer.getDrawingBufferSize(bufSize); const w = Math.max(8, bufSize.x >> 1), h = Math.max(8, bufSize.y >> 1);
    if (!Refl.rt || Refl.rt.width !== w || Refl.rt.height !== h) { if (Refl.rt) Refl.rt.dispose(); Refl.rt = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, depthBuffer: true, minFilter: T.LinearFilter, magFilter: T.LinearFilter }); Refl.tex.value = Refl.rt.texture; }
    const vc = Refl.cam || (Refl.cam = new T.PerspectiveCamera());
    vc.projectionMatrix.copy(camera.projectionMatrix); vc.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    camera.getWorldDirection(rfA); rfA.add(camera.position); rfA.y = -rfA.y; rfB.set(0, 1, 0).applyQuaternion(camera.quaternion); rfB.y = -rfB.y;
    vc.position.set(camera.position.x, -camera.position.y, camera.position.z); vc.up.copy(rfB); vc.lookAt(rfA); vc.updateMatrixWorld(true);
    Refl.m.value.copy(rfBias).multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse);
    const au = renderer.shadowMap.autoUpdate; if (Refl.primed) renderer.shadowMap.autoUpdate = false;
    for (const o of Refl.hide) { o.userData.rv = o.visible; o.visible = false; }
    renderer.setRenderTarget(Refl.rt); renderer.render(scene, vc);
    for (const o of Refl.hide) o.visible = o.userData.rv;
    renderer.shadowMap.autoUpdate = au; Refl.primed = true; Refl.k.value = 1;
  }
  function reflective(mat, strength) {
    mat.onBeforeCompile = (sh) => { sh.uniforms.tRefl = Refl.tex; sh.uniforms.uReflM = Refl.m; sh.uniforms.uReflK = Refl.k;
      sh.vertexShader = 'varying vec4 vRefl; uniform mat4 uReflM;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  vRefl = uReflM * modelMatrix * vec4(transformed, 1.0);');
      sh.fragmentShader = 'varying vec4 vRefl; uniform sampler2D tRefl; uniform float uReflK;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', `
        if (uReflK > 0.0) { vec2 ruv = vRefl.xy / vRefl.w; float rgh = roughnessFactor;
          float fres = 0.04 + 0.96 * pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 5.0);
          // the grain breaks the picture up, and a rough patch smears it down the table
          ruv += (rgh - 0.6) * vec2(0.004, 0.014); vec2 px = vec2(0.003, 0.008) * (0.5 + rgh * 1.8);
          vec3 rf = texture2D(tRefl, ruv).rgb * 0.26 + (texture2D(tRefl, ruv + vec2(px.x, 0.0)).rgb + texture2D(tRefl, ruv - vec2(px.x, 0.0)).rgb) * 0.09
            + (texture2D(tRefl, ruv + vec2(0.0, px.y)).rgb + texture2D(tRefl, ruv - vec2(0.0, px.y)).rgb) * 0.14 + (texture2D(tRefl, ruv + vec2(0.0, px.y * 2.3)).rgb + texture2D(tRefl, ruv - vec2(0.0, px.y * 2.3)).rgb) * 0.14;
          outgoingLight += min(rf, vec3(10.0)) * (fres * 1.9 + 0.035) * (1.0 - rgh * 0.7) * uReflK * ${strength.toFixed(2)}; }
        #include <opaque_fragment>`); };
  }

  // ---------- the set: table, cloth, candles, dinner things, garland ----------
  const props = [], candles = [], flames = []; let keySpot, keySpot2, nearFill, bokeh, fill, hemi, flashLight, flashI = 0, runner, table, garland, motes, tableSnow = null, tableSnowOn = true, tableSnowPh = [], fairy = [];
  const isSprout = (obj) => (!!P.loose && P.loose.includes(obj)) || spilledSprouts.includes(obj);
  let discovered = new Set(), sproutGoals = 0, bowlGoals = 0, hollySwirls = [], activeVortex = null, wishMode = false, bellSeq = [], barrelTaps = 0, barrelTapT = 0, bowlTaps = 0, bowlTapT = 0, bowlSpilled = false, spilledSprouts = [], hollyTaps = 0, hollyTapT = 0, winePoured = false, wineFill = 0, winePourT = 0, wineSips = 0, wineFill2 = 0, wineSips2 = 0, bottleDrag = null, pourTarget = null, pourCool = 0, fairyWaveT = 0, partyLightsForever = false, sling = null, pudBites = 0, pudStyle = 0, coinCount = 0, pudHasCoin = Math.random() < 0.42, cakesSinceCoin = 0, pudCoinShown = false, bellSolved = false, lastBellHint = 0;
  const P = {};
  const silver = () => new T.MeshStandardMaterial({ color: 0xf0efe9, metalness: 1, roughness: 0.16, envMapIntensity: 1.5 });
  function flat(shape, depth) { const g = new T.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.016, bevelSize: 0.014, bevelSegments: 3, curveSegments: 14 }); g.rotateX(-Math.PI / 2); return g; }
  function addProp(mesh, kind, mass) { mesh.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); scene.add(mesh); const p = { mesh, kind, mass, y: 0, vy: 0, tilt: 0, tv: 0, delay: -1, base: V(0, 0, 0), ry: 0, axis: Math.random() * 6.28, lastSign: 1, rx: 0, rz: 0, roll: false, spin: 0, sv: 0, rollA: 0 }; props.push(p); return p; }

  function woodTex() {
    const S = 1024, mk = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c; }, cc = mk(), cr = mk(), c = cc.getContext('2d'), r = cr.getContext('2d'), rnd = seeded(11);
    r.fillStyle = 'rgb(0,78,0)'; r.fillRect(0, 0, S, S);
    const boards = ['#3a1a0d', '#32150a', '#3f1e0f'];
    for (let b = 0; b < 3; b++) {
      const y0 = Math.round(b * S / 3), bh = Math.round(S / 3); c.fillStyle = boards[b]; c.fillRect(0, y0, S, bh);
      const g = c.createLinearGradient(0, y0, 0, y0 + bh); g.addColorStop(0, 'rgba(90,40,14,.25)'); g.addColorStop(0.5, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(10,3,0,.3)'); c.fillStyle = g; c.fillRect(0, y0, S, bh);
      for (let i = 0; i < 420; i++) { const y = y0 + rnd() * bh, a = 0.03 + rnd() * 0.11, light = rnd() < 0.42; c.strokeStyle = light ? 'rgba(190,110,50,' + a + ')' : 'rgba(14,5,1,' + (a * 1.4) + ')'; c.lineWidth = 0.5 + rnd() * rnd() * 3.5;
        const ph = rnd() * 6.28, am = rnd() * 7, fq = 0.003 + rnd() * 0.006; c.beginPath(); for (let x = -8; x <= S + 8; x += 24) { const yy = y + Math.sin(x * fq + ph) * am; x < 0 ? c.moveTo(x, yy) : c.lineTo(x, yy); } c.stroke();
        if (i % 3 === 0) { r.strokeStyle = 'rgb(0,' + Math.round(60 + rnd() * 70) + ',0)'; r.globalAlpha = 0.35; r.lineWidth = 1 + rnd() * 4; r.beginPath(); r.moveTo(0, y); r.lineTo(S, y + Math.sin(ph) * am); r.stroke(); r.globalAlpha = 1; } }
      for (let k = 0; k < 3; k++) { const cx = rnd() * S, cy = y0 + bh * (0.25 + rnd() * 0.5); for (let q = 1; q < 9; q++) { c.strokeStyle = 'rgba(15,5,1,' + (0.05 + rnd() * 0.05) + ')'; c.lineWidth = 1 + rnd() * 2; c.beginPath(); c.ellipse(cx, cy, 60 * q + rnd() * 20, 5 * q + rnd() * 3, 0, 0, 6.3); c.stroke(); } }
      for (let i = 0; i < 2600; i++) { c.fillStyle = 'rgba(10,3,0,' + (0.08 + rnd() * 0.14) + ')'; c.fillRect(rnd() * S, y0 + rnd() * bh, 2 + rnd() * 7, 1); }
      c.fillStyle = 'rgba(6,2,0,.85)'; c.fillRect(0, y0, S, 2); c.fillStyle = 'rgba(140,80,40,.12)'; c.fillRect(0, y0 + 2, S, 1); r.fillStyle = 'rgb(0,170,0)'; r.fillRect(0, y0, S, 3);
    }
    const map = canvasTex(cc, true), rough = canvasTex(cr, false); for (const t of [map, rough]) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(3.4, 5); t.anisotropy = 8; }
    return { map, rough };
  }
  function damaskTex() {
    const Wd = 1024, Hd = 512, cv = document.createElement('canvas'); cv.width = Wd; cv.height = Hd; const c = cv.getContext('2d'), rnd = seeded(19);
    const bv = document.createElement('canvas'); bv.width = Wd; bv.height = Hd; const b = bv.getContext('2d'); b.fillStyle = '#808080'; b.fillRect(0, 0, Wd, Hd);
    c.fillStyle = '#4a0c16'; c.fillRect(0, 0, Wd, Hd);
    // tone-on-tone figure: eight-point stars and sprigs on a diamond grid
    const motif = (x, y, s, k) => { c.save(); c.translate(x, y); b.save(); b.translate(x, y);
      for (const q of [c, b]) { q.fillStyle = q === c ? 'rgba(122,26,40,' + (k ? 0.9 : 0.75) + ')' : '#b8b8b8'; q.beginPath(); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, rr = i % 2 ? s * 0.42 : s; q.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } q.fill();
        q.fillStyle = q === c ? '#4a0c16' : '#808080'; q.beginPath(); q.arc(0, 0, s * 0.2, 0, 7); q.fill();
        q.strokeStyle = q === c ? 'rgba(122,26,40,.8)' : '#aaaaaa'; q.lineWidth = 3; for (let i = 0; i < 4; i++) { q.save(); q.rotate(i * Math.PI / 2 + Math.PI / 4); q.beginPath(); q.moveTo(s * 1.15, 0); q.quadraticCurveTo(s * 1.6, s * 0.35, s * 2.0, 0); q.quadraticCurveTo(s * 1.6, -s * 0.35, s * 1.15, 0); q.stroke(); q.restore(); } }
      c.restore(); b.restore(); };
    for (let iy = 0; iy < 5; iy++) for (let ix = 0; ix < 9; ix++) motif(ix * 128 + (iy % 2 ? 64 : 0), 96 + iy * 80, 22, (ix + iy) % 2);
    // weave
    for (let i = 0; i < 5200; i++) { const x = rnd() * Wd, y = rnd() * Hd, h = rnd() < 0.5; c.fillStyle = rnd() < 0.5 ? 'rgba(255,170,150,.045)' : 'rgba(0,0,0,.09)'; c.fillRect(x, y, h ? 10 + rnd() * 26 : 1, h ? 1 : 8 + rnd() * 20); b.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,.12)' : 'rgba(0,0,0,.12)'; b.fillRect(x, y, h ? 12 : 1, h ? 1 : 12); }
    // gold embroidered borders
    for (const [y0, dir] of [[18, 1], [Hd - 18, -1]]) { for (const q of [c, b]) { q.fillStyle = q === c ? '#d6ab52' : '#e8e8e8'; q.fillRect(0, y0 - 3, Wd, 6); q.fillRect(0, y0 + dir * 26 - 1, Wd, 3);
        q.strokeStyle = q === c ? '#e9c877' : '#dddddd'; q.lineWidth = 2.5; q.beginPath(); for (let x = 0; x <= Wd; x += 16) { const yy = y0 + dir * (8 + ((x / 16) % 2 ? 12 : 0)); x ? q.lineTo(x, yy) : q.moveTo(x, yy); } q.stroke(); }
      c.fillStyle = 'rgba(60,30,0,.35)'; for (let x = 0; x < Wd; x += 4) c.fillRect(x, y0 - 3, 1, 6); }
    const map = canvasTex(cv, true), bump = canvasTex(bv, false); for (const t of [map, bump]) { t.wrapS = T.RepeatWrapping; t.repeat.set(9, 1); t.anisotropy = 8; }
    return { map, bump };
  }

  // a sprout is leaves wrapped over leaves: draw their edges and veins, once as colour and once as height
  function sproutTex() {
    const Wd = 256, Hd = 128, cv = document.createElement('canvas'), bv = document.createElement('canvas'); cv.width = bv.width = Wd; cv.height = bv.height = Hd;
    const c = cv.getContext('2d'), b = bv.getContext('2d'), rnd = seeded(31);
    const g = c.createLinearGradient(0, 0, 0, Hd); g.addColorStop(0, '#f4ffd8'); g.addColorStop(0.55, '#ffffff'); g.addColorStop(1, '#fff6c0'); c.fillStyle = g; c.fillRect(0, 0, Wd, Hd); b.fillStyle = '#808080'; b.fillRect(0, 0, Wd, Hd);
    for (let L = 0; L < 6; L++) { const y0 = 14 + L * 19 + rnd() * 6, A = 9 + rnd() * 8, fq = (1 + (L % 3)) * 6.2832 / Wd, ph = rnd() * 6.28;
      const path = (q, dy) => { q.beginPath(); for (let x = 0; x <= Wd; x += 4) { const y = y0 + dy + A * Math.sin(x * fq + ph) + 2 * Math.sin(x * fq * 3 + ph * 2); x ? q.lineTo(x, y) : q.moveTo(x, y); } };
      path(c, 0); c.strokeStyle = 'rgba(46,70,8,.55)'; c.lineWidth = 2.2; c.stroke(); path(c, -2.4); c.strokeStyle = 'rgba(255,255,225,.5)'; c.lineWidth = 1.4; c.stroke();
      c.globalAlpha = 0.16; path(c, 5); c.strokeStyle = '#2e4608'; c.lineWidth = 9; c.stroke(); c.globalAlpha = 1;
      path(b, 0); b.strokeStyle = '#303030'; b.lineWidth = 2.5; b.stroke(); path(b, -3); b.strokeStyle = '#c8c8c8'; b.lineWidth = 3; b.stroke();
      for (let x = rnd() * 16; x < Wd; x += 13 + rnd() * 9) { const yy = y0 + A * Math.sin(x * fq + ph), len = 12 + rnd() * 9, lean = (rnd() - 0.5) * 9;
        for (const q of [c, b]) { q.beginPath(); q.moveTo(x, yy + 2); q.quadraticCurveTo(x + lean * 0.3, yy + len * 0.5, x + lean, yy + len); q.strokeStyle = q === c ? 'rgba(255,255,215,.42)' : '#a8a8a8'; q.lineWidth = 1; q.stroke(); } } }
    const map = canvasTex(cv, true), bump = canvasTex(bv, false); for (const t of [map, bump]) t.wrapS = T.RepeatWrapping; return { map, bump };
  }
  // the pudding: dark crumb packed with fruit
  function pudTex() {
    const Wd = 512, Hd = 256, cv = document.createElement('canvas'), bv = document.createElement('canvas'); cv.width = bv.width = Wd; cv.height = bv.height = Hd;
    const c = cv.getContext('2d'), b = bv.getContext('2d'), rnd = seeded(12);
    c.fillStyle = '#34170c'; c.fillRect(0, 0, Wd, Hd); b.fillStyle = '#707070'; b.fillRect(0, 0, Wd, Hd);
    for (let i = 0; i < 2600; i++) { const x = rnd() * Wd, y = rnd() * Hd, r = 0.6 + rnd() * 1.6, l = rnd(); c.fillStyle = l < 0.5 ? 'rgba(18,7,3,.55)' : 'rgba(96,52,24,.4)'; c.fillRect(x, y, r, r); b.fillStyle = l < 0.5 ? 'rgba(40,40,40,.5)' : 'rgba(180,180,180,.45)'; b.fillRect(x, y, r, r); }
    const fruit = [['#120604', 150], ['#22090a', 60], ['#5a1012', 22], ['#8a4c14', 26], ['#6e5a2a', 18]];
    for (const [colr, n] of fruit) for (let i = 0; i < n; i++) { const x = rnd() * Wd, y = rnd() * Hd, rx = 3.5 + rnd() * 5, ry = rx * (0.55 + rnd() * 0.4), an = rnd() * 3.14;
      for (const dx of [0, Wd, -Wd]) { c.save(); c.translate(x + dx, y); c.rotate(an); c.fillStyle = colr; c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, 7); c.fill(); c.fillStyle = 'rgba(255,220,190,.16)'; c.beginPath(); c.ellipse(-rx * 0.3, -ry * 0.3, rx * 0.3, ry * 0.22, 0, 0, 7); c.fill(); c.restore();
        b.save(); b.translate(x + dx, y); b.rotate(an); const gr = b.createRadialGradient(0, 0, 0, 0, 0, rx); gr.addColorStop(0, 'rgba(235,235,235,.95)'); gr.addColorStop(1, 'rgba(110,110,110,0)'); b.fillStyle = gr; b.beginPath(); b.ellipse(0, 0, rx, ry, 0, 0, 7); b.fill(); b.restore(); } }
    const map = canvasTex(cv, true), bump = canvasTex(bv, false); for (const t of [map, bump]) { t.wrapS = T.RepeatWrapping; t.anisotropy = 8; } return { map, bump };
  }
  // icing put on with a knife: soft swells, and the ridges the knife left
  function icingTex() {
    const N = 256, bv = document.createElement('canvas'); bv.width = bv.height = N; const b = bv.getContext('2d'), rnd = seeded(5);
    b.fillStyle = '#808080'; b.fillRect(0, 0, N, N);
    for (let i = 0; i < 70; i++) { const x = rnd() * N, y = rnd() * N, r = 14 + rnd() * 30, up = rnd() < 0.5;
      for (const dx of [0, N, -N]) { const g = b.createRadialGradient(x + dx, y, 0, x + dx, y, r); g.addColorStop(0, up ? 'rgba(255,255,255,.22)' : 'rgba(0,0,0,.2)'); g.addColorStop(1, 'rgba(128,128,128,0)'); b.fillStyle = g; b.fillRect(x + dx - r, y - r, r * 2, r * 2); } }
    b.globalAlpha = 0.13; for (let i = 0; i < 46; i++) { const y = rnd() * N, w = 1 + rnd() * 2.5; b.strokeStyle = rnd() < 0.5 ? '#ffffff' : '#000000'; b.lineWidth = w; b.beginPath(); for (let x = 0; x <= N; x += 8) { const yy = y + 5 * Math.sin(x * 0.049 + i); x ? b.lineTo(x, yy) : b.moveTo(x, yy); } b.stroke(); } b.globalAlpha = 1;
    const t = canvasTex(bv, false); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(3, 1); return t;
  }
  // flames are shader quads. kind 0: a candle's steady teardrop. 1: brandy, blue and licking. 2: paper on fire
  const flameGeo = new T.PlaneGeometry(1, 1); flameGeo.translate(0, 0.5, 0);
  const GLSL_NOISE = `
    float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
    float fbm(vec2 p){ return vn(p) * 0.57 + vn(p * 2.03 + 7.1) * 0.29 + vn(p * 4.1 + 3.3) * 0.14; }`;
  const FLAME_FRAG = `
    uniform float time, lean, power, kind, seed, pm; uniform vec3 tint; varying vec2 vUv;` + GLSL_NOISE + `
    void main(){
      float y = vUv.y, x = (vUv.x - 0.5) * 2.0, a; vec3 col;
      if (kind < 0.5) {
        x -= lean * y * y * 1.1;
        x += (vn(vec2(time * 1.7 + seed, y * 1.3 - time * 1.1)) - 0.5) * 0.36 * y * y;
        float w = 1.02 * pow(y, 0.42) * pow(1.0 - y, 0.82) * (1.0 + 0.05 * sin(time * 13.0 + seed));
        float d = abs(x) / max(w, 0.001);
        float body = smoothstep(1.0, 0.3, d), core = smoothstep(0.85, 0.0, d);
        float up = smoothstep(0.06, 0.4, y);
        // over the wick there is a cone of vapour that has not caught yet, so the flame is dim there
        float dark = smoothstep(0.6, 0.0, d) * smoothstep(0.36, 0.05, y);
        vec3 hot = mix(vec3(1.0, 0.4, 0.05), vec3(1.0, 0.76, 0.33), core);
        hot = mix(hot, vec3(1.0, 0.95, 0.82), core * core * up);
        hot *= (0.22 + 0.78 * up) * (1.0 - 0.62 * dark);
        hot = mix(hot, hot * vec3(1.0, 0.55, 0.26), smoothstep(0.62, 1.0, y));
        float cup = smoothstep(0.26, 0.02, y) * smoothstep(0.2, 0.95, d);
        col = mix(hot, vec3(0.07, 0.2, 0.75), cup);
        a = body;
      } else {
        float t = time * (kind > 1.5 ? 2.5 : 1.45);
        float n1 = fbm(vec2(x * 1.4 + seed, y * 1.8 - t)), n2 = fbm(vec2(x * 3.1 - seed, y * 3.6 - t * 1.7));
        x += (n1 - 0.5) * 0.95 * y - lean * y * y;
        float w = mix(0.8, 0.07, pow(y, 0.8));
        float m = smoothstep(1.0, 0.15, abs(x) / w) * smoothstep(0.0, 0.07, y);
        float f = clamp((m * (0.38 + n2 * 1.25) - y * (0.3 + 0.95 * n1) - (1.0 - n2) * 0.3 * y) * 1.6, 0.0, 1.0);
        if (kind > 1.5) {
          col = mix(vec3(0.8, 0.09, 0.01), vec3(1.0, 0.4, 0.05), smoothstep(0.0, 0.35, f));
          col = mix(col, vec3(1.0, 0.72, 0.22), smoothstep(0.35, 0.8, f)); col = mix(col, vec3(1.0, 0.92, 0.7), smoothstep(0.86, 1.0, f));
        } else {
          col = mix(vec3(0.01, 0.04, 0.6), vec3(0.07, 0.24, 1.0), smoothstep(0.1, 0.8, f)) * (0.35 + 0.65 * f);
          col = mix(col, vec3(0.9, 0.42, 0.1), smoothstep(0.7, 1.0, y + n1 * 0.25) * smoothstep(0.1, 0.4, f) * 0.35);
        }
        a = smoothstep(0.0, kind > 1.5 ? 0.55 : 0.8, f);
      }
      gl_FragColor = pm > 0.5 ? vec4(col * tint * a * a * power, a * 0.8) : vec4(col * tint * a * power, a);
    }`;
  function makeFlame(w, h, power, tint, kind) {
    const m = new T.Mesh(flameGeo, new T.ShaderMaterial({ uniforms: { time: { value: Math.random() * 20 }, lean: { value: 0 }, power: { value: power }, kind: { value: kind || 0 }, pm: { value: kind === 2 ? 1 : 0 }, seed: { value: Math.random() * 40 }, tint: { value: new T.Color(tint[0], tint[1], tint[2]) } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: FLAME_FRAG, blending: kind === 2 ? T.NormalBlending : T.AdditiveBlending, premultipliedAlpha: kind === 2, depthWrite: false, transparent: true, side: T.DoubleSide }));
    m.scale.set(w, h, 1); m.frustumCulled = false; if (kind === 2) m.renderOrder = 3; scene.add(m); return m;
  }
  function hollyLeafGeo() {
    const s = new T.Shape(), up = [[-0.5, 0.02], [-0.36, 0.17], [-0.26, 0.08], [-0.1, 0.24], [0.02, 0.1], [0.18, 0.22], [0.28, 0.08], [0.42, 0.13], [0.56, 0]];
    s.moveTo(up[0][0], up[0][1]); for (let i = 1; i < up.length; i++) { const [x, y] = up[i], [px, py] = up[i - 1]; s.quadraticCurveTo((x + px) / 2, (i % 2 ? Math.max(y, py) * 0.55 : Math.min(y, py) * 0.6), x, y); }
    for (let i = up.length - 2; i >= 0; i--) { const [x, y] = up[i], [px, py] = up[i + 1]; s.quadraticCurveTo((x + px) / 2, -((i % 2 ? Math.min(y, py) * 0.6 : Math.max(y, py) * 0.55)), x, -y); }
    const g = new T.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 1, curveSegments: 5 }); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, p.getY(i) + 0.07 * Math.sin(x * 3.2 + 1.2) + 0.25 * z * z + 0.03); } g.computeVertexNormals(); return g;
  }
  function buildSprig(leafG, leafM, berM, sc) {
    const g = new T.Group();
    [[0, 0.1], [2.2, -0.05], [-2.0, 0.0]].forEach(([a, y], i) => { const l = new T.Mesh(leafG, leafM); l.rotation.y = a; l.position.set(Math.cos(a) * 0.42, y * 0.3 + 0.01, -Math.sin(a) * 0.42); l.scale.setScalar(0.95 + i * 0.08); g.add(l); });
    [[0.06, 0.09, 0.05], [-0.07, 0.08, 0.02], [0.0, 0.1, -0.09]].forEach(p => { const b = new T.Mesh(new T.SphereGeometry(0.085, 14, 10), berM); b.position.set(...p); g.add(b); });
    g.scale.setScalar(sc); return g;
  }
  function buildProps() {
    // cutlery, modelled along x and centred
    const kn = new T.Shape(); kn.moveTo(-1.6, -0.085); kn.lineTo(-0.38, -0.1); kn.quadraticCurveTo(-0.32, -0.14, -0.2, -0.135); kn.lineTo(1.2, -0.13); kn.quadraticCurveTo(1.66, -0.1, 1.66, 0.03); kn.quadraticCurveTo(1.3, 0.135, 0.9, 0.13); kn.lineTo(-0.3, 0.11); kn.lineTo(-0.38, 0.09); kn.lineTo(-1.6, 0.085); kn.quadraticCurveTo(-1.7, 0, -1.6, -0.085);
    P.knife = addProp(new T.Mesh(flat(kn, 0.04), silver()), 'metal', 1);
    const fk = new T.Shape(); fk.moveTo(-1.6, -0.08); fk.lineTo(0.45, -0.05); fk.quadraticCurveTo(0.8, -0.055, 0.92, -0.19); fk.lineTo(1.6, -0.19);
    for (let i = 0; i < 4; i++) { const z0 = -0.19 + i * 0.1, z1 = z0 + 0.075; if (i > 0) { fk.lineTo(1.05, z0 - 0.025); fk.lineTo(1.05, z0); fk.lineTo(1.6, z0); } fk.lineTo(1.64, (z0 + z1) / 2); fk.lineTo(1.6, z1); }
    fk.lineTo(0.92, 0.185); fk.quadraticCurveTo(0.8, 0.055, 0.45, 0.05); fk.lineTo(-1.6, 0.08); fk.quadraticCurveTo(-1.7, 0, -1.6, -0.08);
    P.fork = addProp(new T.Mesh(flat(fk, 0.04), silver()), 'metal', 1);
    const sp = new T.Shape(); sp.moveTo(-1.5, -0.075); sp.lineTo(0.5, -0.045); sp.bezierCurveTo(0.75, -0.31, 1.52, -0.33, 1.57, 0); sp.bezierCurveTo(1.52, 0.33, 0.75, 0.31, 0.5, 0.045); sp.lineTo(-1.5, 0.075); sp.quadraticCurveTo(-1.6, 0, -1.5, -0.075);
    P.spoon = addProp(new T.Mesh(flat(sp, 0.04), silver()), 'metal', 0.8);
    // plate with a gold rim, and the pudding
    const pl = [[0, 0.03], [1.0, 0.03], [1.12, 0.055], [1.6, 0.165], [1.72, 0.185], [1.74, 0.17], [1.7, 0.14], [1.15, 0.02], [0, 0.0]].map(([x, y]) => new T.Vector2(x, y));
    const plate = new T.Group(); plate.add(new T.Mesh(new T.LatheGeometry(pl, 72), new T.MeshStandardMaterial({ color: 0xe4ddd0, roughness: 0.2, metalness: 0, envMapIntensity: 0.9 })));
    const gold = new T.MeshStandardMaterial({ color: 0xd9ab4a, metalness: 1, roughness: 0.22, envMapIntensity: 1.5 });
    const rim = new T.Mesh(new T.TorusGeometry(1.725, 0.022, 8, 80), gold); rim.rotation.x = Math.PI / 2; rim.position.y = 0.182; plate.add(rim);
    const rim2 = new T.Mesh(new T.TorusGeometry(1.14, 0.012, 6, 64), gold); rim2.rotation.x = Math.PI / 2; rim2.position.y = 0.058; plate.add(rim2);
    P.plate = addProp(plate, 'plate', 3);
    const leafG = hollyLeafGeo(), leafM = new T.MeshStandardMaterial({ color: 0x0f4d24, roughness: 0.26, metalness: 0, envMapIntensity: 1.2, side: T.DoubleSide }), berM = new T.MeshStandardMaterial({ color: 0xc70f1d, roughness: 0.16, envMapIntensity: 1.3 });
    const pud = new T.Group();
    // Rich procedural fruitcake cross-section texture with sultanas, glacé cherries, candied peel & icing band
    function makePudCutTex() {
      const S = 512, cv = document.createElement('canvas'); cv.width = cv.height = S;
      const c = cv.getContext('2d'), rnd = seeded(303);
      const bg = c.createRadialGradient(S * 0.12, S * 0.52, 20, S * 0.25, S * 0.5, S * 0.9);
      bg.addColorStop(0, '#5a2d15'); bg.addColorStop(0.55, '#3b1a0b'); bg.addColorStop(1, '#261006');
      c.fillStyle = bg; c.fillRect(0, 0, S, S);
      // Moist crumb grain
      for (let i = 0; i < 4600; i++) {
        c.fillStyle = rnd() < 0.48 ? 'rgba(130,72,34,0.22)' : 'rgba(18,6,2,0.28)';
        c.fillRect(rnd() * S, rnd() * S, 2 + rnd() * 5, 2 + rnd() * 4);
      }
      // Golden sultanas, candied orange peel & ruby glacé cherries baked inside
      for (let i = 0; i < 62; i++) {
        const x = rnd() * S * 0.85, y = rnd() * S, rx = 6 + rnd() * 14, ry = 5 + rnd() * 10, t = rnd();
        c.fillStyle = t < 0.42 ? '#b87a24' : (t < 0.68 ? '#9c1420' : (t < 0.86 ? '#d68a2e' : '#240f06'));
        c.beginPath(); c.ellipse(x, y, rx, ry, rnd() * 3.14, 0, 6.283); c.fill();
        if (t >= 0.42 && t < 0.68) { c.fillStyle = 'rgba(255,180,180,0.28)'; c.beginPath(); c.arc(x - rx * 0.25, y - ry * 0.25, rx * 0.25, 0, 6.283); c.fill(); }
      }
      // Glossy thick brandy-butter icing band along the curved upper perimeter
      c.strokeStyle = '#ece2cc'; c.lineWidth = 34; c.beginPath(); c.arc(0, S * 0.5, S * 0.48, -1.05, 0.02); c.stroke();
      c.strokeStyle = 'rgba(255,250,240,0.55)'; c.lineWidth = 10; c.beginPath(); c.arc(0, S * 0.5, S * 0.465, -1.0, 0); c.stroke();
      return canvasTex(cv, true);
    }
    const pt = pudTex(), pudCutTex = makePudCutTex();
    const pudBodyM = new T.MeshStandardMaterial({ map: pt.map, bumpMap: pt.bump, bumpScale: 2.2, roughness: 0.62, envMapIntensity: 0.7, side: T.DoubleSide });
    const iceMat = new T.MeshStandardMaterial({ color: 0xeae0cc, roughness: 0.28, envMapIntensity: 0.88, bumpMap: icingTex(), bumpScale: 1.6, side: T.DoubleSide });
    const cakeInM = new T.MeshStandardMaterial({ map: pudCutTex, roughness: 0.78, metalness: 0.02, envMapIntensity: 0.35, side: T.DoubleSide });
    // Flush vertical semicircular cross-section matching SphereGeometry(0.8) scaled Y*0.84
    const semiShape = new T.Shape();
    semiShape.moveTo(0, -0.798);
    semiShape.absarc(0, 0, 0.798, -Math.PI / 2, Math.PI / 2, false);
    semiShape.closePath();
    const wallG = new T.ShapeGeometry(semiShape, 24);
    const wpos = wallG.attributes.position, wuv = wallG.attributes.uv;
    for (let vi = 0; vi < wpos.count; vi++) {
      wuv.setXY(vi, clamp(wpos.getX(vi) / 0.82, 0, 1), clamp(wpos.getY(vi) / 1.6 + 0.5, 0, 1));
    }
    // === Dessert 0: Classic Brandy Christmas Pudding ===
    const pudG0 = new T.Group(), pudSlices = [];
    for (let si = 0; si < 4; si++) {
      const phi0 = si * (Math.PI / 2), sg = new T.Group();
      const bodyS = new T.Mesh(new T.SphereGeometry(0.8, 28, 22, phi0, Math.PI / 2), pudBodyM);
      bodyS.scale.y = 0.84; bodyS.position.y = 0.62; sg.add(bodyS);
      const iceS = new T.Mesh(new T.SphereGeometry(0.824, 28, 16, phi0, Math.PI / 2, 0, 1.02), iceMat);
      iceS.scale.y = 0.86; iceS.position.y = 0.628; sg.add(iceS);
      // In Three.js SphereGeometry, phi=0 is -X, phi=PI/2 is +Z, phi=PI is +X, phi=3PI/2 is -Z
      // Semi-circle in local XY plane runs along +X, so rotateY(Math.PI - phi) aligns it flush!
      const w1 = new T.Mesh(wallG, cakeInM); w1.scale.y = 0.84; w1.position.y = 0.62; w1.rotation.y = Math.PI + phi0; sg.add(w1);
      const w2 = new T.Mesh(wallG, cakeInM); w2.scale.y = 0.84; w2.position.y = 0.62; w2.rotation.y = Math.PI + (phi0 + Math.PI / 2); sg.add(w2);
      pudG0.add(sg); pudSlices.push(sg);
    }
    const topSprig = buildSprig(leafG, leafM, berM, 0.62); topSprig.position.y = 1.31; pudG0.add(topSprig);
    pud.add(pudG0);

    // === Dessert 1: Raspberry Velvet Christmas Cake (树莓丝绒圣诞蛋糕) ===
    function makeVelvetCutTex() {
      const S = 512, cv = document.createElement('canvas'); cv.width = cv.height = S;
      const c = cv.getContext('2d'), rnd = seeded(512);
      // Alternating ruby red-velvet sponge layers & whipped cream cheese frosting
      const bands = [
        [0.00, 0.24, '#8d1424'], [0.24, 0.34, '#f8efe2'],
        [0.34, 0.60, '#961727'], [0.60, 0.70, '#faf2e6'],
        [0.70, 0.92, '#8b1222'], [0.92, 1.00, '#fff7ec'],
      ];
      for (const [y0, y1, col] of bands) {
        c.fillStyle = col; c.fillRect(0, y0 * S, S, (y1 - y0) * S + 1);
      }
      // Sponge crumb texture & glossy raspberry jam ribbon
      for (let i = 0; i < 3600; i++) {
        const y = rnd() * S;
        const isCream = (y > 0.24 * S && y < 0.34 * S) || (y > 0.60 * S && y < 0.70 * S) || y > 0.92 * S;
        c.fillStyle = isCream ? 'rgba(215,190,165,0.12)' : (rnd() < 0.5 ? 'rgba(255,140,140,0.16)' : 'rgba(55,4,12,0.28)');
        c.fillRect(rnd() * S, y, 2 + rnd() * 4, 2 + rnd() * 3);
      }
      c.fillStyle = 'rgba(175,18,40,0.8)';
      c.fillRect(0, 0.335 * S, S, 7); c.fillRect(0, 0.695 * S, S, 7);
      // Outer buttercream frosting edge
      c.fillStyle = '#fff5e6'; c.fillRect(S * 0.93, 0, S * 0.07, S);
      return canvasTex(cv, true);
    }
    const pudG1 = new T.Group(), velvetSlices = [];
    const creamM = new T.MeshStandardMaterial({ color: 0xfff5e8, roughness: 0.38, metalness: 0.02, envMapIntensity: 0.75, side: T.DoubleSide });
    const velvetCutM = new T.MeshStandardMaterial({ map: makeVelvetCutTex(), roughness: 0.72, metalness: 0.02, envMapIntensity: 0.35, side: T.DoubleSide });
    const raspM = new T.MeshStandardMaterial({ color: 0xc2122f, roughness: 0.28, metalness: 0.05, emissive: 0x450410, emissiveIntensity: 0.22, envMapIntensity: 1.1 });
    const goldStarM = new T.MeshStandardMaterial({ color: 0xffd764, metalness: 0.92, roughness: 0.18, emissive: 0x996510, emissiveIntensity: 0.3, envMapIntensity: 1.7 });
    const mintM = new T.MeshStandardMaterial({ color: 0x2d7f3d, roughness: 0.48, envMapIntensity: 0.6 });
    const velvetWallShape = new T.Shape();
    velvetWallShape.moveTo(0, 0);
    velvetWallShape.lineTo(0.78, 0);
    velvetWallShape.lineTo(0.76, 0.68);
    velvetWallShape.lineTo(0, 0.68);
    velvetWallShape.closePath();
    const velvetWallG = new T.ShapeGeometry(velvetWallShape);
    {
      const vp = velvetWallG.attributes.position, vu = velvetWallG.attributes.uv;
      for (let vi = 0; vi < vp.count; vi++) vu.setXY(vi, vp.getX(vi) / 0.78, vp.getY(vi) / 0.68);
    }
    for (let si = 0; si < 4; si++) {
      const phi0 = si * (Math.PI / 2), sg = new T.Group();
      const cyl = new T.Mesh(new T.CylinderGeometry(0.76, 0.78, 0.68, 28, 1, false, phi0, Math.PI / 2), creamM);
      cyl.position.y = 0.44; sg.add(cyl);
      // Crimson velvet frosting band around base & top drip rim
      const band = new T.Mesh(new T.CylinderGeometry(0.785, 0.79, 0.11, 28, 1, false, phi0, Math.PI / 2), raspM);
      band.position.y = 0.16; sg.add(band);
      // Cut cross-section walls flush with CylinderGeometry quarter-wedge (x=sin(th), z=cos(th))
      const vw1 = new T.Mesh(velvetWallG, velvetCutM); vw1.position.y = 0.10; vw1.rotation.y = phi0 - Math.PI / 2; sg.add(vw1);
      const vw2 = new T.Mesh(velvetWallG, velvetCutM); vw2.position.y = 0.10; vw2.rotation.y = (phi0 + Math.PI / 2) - Math.PI / 2; sg.add(vw2);
      // Cream pearl piping + fresh raspberries crowning each slice!
      for (let bi = 0; bi < 3; bi++) {
        const ang = phi0 + (bi + 0.5) * (Math.PI / 6);
        const rx = Math.sin(ang) * 0.58, rz = Math.cos(ang) * 0.58;
        const bead = new T.Mesh(new T.SphereGeometry(0.082, 12, 10), creamM);
        bead.scale.y = 0.72; bead.position.set(Math.sin(ang) * 0.68, 0.80, Math.cos(ang) * 0.68); sg.add(bead);
        if (bi === 1) {
          const berry = new T.Mesh(new T.SphereGeometry(0.115, 14, 12), raspM);
          berry.scale.set(1, 0.9, 1); berry.position.set(rx * 0.78, 0.88, rz * 0.78); sg.add(berry);
          const lf = new T.Mesh(new T.SphereGeometry(0.08, 10, 8), mintM);
          lf.scale.set(1.4, 0.25, 0.7); lf.position.set(rx * 0.62, 0.82, rz * 0.62 + 0.08); sg.add(lf);
        }
      }
      pudG1.add(sg); velvetSlices.push(sg);
    }
    const velvetStar = new T.Mesh(new T.OctahedronGeometry(0.20, 0), goldStarM);
    velvetStar.scale.set(1, 1.35, 0.42); velvetStar.position.y = 1.06; pudG1.add(velvetStar);
    pudG1.visible = false; pud.add(pudG1);

    // === Dessert 2: Chocolate Yule Log / Bûche de Noël (巧克力树根蛋糕) ===
    function makeBarkTex() {
      const S = 512, cv = document.createElement('canvas'); cv.width = cv.height = S;
      const c = cv.getContext('2d'), rnd = seeded(777);
      c.fillStyle = '#381e12'; c.fillRect(0, 0, S, S);
      // Fork-combed chocolate ganache bark grooves
      for (let i = 0; i < 160; i++) {
        const y = rnd() * S, h = 2 + rnd() * 6;
        c.fillStyle = rnd() < 0.45 ? 'rgba(85,48,28,0.42)' : 'rgba(22,9,4,0.52)';
        c.fillRect(0, y, S, h);
      }
      // Delicate dusted powdered-sugar snow on top bark
      for (let i = 0; i < 240; i++) {
        c.fillStyle = 'rgba(255,248,240,' + (0.08 + rnd() * 0.22) + ')';
        c.beginPath(); c.arc(rnd() * S, rnd() * S, 1.5 + rnd() * 5.5, 0, 6.283); c.fill();
      }
      return canvasTex(cv, true);
    }
    function makeYuleRollTex() {
      const S = 512, cv = document.createElement('canvas'); cv.width = cv.height = S;
      const c = cv.getContext('2d');
      c.fillStyle = '#472515'; c.fillRect(0, 0, S, S);
      // Outer ganache chocolate rim
      c.strokeStyle = '#241008'; c.lineWidth = 36; c.beginPath(); c.arc(S / 2, S / 2, S * 0.45, 0, 6.283); c.stroke();
      // Iconic Swiss roll spiral of vanilla chantilly cream!
      c.strokeStyle = '#f9efe0'; c.lineWidth = 30; c.lineCap = 'round';
      c.beginPath();
      for (let a = 0; a < Math.PI * 5.2; a += 0.1) {
        const r = (a / (Math.PI * 5.2)) * S * 0.39;
        const x = S / 2 + Math.cos(a) * r, y = S / 2 + Math.sin(a) * r;
        a === 0 ? c.moveTo(x, y) : c.lineTo(x, y);
      }
      c.stroke();
      return canvasTex(cv, true);
    }
    const pudG2 = new T.Group(), yuleSlices = [];
    const barkM = new T.MeshStandardMaterial({ map: makeBarkTex(), roughness: 0.56, metalness: 0.04, envMapIntensity: 0.65 });
    const yuleCutM = new T.MeshStandardMaterial({ map: makeYuleRollTex(), roughness: 0.65, metalness: 0.02, envMapIntensity: 0.42 });
    const yuleCapM = [barkM, yuleCutM, yuleCutM];
    const mushStemM = new T.MeshStandardMaterial({ color: 0xf7eee2, roughness: 0.5 });
    const mushCapM = new T.MeshStandardMaterial({ color: 0xc91a2c, roughness: 0.32, emissive: 0x3b040a, emissiveIntensity: 0.18 });
    for (let si = 0; si < 4; si++) {
      const sg = new T.Group();
      const segW = 0.38, sx = -0.57 + si * 0.38;
      const log = new T.Mesh(new T.CylinderGeometry(0.46, 0.46, segW, 28, 1, false), yuleCapM);
      log.rotation.z = Math.PI / 2; log.position.set(sx, 0.50, 0); sg.add(log);
      // Cute meringue toadstool mushroom on slice 1 & slice 2 + tiny holly on slice 0
      if (si === 1 || si === 2) {
        const ms = new T.Mesh(new T.CylinderGeometry(0.045, 0.065, 0.14, 12), mushStemM);
        ms.position.set(sx, 0.99, si === 1 ? -0.10 : 0.11); sg.add(ms);
        const mc = new T.Mesh(new T.SphereGeometry(0.115, 14, 10, 0, 6.283, 0, Math.PI * 0.55), mushCapM);
        mc.position.set(sx, 1.05, si === 1 ? -0.10 : 0.11); sg.add(mc);
        const dot = new T.Mesh(new T.SphereGeometry(0.026, 8, 8), mushStemM);
        dot.position.set(sx + 0.045, 1.13, si === 1 ? -0.08 : 0.13); sg.add(dot);
      }
      if (si === 0) {
        const sp = buildSprig(leafG, leafM, berM, 0.38); sp.position.set(sx, 0.98, 0.06); sg.add(sp);
      }
      if (si === 3) {
        const goldLeaf = new T.Mesh(new T.BoxGeometry(0.18, 0.03, 0.12), goldStarM);
        goldLeaf.position.set(sx, 0.97, -0.05); goldLeaf.rotation.set(0.15, 0.5, -0.2); sg.add(goldLeaf);
      }
      pudG2.add(sg); yuleSlices.push(sg);
    }
    pudG2.visible = false; pud.add(pudG2);

    // Hidden British traditional lucky gold coin revealed when ANY dessert is eaten!
    const luckyCoin = new T.Mesh(new T.CylinderGeometry(0.26, 0.26, 0.055, 28), new T.MeshStandardMaterial({ color: 0xffd65c, metalness: 0.96, roughness: 0.16, emissive: 0xa66f14, emissiveIntensity: 0.35, envMapIntensity: 1.8 }));
    luckyCoin.position.set(0, 0.18, 0); luckyCoin.visible = false; pud.add(luckyCoin);
    P.pudGroups = [pudG0, pudG1, pudG2];
    P.pudSliceSets = [pudSlices, velvetSlices, yuleSlices];
    P.pudToppers = [topSprig, velvetStar, null];
    P.pudSlices = pudSlices; P.pudSprig = topSprig; P.luckyCoin = luckyCoin;
    P.pud = addProp(pud, 'soft', 3);
    // glasses
    const gp = [[0, 0.01], [0.44, 0.012], [0.46, 0.03], [0.12, 0.07], [0.05, 0.13], [0.04, 1.0], [0.1, 1.09], [0.42, 1.4], [0.52, 1.78], [0.47, 2.25], [0.455, 2.25], [0.5, 1.78], [0.4, 1.43], [0.06, 1.13]].map(([x, y]) => new T.Vector2(x, y));
    const glassM = new T.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.08, metalness: 0.0, transparent: true, blending: T.AdditiveBlending, envMapIntensity: 2.6, side: T.DoubleSide, depthWrite: false });
    const mkGlass = (wine, slotKey) => { const g = new T.Group(); const sh = new T.Mesh(new T.LatheGeometry(gp, 48), glassM); sh.renderOrder = 3; g.add(sh);
      if (wine) { const wp = [[0, 1.13], [0.07, 1.14], [0.39, 1.43], [0.485, 1.7], [0, 1.7]].map(([x, y]) => new T.Vector2(x, y));
        const liq = new T.Mesh(new T.LatheGeometry(wp, 40), new T.MeshStandardMaterial({ color: wine, roughness: 0.06, metalness: 0, envMapIntensity: 1.6, emissive: wine, emissiveIntensity: 0.25 }));
        liq.visible = false; liq.scale.set(1, 0.01, 1);
        g.add(liq); P[slotKey] = liq; }
      const p = addProp(g, 'glass', 2); sh.castShadow = false; return p; };
    P.glass = mkGlass(0x3d0410, 'wineLiquid'); P.glass2 = mkGlass(0x8a5a10, 'wineLiquid2');
    // Graceful curved parabolic pouring stream (matched to each glass color & silky smooth!)
    const arcPts = [V(0.16, 2.51, 0.0), V(0.06, 2.34, 0.0), V(0.01, 2.00, 0.0), V(0.0, 1.48, 0.0)];
    P.pourStream = new T.Mesh(
      new T.TubeGeometry(new T.CatmullRomCurve3(arcPts), 20, 0.026, 8, false),
      new T.MeshStandardMaterial({ color: 0x6e0820, roughness: 0.06, metalness: 0.08, emissive: 0x3b0210, emissiveIntensity: 0.55, envMapIntensity: 1.8, transparent: true, opacity: 0.88 })
    );
    P.pourStream.visible = false; scene.add(P.pourStream);
    // Vintage Bordeaux Christmas Red Wine Bottle next to the empty glass!
    const bot = new T.Group();
    const bp2 = [[0,0],[0.38,0],[0.41,0.06],[0.41,1.42],[0.36,1.68],[0.15,1.98],[0.14,2.52],[0.175,2.56],[0.175,2.66],[0.13,2.68],[0,2.68]].map(([x,y]) => new T.Vector2(x,y));
    const botM = new T.MeshStandardMaterial({ color: 0x0b2615, roughness: 0.14, metalness: 0.08, envMapIntensity: 1.8 });
    bot.add(new T.Mesh(new T.LatheGeometry(bp2, 36), botM));
    const foilCap = new T.Mesh(new T.CylinderGeometry(0.155, 0.165, 0.42, 24), new T.MeshStandardMaterial({ color: 0x8f0d1b, metalness: 0.85, roughness: 0.24, envMapIntensity: 1.4 }));
    foilCap.position.y = 2.48; bot.add(foilCap);
    // Vintage Christmas wine label
    const lbCv = document.createElement('canvas'); lbCv.width = 256; lbCv.height = 192;
    const lc = lbCv.getContext('2d');
    lc.fillStyle = '#f2e6cc'; lc.fillRect(0, 0, 256, 192);
    lc.strokeStyle = '#9c7228'; lc.lineWidth = 8; lc.strokeRect(10, 10, 236, 172);
    lc.fillStyle = '#73101a'; lc.font = 'bold 26px Georgia,serif'; lc.textAlign = 'center'; lc.fillText('NOËL', 128, 72);
    lc.fillStyle = '#3b1e0f'; lc.font = '18px Georgia,serif'; lc.fillText('Vintage Red', 128, 108);
    lc.fillStyle = '#9c7228'; lc.font = '15px sans-serif'; lc.fillText('★ 12 · 25 ★', 128, 142);
    const lbMesh = new T.Mesh(new T.CylinderGeometry(0.418, 0.418, 0.82, 24, 1, true, -0.95, 1.9), new T.MeshStandardMaterial({ map: canvasTex(lbCv, true), roughness: 0.65, envMapIntensity: 0.4 }));
    lbMesh.position.y = 0.86; lbMesh.rotation.y = 0.1; bot.add(lbMesh);
    P.bottle = addProp(bot, 'glass', 3);
    // sprouts
    const sproutG = new T.SphereGeometry(0.21, 28, 20); { const p = sproutG.attributes.position, cols = [], rnd = seeded(8); for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 0.21, v = 0.75 + 0.25 * y + (rnd() - 0.5) * 0.12, band = 0.9 + 0.1 * Math.sin(Math.atan2(p.getZ(i), p.getX(i)) * 3 + y * 4); cols.push(0.34 * v * band, 0.56 * v * band, 0.16 * v); } sproutG.setAttribute('color', new T.Float32BufferAttribute(cols, 3)); }
    const spT = sproutTex(), sproutM = new T.MeshStandardMaterial({ vertexColors: true, map: spT.map, bumpMap: spT.bump, bumpScale: 1.8, roughness: 0.42, envMapIntensity: 0.9 }); P.sproutG = sproutG; P.sproutM = sproutM;
    const bowl = new T.Group(); const bp = [[0, 0.02], [0.5, 0.02], [0.55, 0.06], [0.98, 0.47], [1.03, 0.52], [0.98, 0.52], [0.5, 0.1], [0, 0.1]].map(([x, y]) => new T.Vector2(x, y));
    bowl.add(new T.Mesh(new T.LatheGeometry(bp, 48), new T.MeshStandardMaterial({ color: 0x1f4f3a, roughness: 0.18, envMapIntensity: 1.2, side: T.DoubleSide })));
    const br = new T.Mesh(new T.TorusGeometry(1.005, 0.02, 6, 60), gold); br.rotation.x = Math.PI / 2; br.position.y = 0.525; bowl.add(br);
    P.bowlSprouts = []; [[0, 0.32, 0], [0.4, 0.4, 0.1], [-0.35, 0.38, 0.2], [0.1, 0.38, -0.4], [-0.2, 0.42, -0.3], [0.2, 0.64, 0.1], [-0.15, 0.62, -0.05], [0.45, 0.44, -0.3], [-0.5, 0.44, -0.2], [0.05, 0.42, 0.45], [0.3, 0.66, -0.25]].forEach((p, i) => { const s = new T.Mesh(sproutG, sproutM); s.position.set(...p); s.rotation.set(i, i * 2, i * 3); s.scale.setScalar(0.9 + (i % 4) * 0.08); bowl.add(s); P.bowlSprouts.push(s); });
    P.bowl = addProp(bowl, 'plate', 3);
    P.loose = []; for (let i = 0; i < 3; i++) { const p = addProp(new T.Mesh(sproutG, sproutM), 'soft', 0.5); p.roll = true; p.rad = 0.21; P.loose.push(p); }
    // baubles
    P.baubles = [[0xb3101d, 0.44], [0xd9a93f, 0.36], [0x0f6b3a, 0.31], [0xc9ced6, 0.27]].map(([c, r]) => { const g = new T.Group();
      const s = new T.Mesh(new T.SphereGeometry(r, 36, 24), new T.MeshStandardMaterial({ color: c, metalness: 1, roughness: 0.3, envMapIntensity: 1.5 })); s.position.y = 0; g.add(s);
      const cap = new T.Mesh(new T.CylinderGeometry(r * 0.2, r * 0.24, r * 0.2, 14), gold); cap.position.y = r * 1.02; g.add(cap);
      const loop = new T.Mesh(new T.TorusGeometry(r * 0.13, r * 0.03, 6, 14), gold); loop.position.y = r * 1.2; g.add(loop);
      g.rotation.z = 0.5; const p = addProp(g, 'glass', 1.2); p.roll = true; p.rad = r; p.tiltZ = R(0.3, 1.1); return p; });
    // holly sprigs on the cloth
    P.sprigs = [1.15, 0.95].map(sc => addProp(buildSprig(leafG, leafM, berM, sc), 'soft', 0.4));
    // candles
    const glowT = dotTex('glow');
    const brass = new T.MeshStandardMaterial({ color: 0xcfa348, metalness: 1, roughness: 0.2, envMapIntensity: 1.5 });
    const em = document.createElement('canvas'); em.width = 4; em.height = 128; { const c = em.getContext('2d'), g = c.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, '#ffffff'); g.addColorStop(0.18, '#9a9a9a'); g.addColorStop(0.5, '#2a2a2a'); g.addColorStop(1, '#0a0a0a'); c.fillStyle = g; c.fillRect(0, 0, 4, 128); }
    const wax = new T.MeshStandardMaterial({ color: 0xefe1c2, roughness: 0.42, emissive: 0xff8a2e, emissiveIntensity: 1.5, emissiveMap: canvasTex(em, true), envMapIntensity: 0.5 });
    [[1.3, 0.15, 30, 1], [0.85, 0.15, 24, 1], [0.42, 0.3, 13, 0]].forEach(([h, r, I, stick], i) => {
      const g = new T.Group(), waxC = wax.clone(); let top = h, cupM = null;
      if (stick) { const hp = [[0, 0], [0.62, 0], [0.66, 0.035], [0.6, 0.07], [0.26, 0.11], [0.12, 0.2], [0.1, 0.42], [0.2, 0.5], [0.2, 0.56], [0.09, 0.64], [0.085, 0.86], [0.2, 0.93], [0.27, 0.95], [0.27, 1.02], [0.17, 1.04], [0, 1.04]].map(([x, y]) => new T.Vector2(x, y)); g.add(new T.Mesh(new T.LatheGeometry(hp, 36), brass)); top = h + 1.0;
        const c = new T.Mesh(new T.CylinderGeometry(r * 0.94, r, h, 24, 1), waxC); c.position.y = 1.0 + h / 2; g.add(c);
        for (let k = 0; k < 4; k++) { const d = new T.Mesh(new T.SphereGeometry(0.035, 8, 6), waxC); const a = k * 1.9 + i; d.scale.set(1, 3 + k * 1.3, 1); d.position.set(Math.cos(a) * r * 0.95, top - 0.14 - k * 0.09, Math.sin(a) * r * 0.95); g.add(d); } }
      else { const hp = [[0.415, 0.012], [0.44, 0.04], [0.43, 0.5], [0.4, 0.5], [0.4, 0.06], [0, 0.06]].map(([x, y]) => new T.Vector2(x, y)); const cup = new T.Mesh(new T.LatheGeometry(hp, 32), new T.MeshStandardMaterial({ color: 0xffd9a0, roughness: 0.05, transparent: true, opacity: 0.32, envMapIntensity: 2.4, emissive: 0xff7a1a, emissiveIntensity: 0.5, side: T.DoubleSide, depthWrite: false })); cup.castShadow = false; cup.userData.noShadow = true; g.add(cup);
        const c = new T.Mesh(new T.CylinderGeometry(r, r, h, 24), waxC); c.position.y = 0.07 + h / 2; g.add(c); top = h + 0.07; cupM = cup.material; }
      const wickM = new T.MeshBasicMaterial({ color: 0x120805 }), wick = new T.Mesh(new T.CylinderGeometry(0.011, 0.014, 0.11, 6), wickM); wick.position.y = top + 0.045; g.add(wick);
      const gl = new T.Sprite(new T.SpriteMaterial({ map: glowT, blending: T.AdditiveBlending, depthWrite: false, transparent: true, color: new T.Color(1.6, 0.7, 0.25), opacity: 0.34 })); gl.position.y = top + 0.32; gl.scale.set(2.4, 2.4, 1); g.add(gl);
      const li = new T.PointLight(0xff9c45, I, 30, 2); li.position.y = top + 0.36; g.add(li);
      const p = addProp(g, 'soft', 7); g.traverse(o => { if (o.isSprite || o.userData.noShadow) o.castShadow = false; });
      const fl = makeFlame(0.34, 0.8, 15, [1, 1, 1], 0);
      const c = { p, top, fl, gl, li, I, ph: Math.random() * 9, lean: 0, gut: 0, lit: 0, litT: 0, igniteAt: -1, flare: 0, g: 0, n: 0, wax: waxC, cup: cupM, wick: wickM, wisp: 0, wispT: 0 }; candles.push(c); flames.push({ m: fl, prop: p, off: V(0, top + 0.035, 0), w: 0.34, h: 0.8, c, power: 15 });
    });
    // the pudding is alight, as is traditional (each flame linked to its quarter slice!)
    for (let k = 0; k < 7; k++) {
      const a = k / 7 * 6.283 + 0.4, rr = k === 6 ? 0.05 : 0.3 + (k % 2) * 0.28, hh = 0.44 + (k % 3) * 0.13;
      const fx = Math.cos(a) * rr, fz = Math.sin(a) * rr;
      // Match Three.js SphereGeometry phi convention: x = -r cos(phi), z = r sin(phi)
      let phi = Math.atan2(fz, -fx); if (phi < 0) phi += 6.2832;
      const sliceIdx = k === 6 ? -1 : Math.floor(phi / (Math.PI / 2)) % 4;
      const fl = makeFlame(0.56, hh, 2.0, [1, 1, 1], 1);
      flames.push({ m: fl, prop: P.pud, off: V(fx, 0.6 + 0.86 * Math.sqrt(0.664 - rr * rr), fz), w: 0.56, h: hh, c: null, power: 2.0, blue: true, sliceIdx });
    }
    { const sg = new T.SphereGeometry(0.85, 40, 14, 0, 6.2832, 0, 1.3);
      P.pudSheet = new T.Mesh(sg, new T.ShaderMaterial({ uniforms: { time: { value: 0 }, power: { value: 0 } }, blending: T.AdditiveBlending, depthWrite: false, transparent: true,
        vertexShader: 'varying vec3 vP, vN, vV; void main(){ vP = position; vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
        fragmentShader: 'uniform float time, power; varying vec3 vP, vN, vV;' + GLSL_NOISE + `
          void main(){
            float r = length(vP.xz), hem = r / 0.82; vec2 dir = vP.xz / max(r, 0.04);
            float n = fbm(dir * (r * 3.4 + time * 0.9) + vec2(time * 0.13, 0.0)), n2 = vn(dir * (r * 8.0 + time * 1.7) + 4.0);
            float f = smoothstep(0.4, 0.78, n * 0.75 + n2 * 0.35) * smoothstep(1.0, 0.72, hem) * (0.35 + 0.65 * hem);
            float rim = 0.3 + 0.7 * pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.5);
            vec3 col = mix(vec3(0.03, 0.1, 0.9), vec3(0.25, 0.55, 1.0), f);
            gl_FragColor = vec4(col * f * rim * power, 1.0);
          }` }));
      P.pudSheet.scale.y = 0.87; P.pudSheet.position.y = 0.63; P.pudSheet.frustumCulled = false; P.pud.mesh.add(P.pudSheet); }
    P.pudLight = new T.PointLight(0x4f7dff, 2.2, 5, 2); scene.add(P.pudLight);
    // garland across the back, strung with lights
    garland = new T.Group(); const rnd = seeded(31), pts = [];
    for (let i = 0; i <= 44; i++) pts.push(V(lerp(-15, 15, i / 44), 0.46 + 0.1 * Math.sin(i * 1.3), -9.0 + 0.55 * Math.sin(i * 0.5) + 0.22 * Math.sin(i * 1.7)));
    const curve = new T.CatmullRomCurve3(pts), pine = new T.MeshStandardMaterial({ color: 0x123a1e, roughness: 0.75, envMapIntensity: 0.5 });
    garland.add(new T.Mesh(new T.TubeGeometry(curve, 180, 0.4, 8), pine));
    const needles = new T.InstancedMesh(new T.ConeGeometry(0.03, 0.62, 4), new T.MeshStandardMaterial({ color: 0x1b5a2b, roughness: 0.55, envMapIntensity: 0.6 }), 1500), yAx = V(0, 1, 0), dir = V(0, 0, 0);
    for (let i = 0; i < 1500; i++) { const pt = curve.getPoint(rnd()); dir.set(rnd() * 2 - 1, rnd() * 1.4 - 0.25, rnd() * 2 - 1).normalize(); dummy.position.copy(pt).addScaledVector(dir, 0.34 + rnd() * 0.22); dummy.quaternion.setFromUnitVectors(yAx, dir); dummy.scale.setScalar(0.7 + rnd() * 0.7); dummy.updateMatrix(); needles.setMatrixAt(i, dummy.matrix); }
    garland.add(needles);
    const bkT = dotTex('bokeh'), hues = [[5, 3, 1.3], [5, 3, 1.3], [5, 0.7, 0.45], [0.7, 4, 1.3], [5, 3.4, 0.9], [0.9, 1.8, 5.5]];
    for (let i = 0; i < 40; i++) { const pt = curve.getPoint((i + 0.5) / 40), h = hues[i % hues.length]; const b = new T.Sprite(new T.SpriteMaterial({ map: bkT, blending: T.AdditiveBlending, depthWrite: false, transparent: true, color: new T.Color(h[0], h[1], h[2]) })); b.scale.set(0.42, 0.42, 1); b.position.set(pt.x + (rnd() - 0.5) * 0.3, pt.y + 0.3 + rnd() * 0.25, pt.z + 0.25 + rnd() * 0.3); garland.add(b); fairy.push({ b, h, ph: rnd() * 9, sp: 0.6 + rnd() * 1.8 }); }
    [[0xb3101d, 0.4, -7.5], [0xd9a93f, 0.33, -4.1], [0xb3101d, 0.3, 0.9], [0xd9a93f, 0.42, 3.6], [0x0f6b3a, 0.34, 6.6], [0xc9ced6, 0.3, -1.6], [0xb3101d, 0.36, 9.5], [0xd9a93f, 0.3, -10.4]].forEach(([c, r, x]) => { const s = new T.Mesh(new T.SphereGeometry(r, 28, 18), new T.MeshStandardMaterial({ color: c, metalness: 1, roughness: 0.32, envMapIntensity: 1.5 })); const pt = curve.getPoint((x + 15) / 30); s.position.set(x, r + 0.02, pt.z + 0.62); garland.add(s); });
    for (const [x, c] of [[-5.5, 0xffa050], [5.5, 0xffb060]]) { const l = new T.PointLight(c, 9, 12, 2); l.position.set(x, 1.3, -8.2); garland.add(l); }
    garland.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } }); scene.add(garland);
    // Optional interactive indoor snowfall over the candlelit table
    const TSN = 140, tsg = new T.BufferGeometry(), tsp = new Float32Array(TSN * 3);
    for (let i = 0; i < TSN; i++) { tsp[i * 3] = R(-9, 9); tsp[i * 3 + 1] = R(0.2, 8.5); tsp[i * 3 + 2] = R(-7, 6); tableSnowPh.push(R(0, 6.283)); }
    tsg.setAttribute('position', new T.BufferAttribute(tsp, 3));
    tableSnow = new T.Points(tsg, new T.PointsMaterial({ size: 0.14, map: dotTex('glow'), color: 0xfff5e4, transparent: true, opacity: 0.78, blending: T.AdditiveBlending, depthWrite: false }));
    tableSnow.visible = true; scene.add(tableSnow);
    // Bright visible 3D festive fireworks bursts right inside the camera frustum!
    const fwShells = [];
    function spawnFirework(cx, cy, cz, hexCol) {
      const N = 95, g = new T.BufferGeometry(), pos = new Float32Array(N * 3), vel = [];
      for (let i = 0; i < N; i++) {
        pos[i * 3] = cx; pos[i * 3 + 1] = cy; pos[i * 3 + 2] = cz;
        const th = Math.random() * 6.283, ph = Math.acos(2 * Math.random() - 1), sp = 1.6 + Math.random() * 2.8;
        vel.push(Math.sin(ph) * Math.cos(th) * sp, Math.cos(ph) * sp + 0.6, Math.sin(ph) * Math.sin(th) * sp * 0.55);
      }
      g.setAttribute('position', new T.BufferAttribute(pos, 3));
      const m = new T.Points(g, new T.PointsMaterial({ size: 0.42, map: dotTex('glow'), color: hexCol, transparent: true, opacity: 1, blending: T.AdditiveBlending, depthWrite: false }));
      scene.add(m);
      fwShells.push({ m, vel, age: 0, life: 1.75 + Math.random() * 0.45 });
    }
    P.spawnFirework = spawnFirework; P.fwShells = fwShells;
    // out-of-focus lights far behind (a tree, a window, somebody's telly)
    bokeh = new T.Group(); const bt = dotTex('bokeh'), cols = [[2.6, 1.6, 0.7], [2.6, 0.5, 0.35], [0.5, 2.2, 0.9], [2.6, 2.0, 1.1], [0.6, 1.1, 2.8], [2.6, 1.6, 0.7]];
    for (let i = 0; i < 70; i++) { const c = cols[i % cols.length], s = new T.Sprite(new T.SpriteMaterial({ map: bt, blending: T.AdditiveBlending, depthWrite: false, transparent: true, color: new T.Color(c[0], c[1], c[2]), opacity: R(0.1, 0.4) })); const sz = R(0.8, 2.6); s.scale.set(sz, sz, 1); s.position.set(R(-30, 30), R(1.5, 15), R(-22, -34)); s.userData = { o: s.material.opacity, ph: R(0, 9), sp: R(0.4, 1.6) }; bokeh.add(s); }
    scene.add(bokeh);
    // dust in the candlelight
    const MN = 110, mg = new T.BufferGeometry(), mp = new Float32Array(MN * 3), mc = new Float32Array(MN * 3); for (let i = 0; i < MN; i++) { mp[i * 3] = R(-8, 8); mp[i * 3 + 1] = R(0.3, 5); mp[i * 3 + 2] = R(-7, 4); }
    mg.setAttribute('position', new T.BufferAttribute(mp, 3)); mg.setAttribute('color', new T.BufferAttribute(mc, 3));
    motes = new T.Points(mg, new T.PointsMaterial({ size: 0.06, map: glowT, vertexColors: true, blending: T.AdditiveBlending, depthWrite: false, transparent: true, sizeAttenuation: true })); motes.frustumCulled = false; motes.userData.ph = Array.from({ length: MN }, () => R(0, 9)); scene.add(motes);
  }
  function place(p, x, y, z, ry, vis) { p.base.set(x, y, z); p.ry = ry || 0; p.mesh.visible = vis !== false && !p._eaten; p.mesh.position.copy(p.base); p.mesh.rotation.set(0, p.ry, 0); p.y = 0; p.vy = 0; p.tilt = 0; p.tv = 0; p.vx = 0; p.vz = 0; p.spin = 0; p.sv = 0; p.rollA = 0; p.home = p.home || V(0, 0, 0); p.home.set(x, y, z); }
  const spots = [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)];
  function layoutProps() {
    const B = P.baubles;
    if (portrait) {
      // Full Christmas feast arranged cleanly above & below the cracker in portrait mode (nothing hidden!)
      place(P.plate, 3.95, 0, 0.0); place(P.pud, 3.95, 0.03, 0.0);
      place(P.fork, 0.45, 0.02, -2.02, 0); place(P.knife, 0.45, 0.02, 2.02, 0); place(P.spoon, 3.35, 0.02, 1.55, 0);
      place(P.glass, 4.9, 0, -1.65); place(P.glass2, 4.9, 0, -0.78); place(P.bottle, 4.05, 0, -2.25, 0.22);
      place(P.bowl, -4.15, 0, -1.05);
      place(candles[0].p, 4.65, 0, 1.85); place(candles[1].p, -4.55, 0, 1.45); place(candles[2].p, -3.75, 0, 2.28);
      place(P.loose[0], -3.15, 0.21, -2.15); place(P.loose[1], -3.15, 0.21, 1.45); place(P.loose[2], 3.15, 0.21, 2.38);
      place(B[0], 2.15, 0.44, 1.98); place(B[1], -1.65, 0.36, -2.35); place(B[2], -1.55, 0.31, 2.35); place(B[3], -2.55, 0.27, -0.15);
      place(P.sprigs[0], 2.55, 0.02, -1.85, 0.6); place(P.sprigs[1], -2.55, 0.02, 2.15, 2.4);
      garland.visible = true; garland.rotation.y = Math.PI / 2; garland.position.set(15.2, 0, 0);
      bokeh.visible = true; spots[0].set(0, 0, -1.4); spots[1].set(0, 0, 0); spots[2].set(0, 0, 1.4);
    } else {
      place(P.plate, 0, 0, -4.1); place(P.pud, 0, 0.03, -4.1); place(P.fork, -2.65, 0.02, -4.0, Math.PI / 2); place(P.knife, 2.5, 0.02, -4.0, Math.PI / 2); place(P.spoon, 3.1, 0.02, -3.95, Math.PI / 2);
      place(P.glass, 3.9, 0, -5.8); place(P.glass2, 5.15, 0, -6.15); place(P.bottle, 6.55, 0, -3.9, -0.22); place(P.bowl, -6.2, 0, -3.0);
      place(candles[0].p, -4.6, 0, -4.2); place(candles[1].p, 5.4, 0, -3.3); place(candles[2].p, -2.3, 0, -6.2);
      place(P.loose[0], -4.6, 0.21, -1.75); place(P.loose[1], -5.25, 0.21, -1.3); place(P.loose[2], 4.9, 0.21, -1.9);
      place(B[0], -7.2, 0.44, -5.4); place(B[1], -6.4, 0.36, -6.3); place(B[2], 7.3, 0.31, -2.6); place(B[3], 1.45, 0.27, -5.75);
      place(P.sprigs[0], 2.45, 0.02, -1.85, 0.5); place(P.sprigs[1], -3.0, 0.02, -2.2, 2.6);
      garland.visible = true; garland.rotation.y = 0; garland.position.set(0, 0, 0);
      bokeh.visible = true; spots[0].set(-1.9, 0, 1.45); spots[1].set(0, 0, 1.75); spots[2].set(1.9, 0, 1.45);
    }
    // Re-anchor spilled sprouts and any shot still in flight to the rotated table.
    spilledSprouts.forEach((p, i) => {
      const a = i * Math.PI / 3;
      place(p, P.bowl.base.x + (portrait ? 0.4 : 0) + Math.cos(a) * 1.35, 0.21,
        P.bowl.base.z + Math.sin(a) * 1.35);
    });
    for (const p of P.loose.concat(spilledSprouts)) {
      const a = p._arc;
      if (!a) continue;
      a.sx = p.base.x; a.sy = p.base.y; a.sz = p.base.z;
      a.tx = a.target.base.x; a.tz = a.target.base.z;
    }
    for (const b of B) { b.mesh.rotation.z = b.tiltZ; }
    const c0 = candles[0], c1 = candles[1];
    keySpot.position.set(c0.p.base.x, c0.top + 0.4, c0.p.base.z); keySpot.target.position.set(0, 0.3, 0); keySpot.target.updateMatrixWorld();
    keySpot2.position.set(c1.p.base.x, c1.top + 0.4, c1.p.base.z); keySpot2.target.position.set(0, 0.3, 0); keySpot2.target.updateMatrixWorld();
    P.pudLight.visible = P.pud.mesh.visible; P.pudLight.position.set(P.pud.base.x, 1.6, P.pud.base.z + 0.3);
  }
  function kickProps(pos, power) {
    for (const p of props) { if (!p.mesh.visible) continue; const dx = p.base.x - pos.x, dz = p.base.z - pos.z, d = Math.hypot(dx, dz) || 1; p.delay = d / 34; p.imp = power * R(0.75, 1.25) * (5.6 / (1 + d * 0.2)) / Math.sqrt(p.mass);
      p.kx = dx / d; p.kz = dz / d; }
    for (const c of candles) { const dx = c.p.base.x - pos.x, dz = c.p.base.z - pos.z, d = Math.hypot(dx, dz) || 1; c.lean = clamp(3.2 / (0.5 + d * 0.22), 0, 1.6) * (portrait ? Math.sign(dz || 1) : Math.sign(dx || 1)); c.gut = 1; }
  }
  const qCam = new T.Quaternion(); let frameReal = 0, pudLit = 0, pudT = 0, pudIgnite = -1;
  // a match goes along the table, left to right
  function lightCandles(instant) {
    const order = candles.slice().sort((a, b) => (portrait ? b.p.base.x - a.p.base.x : a.p.base.x - b.p.base.x));
    order.forEach((c, i) => { if (instant) { c.lit = c.litT = 1; c.igniteAt = -1; } else if (c.litT < 1) c.igniteAt = realT + 0.3 + i * 0.34; });
    if (instant) { pudLit = pudT = 1; pudIgnite = -1; } else if (pudT < 1) pudIgnite = realT + 0.3 + 3 * 0.34;
  }
  function snuffCandles() { for (const c of candles) { if (c.lit > 0.5) { c.wisp = 1.3; c.wispT = 0.1; } c.litT = 0; c.igniteAt = -1; } pudT = 0; pudIgnite = -1; }
  function updateProps(dt) {
    const tr = sim.torn < 0 ? sim.strain : 0, bx = portrait ? 5.2 : 8.5, bz = portrait ? 2.5 : 7.5;
    for (const p of props) {
      if (!p.mesh.visible || (bottleDrag && p === P.bottle)) continue;
      if (p.delay >= 0) { p.delay -= dt; if (p.delay < 0) { p.vy = p.imp; p.tv += R(-1, 1) * p.imp * 0.5; p.axis = Math.random() * 6.28; if (p.kind === 'metal') p.sv += R(-1, 1) * p.imp * 0.5; if (p.roll) { p.vx += p.kx * p.imp * R(0.5, 1.1); p.vz += p.kz * p.imp * R(0.5, 1.1); } } }
      if (tr > 0.3 && p.kind !== 'soft' && Math.random() < dt * 14 * tr) p.tv += R(-1, 1) * 0.5 * tr * tr;
      if (!p._arc && (p.y > 0 || p.vy > 0)) {
        const aboveTable = p.y > 0;
        p.vy -= 60 * dt; p.y += p.vy * dt;
        if (p.y <= 0) {
          const sp = -p.vy;
          p.y = p.vy = 0;
          if (aboveTable && sp > 1.2) {
            Snd.clink(p.kind, sp / 9, clamp(p.base.x / 6, -1, 1));
            // A rebound too weak to leave the table cannot generate another impact.
            if (sp * 0.36 > 60 * dt) p.vy = sp * 0.36;
            p.tv += R(-1, 1) * sp * 0.9;
          }
        }
      }
      const k = p.kind === 'metal' ? 4200 : 2600, c = p.kind === 'metal' ? 6 : 12, hN = 4, hh = dt / hN;
      for (let q = 0; q < hN; q++) { p.tv += (-p.tilt * k - p.tv * c) * hh; p.tilt += p.tv * hh; }
      if (!(Math.abs(p.tilt) < 0.4)) { p.tilt = clamp(p.tilt || 0, -0.4, 0.4); p.tv = 0; }
      const sg = p.tilt >= 0 ? 1 : -1; if (sg !== p.lastSign) { p.lastSign = sg; const amp = Math.abs(p.tv) / Math.sqrt(k); if (amp > 0.004 && p.y < 0.05 && p.kind !== 'soft') Snd.clink(p.kind, clamp(amp * 9, 0.05, 0.6), clamp(p.base.x / 6, -1, 1)); }
      if (p.sv) { p.spin += p.sv * dt; p.sv *= Math.exp(-(p.y > 0 ? 0.5 : 6) * dt); if (Math.abs(p.sv) < 0.01) p.sv = 0; }
      if (p.roll && (p.vx || p.vz)) { const f = Math.exp(-(p.y > 0 ? 0.3 : 1.7) * dt); p.vx *= f; p.vz *= f; p.base.x += p.vx * dt; p.base.z += p.vz * dt; const sp = Math.hypot(p.vx, p.vz); p.rollA += sp * dt / (p.rad || 0.2);
        if (Math.abs(p.base.x) > bx) { p.base.x = Math.sign(p.base.x) * bx; p.vx *= -0.5; } if (Math.abs(p.base.z) > bz) { p.base.z = Math.sign(p.base.z) * bz; p.vz *= -0.5; }
        // Playful sprout slingshot collisions with baubles, cutlery & bowl/plate goals!
        if (isSprout(p) && sp > 0.9) {
          for (const b of P.baubles || []) {
            if (!b.mesh.visible) continue;
            const dx = b.base.x - p.base.x, dz = b.base.z - p.base.z, dd = Math.hypot(dx, dz);
            if (dd < (p.rad || 0.21) + (b.rad || 0.35) + 0.08 && dd > 0.01) {
              b.vx = (b.vx || 0) + (dx / dd) * sp * 0.65; b.vz = (b.vz || 0) + (dz / dd) * sp * 0.65;
              b.sv += R(5, 9) * (Math.random() < 0.5 ? 1 : -1); b.vy = Math.max(b.vy, 1.4);
              p.vx *= -0.45; p.vz *= -0.45; Snd.bell();
            }
          }
          for (const c of [P.knife, P.fork, P.spoon]) {
            if (!c || !c.mesh.visible || c.vy > 0.2) continue;
            if (Math.hypot(c.base.x - p.base.x, c.base.z - p.base.z) < 0.72) {
              c.vy = 2.6; c.tv += R(-5, 5); c.sv += R(-4, 4); Snd.clink('metal', 0.7, clamp(c.base.x / 6, -1, 1));
            }
          }
          if ((!p._goalCool || realT > p._goalCool) && !p._arc) {
            for (const target of [P.bowl, P.plate]) {
              if (!target || !target.mesh.visible) continue;
              if (Math.hypot(target.base.x - p.base.x, target.base.z - p.base.z) < 1.18) {
                const landY = target === P.bowl ? 0.90 : 0.28;
                const ox = target === P.bowl ? R(-0.14, 0.14) : R(-0.35, 0.35), oz = target === P.bowl ? R(-0.14, 0.14) : R(-0.35, 0.35);
                p._arc = { t: 0, dur: 0.48, sx: p.base.x, sy: p.base.y + p.y, sz: p.base.z, tx: target.base.x + ox, ty: landY, tz: target.base.z + oz, isBowl: target === P.bowl, target };
                p.vx = 0; p.vz = 0; p.vy = 0;
                Snd.pop();
                break;
              }
            }
          }
        }
        if (sp < 0.05) p.vx = p.vz = 0; }
      if (p._arc) {
        const a = p._arc; a.t += dt;
        const u = Math.min(1, a.t / a.dur), ease = 1 - Math.pow(1 - u, 2);
        p.base.x = lerp(a.sx, a.tx, ease);
        p.base.z = lerp(a.sz, a.tz, ease);
        p.base.y = lerp(a.sy, a.ty, ease);
        p.y = Math.sin(u * Math.PI) * (a.isBowl ? 1.45 : 1.05);
        p.rollA += dt * 11;
        if (u >= 1) {
          p.y = 0; p.vx = p.vz = 0; p._goalCool = realT + 1.8;
          const isB = a.isBowl, tg = a.target; p._arc = null;
          if (!isB && pudBites < 4 && P.pud) {
            // EATEN BY THE CHRISTMAS PUDDING!
            p.mesh.visible = false; p._eaten = true;
            P.pud.vy = 2.8; P.pud.tv += 6.5;
            Snd.crunch(clamp(tg.base.x / 6, -1, 1)); Snd.boing();
            v1.set(P.pud.base.x, 1.0, P.pud.base.z);
            for (let q = 0; q < 14; q++) fireEmber(v1, 0.26, 2.3);
            if (P.spawnFirework) P.spawnFirework(P.pud.base.x, 1.9, P.pud.base.z, 0xffd56b);
            if (on.poke) on.poke('啊呜！抱子甘蓝被圣诞布丁一口吃掉啦！');
          } else {
            sproutGoals++; Snd.win();
            v1.set(tg.base.x, isB ? 0.9 : 0.45, tg.base.z);
            for (let q = 0; q < 14; q++) fireEmber(v1, 0.22, 2.3);
            if (isB) {
              bowlGoals++;
              if (bowlGoals >= 3) discover('sprout');
              if (on.poke) on.poke(bowlGoals >= 3 ? '🎉 精准进碗（' + bowlGoals + '/3）！解锁「甘蓝进碗」彩蛋！' : '精准进碗！（' + bowlGoals + '/3，投进 3 颗解锁彩蛋）');
            } else {
              if (on.poke) on.poke('稳稳落进空盘！投篮 ×' + sproutGoals);
            }
          }
        }
      }
      const ty = clamp(p.tilt, -0.25, 0.25);
      p.mesh.position.set(p.base.x, p.base.y + p.y + Math.abs(ty) * 0.25, p.base.z);
      if (p.roll) { const a = Math.atan2(p.vx || 0.001, p.vz || 0); p.mesh.rotation.set(Math.cos(a) * p.rollA, p.ry, (p.tiltZ || 0) - Math.sin(a) * p.rollA); }
      else p.mesh.rotation.set(Math.cos(p.axis) * ty, p.ry + p.spin, Math.sin(p.axis) * ty);
    }
    let litAvg = 0;
    for (const c of candles) { c.lean *= Math.exp(-2.4 * dt); c.gut *= Math.exp(-1.3 * dt); c.flare *= Math.exp(-3.5 * frameReal);
      if (c.igniteAt >= 0 && realT >= c.igniteAt) { c.igniteAt = -1; c.litT = 1; c.flare = 1; Snd.ignite(clamp(c.p.base.x / 6, -1, 1)); if (c.p.mesh.visible) { v1.set(c.p.mesh.position.x, c.top + 0.12, c.p.mesh.position.z); for (let q = 0; q < 3; q++) firePuff(v1, 0.2, 0.22, 0.9); for (let q = 0; q < 5; q++) fireEmber(v1, 0.03, 1.4); } }
      c.lit = lerp(c.lit, c.litT, damp(c.litT > c.lit ? 6 : 14, frameReal)); litAvg += c.lit / candles.length;
      const n = Math.sin(simT * 5.3 + c.ph) * 0.5 + Math.sin(simT * 12.7 + c.ph * 2) * 0.22 + Math.sin(simT * 2.1 + c.ph * 3) * 0.28, tens = sim.torn < 0 ? sim.strain : 0, g = (1 - c.gut * 0.8) * c.lit * (1 + c.flare * 0.9);
      c.wax.emissiveIntensity = 1.5 * c.lit; if (c.cup) c.cup.emissiveIntensity = 0.5 * c.lit;
      c.wick.color.setRGB(0.07 + 2.6 * c.lit, 0.03 + 0.7 * c.lit, 0.02);
      if (c.wisp > 0 && c.p.mesh.visible) { c.wisp -= frameReal; c.wispT -= frameReal; if (c.wispT <= 0) { c.wispT = 0.09; v1.set(c.p.mesh.position.x, c.top + 0.12, c.p.mesh.position.z); puffSmoke(v1, 0.55 + c.wisp * 0.5, 0.09 + (1.3 - c.wisp) * 0.05, 1.5, 0.2 * Math.min(1, c.wisp * 1.4), 0.75); } }
      c.n = n; c.g = g; c.li.intensity = c.I * (0.92 + 0.07 * n * (1 + 2 * tens)) * g; c.gl.material.opacity = 0.34 * Math.min(1.3, g) * (0.9 + 0.1 * n); }
    if (pudIgnite >= 0 && realT >= pudIgnite) { pudIgnite = -1; pudT = 1; Snd.ignite(0); }
    pudLit = lerp(pudLit, pudT, damp(pudT > pudLit ? 5 : 14, frameReal));
    qCam.copy(camera.quaternion);
    for (const f of flames) {
      const sliceAlive = !f.blue ? true : (pudStyle === 0 && (f.sliceIdx === undefined || f.sliceIdx < 0 ? (pudBites < 3) : (!P.pudSlices || P.pudSlices[f.sliceIdx].visible)));
      const vis = f.prop.mesh.visible && (f.own ? f.own.k > 0.02 : f.c ? f.c.lit > 0.02 : (pudLit > 0.02 && sliceAlive)); f.m.visible = vis; if (!vis) continue;
      const pm = f.prop.mesh; f.m.position.set(pm.position.x + f.off.x, pm.position.y + f.off.y, pm.position.z + f.off.z);
      f.m.rotation.set(0, Math.atan2(camera.position.x - f.m.position.x, camera.position.z - f.m.position.z), 0);
      const u = f.m.material.uniforms; u.time.value += dt * (f.blue ? 0.8 : 1);
      if (f.own) { u.power.value = f.power * f.own.k; u.lean.value = 0; f.m.scale.set(f.w, f.h * (0.4 + 0.6 * f.own.k), 1); }
      else if (f.c) { const g = f.c.g; u.lean.value = f.c.lean; u.power.value = f.power * g * (0.9 + 0.12 * f.c.n); f.m.scale.set(f.w * (1 + Math.abs(f.c.lean) * 0.5), f.h * (1 + 0.1 * f.c.n) * (0.3 + 0.7 * Math.min(1.2, g)), 1); }
      else { const kk = candles[0].gut; u.power.value = f.power * (1 - kk * 0.6) * pudLit; u.lean.value = candles[0].lean * 0.4; f.m.scale.set(f.w, f.h * (0.3 + 0.7 * pudLit), 1); }
    }
    const k0 = 0.95 + 0.05 * Math.sin(simT * 5.3 + candles[0].ph);
    keySpot.intensity = keySpot.userData.I * k0 * (1 - candles[0].gut * 0.75) * candles[0].lit; keySpot2.intensity = keySpot2.userData.I * (0.95 + 0.05 * Math.sin(simT * 4.4 + candles[1].ph)) * (1 - candles[1].gut * 0.75) * candles[1].lit;
    nearFill.intensity = 90 * litAvg; hemi.intensity = 0.42 * (0.14 + 0.86 * litAvg);
    if (P.pudLight.visible) P.pudLight.intensity = 2.2 * (0.8 + 0.2 * Math.sin(simT * 7.3)) * pudLit;
    { const u = P.pudSheet.material.uniforms; u.time.value += dt * 0.8; const rem = Math.max(0, 1 - pudBites * 0.34); u.power.value = 1.5 * pudLit * (1 - candles[0].gut * 0.5) * rem; P.pudSheet.visible = pudStyle === 0 && pudLit > 0.02 && pudBites < 2; }
    if (bokeh.visible) for (const s of bokeh.children) s.material.opacity = s.userData.o * (0.7 + 0.3 * Math.sin(simT * s.userData.sp + s.userData.ph));
    if (garland.visible) { const wv = partyLightsForever || realT < fairyWaveT; for (let i = 0; i < fairy.length; i++) { const f = fairy[i]; if (wv) { const ph = realT * 9 - i * 0.45, k = 1.3 + 0.9 * Math.sin(ph); f.b.material.color.setRGB((0.6 + 0.4 * Math.sin(ph)) * k, (0.55 + 0.45 * Math.sin(ph + 2.1)) * k, (0.45 + 0.55 * Math.sin(ph + 4.2)) * k); } else { const k = 0.72 + 0.28 * Math.sin(simT * f.sp + f.ph); f.b.material.color.setRGB(f.h[0] * k, f.h[1] * k, f.h[2] * k); } } }
    // Silky-smooth draggable wine bottle with curved parabolic pour arc & bottom-pinned liquid!
    if (bottleDrag && P.bottle) {
      const tx = bottleDrag.wx + bottleDrag.ox, tz = bottleDrag.wz + bottleDrag.oz;
      let near = null, nearD = 1.85;
      for (const gl of [P.glass, P.glass2]) {
        if (!gl || !gl.mesh.visible) continue;
        const dd = Math.hypot(gl.base.x - tx, gl.base.z - tz);
        if (dd < nearD) { near = gl; nearD = dd; }
      }
      const sm = damp(9.5, frameReal);
      if (near) {
        const isFirst = near === P.glass;
        // Glide smoothly into a graceful bartender pouring pose beside the glass rim
        const tgtX = near.base.x + 2.79, tgtY = 2.01, tgtZ = near.base.z;
        P.bottle.mesh.position.x = lerp(P.bottle.mesh.position.x, tgtX, sm);
        P.bottle.mesh.position.y = lerp(P.bottle.mesh.position.y, tgtY, sm);
        P.bottle.mesh.position.z = lerp(P.bottle.mesh.position.z, tgtZ, sm);
        P.bottle.mesh.rotation.z = lerp(P.bottle.mesh.rotation.z, 1.38, damp(7.5, frameReal));
        const tiltedReady = P.bottle.mesh.rotation.z > 1.24 && Math.hypot(P.bottle.mesh.position.x - tgtX, P.bottle.mesh.position.y - tgtY) < 0.25;
        if (P.pourStream) {
          P.pourStream.visible = tiltedReady;
          P.pourStream.position.set(near.base.x, 0, near.base.z);
          P.pourStream.material.color.setHex(isFirst ? 0x6e0820 : 0xb37416);
          P.pourStream.material.emissive.setHex(isFirst ? 0x3b0210 : 0x5c3405);
          const pulse = 0.9 + 0.1 * Math.sin(realT * 22);
          P.pourStream.scale.set(pulse, 1, pulse);
        }
        if (tiltedReady) {
          if (realT > pourCool) { Snd.pour(clamp(near.base.x / 6, -1, 1), isFirst ? wineFill : wineFill2); pourCool = realT + 0.72; }
          if (isFirst) {
            const wasFull = wineFill >= 0.99;
            wineFill = Math.min(1, wineFill + frameReal * 0.62);
            wineSips = Math.round((1 - wineFill) * 3);
            if (!wasFull && wineFill >= 0.99 && on.poke) { winePoured = true; on.poke('红酒倒满啦～放下酒瓶干杯吧'); }
          } else {
            const wasFull2 = wineFill2 >= 0.99;
            wineFill2 = Math.min(1, wineFill2 + frameReal * 0.62);
            wineSips2 = Math.round((1 - wineFill2) * 3);
            if (!wasFull2 && wineFill2 >= 0.99 && on.poke) { winePoured = true; on.poke('这杯也倒满啦～'); }
          }
        }
      } else {
        P.bottle.mesh.position.x = lerp(P.bottle.mesh.position.x, tx, sm);
        P.bottle.mesh.position.y = lerp(P.bottle.mesh.position.y, 1.15, sm);
        P.bottle.mesh.position.z = lerp(P.bottle.mesh.position.z, tz, sm);
        P.bottle.mesh.rotation.z = lerp(P.bottle.mesh.rotation.z, 0, damp(9, frameReal));
        if (P.pourStream) P.pourStream.visible = false;
      }
    } else if (P.pourStream && P.pourStream.visible) {
      P.pourStream.visible = false;
    }
    // Pin liquid base strictly at y=1.13 inside the glass bowl so it NEVER drops onto the table!
    if (P.wineLiquid) {
      P.wineLiquid.visible = wineFill > 0.02;
      if (wineFill > 0.02) {
        const s = lerp(P.wineLiquid.scale.y, wineFill, damp(9, frameReal));
        P.wineLiquid.scale.set(1, s, 1);
        P.wineLiquid.position.y = 1.13 * (1 - s);
      }
    }
    if (P.wineLiquid2) {
      P.wineLiquid2.visible = wineFill2 > 0.02;
      if (wineFill2 > 0.02) {
        const s2 = lerp(P.wineLiquid2.scale.y, wineFill2, damp(9, frameReal));
        P.wineLiquid2.scale.set(1, s2, 1);
        P.wineLiquid2.position.y = 1.13 * (1 - s2);
      }
    }
    // Animate swirling confetti vortex around the spinning holly sprig!
    if (hollySwirls.length) {
      for (let hi = hollySwirls.length - 1; hi >= 0; hi--) {
        const sw = hollySwirls[hi]; sw.age += frameReal;
        const pa = sw.m.geometry.attributes.position.array, k = sw.age / sw.life;
        for (let i = 0; i < sw.items.length; i++) {
          const it = sw.items[i];
          it.a += it.va * frameReal;
          it.r += it.vr * frameReal;
          it.y += it.vy * frameReal;
          pa[i * 3] = sw.cx + Math.cos(it.a) * it.r;
          pa[i * 3 + 1] = it.y;
          pa[i * 3 + 2] = sw.cz + Math.sin(it.a) * it.r;
        }
        sw.m.geometry.attributes.position.needsUpdate = true;
        sw.m.material.opacity = Math.max(0, 1 - k * k);
        if (k >= 1) { scene.remove(sw.m); sw.m.geometry.dispose(); sw.m.material.dispose(); hollySwirls.splice(hi, 1); }
      }
    }
    if (P.luckyCoin && P.luckyCoin.visible) { P.luckyCoin.rotation.y += frameReal * 2.6; P.luckyCoin.position.y = 0.28 + Math.sin(realT * 3.4) * 0.06; }
    if (P.fwShells && P.fwShells.length) {
      for (let s = P.fwShells.length - 1; s >= 0; s--) {
        const sh = P.fwShells[s]; sh.age += frameReal;
        const pa = sh.m.geometry.attributes.position.array, k = sh.age / sh.life;
        for (let i = 0; i < sh.vel.length; i += 3) {
          sh.vel[i] *= (1 - 1.15 * frameReal);
          sh.vel[i + 1] = sh.vel[i + 1] * (1 - 1.1 * frameReal) - 1.9 * frameReal;
          sh.vel[i + 2] *= (1 - 1.15 * frameReal);
          pa[i] += sh.vel[i] * frameReal;
          pa[i + 1] += sh.vel[i + 1] * frameReal;
          pa[i + 2] += sh.vel[i + 2] * frameReal;
        }
        sh.m.geometry.attributes.position.needsUpdate = true;
        sh.m.material.opacity = Math.max(0, 1 - k * k);
        if (k >= 1) { scene.remove(sh.m); sh.m.geometry.dispose(); sh.m.material.dispose(); P.fwShells.splice(s, 1); }
      }
    }
    if (tableSnow && tableSnow.visible) {
      const a = tableSnow.geometry.attributes.position.array;
      for (let i = 0; i < tableSnowPh.length; i++) {
        const o = i * 3;
        a[o] += Math.sin(realT * 0.75 + tableSnowPh[i]) * 0.28 * frameReal;
        a[o + 1] -= (0.65 + (i % 5) * 0.16) * frameReal;
        a[o + 2] += Math.cos(realT * 0.55 + tableSnowPh[i]) * 0.16 * frameReal;
        if (a[o + 1] < 0.05) { a[o + 1] = 8.4; a[o] = R(-9, 9); a[o + 2] = R(-7, 6); }
      }
      tableSnow.geometry.attributes.position.needsUpdate = true;
    }
    // motes drift, and show only where a candle catches them
    const mp = motes.geometry.attributes.position.array, mc = motes.geometry.attributes.color.array, ph = motes.userData.ph;
    for (let i = 0; i < ph.length; i++) { const o = i * 3; mp[o] += Math.sin(simT * 0.21 + ph[i]) * 0.05 * dt + 0.02 * dt; mp[o + 1] += (Math.sin(simT * 0.33 + ph[i] * 2) * 0.05 + 0.03) * dt; mp[o + 2] += Math.cos(simT * 0.17 + ph[i]) * 0.05 * dt;
      if (mp[o + 1] > 5.2) mp[o + 1] = 0.3; if (mp[o] > 8) mp[o] = -8;
      let lit = 0; for (const c of candles) { if (!c.p.mesh.visible) continue; const dx = mp[o] - c.p.base.x, dy = mp[o + 1] - c.top, dz = mp[o + 2] - c.p.base.z; lit += 1 / (1 + (dx * dx + dy * dy + dz * dz) * 0.35); }
      const b = Math.min(1.6, lit) * (0.55 + 0.45 * Math.sin(simT * 1.3 + ph[i] * 5)); mc[o] = 1.6 * b; mc[o + 1] = 1.0 * b; mc[o + 2] = 0.5 * b; }
    motes.geometry.attributes.position.needsUpdate = true; motes.geometry.attributes.color.needsUpdate = true;
  }

  // ---------- particles: confetti, streamers, sparks, smoke, glints ----------
  const dummy = new T.Object3D(), col = new T.Color();
  function Pool(count, material, geometry, scaleK, bowl) {
    bowl = bowl || 0;
    const mesh = new T.InstancedMesh(geometry, material, count); mesh.frustumCulled = false; mesh.castShadow = true; mesh.receiveShadow = true; mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    const p = new Float32Array(count * 3), v = new Float32Array(count * 3), rot = new Float32Array(count * 3), w = new Float32Array(count * 3), sz = new Float32Array(count * 2), st = new Uint8Array(count), ph = new Float32Array(count);
    dummy.scale.set(0, 0, 0); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); for (let i = 0; i < count; i++) { mesh.setMatrixAt(i, dummy.matrix); mesh.setColorAt(i, col.set(0xffffff)); }
    scene.add(mesh); let next = 0, flying = 0;
    function put(i) { dummy.position.set(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]); dummy.rotation.set(rot[i * 3], rot[i * 3 + 1], rot[i * 3 + 2]); dummy.scale.set(sz[i * 2], sz[i * 2 + 1], Math.min(sz[i * 2], sz[i * 2 + 1])); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix); }
    return {
      mesh,
      burst(pos, n, palette, dirX, power) {
        for (let q = 0; q < n; q++) { const i = next; next = (next + 1) % count; if (st[i] !== 1) flying++; st[i] = 1;
          p[i * 3] = pos.x + R(-0.12, 0.12); p[i * 3 + 1] = pos.y + R(-0.1, 0.12); p[i * 3 + 2] = pos.z + R(-0.12, 0.12);
          // a fan: most of it goes up and out through the tear, some of it everywhere
          const a = R(0, 6.283), up = Math.pow(Math.random(), 0.7), sp = R(5, 26) * power * (0.4 + 0.6 * Math.random()), side = Math.random() < 0.5 ? -1 : 1, flat = Math.sqrt(1 - up * up * 0.8);
          v[i * 3] = Math.cos(a) * sp * flat * 0.7 + side * R(0, 9) * power + dirX * R(0, 3); v[i * 3 + 1] = sp * up * 0.95 + 3; v[i * 3 + 2] = Math.sin(a) * sp * flat * 0.6;
          rot[i * 3] = R(0, 6.28); rot[i * 3 + 1] = R(0, 6.28); rot[i * 3 + 2] = R(0, 6.28); w[i * 3] = R(-16, 16); w[i * 3 + 1] = R(-16, 16); w[i * 3 + 2] = R(-7, 7);
          const s = R(0.1, 0.2) * (scaleK || 1); sz[i * 2] = s; sz[i * 2 + 1] = s * (scaleK ? 1 : R(0.5, 1.6)); ph[i] = R(0, 6.28);
          mesh.setColorAt(i, col.set(palette[Math.floor(Math.random() * palette.length)])); }
        mesh.instanceColor.needsUpdate = true;
      },
      swirl(cx, cz, radius, power) {
        let lifted = 0;
        for (let i = 0; i < count; i++) {
          if (st[i] === 0) continue;
          const dx = p[i * 3] - cx, dz = p[i * 3 + 2] - cz, d = Math.hypot(dx, dz);
          if (d > radius) continue;
          if (st[i] === 2) { st[i] = 1; flying++; }
          const ang = Math.atan2(dz, dx) + R(-0.35, 0.35);
          const tx = -Math.sin(ang), tz = Math.cos(ang), rx = Math.cos(ang), rz = Math.sin(ang);
          const falloff = clamp(1 - d / (radius * 1.05), 0.32, 1);
          const sp = (4.2 + R(0, 4.5)) * power * falloff;
          // Local upward swirl with a touch of random outward kick so confetti scatters cleanly on landing!
          v[i * 3] = tx * sp + rx * R(0.4, 3.8) * power;
          v[i * 3 + 2] = tz * sp + rz * R(0.4, 3.8) * power;
          v[i * 3 + 1] = Math.max(v[i * 3 + 1], (2.6 + R(1.0, 3.8)) * power * falloff);
          if (p[i * 3 + 1] < 0.08) p[i * 3 + 1] = 0.08 + R(0, 0.06);
          w[i * 3] = R(-18, 18); w[i * 3 + 1] = R(-18, 18); w[i * 3 + 2] = R(-14, 14);
          lifted++;
        }
        return lifted;
      },
      update(dt) {
        if (!flying) return; let any = false; const bx = portrait ? 5.4 : 10, bz = portrait ? 2.6 : 8;
        const vxObj = activeVortex, vxFade = vxObj ? clamp(1 - vxObj.age / vxObj.life, 0, 1) : 0;
        for (let i = 0; i < count; i++) { if (st[i] !== 1) continue; any = true;
          if (vxObj && vxFade > 0.02) {
            const dx = p[i * 3] - vxObj.cx, dz = p[i * 3 + 2] - vxObj.cz, d = Math.hypot(dx, dz);
            if (d < vxObj.r * 1.45) {
              const inv = d > 0.04 ? 1 / d : 0, tx = -dz * inv, tz = dx * inv;
              const k = vxFade * clamp(1 - d / (vxObj.r * 1.45), 0.2, 1);
              const phase = vxObj.age / vxObj.life;
              // First half: tight local swirling funnel; second half: outward fluttery dispersion!
              if (phase < 0.52) {
                const targetR = 0.55 + (i % 9) * 0.24;
                const pull = (d - targetR) * 6.5 * k;
                v[i * 3] += (tx * 16 * k - dx * inv * pull) * dt;
                v[i * 3 + 2] += (tz * 16 * k - dz * inv * pull) * dt;
                const targetY = 0.65 + ((i * 37) % 100) / 100 * 1.9 * vxFade;
                v[i * 3 + 1] += ((targetY - p[i * 3 + 1]) * 8.0 + 9.0) * k * dt;
              } else {
                const spread = (3.4 + (i % 5) * 1.35) * k;
                v[i * 3] += (dx * inv * spread + tx * 4.5 * k) * dt;
                v[i * 3 + 2] += (dz * inv * spread + tz * 4.5 * k) * dt;
              }
            }
          }
          const f = Math.exp(-2.6 * dt); v[i * 3] *= f; v[i * 3 + 2] *= f; v[i * 3 + 1] = v[i * 3 + 1] * Math.exp(-2.0 * dt) - 11 * dt;
          if (v[i * 3 + 1] < -2.4) v[i * 3 + 1] = -2.4 + Math.sin(simT * 5 + ph[i]) * 0.7;
          const sway = Math.sin(simT * 4.2 + ph[i]) * 1.2; p[i * 3] += (v[i * 3] + sway * Math.cos(ph[i])) * dt; p[i * 3 + 1] += v[i * 3 + 1] * dt; p[i * 3 + 2] += (v[i * 3 + 2] + sway * Math.sin(ph[i])) * dt;
          p[i * 3] = clamp(p[i * 3], -bx, bx); p[i * 3 + 2] = clamp(p[i * 3 + 2], -bz, bz);
          const tum = Math.min(1, 0.25 + Math.hypot(v[i * 3], v[i * 3 + 1], v[i * 3 + 2]) * 0.2); rot[i * 3] += w[i * 3] * dt * tum; rot[i * 3 + 1] += w[i * 3 + 1] * dt * tum; rot[i * 3 + 2] += w[i * 3 + 2] * dt * tum;
          if (p[i * 3 + 1] <= 0.016) { p[i * 3 + 1] = 0.014 + (i % 40) * 0.0005 + (bowl < 0 ? -bowl * 0.2 * Math.max(sz[i * 2], sz[i * 2 + 1]) : 0); st[i] = 2; flying--; rot[i * 3] = -Math.PI / 2 + R(-0.1, 0.1); rot[i * 3 + 1] = R(-0.1, 0.1); if (Math.random() < 0.3) Snd.patter(); }
          put(i); }
        if (any) mesh.instanceMatrix.needsUpdate = true;
      },
      get flying() { return flying; },
    };
  }
  let pools = [], sparks, sparkData, smoke = [], shock, glints = [], glintT = 0, bangAt = -1;
  // streamers: chains of points dragged out behind a thrown head, drawn as twisting ribbons
  const ST = { N: 9, SEG: 22, L: 0.16, mesh: null, p: null, v: null, live: false, t: 0, tw: [] };
  function buildStreamers() {
    const n = ST.N * ST.SEG; ST.p = new Float32Array(n * 3); ST.v = new Float32Array(n * 3);
    const g = new T.BufferGeometry(), pos = new Float32Array(n * 2 * 3), colr = new Float32Array(n * 2 * 3), idx = [];
    const pal = [[0.9, 0.08, 0.1], [0.95, 0.7, 0.1], [0.1, 0.6, 0.3], [0.2, 0.4, 0.95], [0.95, 0.35, 0.65], [0.95, 0.9, 0.8], [0.9, 0.08, 0.1], [0.95, 0.7, 0.1], [0.55, 0.3, 0.9]];
    for (let s = 0; s < ST.N; s++) { ST.tw.push(R(0, 6.28)); for (let i = 0; i < ST.SEG; i++) { const k = (s * ST.SEG + i) * 2; for (let q = 0; q < 2; q++) { const sh = q ? 1 : 0.72; colr[(k + q) * 3] = pal[s][0] * sh; colr[(k + q) * 3 + 1] = pal[s][1] * sh; colr[(k + q) * 3 + 2] = pal[s][2] * sh; }
        if (i < ST.SEG - 1) idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); } }
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(colr, 3)); g.setIndex(idx);
    ST.mesh = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.1, side: T.DoubleSide, envMapIntensity: 0.8 })); ST.mesh.frustumCulled = false; ST.mesh.castShadow = true; ST.mesh.receiveShadow = true; ST.mesh.visible = false; scene.add(ST.mesh);
  }
  function launchStreamers(pos, dirX, power) {
    ST.live = true; ST.t = 0; ST.mesh.visible = true;
    for (let s = 0; s < ST.N; s++) { const a = R(0, 6.283), sp = R(9, 17) * power, side = s % 2 ? 1 : -1;
      for (let i = 0; i < ST.SEG; i++) { const o = (s * ST.SEG + i) * 3; ST.p[o] = pos.x + R(-0.02, 0.02); ST.p[o + 1] = pos.y + R(-0.02, 0.02); ST.p[o + 2] = pos.z + R(-0.02, 0.02); ST.v[o] = ST.v[o + 1] = ST.v[o + 2] = 0; }
      const o = s * ST.SEG * 3; ST.v[o] = Math.cos(a) * sp * 0.45 + side * R(2, 7) + dirX * 2; ST.v[o + 1] = R(9, 15) * power; ST.v[o + 2] = Math.sin(a) * sp * 0.4 + R(0, 2.5) * (portrait ? 0 : 1); }
  }
  const sA = V(0, 0, 0), sB = V(0, 0, 0), sT = V(0, 0, 0), yUp = V(0, 1, 0);
  function updateStreamers(dt) {
    if (!ST.live) return; ST.t += dt; const P3 = ST.p, V3 = ST.v, bx = portrait ? 5.3 : 9.5, bz = portrait ? 2.5 : 7;
    if (dt > 0) for (let s = 0; s < ST.N; s++) {
      for (let i = 0; i < ST.SEG; i++) { const o = (s * ST.SEG + i) * 3, head = i === 0, dr = Math.exp(-(head ? 1.7 : 3.2) * dt);
        V3[o] *= dr; V3[o + 2] *= dr; V3[o + 1] = V3[o + 1] * Math.exp(-(head ? 1.2 : 2.6) * dt) - (head ? 20 : 9) * dt;
        if (!head) { V3[o] += Math.sin(simT * 6 + i * 0.8 + s) * 2.2 * dt; V3[o + 2] += Math.cos(simT * 5 + i * 0.7 + s * 2) * 2.2 * dt; }
        P3[o] += V3[o] * dt; P3[o + 1] += V3[o + 1] * dt; P3[o + 2] += V3[o + 2] * dt;
        const fl = 0.02 + (i % 2) * 0.004 + s * 0.002; if (P3[o + 1] < fl) { P3[o + 1] = fl; V3[o + 1] = 0; const fr = Math.exp(-9 * dt); V3[o] *= fr; V3[o + 2] *= fr; }
        P3[o] = clamp(P3[o], -bx, bx); P3[o + 2] = clamp(P3[o + 2], -bz, bz); }
      for (let it = 0; it < 2; it++) for (let i = 1; i < ST.SEG; i++) { const o = (s * ST.SEG + i) * 3, q = o - 3; let dx = P3[o] - P3[q], dy = P3[o + 1] - P3[q + 1], dz = P3[o + 2] - P3[q + 2]; const len = Math.hypot(dx, dy, dz);
        if (len > ST.L) { const k = (len - ST.L) / len; dx *= k; dy *= k; dz *= k; P3[o] -= dx; P3[o + 1] -= dy; P3[o + 2] -= dz; const c = 0.6 / dt; V3[o] -= dx * c; V3[o + 1] -= dy * c; V3[o + 2] -= dz * c; } }
    }
    const pos = ST.mesh.geometry.attributes.position.array, wd = 0.055;
    for (let s = 0; s < ST.N; s++) for (let i = 0; i < ST.SEG; i++) { const o = (s * ST.SEG + i) * 3, a = (s * ST.SEG + Math.max(0, i - 1)) * 3, b = (s * ST.SEG + Math.min(ST.SEG - 1, i + 1)) * 3;
      sT.set(P3[b] - P3[a], P3[b + 1] - P3[a + 1], P3[b + 2] - P3[a + 2]); if (sT.lengthSq() < 1e-8) sT.set(1, 0, 0); sT.normalize();
      sA.crossVectors(sT, yUp); if (sA.lengthSq() < 1e-6) sA.set(0, 0, 1); sA.normalize(); sB.crossVectors(sT, sA);
      const lying = P3[o + 1] < 0.05 ? 1 : 0, tw = lying ? 0 : ST.tw[s] + i * 0.75, cx = Math.cos(tw) * wd, cy = Math.sin(tw) * wd, k = (s * ST.SEG + i) * 6;
      const ox = sA.x * cx + sB.x * cy, oy = sA.y * cx + sB.y * cy, oz = sA.z * cx + sB.z * cy;
      pos[k] = P3[o] - ox; pos[k + 1] = P3[o + 1] - oy; pos[k + 2] = P3[o + 2] - oz; pos[k + 3] = P3[o] + ox; pos[k + 4] = P3[o + 1] + oy; pos[k + 5] = P3[o + 2] + oz; }
    ST.mesh.geometry.attributes.position.needsUpdate = true; ST.mesh.geometry.computeVertexNormals();
    if (ST.t > 9) ST.live = false;
  }
  function buildFx() {
    // no scrap of paper is flat: each shape is bent and twisted a little, so light falls across it and its edges stand off the table
    const curl = (g, k, tw) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, k * x * x + tw * x * y + k * 0.35 * y * y); } g.computeVertexNormals(); return g; };
    const rect = curl(new T.PlaneGeometry(1, 1, 4, 3), 0.6, 0.45), disc = curl(new T.CircleGeometry(0.5, 14), 0.5, -0.3);
    const star = new T.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? 0.22 : 0.52; i ? star.lineTo(Math.cos(a) * r, Math.sin(a) * r) : star.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    const paperM = () => new T.MeshStandardMaterial({ roughness: 0.75, metalness: 0, side: T.DoubleSide }), foilM = () => new T.MeshStandardMaterial({ roughness: 0.16, metalness: 1, side: T.DoubleSide, envMapIntensity: 2.6 });
    pools = [Pool(380, paperM(), rect), Pool(170, paperM(), disc, 0.85), Pool(170, foilM(), curl(new T.PlaneGeometry(1, 1, 4, 3), -0.5, 0.8), 0, -0.5), Pool(90, foilM(), curl(new T.ShapeGeometry(star), 0.55, 0.3), 1.25)];
    buildStreamers();
    const n = 180, g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 6), 3)); g.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 6), 3));
    sparks = new T.LineSegments(g, new T.LineBasicMaterial({ vertexColors: true, blending: T.AdditiveBlending, depthWrite: false, transparent: true })); sparks.frustumCulled = false; sparks.visible = false; scene.add(sparks);
    sparkData = { p: new Float32Array(n * 3), v: new Float32Array(n * 3), life: new Float32Array(n), max: new Float32Array(n), n };
    const st = dotTex('glow');
    for (let i = 0; i < 22; i++) { const s = new T.Sprite(new T.SpriteMaterial({ map: st, color: new T.Color(0.62, 0.55, 0.5), transparent: true, opacity: 0, depthWrite: false })); s.visible = false; scene.add(s); smoke.push({ s, t: 9, v: V(0, 0, 0), sz: 1, life: 1.6, a: 0.2 }); }
    shock = new T.Mesh(new T.RingGeometry(0.9, 1, 64), new T.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false })); shock.rotation.x = -Math.PI / 2; shock.position.y = 0.03; shock.visible = false; shock.userData.t = 9; scene.add(shock);
    const gt = dotTex('star');
    for (let i = 0; i < 14; i++) { const s = new T.Sprite(new T.SpriteMaterial({ map: gt, blending: T.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true, opacity: 0, color: new T.Color(3, 2.6, 2) })); s.visible = false; scene.add(s); glints.push({ s, t: 9, life: 0.2, sz: 0.4 }); }
    flashLight = new T.PointLight(0xffe6c0, 0, 40, 1.4); scene.add(flashLight);
  }
  let sparkNext = 0, aerial = [];
  function emitSparks(pos, n, dirX, speed) {
    const D = sparkData;
    for (let q = 0; q < n; q++) { const i = sparkNext; sparkNext = (sparkNext + 1) % D.n; const o = i * 3, a = R(0, 6.283), b = R(-0.25, 1), s = R(8, 46) * (Math.random() < 0.3 ? 1 : 0.5) * speed, fl = Math.sqrt(1 - b * b * 0.6);
      D.p[o] = pos.x; D.p[o + 1] = pos.y; D.p[o + 2] = pos.z; D.v[o] = Math.cos(a) * s * fl + dirX * R(-4, 10); D.v[o + 1] = b * s * 0.7 + 2; D.v[o + 2] = Math.sin(a) * s * fl * 0.8; D.max[i] = D.life[i] = R(0.18, 0.75); }
    sparks.visible = true;
  }
  function fxBang(pos, dirX, power) {
    flashLight.position.set(pos.x, pos.y + 0.5, pos.z); flashI = 1; bangAt = realT;
    v2.copy(pos).project(camera); Post.shockC.set(v2.x * 0.5 + 0.5, v2.y * 0.5 + 0.5);
    emitSparks(pos, sparkData.n - 40, dirX, 1);
    // the snap is a strip of gunpowder: a ball of flame for a moment, and what is left of it going up
    for (let q = 0; q < 14; q++) { v2.set(pos.x + R(-0.3, 0.3), pos.y + R(-0.1, 0.2), pos.z + R(-0.15, 0.15)); firePuff(v2, R(0.4, 0.75) * power, 0.2, 1.6); } for (let q = 0; q < 30; q++) fireEmber(pos, 0.25, 3.4);
    smoke.forEach((m, i) => { const ground = i >= 12; m.t = -R(0, 0.05); m.s.material.color.setRGB(0.62, 0.55, 0.5); m.life = ground ? 1.1 : R(1.8, 3.2); m.a = ground ? 0.1 : 0.17; m.s.position.set(pos.x + R(-0.25, 0.25), ground ? 0.12 : pos.y + R(-0.1, 0.25), pos.z + R(-0.25, 0.25));
      if (ground) { const a = i / 10 * 6.283; m.v.set(Math.cos(a) * R(5, 8), 0.3, Math.sin(a) * R(5, 8)); } else m.v.set(R(-1.2, 1.2) + dirX * R(0, 2), R(0.6, 2.4), R(-0.9, 0.9));
      m.sz = R(0.5, 1.1); m.s.visible = true; m.s.material.rotation = R(0, 6); });
    if (!Post.ok) { shock.position.set(pos.x, 0.03, pos.z); shock.userData.t = 0; shock.visible = true; }
    const w = WRAPS.find(x => x.id === spec.wrap) || WRAPS[0], party = ['#e23b32', '#1fa85a', '#f4c531', '#3f76e0', '#ee6fb4', '#8f5ce0', '#fbf4e2'];
    if (spec.golden) { const au = ['#e7bd62', '#f4d98a', '#fbf4e2', '#c9972e', '#ffdf8a'];
      pools[0].burst(pos, 300, au, dirX, power); pools[1].burst(pos, 150, au, dirX, power); pools[2].burst(pos, 150, au, dirX, power); pools[3].burst(pos, 85, au, dirX, power);
      // and then it keeps going off, up in the air
      aerial = []; for (let k = 0; k < 5; k++) aerial.push({ at: simT + 0.16 + k * 0.17 + R(0, 0.05), p: V(pos.x + R(-4.2, 4.2) * (portrait ? 0.8 : 1), R(2.2, 4.2), pos.z + R(-1.6, 1.2) * (portrait ? 1 : 1.4)) });
    } else {
      pools[0].burst(pos, 230, party.concat(['#fbf4e2', w.base]), dirX, power); pools[1].burst(pos, 110, party, dirX, power);
      pools[2].burst(pos, 95, ['#e7bd62', '#f3f3f6', w.base, w.accent, '#ffdf8a'], dirX, power); pools[3].burst(pos, 55, ['#e7bd62', '#ffdf8a', '#f3f3f6'], dirX, power);
    }
    launchStreamers(pos, dirX, power); kickProps(pos, power);
  }
  function updateFx(dt, realDt) {
    if (activeVortex) { activeVortex.age += realDt; if (activeVortex.age >= activeVortex.life) activeVortex = null; }
    for (const p of pools) p.update(dt); updateStreamers(dt);
    if (aerial.length) { for (const a of aerial) if (!a.done && simT >= a.at) { a.done = true; emitSparks(a.p, 46, 0, 0.75); pools[3].burst(a.p, 26, ['#e7bd62', '#ffdf8a', '#fbf4e2'], 0, 0.55); pools[2].burst(a.p, 34, ['#e7bd62', '#f4d98a', '#fbf4e2'], 0, 0.55);
        flashLight.position.copy(a.p); flashI = Math.max(flashI, 0.55); Snd.firework(clamp(a.p.x / 6, -1, 1)); camKick = Math.max(camKick, 0.35); }
      if (aerial.every(a => a.done)) aerial = []; }
    if (flashI > 0.001) { flashI *= Math.exp(-13 * realDt); flashLight.intensity = flashI * 800; } else flashLight.intensity = 0;
    // what the lens does when it goes off
    if (bangAt >= 0) { const t = realT - bangAt, k = reduced ? 0.3 : 1; Post.flash = 1.5 * Math.exp(-t * 17) * k; Post.ca = 0.022 * Math.exp(-t * 4.5) * k; Post.radial = 0.07 * Math.exp(-t * 6) * k; Post.shockR = t * 1.5; Post.shockK = 0.045 * Math.exp(-t * 3.2) * k; Post.streak = 0.05 + 1.5 * Math.exp(-t * 4.2) * k; if (t > 3) { bangAt = -1; Post.flash = Post.ca = Post.radial = Post.shockK = 0; Post.streak = 0.05; } }
    if (sparks.visible) { const sp = sparks.geometry.attributes.position.array, sc = sparks.geometry.attributes.color.array, D = sparkData; let any = false;
      for (let i = 0; i < D.n; i++) { const o = i * 3, q = i * 6; if (D.life[i] <= 0) { if (sc[q] !== 0) { for (let k = 0; k < 6; k++) sc[q + k] = 0; } continue; } any = true; D.life[i] -= dt;
        const f = Math.exp(-4.2 * dt); D.v[o] *= f; D.v[o + 2] *= f; D.v[o + 1] = D.v[o + 1] * f - 26 * dt;
        D.p[o] += D.v[o] * dt; D.p[o + 1] += D.v[o + 1] * dt; D.p[o + 2] += D.v[o + 2] * dt;
        if (D.p[o + 1] < 0.03) { D.p[o + 1] = 0.03; D.v[o + 1] = Math.abs(D.v[o + 1]) * 0.45; D.life[i] *= 0.75; }
        const tl = 0.028; sp[q] = D.p[o]; sp[q + 1] = D.p[o + 1]; sp[q + 2] = D.p[o + 2]; sp[q + 3] = D.p[o] - D.v[o] * tl; sp[q + 4] = Math.max(0.03, D.p[o + 1] - D.v[o + 1] * tl); sp[q + 5] = D.p[o + 2] - D.v[o + 2] * tl;
        const l = clamp(D.life[i] / D.max[i], 0, 1), hot = l * l; sc[q] = 14 * l; sc[q + 1] = (4 + 7 * hot) * l; sc[q + 2] = (0.8 + 5 * hot) * l; sc[q + 3] = 5 * l; sc[q + 4] = 1.6 * l; sc[q + 5] = 0.3 * l; }
      sparks.geometry.attributes.position.needsUpdate = true; sparks.geometry.attributes.color.needsUpdate = true; if (!any) sparks.visible = false; }
    for (const m of smoke) { if (!m.s.visible) continue; m.t += dt; if (m.t < 0) continue; const k = m.t / m.life; if (k >= 1) { m.s.visible = false; continue; } m.s.position.addScaledVector(m.v, dt); m.v.multiplyScalar(Math.exp(-2.4 * dt)); m.v.y += 0.25 * dt; const sc = m.sz * (0.5 + Math.sqrt(k) * 3.4); m.s.scale.set(sc, sc, 1); m.s.material.opacity = m.a * (1 - k) * (1 - k) * Math.min(1, m.t * 18); m.s.material.rotation += dt * 0.3; }
    if (shock.visible) { shock.userData.t += dt; const k = shock.userData.t / 0.55; if (k >= 1) shock.visible = false; else { const sc = 0.4 + k * 9; shock.scale.set(sc, sc, 1); shock.material.opacity = 0.25 * (1 - k) * (1 - k); } }
    // glints: the foil catching a candle
    const w = WRAPS.find(x => x.id === spec.wrap) || WRAPS[0];
    glintT -= realDt; const busy = sim.torn < 0 ? sim.strain + (sim.grabs[0] || sim.grabs[1] ? 0.3 : 0) : 0.5;
    if (w.metal && glintT <= 0 && dimK > 0.9 && crackerGroup.visible) { glintT = R(0.05, 0.5) / (0.4 + busy * 4); const g = glints.find(x => x.t >= x.life); if (g) { const st = strips[Math.floor(Math.random() * 3)], k = Math.floor(Math.random() * st.n), pa = st.pos, na = st.g.attributes.normal.array;
        v1.set(pa[k * 3], pa[k * 3 + 1], pa[k * 3 + 2]); v2.copy(camera.position).sub(v1).normalize(); const facing = na[k * 3] * v2.x + na[k * 3 + 1] * v2.y + na[k * 3 + 2] * v2.z;
        if (facing > 0.45 && na[k * 3 + 1] > 0.1) { g.t = 0; g.life = R(0.12, 0.3); g.sz = R(0.2, 0.55) * (portrait ? 1.3 : 1); g.s.position.copy(v1).addScaledVector(v2, 0.05); g.s.visible = true; g.s.material.rotation = R(0, 1.5); } } }
    for (const g of glints) { if (!g.s.visible) continue; g.t += realDt; const k = g.t / g.life; if (k >= 1) { g.s.visible = false; continue; } const a = Math.sin(k * Math.PI); g.s.material.opacity = a * 0.9; g.s.scale.setScalar(g.sz * (0.5 + a * 0.6)); }
  }

  // ---------- fire: puffs of flame, embers, smoke, firelight, and the shimmer in the air above it ----------
  const Fire = { puffs: null, embers: null, light: null, pd: null, ed: null, pn: 0, en: 0, heat: [], lightK: 0, lightP: V(0, 0, 0) };
  function buildFire() {
    const N = 120, g = new T.InstancedBufferGeometry(), q = new T.PlaneGeometry(1, 1);
    g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
    g.setAttribute('iPos', new T.InstancedBufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('iPar', new T.InstancedBufferAttribute(new Float32Array(N * 4), 4)); g.instanceCount = N;
    Fire.puffs = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { time: { value: 0 }, power: { value: 2.3 } }, blending: T.NormalBlending, premultipliedAlpha: true, depthWrite: false, transparent: true,
      vertexShader: 'attribute vec3 iPos; attribute vec4 iPar; varying vec2 vUv; varying vec4 vPar; void main(){ vUv = uv; vPar = iPar; vec4 mv = modelViewMatrix * vec4(iPos, 1.0); mv.xy += position.xy * vec2(iPar.y, iPar.y * iPar.w); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform float time, power; varying vec2 vUv; varying vec4 vPar;' + GLSL_NOISE + `
        void main(){
          float age = vPar.x; vec2 p = (vUv - 0.5) * 2.0;
          float n = fbm(vec2(p.x * 1.5 + vPar.z * 17.0, p.y * 1.5 - time * 2.3 + vPar.z * 5.0));
          float r = length(p * vec2(1.0, 0.86)) + (n - 0.5) * 0.75;
          float f = smoothstep(1.0, 0.12, r) * smoothstep(0.0, 0.14, age) * (1.0 - smoothstep(0.4, 1.0, age));
          float heat = f * (1.0 - age * 0.7);
          vec3 col = mix(vec3(0.6, 0.05, 0.0), vec3(1.0, 0.33, 0.03), smoothstep(0.04, 0.36, heat));
          col = mix(col, vec3(1.0, 0.66, 0.18), smoothstep(0.4, 0.8, heat)); col = mix(col, vec3(1.0, 0.9, 0.62), smoothstep(0.88, 1.0, heat));
          gl_FragColor = vec4(col * f * f * power, f * 0.5);
        }` }));
    Fire.puffs.frustumCulled = false; Fire.puffs.visible = false; Fire.puffs.renderOrder = 4; scene.add(Fire.puffs);
    Fire.pd = { N, p: new Float32Array(N * 3), v: new Float32Array(N * 3), age: new Float32Array(N).fill(1), life: new Float32Array(N).fill(1), size: new Float32Array(N), seed: new Float32Array(N), live: 0 };
    // embers: bright flecks that ride the hot air up and go out
    const M = 110, eg = new T.BufferGeometry(); eg.setAttribute('position', new T.BufferAttribute(new Float32Array(M * 3), 3)); eg.setAttribute('aPar', new T.BufferAttribute(new Float32Array(M * 3), 3));
    Fire.embers = new T.Points(eg, new T.ShaderMaterial({ uniforms: { px: { value: 600 }, time: { value: 0 } }, blending: T.AdditiveBlending, depthWrite: false, transparent: true,
      vertexShader: 'attribute vec3 aPar; uniform float px; varying vec3 vPar; void main(){ vPar = aPar; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = max(1.5, aPar.y * px / max(0.1, -mv.z)) * step(aPar.x, 0.999); gl_Position = projectionMatrix * mv; }',
      fragmentShader: `uniform float time; varying vec3 vPar;
        void main(){ float d = length(gl_PointCoord - 0.5) * 2.0, a = smoothstep(1.0, 0.1, d), l = 1.0 - vPar.x;
          float fl = 0.65 + 0.35 * sin(time * 31.0 + vPar.z * 40.0);
          vec3 col = mix(vec3(1.0, 0.16, 0.02), vec3(1.0, 0.62, 0.2), l * l) * (1.5 + 9.0 * l * l) * fl;
          gl_FragColor = vec4(col * a * smoothstep(0.0, 0.25, l), a); }` }));
    Fire.embers.frustumCulled = false; Fire.embers.visible = false; scene.add(Fire.embers);
    Fire.ed = { N: M, v: new Float32Array(M * 3), age: new Float32Array(M).fill(1), life: new Float32Array(M).fill(1), seed: new Float32Array(M), live: 0 };
    { const a = eg.attributes.aPar.array; for (let i = 0; i < M; i++) a[i * 3] = 1; }
    Fire.light = new T.PointLight(0xff7424, 0, 13, 1.7); scene.add(Fire.light);
    Fire.heat = Post.heat;
  }
  function firePuff(pos, size, life, vy) {
    const D = Fire.pd, i = Fire.pn; Fire.pn = (Fire.pn + 1) % D.N; const o = i * 3;
    D.p[o] = pos.x; D.p[o + 1] = pos.y; D.p[o + 2] = pos.z; D.v[o] = R(-0.25, 0.25); D.v[o + 1] = vy * R(0.8, 1.25); D.v[o + 2] = R(-0.25, 0.25);
    D.age[i] = 0; D.life[i] = life * R(0.8, 1.25); D.size[i] = size * R(0.8, 1.25); D.seed[i] = Math.random(); Fire.puffs.visible = true;
  }
  function fireEmber(pos, spread, vy) {
    const D = Fire.ed, i = Fire.en; Fire.en = (Fire.en + 1) % D.N; const o = i * 3, pa = Fire.embers.geometry.attributes.position.array, ap = Fire.embers.geometry.attributes.aPar.array;
    pa[o] = pos.x + R(-spread, spread); pa[o + 1] = pos.y + R(0, spread * 0.5); pa[o + 2] = pos.z + R(-spread, spread);
    D.v[o] = R(-0.5, 0.5); D.v[o + 1] = vy * R(0.6, 1.5); D.v[o + 2] = R(-0.5, 0.5); D.age[i] = 0; D.life[i] = R(0.7, 2.1); D.seed[i] = Math.random();
    ap[o] = 0; ap[o + 1] = R(0.028, 0.065); ap[o + 2] = D.seed[i]; Fire.embers.visible = true;
  }
  // smoke comes from the pool the bang uses. tone: 1 is pale powder smoke, lower is sooty
  function puffSmoke(pos, vy, sz, life, a, tone) {
    const m = smoke.find(x => !x.s.visible); if (!m) return;
    m.t = 0; m.life = life; m.a = a; m.sz = sz; m.s.position.copy(pos); m.v.set(R(-0.12, 0.12), vy, R(-0.12, 0.12)); m.s.material.color.setRGB(0.62 * tone, 0.55 * tone, 0.5 * tone); m.s.material.opacity = 0; m.s.visible = true;
  }
  const hv = V(0, 0, 0);
  function heatAt(i, p, radius, k) {
    const h = Fire.heat[i]; if (!(k > 0.01)) { h.w = 0; return; }
    const d = camera.position.distanceTo(p); hv.copy(p).project(camera); if (hv.z > 1 || d < 0.1) { h.w = 0; return; }
    h.set(hv.x * 0.5 + 0.5, hv.y * 0.5 + 0.5, radius / (d * Math.tan(camera.fov * Math.PI / 360) * 2), k);
  }
  function updateFire(realDt, simDt) {
    const dt = Math.min(simDt, 0.05);
    if (Fire.puffs.visible) { const D = Fire.pd, ip = Fire.puffs.geometry.attributes.iPos, ia = Fire.puffs.geometry.attributes.iPar, P3 = ip.array, A = ia.array; let live = 0;
      for (let i = 0; i < D.N; i++) { const o = i * 3, q = i * 4; if (D.age[i] >= 1) { A[q] = 1; A[q + 1] = 0; continue; } live++;
        D.age[i] = Math.min(1, D.age[i] + dt / D.life[i]); const k = D.age[i];
        D.v[o + 1] += 2.6 * dt; D.v[o] *= 1 - 1.5 * dt; D.v[o + 2] *= 1 - 1.5 * dt;
        D.p[o] += D.v[o] * dt; D.p[o + 1] += D.v[o + 1] * dt; D.p[o + 2] += D.v[o + 2] * dt;
        P3[o] = D.p[o]; P3[o + 1] = D.p[o + 1]; P3[o + 2] = D.p[o + 2];
        A[q] = k; A[q + 1] = D.size[i] * (0.55 + 0.9 * Math.sin(Math.min(1, k * 1.5) * 1.5708) - 0.45 * k * k); A[q + 2] = D.seed[i]; A[q + 3] = 1.25 + k * 0.5; }
      ip.needsUpdate = true; ia.needsUpdate = true; Fire.puffs.material.uniforms.time.value += dt; if (!live) Fire.puffs.visible = false; }
    if (Fire.embers.visible) { const D = Fire.ed, pa = Fire.embers.geometry.attributes.position, ap = Fire.embers.geometry.attributes.aPar, Pa = pa.array, A = ap.array; let live = 0;
      for (let i = 0; i < D.N; i++) { const o = i * 3; if (D.age[i] >= 1) continue; live++;
        D.age[i] = Math.min(1, D.age[i] + dt / D.life[i]); const s = D.seed[i] * 40, t = realT;
        D.v[o] += Math.sin(t * 3.1 + s) * 2.2 * dt; D.v[o + 2] += Math.cos(t * 2.7 + s * 1.7) * 2.2 * dt; D.v[o + 1] += (0.9 - D.age[i] * 1.6) * dt;
        const f = 1 - 1.1 * dt; D.v[o] *= f; D.v[o + 1] *= f; D.v[o + 2] *= f;
        Pa[o] += D.v[o] * dt; Pa[o + 1] += D.v[o + 1] * dt; Pa[o + 2] += D.v[o + 2] * dt; A[o] = D.age[i]; }
      pa.needsUpdate = true; ap.needsUpdate = true; const u = Fire.embers.material.uniforms; u.time.value = realT; renderer.getDrawingBufferSize(bufSize); u.px.value = bufSize.y / (2 * Math.tan(camera.fov * Math.PI / 360)); if (!live) Fire.embers.visible = false; }
    // firelight is never steady
    const fl = 0.78 + 0.22 * Math.sin(realT * 17.3) * Math.sin(realT * 7.1 + 1.3) + 0.12 * Math.sin(realT * 41.0);
    Fire.light.intensity = 8.5 * Fire.lightK * fl;
    // the eye stops down when something bright is close
    Post.adapt = lerp(Post.adapt, 1 - 0.36 * Fire.lightK - 0.14 * gag.cam * (1 - Fire.lightK), damp(Fire.lightK > 0.05 ? 3 : 1.2, realDt)); Fire.light.position.copy(Fire.lightP);
    // where the air shimmers: over each candle, over the pudding, over anything burning
    for (let i = 0; i < 3; i++) { const c = candles[i]; hv.set(c.p.mesh.position.x, c.top + 0.5, c.p.mesh.position.z); v2.copy(hv); heatAt(i, v2, 0.2, c.p.mesh.visible ? 0.42 * c.lit : 0); }
    v2.set(P.pud.mesh.position.x, 1.75, P.pud.mesh.position.z); heatAt(3, v2, 0.6, P.pud.mesh.visible ? 0.5 * pudLit : 0);
    v2.copy(Fire.lightP); v2.y += 0.5; heatAt(4, v2, 0.7, Fire.lightK * 1.6);
    Post.heatUp = portrait ? 0 : 1;
  }

  // ---------- the toy, played on the table ----------
  // The six toy engines keep their own 2D rules; this stage draws whatever they describe as real things on the cloth:
  // a ball, sprouts, cardboard standees, cards, blocks. Top-down games lie on a felt mat, side-on games stand up like a toy theatre.
  const Toy = { on: false, hid: null, cam: 0, game: null, spec: null, view: 'flat', gy: 452, ended: false, stage: null, pose: V(0, 0, 0), look: V(0, 0, 0), up: V(0, 1, 0) };
  const TS = 0.01, GROUND = 0.07, tex = new Map(), E = {}; let tMat, tBack, tBackTex, tBackCv, tMatTex, tMatCv, tMatBump, tLight, tFootLight, tSnow, tSnowPh = [], tSpark, tSparkPh = [], tTheatre, tBulbs = [], tCandles = [], tFlatDeco, tRails = [], tGly = [], tSpr = [], tPud = [], tBall, tDisc = [], tBox = [], tCard = [], tDot = [], nG = 0, nS = 0, nP = 0, nD = 0, nB = 0, nC = 0, nO = 0;
  function glyphTex(g) { let t = tex.get(g); if (!t) { t = canvasTex(glyphCanvas(g, 112), true); tex.set(g, t); } return t; }
  function buildStage() {
    const st = Toy.stage = new T.Group(); st.visible = false; scene.add(st);
    tMatCv = document.createElement('canvas'); tMatCv.width = 512; tMatCv.height = 640; tMatTex = canvasTex(tMatCv, true);
    // Procedural PBR textures for the Victorian miniature toy theatre
    function makeTheatreWood() {
      const S = 512, cc = document.createElement('canvas'), cr = document.createElement('canvas');
      cc.width = cc.height = cr.width = cr.height = S;
      const c = cc.getContext('2d'), r = cr.getContext('2d'), rnd = seeded(73);
      c.fillStyle = '#33140b'; c.fillRect(0, 0, S, S);
      r.fillStyle = 'rgb(0,95,0)'; r.fillRect(0, 0, S, S);
      for (let i = 0; i < 360; i++) {
        const y = rnd() * S, a = 0.04 + rnd() * 0.14, warm = rnd() < 0.45;
        c.strokeStyle = warm ? 'rgba(165,86,38,' + a + ')' : 'rgba(16,4,1,' + (a * 1.3) + ')';
        c.lineWidth = 0.6 + rnd() * rnd() * 3.2;
        const ph = rnd() * 6.28, am = rnd() * 6, fq = 0.004 + rnd() * 0.007;
        c.beginPath(); for (let x = -6; x <= S + 6; x += 18) { const yy = y + Math.sin(x * fq + ph) * am; x < 0 ? c.moveTo(x, yy) : c.lineTo(x, yy); } c.stroke();
        if (i % 3 === 0) {
          r.strokeStyle = 'rgb(0,' + Math.round(70 + rnd() * 65) + ',0)'; r.globalAlpha = 0.35; r.lineWidth = 1.5 + rnd() * 3;
          r.beginPath(); r.moveTo(0, y); r.lineTo(S, y + Math.sin(ph) * am); r.stroke(); r.globalAlpha = 1;
        }
      }
      for (let k = 0; k < 2; k++) {
        const cx = rnd() * S, cy = S * (0.25 + rnd() * 0.5);
        for (let q = 1; q < 7; q++) {
          c.strokeStyle = 'rgba(14,4,1,' + (0.05 + rnd() * 0.05) + ')'; c.lineWidth = 1.2;
          c.beginPath(); c.ellipse(cx, cy, 44 * q + rnd() * 14, 4.5 * q + rnd() * 2, 0, 0, 6.283); c.stroke();
        }
      }
      const map = canvasTex(cc, true), rough = canvasTex(cr, false);
      for (const t of [map, rough]) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1.5, 2.2); t.anisotropy = 4; }
      return { map, rough };
    }
    function makeVelvetTex() {
      const S = 512, cc = document.createElement('canvas'), cb = document.createElement('canvas');
      cc.width = cc.height = cb.width = cb.height = S;
      const c = cc.getContext('2d'), b = cb.getContext('2d'), rnd = seeded(91);
      const g = c.createLinearGradient(0, 0, S, 0);
      g.addColorStop(0, '#4c0710'); g.addColorStop(0.22, '#7b0f1c'); g.addColorStop(0.5, '#590813'); g.addColorStop(0.78, '#83111f'); g.addColorStop(1, '#48060f');
      c.fillStyle = g; c.fillRect(0, 0, S, S);
      b.fillStyle = '#808080'; b.fillRect(0, 0, S, S);
      for (let i = 0; i < 3800; i++) {
        const x = rnd() * S, y = rnd() * S, len = 4 + rnd() * 14;
        c.fillStyle = rnd() < 0.45 ? 'rgba(180,36,48,0.09)' : 'rgba(22,2,5,0.14)';
        c.fillRect(x, y, 1.2, len);
        b.fillStyle = rnd() < 0.5 ? 'rgba(220,220,220,0.15)' : 'rgba(40,40,40,0.15)';
        b.fillRect(x, y, 1.5, len * 0.7);
      }
      // delicate vertical velvet shimmer
      const vg = c.createLinearGradient(0, 0, 0, S);
      vg.addColorStop(0, 'rgba(0,0,0,0.28)'); vg.addColorStop(0.5, 'rgba(255,140,120,0.08)'); vg.addColorStop(1, 'rgba(0,0,0,0.35)');
      c.fillStyle = vg; c.fillRect(0, 0, S, S);
      const map = canvasTex(cc, true), bump = canvasTex(cb, false);
      for (const t of [map, bump]) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1.2, 1.6); }
      return { map, bump };
    }
    function makeFeltBump() {
      const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S;
      const b = cv.getContext('2d'), rnd = seeded(61);
      b.fillStyle = '#808080'; b.fillRect(0, 0, S, S);
      for (let i = 0; i < 4200; i++) {
        b.fillStyle = rnd() < 0.5 ? 'rgba(235,235,235,0.14)' : 'rgba(30,30,30,0.14)';
        b.fillRect(rnd() * S, rnd() * S, 1.5 + rnd() * 2, 1.5);
      }
      const texB = canvasTex(cv, false); texB.wrapS = texB.wrapT = T.RepeatWrapping; texB.repeat.set(2, 2.5); return texB;
    }
    function makeStageDeckTex() {
      const S = 512, cc = document.createElement('canvas'), cb = document.createElement('canvas');
      cc.width = S; cc.height = 256; cb.width = S; cb.height = 256;
      const c = cc.getContext('2d'), b = cb.getContext('2d'), rnd = seeded(43);
      b.fillStyle = '#808080'; b.fillRect(0, 0, S, 256);
      const rows = 8, rh = 256 / rows;
      for (let row = 0; row < rows; row++) {
        const y0 = row * rh;
        c.fillStyle = ['#482313', '#3e1d0f', '#4e2716'][row % 3];
        c.fillRect(0, y0, S, rh);
        for (let i = 0; i < 70; i++) {
          const y = y0 + rnd() * rh, a = 0.05 + rnd() * 0.1;
          c.strokeStyle = rnd() < 0.45 ? 'rgba(195,120,62,' + a + ')' : 'rgba(18,6,2,' + (a * 1.4) + ')';
          c.lineWidth = 0.8 + rnd() * 1.8; c.beginPath(); c.moveTo(0, y); c.lineTo(S, y + (rnd() - 0.5) * 2.5); c.stroke();
        }
        c.fillStyle = 'rgba(10,3,0,0.68)'; c.fillRect(0, y0, S, 1.5);
        b.fillStyle = '#303030'; b.fillRect(0, y0, S, 2);
      }
      const map = canvasTex(cc, true), bump = canvasTex(cb, false);
      return { map, bump };
    }
    function makeSnowTex() {
      const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S;
      const c = cv.getContext('2d'), rnd = seeded(37);
      c.fillStyle = '#d9dfe8'; c.fillRect(0, 0, S, S);
      for (let i = 0; i < 1200; i++) {
        c.fillStyle = rnd() < 0.3 ? 'rgba(255,255,255,0.65)' : 'rgba(165,180,205,0.18)';
        c.fillRect(rnd() * S, rnd() * S, 1 + rnd() * 2, 1 + rnd() * 2);
      }
      const t = canvasTex(cv, true); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(3, 1.5); return t;
    }

    tMatBump = makeFeltBump();
    tMat = new T.Mesh(new T.BoxGeometry(1, 1, 1), new T.MeshStandardMaterial({ map: tMatTex, bumpMap: tMatBump, bumpScale: 0.018, roughness: 0.88, envMapIntensity: 0.42 })); tMat.receiveShadow = true; st.add(tMat);
    tBackCv = document.createElement('canvas'); tBackCv.width = 768; tBackCv.height = 768; tBackTex = canvasTex(tBackCv, true);
    tBack = new T.Mesh(new T.PlaneGeometry(9.2, 8.6), new T.MeshStandardMaterial({ map: tBackTex, emissiveMap: tBackTex, emissive: 0xffffff, emissiveIntensity: 0.62, roughness: 0.96, envMapIntensity: 0.12 }));
    tBack.position.set(0, 3.35, -2.25); tBack.visible = false; st.add(tBack);

    // Masterpiece Victorian miniature Christmas toy theatre
    tTheatre = new T.Group(); tTheatre.visible = false; st.add(tTheatre);
    const tWood = makeTheatreWood(), tVel = makeVelvetTex(), tDeck = makeStageDeckTex(), tSnowMap = makeSnowTex();
    const mahog = new T.MeshStandardMaterial({ map: tWood.map, roughnessMap: tWood.rough, bumpMap: tWood.rough, bumpScale: 0.024, roughness: 0.36, metalness: 0.06, envMapIntensity: 0.92 });
    const gTrim = new T.MeshStandardMaterial({ color: 0xd9ad4d, metalness: 0.95, roughness: 0.21, envMapIntensity: 1.55 });
    const gAntiq = new T.MeshStandardMaterial({ color: 0xba8b34, metalness: 0.92, roughness: 0.3, envMapIntensity: 1.25 });
    const velvet = new T.MeshStandardMaterial({ map: tVel.map, bumpMap: tVel.bump, bumpScale: 0.032, roughness: 0.86, metalness: 0.04, envMapIntensity: 0.28, side: T.DoubleSide });
    const deckMat = new T.MeshStandardMaterial({ map: tDeck.map, bumpMap: tDeck.bump, bumpScale: 0.022, roughness: 0.38, metalness: 0.06, envMapIntensity: 0.95 });
    const snowMat = new T.MeshStandardMaterial({ map: tSnowMap, color: 0xe6eaf0, roughness: 0.72, metalness: 0.04, envMapIntensity: 0.45 });
    const leafGeo = hollyLeafGeo();
    const leafM = new T.MeshStandardMaterial({ color: 0x0f4d24, roughness: 0.26, metalness: 0, envMapIntensity: 1.1 });
    const berM = new T.MeshStandardMaterial({ color: 0xc21420, roughness: 0.16, metalness: 0.08, envMapIntensity: 1.3 });
    const glowT = dotTex('glow');

    // 1. Extended dark oak stage apron deck + brass front edge
    const apron = new T.Mesh(new T.BoxGeometry(6.8, 0.18, 2.95), deckMat);
    apron.position.set(0, -0.02, -0.58); apron.receiveShadow = apron.castShadow = true; tTheatre.add(apron);
    const apronLip = new T.Mesh(new T.BoxGeometry(6.86, 0.055, 0.08), gTrim);
    apronLip.position.set(0, 0.06, 0.89); tTheatre.add(apronLip);
    const apronTrim = new T.Mesh(new T.BoxGeometry(6.9, 0.06, 3.0), gAntiq);
    apronTrim.position.set(0, -0.09, -0.58); tTheatre.add(apronTrim);

    // 2. Stepped mahogany plinths, fluted columns & brass capitals
    for (const s of [-1, 1]) {
      const px = s * 3.02;
      // Plinth stack
      const p1 = new T.Mesh(new T.BoxGeometry(0.86, 0.22, 0.82), mahog); p1.position.set(px, 0.11, -0.85); p1.castShadow = p1.receiveShadow = true; tTheatre.add(p1);
      const p2 = new T.Mesh(new T.BoxGeometry(0.76, 0.06, 0.72), gTrim); p2.position.set(px, 0.25, -0.85); tTheatre.add(p2);
      const p3 = new T.Mesh(new T.BoxGeometry(0.66, 0.34, 0.62), mahog); p3.position.set(px, 0.45, -0.85); p3.castShadow = p3.receiveShadow = true; tTheatre.add(p3);
      const p4 = new T.Mesh(new T.BoxGeometry(0.72, 0.05, 0.68), gTrim); p4.position.set(px, 0.64, -0.85); tTheatre.add(p4);
      // Recessed gold panel on plinth front
      const pPanel = new T.Mesh(new T.BoxGeometry(0.46, 0.18, 0.025), gAntiq); pPanel.position.set(px, 0.45, -0.53); tTheatre.add(pPanel);
      // Main pilaster backing
      const shaft = new T.Mesh(new T.BoxGeometry(0.54, 4.95, 0.48), mahog); shaft.position.set(px, 3.14, -0.88); shaft.castShadow = shaft.receiveShadow = true; tTheatre.add(shaft);
      // 4 fluted half-columns across the front face
      for (let k = -1.5; k <= 1.5; k += 1) {
        const flute = new T.Mesh(new T.CylinderGeometry(0.052, 0.056, 4.86, 12), mahog);
        flute.position.set(px + k * 0.12, 3.14, -0.63); flute.castShadow = true; tTheatre.add(flute);
      }
      // Inner gleaming brass beading
      const beadIn = new T.Mesh(new T.CylinderGeometry(0.028, 0.028, 5.05, 10), gTrim);
      beadIn.position.set(px - s * 0.285, 3.14, -0.62); tTheatre.add(beadIn);
      // Brass necking collar + stepped capital
      const neck = new T.Mesh(new T.BoxGeometry(0.66, 0.07, 0.62), gTrim); neck.position.set(px, 5.58, -0.85); tTheatre.add(neck);
      const cap1 = new T.Mesh(new T.BoxGeometry(0.74, 0.16, 0.7), mahog); cap1.position.set(px, 5.7, -0.85); tTheatre.add(cap1);
      const cap2 = new T.Mesh(new T.BoxGeometry(0.82, 0.07, 0.78), gTrim); cap2.position.set(px, 5.81, -0.85); tTheatre.add(cap2);
      // Side velvet wing panels closing off the depth gap
      const wing = new T.Mesh(new T.BoxGeometry(0.14, 6.2, 1.55), mahog); wing.position.set(s * 3.36, 3.0, -1.55); tTheatre.add(wing);
    }

    // 3. Sculpted curved Victorian proscenium arch (ExtrudeGeometry with arched cutout)
    const archShape = new T.Shape();
    archShape.moveTo(-3.45, 4.55);
    archShape.lineTo(-3.45, 6.45);
    archShape.lineTo(3.45, 6.45);
    archShape.lineTo(3.45, 4.55);
    archShape.lineTo(2.74, 4.55);
    archShape.bezierCurveTo(2.55, 5.45, 1.35, 5.82, 0, 5.82);
    archShape.bezierCurveTo(-1.35, 5.82, -2.55, 5.45, -2.74, 4.55);
    archShape.closePath();
    const archGeo = new T.ExtrudeGeometry(archShape, { depth: 0.44, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.028, bevelSegments: 3, curveSegments: 28 });
    const archMesh = new T.Mesh(archGeo, mahog);
    archMesh.position.set(0, 0, -1.08); archMesh.castShadow = archMesh.receiveShadow = true; tTheatre.add(archMesh);

    // Sweeping gold inner architrave tube following the arch curve
    const archPts = [];
    for (let i = 0; i <= 32; i++) {
      const t = i / 32, x = lerp(-2.74, 2.74, t);
      const y = 4.55 + Math.pow(Math.sin(t * Math.PI), 0.72) * 1.27;
      archPts.push(V(x, y, -0.6));
    }
    const archCurve = new T.CatmullRomCurve3(archPts);
    const archGold = new T.Mesh(new T.TubeGeometry(archCurve, 44, 0.052, 10, false), gTrim);
    tTheatre.add(archGold);

    // Layered crown cornice & dentil moulding
    const c1 = new T.Mesh(new T.BoxGeometry(7.25, 0.1, 0.74), gTrim); c1.position.set(0, 6.18, -0.82); tTheatre.add(c1);
    const c2 = new T.Mesh(new T.BoxGeometry(7.55, 0.22, 0.88), mahog); c2.position.set(0, 6.34, -0.8); c2.castShadow = true; tTheatre.add(c2);
    const c3 = new T.Mesh(new T.BoxGeometry(7.72, 0.09, 0.96), gTrim); c3.position.set(0, 6.49, -0.78); tTheatre.add(c3);
    // Dentil row along upper frieze
    const dentGeo = new T.BoxGeometry(0.11, 0.12, 0.08);
    for (let x = -3.15; x <= 3.15; x += 0.24) {
      const dn = new T.Mesh(dentGeo, gAntiq); dn.position.set(x, 6.08, -0.58); tTheatre.add(dn);
    }

    // Ornate central crest: real holly-leaf wreath + gilded 8-point Bethlehem star
    const crestG = new T.Group(); crestG.position.set(0, 6.42, -0.32); tTheatre.add(crestG);
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2;
      const lf = new T.Mesh(leafGeo, gAntiq);
      lf.scale.setScalar(0.36); lf.position.set(Math.cos(a) * 0.42, Math.sin(a) * 0.36, 0);
      lf.rotation.set(Math.PI / 2, 0, a + Math.PI / 2); crestG.add(lf);
    }
    const starMat = new T.MeshStandardMaterial({ color: 0xffe48e, metalness: 0.95, roughness: 0.14, emissive: 0xd99b2a, emissiveIntensity: 0.45, envMapIntensity: 1.8 });
    const st1 = new T.Mesh(new T.OctahedronGeometry(0.28, 0), starMat); st1.scale.set(0.34, 1.35, 0.22); crestG.add(st1);
    const st2 = new T.Mesh(new T.OctahedronGeometry(0.28, 0), starMat); st2.scale.set(1.35, 0.34, 0.22); crestG.add(st2);
    const st3 = new T.Mesh(new T.OctahedronGeometry(0.22, 0), starMat); st3.rotation.z = Math.PI / 4; st3.scale.set(0.28, 1.15, 0.2); crestG.add(st3);
    const st4 = new T.Mesh(new T.OctahedronGeometry(0.22, 0), starMat); st4.rotation.z = Math.PI / 4; st4.scale.set(1.15, 0.28, 0.2); crestG.add(st4);

    // 4. Sculpted tied-back velvet curtains + scalloped valance + gold tassels
    for (const s of [-1, 1]) {
      for (let f = 0; f < 5; f++) {
        const off = f * 0.1;
        const pts = [
          V(s * (2.82 - off * 0.95), 5.65, -0.78 + (f % 2) * 0.04),
          V(s * (2.52 - off * 0.72), 4.25, -0.68 + f * 0.02),
          V(s * (2.38 - off * 0.25), 2.55, -0.65 + (f % 2) * 0.03),
          V(s * (2.55 - off * 0.3), 1.58, -0.62),
          V(s * (2.78 - off * 0.45), 0.1, -0.64 + (f % 2) * 0.03),
        ];
        const dr = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 28, 0.095 + (f === 0 ? 0.02 : 0), 10, false), velvet);
        dr.castShadow = dr.receiveShadow = true; tTheatre.add(dr);
      }
      // Twisted gold tie-back rope + hanging tassel bell
      const rope = new T.Mesh(new T.TorusGeometry(0.27, 0.03, 10, 24), gTrim);
      rope.position.set(s * 2.56, 1.58, -0.62); rope.rotation.x = Math.PI / 2 - 0.15; rope.rotation.y = s * 0.25; tTheatre.add(rope);
      const tCord = new T.Mesh(new T.CylinderGeometry(0.014, 0.014, 0.32, 6), gTrim);
      tCord.position.set(s * 2.34, 1.38, -0.42); tTheatre.add(tCord);
      const tBell = new T.Mesh(new T.ConeGeometry(0.068, 0.2, 12), gTrim);
      tBell.position.set(s * 2.34, 1.15, -0.42); tTheatre.add(tBell);
    }
    // Scalloped velvet valance under the arch with gold fringe
    for (let i = 0; i < 9; i++) {
      const u = (i + 0.5) / 9, vx = lerp(-2.35, 2.35, u);
      const vy = 5.42 + Math.sin(u * Math.PI) * 0.36;
      const sc = new T.Mesh(new T.CylinderGeometry(0.28, 0.28, 0.12, 16, 1, false, 0, Math.PI), velvet);
      sc.rotation.x = Math.PI / 2; sc.rotation.y = Math.PI / 2; sc.rotation.z = Math.PI / 2;
      sc.scale.set(1.08, 0.85, 1); sc.position.set(vx, vy, -0.78); tTheatre.add(sc);
      const fringe = new T.Mesh(new T.ConeGeometry(0.038, 0.14, 8), gTrim);
      fringe.rotation.z = Math.PI; fringe.position.set(vx, vy - 0.28, -0.72); tTheatre.add(fringe);
    }

    // 5. Lush miniature pine garland draped along the arch + ruby/gold baubles + 13 glowing bulbs
    const pineM = new T.MeshStandardMaterial({ color: 0x123a1e, roughness: 0.72, envMapIntensity: 0.45 });
    const gPts = [];
    for (let i = 0; i <= 24; i++) {
      const u = i / 24, x = lerp(-2.78, 2.78, u);
      const y = 5.65 - Math.abs(Math.sin(u * Math.PI * 2)) * 0.18 + Math.sin(u * Math.PI) * 0.32;
      gPts.push(V(x, y, -0.52));
    }
    const gCurve = new T.CatmullRomCurve3(gPts);
    tTheatre.add(new T.Mesh(new T.TubeGeometry(gCurve, 48, 0.085, 8, false), pineM));
    const nGeo = new T.ConeGeometry(0.016, 0.22, 4), nMat = new T.MeshStandardMaterial({ color: 0x1c5c2c, roughness: 0.65, envMapIntensity: 0.55 });
    const nCount = 260, nMesh = new T.InstancedMesh(nGeo, nMat, nCount), dum = new T.Object3D(), nrnd = seeded(212);
    for (let i = 0; i < nCount; i++) {
      const pt = gCurve.getPoint(i / nCount);
      dum.position.set(pt.x + (nrnd() - 0.5) * 0.11, pt.y + (nrnd() - 0.5) * 0.11, pt.z + (nrnd() - 0.5) * 0.08);
      dum.rotation.set(nrnd() * 6.28, nrnd() * 6.28, nrnd() * 6.28);
      dum.scale.setScalar(0.75 + nrnd() * 0.6); dum.updateMatrix(); nMesh.setMatrixAt(i, dum.matrix);
    }
    tTheatre.add(nMesh);
    // Miniature glossy baubles along the garland
    for (let i = 0; i < 8; i++) {
      const pt = gCurve.getPoint((i + 0.5) / 8), col = i % 2 === 0 ? 0xb8111f : 0xe0b248;
      const mb = new T.Mesh(new T.SphereGeometry(0.095, 16, 12), new T.MeshStandardMaterial({ color: col, metalness: 0.94, roughness: 0.18, envMapIntensity: 1.5 }));
      mb.position.set(pt.x, pt.y - 0.1, pt.z + 0.06); tTheatre.add(mb);
    }
    // 13 glowing 3D warm fairy bulbs following the arch garland
    tBulbs = [];
    for (let i = 0; i < 13; i++) {
      const u = i / 12, pt = gCurve.getPoint(u);
      const bm = new T.MeshBasicMaterial({ color: new T.Color(2.5, 1.85, 1.0) });
      const b = new T.Mesh(new T.SphereGeometry(0.048, 10, 8), bm);
      b.position.set(pt.x, pt.y - 0.03, pt.z + 0.1); tTheatre.add(b);
      tBulbs.push({ m: b, base: i % 3 === 1 ? [2.8, 1.5, 0.72] : [2.6, 2.05, 1.15], ph: i * 0.78 });
    }

    // 6. 7 Brass clam-shell footlights along the front lip of the stage deck
    for (let i = 0; i < 7; i++) {
      const fx = lerp(-2.35, 2.35, i / 6);
      const shell = new T.Mesh(new T.SphereGeometry(0.11, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), gTrim);
      shell.rotation.x = Math.PI * 0.36; shell.position.set(fx, 0.08, 0.74); tTheatre.add(shell);
      const fb = new T.Mesh(new T.SphereGeometry(0.04, 8, 6), new T.MeshBasicMaterial({ color: new T.Color(3.0, 2.1, 1.05) }));
      fb.position.set(fx, 0.12, 0.69); tTheatre.add(fb);
      tBulbs.push({ m: fb, base: [3.0, 2.1, 1.05], ph: i * 1.1 + 0.5 });
    }

    // 7. Flanking miniature brass candlesticks (echoing the main dinner table!) + wrapped gifts + holly sprigs
    tCandles = [];
    const twaxMat = new T.MeshStandardMaterial({ color: 0xf0e2c6, roughness: 0.44, emissive: 0xff8a2e, emissiveIntensity: 0.55, envMapIntensity: 0.5 });
    for (const s of [-1, 1]) {
      const cg = new T.Group(); cg.position.set(s * 3.16, 0.06, 0.42);
      const cp = [[0, 0], [0.24, 0], [0.26, 0.025], [0.2, 0.06], [0.09, 0.14], [0.075, 0.32], [0.13, 0.38], [0.14, 0.44], [0.07, 0.46], [0, 0.46]].map(([x, y]) => new T.Vector2(x, y));
      const baseM = new T.Mesh(new T.LatheGeometry(cp, 24), gTrim); baseM.castShadow = true; cg.add(baseM);
      const ch = s < 0 ? 0.56 : 0.46;
      const taper = new T.Mesh(new T.CylinderGeometry(0.06, 0.068, ch, 16), twaxMat); taper.position.y = 0.46 + ch / 2; cg.add(taper);
      const flame = new T.Mesh(new T.ConeGeometry(0.045, 0.2, 10), new T.MeshBasicMaterial({ color: new T.Color(3.2, 1.9, 0.75) }));
      flame.position.y = 0.46 + ch + 0.12; cg.add(flame);
      const glowS = new T.Sprite(new T.SpriteMaterial({ map: glowT, blending: T.AdditiveBlending, depthWrite: false, transparent: true, color: new T.Color(1.8, 0.85, 0.32), opacity: 0.46 }));
      glowS.position.y = 0.46 + ch + 0.18; glowS.scale.set(0.88, 0.88, 1); cg.add(glowS);
      tTheatre.add(cg);
      tCandles.push({ flame, glowS, ph: s < 0 ? 0.4 : 2.1, baseY: 0.46 + ch + 0.12 });
      // Tiny gift box + holly sprig next to each plinth
      const gift = new T.Group(); gift.position.set(s * 2.66, 0.07, 0.34); gift.rotation.y = s * -0.28;
      const boxCol = s < 0 ? 0x9e1120 : 0x0e6137;
      const gb = new T.Mesh(new T.BoxGeometry(0.36, 0.24, 0.3), new T.MeshStandardMaterial({ color: boxCol, roughness: 0.32, metalness: 0.25, envMapIntensity: 0.8 }));
      gb.position.y = 0.12; gb.castShadow = true; gift.add(gb);
      const r1 = new T.Mesh(new T.BoxGeometry(0.37, 0.245, 0.055), gTrim); r1.position.y = 0.12; gift.add(r1);
      const r2 = new T.Mesh(new T.BoxGeometry(0.055, 0.245, 0.31), gTrim); r2.position.y = 0.12; gift.add(r2);
      const bow = new T.Mesh(new T.TorusGeometry(0.06, 0.018, 6, 12), gTrim); bow.position.set(-0.04, 0.27, 0); bow.rotation.z = 0.5; gift.add(bow);
      const bow2 = bow.clone(); bow2.position.x = 0.04; bow2.rotation.z = -0.5; gift.add(bow2);
      tTheatre.add(gift);
      const sp = buildSprig(leafGeo, leafM, berM, 0.45); sp.position.set(s * 2.95, 0.08, 0.64); sp.rotation.y = s * 0.9; tTheatre.add(sp);
    }

    // 8. Multi-layer 3D parallax winter diorama INSIDE the stage depth
    // Two rolling snow hills
    const hill1 = new T.Mesh(new T.SphereGeometry(4.2, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.35), snowMat);
    hill1.scale.set(1.25, 0.38, 0.45); hill1.position.set(-0.4, -0.35, -1.78); tTheatre.add(hill1);
    const hill2 = new T.Mesh(new T.SphereGeometry(3.8, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.35), snowMat);
    hill2.scale.set(1.15, 0.32, 0.42); hill2.position.set(0.85, -0.42, -1.45); tTheatre.add(hill2);
    // Miniature glowing alpine cottages tucked on the snowy ridge
    const cotWall = new T.MeshStandardMaterial({ color: 0x3b2216, roughness: 0.72, envMapIntensity: 0.3 });
    const winMat = new T.MeshBasicMaterial({ color: new T.Color(2.4, 1.75, 0.75) });
    [[-1.65, 0.72, -1.62, 0.28], [1.48, 0.62, -1.56, 0.24], [0.75, 0.78, -1.72, 0.22]].forEach(([cx, cy, cz, sc]) => {
      const hg = new T.Group(); hg.position.set(cx, cy, cz);
      const body = new T.Mesh(new T.BoxGeometry(sc * 2.1, sc * 1.4, sc * 1.4), cotWall); body.position.y = sc * 0.7; hg.add(body);
      const roof = new T.Mesh(new T.ConeGeometry(sc * 1.72, sc * 1.15, 4), snowMat); roof.position.y = sc * 1.92; roof.rotation.y = Math.PI / 4; roof.scale.set(1.05, 1, 0.8); hg.add(roof);
      const w1 = new T.Mesh(new T.PlaneGeometry(sc * 0.42, sc * 0.46), winMat); w1.position.set(-sc * 0.4, sc * 0.75, sc * 0.71); hg.add(w1);
      const w2 = new T.Mesh(new T.PlaneGeometry(sc * 0.42, sc * 0.46), winMat); w2.position.set(sc * 0.4, sc * 0.75, sc * 0.71); hg.add(w2);
      tTheatre.add(hg);
    });
    // Real 3D snow-dusted tiered pine trees framing the left & right wings
    const treeData = [[-2.2, 0.08, -1.25, 1.05], [-1.72, 0.08, -1.5, 0.82], [-1.22, 0.12, -1.72, 0.66], [2.18, 0.08, -1.22, 1.0], [1.74, 0.08, -1.48, 0.78], [1.26, 0.1, -1.72, 0.62]];
    treeData.forEach(([tx, ty, tz, sc], ti) => {
      const tg = new T.Group(); tg.position.set(tx, ty, tz); tg.scale.setScalar(sc);
      const trunk = new T.Mesh(new T.CylinderGeometry(0.06, 0.08, 0.4, 8), mahog); trunk.position.y = 0.2; tg.add(trunk);
      for (let tier = 0; tier < 3; tier++) {
        const rr = 0.48 - tier * 0.11, hh = 0.78 - tier * 0.1, yy = 0.62 + tier * 0.44;
        const cone = new T.Mesh(new T.ConeGeometry(rr, hh, 8), pineM); cone.position.y = yy; tg.add(cone);
        const cap = new T.Mesh(new T.ConeGeometry(rr * 0.72, hh * 0.34, 8), snowMat); cap.position.y = yy + hh * 0.36; tg.add(cap);
      }
      // Tiny glowing tree fairy dots
      for (let d = 0; d < 3; d++) {
        const da = d * 2.1 + ti, dy = 0.6 + d * 0.34, dr = (0.34 - d * 0.08);
        const dot = new T.Mesh(new T.SphereGeometry(0.028, 6, 6), new T.MeshBasicMaterial({ color: d % 2 ? new T.Color(2.6, 1.9, 0.9) : new T.Color(2.5, 0.85, 0.7) }));
        dot.position.set(Math.cos(da) * dr, dy, Math.sin(da) * dr + 0.08); tg.add(dot);
      }
      tTheatre.add(tg);
    });

    // Enhanced corner ornaments + holly sprigs for flat (top-down) games
    tFlatDeco = new T.Group(); tFlatDeco.visible = false; st.add(tFlatDeco);
    [[-2.28, -2.35, 0xb3101d, 0.24], [2.28, -2.35, 0xd9a93f, 0.2], [-2.26, 2.35, 0x0f6b3a, 0.21], [2.26, 2.35, 0xd9a93f, 0.18]].forEach(([x, z, col, rad], i) => {
      const og = new T.Group();
      const s = new T.Mesh(new T.SphereGeometry(rad, 24, 16), new T.MeshStandardMaterial({ color: col, metalness: 0.95, roughness: 0.18, envMapIntensity: 1.55 }));
      s.position.y = rad; s.castShadow = true; og.add(s);
      const cap = new T.Mesh(new T.CylinderGeometry(rad * 0.22, rad * 0.26, rad * 0.2, 12), gTrim);
      cap.position.y = rad * 2.02; og.add(cap);
      const hs = buildSprig(leafGeo, leafM, berM, 0.42);
      hs.position.set(x > 0 ? -0.18 : 0.18, 0.02, z > 0 ? -0.15 : 0.15); hs.rotation.y = i * 1.4; og.add(hs);
      og.position.set(x, 0, z); og.rotation.z = x > 0 ? -0.18 : 0.18; tFlatDeco.add(og);
    });

    tLight = new T.PointLight(0xffd292, 0, 16, 1.3); tLight.position.set(0, 4.4, 3.8); st.add(tLight);
    tFootLight = new T.PointLight(0xffab52, 0, 9, 1.6); tFootLight.position.set(0, 0.55, 0.95); st.add(tFootLight);
    const SN = 48, sg = new T.BufferGeometry(), sp = new Float32Array(SN * 3);
    for (let i = 0; i < SN; i++) { sp[i * 3] = R(-3.0, 3.0); sp[i * 3 + 1] = R(0.2, 5.7); sp[i * 3 + 2] = R(-1.05, 0.35); tSnowPh.push(R(0, 6.28)); }
    sg.setAttribute('position', new T.BufferAttribute(sp, 3));
    tSnow = new T.Points(sg, new T.PointsMaterial({ size: 0.09, map: dotTex('glow'), color: 0xfff4de, transparent: true, opacity: 0.72, blending: T.AdditiveBlending, depthWrite: false }));
    tSnow.visible = false; st.add(tSnow);
    const KN = 26, kg = new T.BufferGeometry(), kp = new Float32Array(KN * 3);
    for (let i = 0; i < KN; i++) { kp[i * 3] = R(-2.6, 2.6); kp[i * 3 + 1] = R(0.3, 5.2); kp[i * 3 + 2] = R(-0.9, 0.6); tSnowPh.length && tSparkPh.push(R(0, 6.28)); }
    kg.setAttribute('position', new T.BufferAttribute(kp, 3));
    tSpark = new T.Points(kg, new T.PointsMaterial({ size: 0.065, map: dotTex('star'), color: 0xffd785, transparent: true, opacity: 0.8, blending: T.AdditiveBlending, depthWrite: false }));
    tSpark.visible = false; st.add(tSpark);
    const wood = new T.MeshStandardMaterial({ color: 0x6a3d1c, roughness: 0.4, envMapIntensity: 0.8 });
    for (let i = 0; i < 4; i++) { const r = new T.Mesh(new T.BoxGeometry(1, 1, 1), wood); r.castShadow = r.receiveShadow = true; st.add(r); tRails.push(r); }
    const plane = new T.PlaneGeometry(1, 1);
    const gm = () => new T.MeshStandardMaterial({ map: glyphTex('⭐'), alphaTest: 0.45, side: T.DoubleSide, roughness: 0.85, metalness: 0, emissive: 0x555555, emissiveMap: glyphTex('⭐'), envMapIntensity: 0.3 });
    for (let i = 0; i < 48; i++) { const m = new T.Mesh(plane, gm()); m.castShadow = true; m.visible = false; st.add(m); tGly.push(m); }
    for (let i = 0; i < 24; i++) { const m = new T.Mesh(P.sproutG, P.sproutM); m.castShadow = m.receiveShadow = true; m.visible = false; st.add(m); tSpr.push(m); }
    const pb = new T.SphereGeometry(0.21, 20, 14), pc = new T.SphereGeometry(0.215, 20, 8, 0, 6.3, 0, 1.0), pbm = new T.MeshStandardMaterial({ color: 0x2a120a, roughness: 0.7 }), pcm = new T.MeshStandardMaterial({ color: 0xe6dcc6, roughness: 0.4 });
    for (let i = 0; i < 6; i++) { const g = new T.Group(); g.add(new T.Mesh(pb, pbm), new T.Mesh(pc, pcm)); g.traverse(o => { if (o.isMesh) o.castShadow = true; }); g.visible = false; st.add(g); tPud.push(g); }
    tBall = new T.Mesh(new T.SphereGeometry(1, 28, 20), new T.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.35, envMapIntensity: 0.9 })); tBall.castShadow = true; tBall.visible = false; st.add(tBall);
    const circ = new T.CircleGeometry(1, 28); circ.rotateX(-Math.PI / 2);
    for (let i = 0; i < 30; i++) { const m = new T.Mesh(circ, new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.6, depthWrite: false })); m.visible = false; m.renderOrder = 1; st.add(m); tDisc.push(m); }
    const cube = new T.BoxGeometry(1, 1, 1);
    for (let i = 0; i < 26; i++) { const m = new T.Mesh(cube, new T.MeshStandardMaterial({ color: 0xe7bd62, roughness: 0.55, envMapIntensity: 0.6 })); m.castShadow = m.receiveShadow = true; m.visible = false; const f = new T.Mesh(plane, gm()); f.position.z = 0.51; m.add(f); m.userData.face = f; st.add(m); tBox.push(m); }
    const cardM = new T.MeshStandardMaterial({ color: 0xf6ecd4, roughness: 0.6 });
    for (let i = 0; i < 12; i++) { const g = new T.Group(), b = new T.Mesh(cube, cardM); b.castShadow = b.receiveShadow = true; g.add(b);
      const fr = new T.Mesh(plane, gm()); fr.rotation.x = -Math.PI / 2; fr.position.y = 0.019; g.add(fr); const bk = new T.Mesh(plane, gm()); bk.rotation.x = Math.PI / 2; bk.position.y = -0.019; g.add(bk);
      g.userData = { b, fr, bk }; g.visible = false; st.add(g); tCard.push(g); }
    const bead = new T.SphereGeometry(0.035, 10, 8);
    for (let i = 0; i < 8; i++) { const m = new T.Mesh(bead, new T.MeshBasicMaterial({ color: new T.Color(3, 2.4, 1.4), transparent: true })); m.visible = false; st.add(m); tDot.push(m); }
  }
  const isFlat = () => Toy.view === 'flat', lx = (x) => (x - 180) * TS, lz = (y) => (y - 240) * TS, ly = (y) => (Toy.gy - y) * TS + GROUND;
  function setMap(m, g) { const t = glyphTex(g); if (m.material.map !== t) { m.material.map = t; m.material.emissiveMap = t; } }
  E.glyph = (g, x, y, size, o) => {
    o = o || {}; const solid = g === ':sprout:' || g === ':pud:';
    if (solid) { const pool = g === ':sprout:' ? tSpr : tPud, i = g === ':sprout:' ? nS++ : nP++; if (i >= pool.length) return; const m = pool[i], r = size * TS * 0.46, grow = o.grow == null ? 1 : o.grow; m.visible = true; m.scale.setScalar(r / 0.21 * (0.3 + 0.7 * grow));
      if (isFlat()) m.position.set(lx(x), GROUND + r * grow + (o.lift || 0), lz(y)); else m.position.set(lx(x), ly(y), 0); m.rotation.set(0, i * 1.7, (o.rot || 0)); return; }
    if (nG >= tGly.length) return; const m = tGly[nG], k = nG++, s = size * TS * 1.3, grow = o.grow == null ? 1 : o.grow; m.visible = true; setMap(m, g);
    m.scale.set(o.mirror ? -s : s, s * grow, 1);
    if (!isFlat()) { m.position.set(lx(x), ly(y), k * 0.002); m.rotation.set(0, 0, -(o.rot || 0)); }
    else if (portrait && !o.stand) { m.position.set(lx(x), GROUND + 0.012 + k * 0.0008 + (o.lift || 0), lz(y)); m.rotation.set(-Math.PI / 2, 0, -(o.rot || 0)); }
    else if (portrait) { m.position.set(lx(x), GROUND + 0.05 + (o.lift || 0) + k * 0.0008, lz(y)); m.rotation.set(-Math.PI / 2 + 0.25, 0, -(o.rot || 0)); }
    else { m.position.set(lx(x), GROUND + s * grow * 0.44 + (o.lift || 0), lz(y)); m.rotation.set(-0.42, 0, -(o.rot || 0)); }
  };
  const BALLS = { '⚪': 0xf4f1ea, '⚽': 0xf4f1ea, '\u{1F3C0}': 0xd9742a, '\u{1F3B1}': 0x151515, '⚾': 0xf1ead8, '\u{1F3D0}': 0xf4f1ea, '\u{1F534}': 0xc8202a, '\u{1F7E1}': 0xe7c23a };
  E.ball = (x, y, r, g) => {
    const key = String(g).replace(/️/g, '');
    if (g === ':sprout:' || g === ':pud:') return E.glyph(g, x, y, r * 2.4, { rot: x * 0.05 });
    if (BALLS[key] == null) return E.glyph(g, x, y, r * 2.6, { stand: true });
    const rr = r * TS * 1.15; tBall.visible = true; tBall.material.color.set(BALLS[key]); tBall.scale.setScalar(rr); tBall.position.set(lx(x), GROUND + rr, lz(y)); tBall.rotation.set(y * 0.08, 0, -x * 0.08);
  };
  E.disc = (x, y, r, color, alpha) => { if (nD >= tDisc.length) return; const m = tDisc[nD++]; m.visible = true; m.material.color.set(color); m.material.opacity = alpha; const rr = r * TS;
    if (isFlat()) { m.position.set(lx(x), GROUND + 0.004 + nD * 0.0004, lz(y)); m.scale.set(rr, 1, rr); } else { m.position.set(lx(x), GROUND + 0.004, 0.05); m.scale.set(rr, 1, rr * 0.5); } };
  E.box = (x, y, w, h, color, o) => { o = o || {}; if (nB >= tBox.length) return; const m = tBox[nB++]; m.visible = true; m.material.color.set(color); const ws = w * TS, hs = h * TS;
    m.scale.set(ws, hs, o.depth || 0.5); m.position.set(lx(x + w / 2), ly(y + h / 2), 0); m.rotation.set(0, 0, -(o.rot || 0));
    const f = m.userData.face; if (o.glyph) { f.visible = true; setMap(f, o.glyph); const gs = Math.min(ws, hs) * 1.25; f.scale.set(gs / ws, gs / hs, 1); } else f.visible = false; };
  E.card = (x, y, w, h, flip, g, back, done) => { if (nC >= tCard.length) return; const c = tCard[nC++], u = c.userData; c.visible = true; const ws = w * TS, hs = h * TS;
    u.b.scale.set(ws, 0.034, hs); setMap(u.fr, g); setMap(u.bk, back); const gs = ws * 1.05; u.fr.scale.set(gs, gs, 1); u.bk.scale.set(gs * 0.6, gs * 0.6, 1); u.fr.material.emissive.setHex(done ? 0x222222 : 0x555555);
    c.position.set(lx(x), GROUND + 0.03 + Math.sin(flip * Math.PI) * 0.3, lz(y)); c.rotation.set(0, 0, (1 - flip) * Math.PI); };
  E.dot = (x, y, a) => { if (nO >= tDot.length) return; const m = tDot[nO++]; m.visible = true; m.material.opacity = a; m.position.set(lx(x), GROUND + 0.05, lz(y)); };
  function toyDraw() {
    nG = nS = nP = nD = nB = nC = nO = 0; tBall.visible = false; Toy.game.ents(E);
    for (let i = nG; i < tGly.length; i++) tGly[i].visible = false; for (let i = nS; i < tSpr.length; i++) tSpr[i].visible = false; for (let i = nP; i < tPud.length; i++) tPud[i].visible = false;
    for (let i = nD; i < tDisc.length; i++) tDisc[i].visible = false; for (let i = nB; i < tBox.length; i++) tBox[i].visible = false; for (let i = nC; i < tCard.length; i++) tCard[i].visible = false; for (let i = nO; i < tDot.length; i++) tDot[i].visible = false;
  }
  function toyMake() { Toy.ended = false; Toy.game = GAMES[Toy.spec.kind](Toy.spec, { W: 360, H: 480, end(won, detail) { if (!Toy.ended) { Toy.ended = true; on.toy('end', won, detail); } } }); Toy.view = Toy.game.view || 'flat'; Toy.gy = Toy.game.gy || 452; }
  function toyPose() {
    const st = Toy.stage, tanV = Math.tan(camera.fov * Math.PI / 360), tanH = tanV * camera.aspect;
    if (isFlat()) { const d = Math.max(3.0 / tanV, 2.3 / tanH); Toy.look.set(0, 0, 0.3); Toy.pose.set(0, 0.83 * d, 0.3 + 0.56 * d); Toy.up.copy(camBase.up); }
    else { const d = Math.max(3.55 / tanV, 3.25 / tanH); Toy.look.set(0, 2.65, -0.35); Toy.pose.set(0, 2.85, d); Toy.up.set(0, 1, 0); }
    st.updateMatrixWorld(); st.localToWorld(Toy.look); st.localToWorld(Toy.pose);
  }
  function paintToyMat(tintName) {
    const p = TINT[tintName] || TINT.green, c = tMatCv.getContext('2d'), Wd = 512, Hd = 640, rr = seeded(57);
    const g = c.createRadialGradient(Wd / 2, Hd / 2, 30, Wd / 2, Hd / 2, 430);
    g.addColorStop(0, p.a); g.addColorStop(1, p.rail);
    c.fillStyle = g; c.fillRect(0, 0, Wd, Hd);
    // delicate felt texture
    for (let i = 0; i < 2200; i++) {
      c.fillStyle = rr() < 0.5 ? 'rgba(255,244,210,0.03)' : 'rgba(0,0,0,0.045)';
      c.fillRect(rr() * Wd, rr() * Hd, 2 + rr() * 4, 1 + rr() * 2);
    }
    // subtle diamond damask wash
    c.strokeStyle = 'rgba(246,234,208,0.05)'; c.lineWidth = 1;
    for (let i = -Hd; i < Wd + Hd; i += 48) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + Hd, Hd); c.stroke(); c.beginPath(); c.moveTo(i + Hd, 0); c.lineTo(i, Hd); c.stroke(); }
    // double gold frame + corner flourishes
    c.strokeStyle = 'rgba(231,189,98,0.58)'; c.lineWidth = 4; c.strokeRect(18, 18, Wd - 36, Hd - 36);
    c.strokeStyle = 'rgba(246,234,208,0.22)'; c.lineWidth = 1.5; c.strokeRect(30, 30, Wd - 60, Hd - 60);
    c.fillStyle = 'rgba(231,189,98,0.68)';
    [[26, 26], [Wd - 26, 26], [26, Hd - 26], [Wd - 26, Hd - 26]].forEach(([x, y]) => {
      c.beginPath(); c.moveTo(x, y - 9); c.lineTo(x + 9, y); c.lineTo(x, y + 9); c.lineTo(x - 9, y); c.closePath(); c.fill();
    });
    tMatTex.needsUpdate = true;
  }
  function paintToyBackdrop(tintName) {
    const themes = {
      green: ['#103224', '#0b1e16', '#21130e', '#f2cf78'],
      snow:  ['#1c385c', '#101f36', '#251815', '#fff0d6'],
      wood:  ['#422014', '#22100a', '#2c140c', '#f0c46c'],
      sea:   ['#133a50', '#0a1e2b', '#1e1410', '#d8eaf4'],
      night: ['#1d1438', '#0e0a1f', '#241214', '#f6dc8e'],
      pink:  ['#512138', '#280e1b', '#2b1312', '#fce0e8'],
    };
    const [top, mid, base, glow] = themes[tintName] || themes.green;
    const c = tBackCv.getContext('2d'), Wd = tBackCv.width, Hd = tBackCv.height, rr = seeded(124);
    const bg = c.createLinearGradient(0, 0, 0, Hd);
    bg.addColorStop(0, top); bg.addColorStop(0.58, mid); bg.addColorStop(1, base);
    c.fillStyle = bg; c.fillRect(0, 0, Wd, Hd);
    // warm stage horizon glow behind the snow village
    const hGlow = c.createRadialGradient(Wd * 0.5, Hd * 0.72, 20, Wd * 0.5, Hd * 0.72, Wd * 0.58);
    hGlow.addColorStop(0, 'rgba(255,196,118,0.28)'); hGlow.addColorStop(0.5, 'rgba(220,136,72,0.11)'); hGlow.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = hGlow; c.fillRect(0, 0, Wd, Hd);
    // delicate aurora / winter mist ribbons across the upper sky
    for (let i = 0; i < 3; i++) {
      const ag = c.createRadialGradient(Wd * (0.25 + i * 0.28), Hd * (0.28 + (i % 2) * 0.08), 10, Wd * (0.25 + i * 0.28), Hd * 0.34, 210);
      ag.addColorStop(0, 'rgba(180,220,200,0.08)'); ag.addColorStop(0.55, 'rgba(255,214,150,0.05)'); ag.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = ag; c.fillRect(0, 0, Wd, Hd);
    }
    // lush soft out-of-focus warm golden bokeh
    const bCols = ['rgba(255,218,142,', 'rgba(255,132,102,', 'rgba(155,225,175,', 'rgba(255,244,212,'];
    for (let i = 0; i < 42; i++) {
      const x = rr() * Wd, y = rr() * Hd * 0.72, rad = 8 + rr() * 34, a = 0.05 + rr() * 0.14;
      const col = bCols[i % bCols.length];
      const gg = c.createRadialGradient(x, y, 0, x, y, rad);
      gg.addColorStop(0, col + (a * 1.4).toFixed(2) + ')'); gg.addColorStop(0.7, col + a.toFixed(2) + ')'); gg.addColorStop(1, col + '0)');
      c.fillStyle = gg; c.beginPath(); c.arc(x, y, rad, 0, 6.283); c.fill();
    }
    // luminous crescent moon + soft halo in the upper right sky
    const mx = Wd * 0.7, my = Hd * 0.28;
    const mg = c.createRadialGradient(mx, my, 8, mx, my, 130);
    mg.addColorStop(0, 'rgba(255,246,214,0.48)'); mg.addColorStop(0.45, 'rgba(255,214,140,0.14)'); mg.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = mg; c.beginPath(); c.arc(mx, my, 130, 0, 6.283); c.fill();
    c.fillStyle = 'rgba(255,248,224,0.92)'; c.beginPath(); c.arc(mx, my, 38, 0, 6.283); c.fill();
    c.fillStyle = top; c.beginPath(); c.arc(mx - 15, my - 9, 34, 0, 6.283); c.fill();
    // crisp twinkling diamond stars & fine starfield
    c.fillStyle = glow;
    for (let i = 0; i < 65; i++) {
      const x = rr() * Wd, y = 20 + rr() * Hd * 0.56;
      c.globalAlpha = 0.25 + rr() * 0.55;
      c.beginPath(); c.arc(x, y, 1 + rr() * 1.8, 0, 6.283); c.fill();
    }
    for (let i = 0; i < 18; i++) {
      const x = rr() * Wd, y = 30 + rr() * Hd * 0.48, r = 4 + rr() * 7;
      c.globalAlpha = 0.45 + rr() * 0.5;
      c.beginPath(); c.moveTo(x, y - r); c.lineTo(x + r * 0.26, y - r * 0.26); c.lineTo(x + r, y); c.lineTo(x + r * 0.26, y + r * 0.26); c.lineTo(x, y + r); c.lineTo(x - r * 0.26, y + r * 0.26); c.lineTo(x - r, y); c.lineTo(x - r * 0.26, y - r * 0.26); c.closePath(); c.fill();
    }
    c.globalAlpha = 1;
    // fine canvas/paper grain
    for (let i = 0; i < 1800; i++) {
      c.fillStyle = rr() < 0.5 ? 'rgba(255,246,225,0.025)' : 'rgba(0,0,0,0.032)';
      c.fillRect(rr() * Wd, rr() * Hd, 2 + rr() * 3, 2);
    }
    tBackTex.needsUpdate = true;
  }
  // A series of games shares one table. Keep the original visible set until exit or rotation.
  function clearToySpace() {
    if (Toy.hid) return;
    const blocked = P.baubles.concat(P.loose, spilledSprouts, P.sprigs);
    if (portrait) blocked.push(P.fork, P.knife, P.plate, P.pud, P.bowl, P.spoon, P.glass2);
    Toy.hid = blocked.filter(p => p.mesh.visible);
    for (const p of Toy.hid) p.mesh.visible = false;
    P.pudLight.visible = P.pud.mesh.visible;
  }
  function restoreToySpace() {
    for (const p of Toy.hid || []) p.mesh.visible = !p._eaten;
    Toy.hid = null;
    P.pudLight.visible = P.pud.mesh.visible;
  }
  function toyStart(tspec) {
    if (!Toy.stage) buildStage();
    Toy.spec = tspec; toyMake(); const st = Toy.stage, f = isFlat();
    st.position.set(0, 0, portrait ? 0 : 1.15); st.rotation.y = portrait ? -Math.PI / 2 : 0; st.visible = true; Toy.on = true;
    paintToyMat(tspec.tint);
    if (!f) paintToyBackdrop(tspec.tint);
    tBack.visible = !f; tTheatre.visible = !f; tSnow.visible = !f; tSpark.visible = !f; tFlatDeco.visible = f; tLight.intensity = f ? 22 : 32; tFootLight.intensity = f ? 0 : 14;
    if (f) { tMat.scale.set(3.96, GROUND, 5.16); tMat.position.set(0, GROUND / 2, 0); } else { tMat.scale.set(4.3, GROUND, 1.2); tMat.position.set(0, GROUND / 2, 0); }
    const rails = !!Toy.game.rails; tRails.forEach((r, i) => { r.visible = rails; if (!rails) return; const hz = i < 2; r.scale.set(hz ? 3.96 : 0.14, 0.2, hz ? 0.14 : 5.16); r.position.set(hz ? 0 : (i === 2 ? -1.91 : 1.91), 0.1, hz ? (i === 0 ? -2.51 : 2.51) : 0); });
    crackerGroup.visible = false; ST.mesh.visible = false; for (const pz of prizes) { pz.mesh.visible = false; pz.halo.visible = false; }
    clearToySpace();
    toyPose(); toyDraw();
  }
  function toyStop() {
    if (!Toy.on) return; Toy.on = false; Toy.stage.visible = false; if (tBack) { tBack.visible = false; tTheatre.visible = false; tSnow.visible = false; tSpark.visible = false; tFlatDeco.visible = false; tLight.intensity = 0; tFootLight.intensity = 0; } crackerGroup.visible = true; ST.mesh.visible = true;
    restoreToySpace();
    prizes.forEach((pz, i) => { pz.mesh.visible = pz.live && !(i === 0 && gag.burnt); });
  }
  function toyStep(realDt) {
    if (!Toy.on) return;
    if (tSnow && tSnow.visible) {
      const pa = tSnow.geometry.attributes.position.array;
      for (let i = 0; i < tSnowPh.length; i++) {
        const o = i * 3;
        pa[o] += Math.sin(realT * 0.8 + tSnowPh[i]) * 0.14 * realDt;
        pa[o + 1] -= (0.28 + (i % 4) * 0.08) * realDt;
        if (pa[o + 1] < 0.15) pa[o + 1] = 5.4;
      }
      tSnow.geometry.attributes.position.needsUpdate = true;
    }
    if (tSpark && tSpark.visible) {
      const ka = tSpark.geometry.attributes.position.array;
      for (let i = 0; i < tSparkPh.length; i++) {
        const o = i * 3;
        ka[o] += Math.sin(realT * 0.55 + tSparkPh[i] * 2) * 0.18 * realDt;
        ka[o + 1] += Math.cos(realT * 0.4 + tSparkPh[i]) * 0.08 * realDt;
        if (ka[o + 1] > 5.4) ka[o + 1] = 0.4; if (ka[o + 1] < 0.25) ka[o + 1] = 5.1;
      }
      tSpark.geometry.attributes.position.needsUpdate = true;
    }
    if (tTheatre && tTheatre.visible) {
      for (let i = 0; i < tBulbs.length; i++) {
        const b = tBulbs[i], k = 0.78 + 0.22 * Math.sin(realT * 2.4 + b.ph);
        b.m.material.color.setRGB(b.base[0] * k, b.base[1] * k, b.base[2] * k);
      }
      for (let i = 0; i < tCandles.length; i++) {
        const cd = tCandles[i], f1 = 1 + 0.14 * Math.sin(realT * 7.8 + cd.ph) + 0.08 * Math.sin(realT * 13.4 + cd.ph * 2);
        cd.flame.scale.set(1, f1, 1);
        cd.flame.rotation.z = Math.sin(realT * 4.5 + cd.ph) * 0.09;
        cd.glowS.material.opacity = 0.38 + 0.12 * Math.sin(realT * 6.2 + cd.ph);
      }
      tFootLight.intensity = 13.5 + 1.8 * Math.sin(realT * 3.1);
    }
    advanceToyGame(Toy.game, realDt); toyDraw();
  }
  const tA = V(0, 0, 0), tB = V(0, 0, 0);
  function toyPointer(kind, cx, cy) {
    if (!Toy.on) return;
    if (kind === 'cancel') { handleToyKey(Toy.game, '', false); return; }
    aimRay(cx, cy);
    tA.copy(ray.ray.origin); tB.copy(ray.ray.origin).add(ray.ray.direction); Toy.stage.worldToLocal(tA); Toy.stage.worldToLocal(tB); tB.sub(tA);
    let x, y;
    if (isFlat()) { if (Math.abs(tB.y) < 1e-5) return; const t = (GROUND - tA.y) / tB.y; x = (tA.x + tB.x * t) / TS + 180; y = (tA.z + tB.z * t) / TS + 240; }
    else { if (Math.abs(tB.z) < 1e-5) return; const t = -tA.z / tB.z; x = (tA.x + tB.x * t) / TS + 180; y = Toy.gy - (tA.y + tB.y * t - GROUND) / TS; }
    x = clamp(x, -40, 400); y = clamp(y, -40, 520);
    if (kind === 'down') Toy.game.down(x, y); else if (kind === 'move') Toy.game.move(x, y); else Toy.game.up(x, y);
  }

  // ---------- the joke: the slip comes up off the table and unrolls in front of you ----------
  const Slip = { mesh: null, cv: null, tex: null, on: false, closing: false, k: 0, a: 0, aT: 0, t: 0, w: 2, h: 1, q: '', ans: '', from: V(0, 0.5, 0), port: false, COLS: 6, ROWS: 96 };
  const slQ = new T.Quaternion(), slQ2 = new T.Quaternion(), slE = new T.Euler(), slC = V(0, 0, 0), slU = V(0, 0, 0), slF = V(0, 0, 0);
  function buildSlip() {
    const S = Slip, pos = new Float32Array((S.COLS + 1) * (S.ROWS + 1) * 3), uv = [], idx = [];
    for (let j = 0; j <= S.ROWS; j++) for (let i = 0; i <= S.COLS; i++) uv.push(i / S.COLS, 1 - j / S.ROWS);
    for (let j = 0; j < S.ROWS; j++) for (let i = 0; i < S.COLS; i++) { const a = j * (S.COLS + 1) + i, b = a + S.COLS + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    S.cv = document.createElement('canvas'); S.cv.width = 64; S.cv.height = 64; S.tex = canvasTex(S.cv, true); S.tex.anisotropy = 8;
    const m = new T.MeshStandardMaterial({ map: S.tex, emissiveMap: S.tex, emissive: 0xffffff, emissiveIntensity: 0.42, roughness: 0.92, side: T.DoubleSide, envMapIntensity: 0.3 });
    // the back of the paper is blank. and the slip writes a mark into the alpha channel so that the lens keeps it sharp
    m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n  if (!gl_FrontFacing) diffuseColor.rgb = vec3(0.86, 0.82, 0.72);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  if (!gl_FrontFacing) totalEmissiveRadiance = emissive * vec3(0.86, 0.82, 0.72);')
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n  gl_FragColor.a = 64.0;'); };
    S.mesh = new T.Mesh(g, m); S.mesh.frustumCulled = false; S.mesh.visible = false; S.mesh.castShadow = false; S.mesh.receiveShadow = false; scene.add(S.mesh);
  }
  // the words are fitted to the paper: supports mixed CJK + Latin wrapping and avoids orphaned closing punctuation
  function slipFit(c, text, x0, x1, y0, y1, maxPx, weight) {
    const maxW = x1 - x0, maxH = y1 - y0;
    const raw = String(text || '').trim();
    const name = niceText(spec.to).trim();
    const tokens = [];
    // Treat a recipient's name as one word. Attach closing punctuation to
    // the preceding word before wrapping, even on a nearly full line.
    for (const [index, part] of (name ? raw.split(name) : [raw]).entries()) {
      if (index) tokens.push(name);
      for (const tok of part.match(/[A-Za-z0-9’'.-]+|\s+|./gu) || []) {
        if (tokens.length && /^[，。？！、；：”’）】》!?,.:;)\]]$/.test(tok)) tokens[tokens.length-1] += tok;
        else tokens.push(tok);
      }
    }
    let px = maxPx, lines = [];
    for (; ; px = Math.max(12, px - 2)) {
      c.font = weight + ' ' + px + 'px "PingFang SC", "Songti SC", "STSong", "Noto Serif SC", Georgia, serif';
      lines = []; let cur = '';
      // A long unbroken word can exceed even a complete line on a phone.
      const words = tokens.flatMap(t => {
        if (c.measureText(t).width <= maxW) return [t];
        const parts = t.match(/.[，。？！、；：”’）】》!?,.:;)\]]*/gu) || [];
        // Even a run of closing punctuation can be longer than the whole line.
        return parts.flatMap(part => c.measureText(part).width > maxW ? Array.from(part) : [part]);
      });
      for (const tok of words) {
        if (/^\s+$/.test(tok)) { if (cur && !/[\u4e00-\u9fff]/.test(cur.slice(-1))) cur += ' '; continue; }
        const tryL = cur + tok;
        if (c.measureText(tryL).width <= maxW || !cur) { cur = tryL; }
        else { lines.push(cur.trimEnd()); cur = tok; }
      }
      if (cur.trim()) lines.push(cur.trimEnd());
      if (px <= 12 || (lines.length * px * 1.34 <= maxH && lines.every(l => c.measureText(l).width <= maxW))) break;
    }
    const lh = px * 1.34; let y = (y0 + y1) / 2 - (lines.length - 1) * lh / 2; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const l of lines) { c.fillText(l, (x0 + x1) / 2, y); y += lh; }
  }
  function paintSlip() {
    const S = Slip, Wd = S.port ? 1024 : 1536, Hd = Math.round(Wd * S.h / S.w), cv = S.cv;
    if (cv.width !== Wd || cv.height !== Hd) {
      // WebGL2 texture storage cannot be resized in place.
      S.tex.dispose();
      cv.width = Wd; cv.height = Hd;
      S.tex = canvasTex(cv, true); S.tex.anisotropy = 8;
      S.mesh.material.map = S.mesh.material.emissiveMap = S.tex;
    }
    const c = cv.getContext('2d'), rnd = seeded(41), m = Wd * 0.1;
    c.fillStyle = '#f7f0dc'; c.fillRect(0, 0, Wd, Hd);
    // paper is not one colour: fibres, and a little foxing toward the edges
    for (let i = 0; i < 1400; i++) { const x = rnd() * Wd, y = rnd() * Hd, l = 6 + rnd() * 26, a = rnd() * 6.28; c.strokeStyle = rnd() < 0.5 ? 'rgba(255,255,255,.35)' : 'rgba(150,120,70,.07)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }
    const eg = c.createRadialGradient(Wd / 2, Hd / 2, Math.min(Wd, Hd) * 0.3, Wd / 2, Hd / 2, Math.hypot(Wd, Hd) * 0.55); eg.addColorStop(0, 'rgba(160,110,50,0)'); eg.addColorStop(1, 'rgba(160,110,50,.2)'); c.fillStyle = eg; c.fillRect(0, 0, Wd, Hd);
    // a red rule top and bottom, as on the real thing
    c.fillStyle = '#9d2a22'; c.fillRect(m, Hd * 0.05, Wd - 2 * m, Math.max(3, Hd * 0.006)); c.fillRect(m, Hd * 0.945, Wd - 2 * m, Math.max(3, Hd * 0.006));
    c.fillStyle = '#2b2a33'; slipFit(c, S.q, m, Wd - m, Hd * 0.09, Hd * 0.45, Math.round(Hd * (S.port ? 0.058 : 0.092)), '700');
    // where it was folded
    c.strokeStyle = 'rgba(120,95,60,.4)'; c.lineWidth = 2; c.setLineDash([3, 9]); c.beginPath(); c.moveTo(m * 0.5, Hd * 0.515); c.lineTo(Wd - m * 0.5, Hd * 0.515); c.stroke(); c.setLineDash([]);
    c.fillStyle = '#9d2a22'; slipFit(c, S.ans, m, Wd - m, Hd * 0.56, Hd * 0.90, Math.round(Hd * (S.port ? 0.062 : 0.098)), 'italic 700');
    S.tex.needsUpdate = true;
  }
  function slipSize() {
    const S = Slip, d = 4.2, Hd = 2 * d * Math.tan(camera.fov * Math.PI / 360), Wd = Hd * camera.aspect;
    // The table can be rotated manually. Paper is sized to the actual screen.
    const oldRatio = S.h / S.w, oldPort = S.port;
    S.port = Wd < Hd * 0.95;
    if (S.port) { S.w = Wd * 0.88; S.h = Math.min(S.w * 1.18, Hd * 0.54); } else { S.h = Hd * 0.56; S.w = Math.min(S.h * 1.8, Wd * 0.8); }
    S.d = d; S.up = Hd * (S.port ? 0.04 : 0.085); S.side = 0;
    return oldPort !== S.port || Math.abs(oldRatio - S.h / S.w) > 1e-6;
  }
  function jokeStart(q, a) {
    const S = Slip; S.q = q; S.ans = a; S.on = true; S.closing = false; S.a = 0; S.aT = 0.5; S.t = 0; slipSize(); paintSlip(); S.from.copy(prizes[1].mesh.position);
    try { document.fonts && Promise.all([document.fonts.load('700 40px "Courier Prime"'), document.fonts.load('700 40px "Noto Serif SC"')]).then(() => { if (S.on) paintSlip(); }); } catch (e) {}
    prizes[1].mesh.visible = false; S.mesh.visible = true;
  }
  function jokeReveal() { if (!Slip.on) return false; Slip.aT = 1; Snd.paper(); return true; }
  function jokeStop() { const S = Slip; if (!S.on) return; S.closing = true; S.aT = 0; }
  function jokeKill() { const S = Slip; S.on = false; S.closing = false; S.k = 0; Post.slip = 0; if (S.mesh) S.mesh.visible = false; }
  function updateSlip(realDt) {
    const S = Slip; if (!S.on) { if (Post.slip > 0) Post.slip = Math.max(0, Post.slip - realDt * 3); return; }
    S.t += realDt; S.k = lerp(S.k, S.closing ? 0 : 1, damp(S.closing ? 7 : 5, realDt));
    // it does not start to unroll until it is most of the way up
    S.a = lerp(S.a, S.k > 0.6 || S.closing ? S.aT : 0, damp(S.closing ? 9 : 5.5, realDt));
    if (S.closing && S.k < 0.03) { jokeKill(); prizes[1].mesh.visible = sim.phase === 'after'; return; }
    Post.slip = S.k;
    // where it hangs: a fixed distance in front of the lens, a little above centre to clear the buttons
    const e = S.k * S.k * (3 - 2 * S.k);
    camera.getWorldDirection(slF); slU.set(0, 1, 0).applyQuaternion(camera.quaternion); v1.set(1, 0, 0).applyQuaternion(camera.quaternion);
    slC.copy(camera.position).addScaledVector(slF, S.d).addScaledVector(slU, S.up + Math.sin(S.t * 0.9) * 0.012).addScaledVector(v1, S.side);
    S.mesh.position.lerpVectors(S.from, slC, e); S.mesh.position.y += Math.sin(e * Math.PI) * 0.9;
    slE.set(-0.07 + Math.sin(S.t * 0.7) * 0.012, Math.sin(S.t * 0.53) * 0.03, Math.sin(S.t * 0.41) * 0.008); slQ.copy(camera.quaternion).multiply(slQ2.setFromEuler(slE));
    slE.set(-Math.PI / 2, 0, 0.6); slQ2.setFromEuler(slE); S.mesh.quaternion.slerpQuaternions(slQ2, slQ, e); S.mesh.scale.setScalar(lerp(0.42, 1, e));
    // the paper: flat down to where it has unrolled, then wound into a roll that gets tighter toward its middle
    const p = S.mesh.geometry.attributes.position, P3 = p.array, a = S.a, rho = Math.max(S.h * 0.03, (1 - a) * S.h / 15), yTop = a * S.h * 0.5; let o = 0;
    for (let j = 0; j <= S.ROWS; j++) { const s = j / S.ROWS; let y, z;
      if (s <= a) { y = yTop - s * S.h; z = 0; } else { const th = (s - a) * S.h / rho, r = rho * (1 - 0.55 * th / 15); y = yTop - a * S.h - r * Math.sin(th); z = rho - r * Math.cos(th); }
      const fl = Math.sin(S.t * 1.7 + s * 4) * 0.004 * S.h * s;
      for (let i = 0; i <= S.COLS; i++) { const u = i / S.COLS - 0.5; P3[o++] = u * S.w; P3[o++] = y; P3[o++] = z + fl + S.h * 0.03 * (1 - 4 * u * u) + S.h * 0.012 * Math.sin(u * 5 + s * 3 + 1); } }
    p.needsUpdate = true; S.mesh.geometry.computeVertexNormals();
    // a candle held up to read by
    Fire.light.position.copy(slC).addScaledVector(slF, -1.1).addScaledVector(slU, S.h * 0.55); Fire.light.intensity = 3.2 * S.k * (0.94 + 0.06 * Math.sin(realT * 7.3) * Math.sin(realT * 3.1));
  }

  // ---------- prizes: crown, joke slip, toy token ----------
  const prizes = []; let tokenCv, tokenTex, crownMat; const crownU = { uBurn: { value: 0 }, uIgn: { value: Math.PI }, uTime: { value: 0 } };
  const crownTop = (a) => { const ph = (a / 6.2832 * 8) % 1; return 0.27 + 0.35 * (1 - Math.abs(ph * 2 - 1)); };
  function crownPoint(a, h, out) { const r = 0.52 * (1 + 0.025 * Math.sin(3 * a + 1.3) + 0.012 * Math.sin(7 * a)) * (1 + 0.04 * h); return out.set(Math.cos(a) * r, h * crownTop(a), Math.sin(a) * r); }
  // a point on the burning edge, in the world. B is how far the burn has got
  function crownFront(B, out) { const lo = Math.max(0, (B - 0.32) / 0.8), hi = Math.min(1, (B - 0.02) / 0.8); if (hi <= lo) return false;
    const da = R(lo, hi), a = crownU.uIgn.value + (Math.random() < 0.5 ? -1 : 1) * da * Math.PI, h = clamp((B - 0.02 - da * 0.8) / 0.3, 0, 1); crownPoint(a, h, out); prizes[0].mesh.localToWorld(out); return true; }
  function buildPrizes() {
    // crown: a tissue band with a zigzag top, finely divided so that it can curl as it burns
    const COLS = 96, ROWS = 5, pos = [], uv = [], ah = [], idx = [];
    for (let i = 0; i <= COLS; i++) for (let j = 0; j <= ROWS; j++) { const a = i / COLS * 6.2832, h = j / ROWS; crownPoint(a, h, v1); pos.push(v1.x, v1.y, v1.z); uv.push(i / COLS, h * 0.45); ah.push(a, h); }
    for (let i = 0; i < COLS; i++) for (let j = 0; j < ROWS; j++) { const a = i * (ROWS + 1) + j, b = a + ROWS + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const cg = new T.BufferGeometry(); cg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); cg.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); cg.setAttribute('aAH', new T.Float32BufferAttribute(ah, 2)); cg.setIndex(idx); cg.computeVertexNormals();
    crownMat = new T.MeshStandardMaterial({ color: 0xe23b32, roughness: 0.82, side: T.DoubleSide, emissive: 0x000000, normalMap: crinkleT, normalScale: new T.Vector2(0.55, 0.55), envMapIntensity: 0.5 });
    // paper burns from where it caught: it browns ahead of the edge, the edge glows, behind it is char full of sparks, then nothing
    const BURN_E = 'abs(mod(AH.x - uIgn + 3.14159, 6.28318) - 3.14159) / 3.14159 * 0.8 + AH.y * 0.3';
    crownMat.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, crownU);
      sh.vertexShader = 'attribute vec2 aAH; varying vec2 vAH; uniform float uBurn, uIgn;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vAH = aAH; { vec2 AH = aAH; float curl = smoothstep(-0.1, 0.14, uBurn * 1.45 - (${BURN_E})); transformed.xz *= 1.0 - 0.2 * curl * (0.4 + AH.y); transformed.y -= 0.1 * curl * AH.y; }`);
      sh.fragmentShader = 'varying vec2 vAH; uniform float uBurn, uIgn, uTime;\n' + GLSL_NOISE + `
        float burnE(){ vec2 AH = vAH; vec2 ring = vec2(cos(AH.x), sin(AH.x)); return uBurn * 1.45 - (${BURN_E}) + (fbm(ring * 2.7 + vec2(AH.y * 5.0, -AH.y * 4.0)) - 0.5) * 0.2 + (vn(ring * 11.0 + AH.y * 13.0) - 0.5) * 0.05; }
        ` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        float be = -1.0;
        if (uBurn > 0.0) { be = burnE(); if (be > 0.16) discard;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.1, 0.045, 0.018), smoothstep(-0.17, 0.0, be) * 0.88);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.012), smoothstep(0.0, 0.045, be)); }`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (uBurn > 0.0) { vec2 ring = vec2(cos(vAH.x), sin(vAH.x));
          float edge = smoothstep(-0.035, 0.01, be) * (1.0 - smoothstep(0.015, 0.07, be));
          float fl = 0.65 + 0.35 * vn(ring * 9.0 + vec2(uTime * 7.0, vAH.y * 9.0));
          float specks = smoothstep(0.6, 0.82, vn(ring * 17.0 + vec2(vAH.y * 23.0, uTime * 0.7))) * smoothstep(0.03, 0.09, be);
          totalEmissiveRadiance = totalEmissiveRadiance * (1.0 - smoothstep(-0.17, 0.0, be)) + vec3(8.0, 2.3, 0.35) * edge * fl + vec3(3.2, 0.65, 0.06) * specks; }`); };
    const crown = new T.Mesh(cg, crownMat);
    // joke slip: a curl of thin paper
    const jg = new T.PlaneGeometry(1.5, 0.46, 20, 1); const jp = jg.attributes.position; for (let i = 0; i < jp.count; i++) { const x = jp.getX(i), u = x / 0.75; jp.setZ(i, 0.1 * u * u * u * u + 0.03 * Math.sin(u * 5)); } jg.rotateX(-Math.PI / 2); jg.computeVertexNormals();
    const jc = document.createElement('canvas'); jc.width = 256; jc.height = 80; const c = jc.getContext('2d'); c.fillStyle = '#fbf7ea'; c.fillRect(0, 0, 256, 80); c.fillStyle = '#3a3a48'; for (let r = 0; r < 4; r++) { let x = 14; while (x < 236 - (r === 3 ? 90 : 0)) { const wd = 8 + ((x * 7 + r * 13) % 22); c.fillRect(x, 16 + r * 14, wd, 4); x += wd + 6; } }
    const joke = new T.Mesh(jg, new T.MeshStandardMaterial({ map: canvasTex(jc, true), roughness: 0.9, side: T.DoubleSide }));
    // toy: a token showing the toy's hero
    tokenCv = document.createElement('canvas'); tokenCv.width = tokenCv.height = 256; tokenTex = canvasTex(tokenCv, true);
    const tg = new T.CylinderGeometry(0.42, 0.42, 0.09, 40);
    const token = new T.Mesh(tg, [new T.MeshStandardMaterial({ color: 0xc9a24e, metalness: 1, roughness: 0.25 }), new T.MeshStandardMaterial({ map: tokenTex, roughness: 0.35, metalness: 0.1 }), new T.MeshStandardMaterial({ color: 0xc9a24e, metalness: 1, roughness: 0.3 })]);
    const ringT = dotTex('glow');
    [[crown, 0.0, 0.6], [joke, 0.05, 0.75], [token, 0.05, 0.5]].forEach(([mesh, fy, half], i) => {
      mesh.castShadow = true; mesh.receiveShadow = true; mesh.visible = false; scene.add(mesh);
      const halo = new T.Mesh(new T.PlaneGeometry(2.6, 2.6), new T.MeshBasicMaterial({ map: ringT, color: 0xffb65c, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false })); halo.rotation.x = -Math.PI / 2; halo.visible = false; scene.add(halo);
      prizes.push({ mesh, halo, fy, half, p: V(0, 0, 0), v: V(0, 0, 0), w: V(0, 0, 0), t: 0, live: false, opened: false, sc: 1, ph: i * 2.1 });
    });
  }
  function paintToken() {
    const c = tokenCv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0);
    const g = c.createRadialGradient(100, 90, 20, 128, 128, 140); g.addColorStop(0, '#fff6dc'); g.addColorStop(1, '#e9d6a6'); c.fillStyle = g; c.fillRect(0, 0, 256, 256);
    c.strokeStyle = '#b3202a'; c.lineWidth = 10; c.beginPath(); c.arc(128, 128, 112, 0, 7); c.stroke();
    glyph(c, spec.toy.hero, 128, 130, 116);
    tokenTex.needsUpdate = true;
  }
  function launchPrizes(pos, dirX) {
    prizes.forEach((pz, i) => {
      pz.live = true; pz.opened = false; pz.t = 0; pz.mesh.visible = true; pz.halo.visible = false; pz.halo.material.opacity = 0;
      pz.p.set(pos.x, pos.y, pos.z); const toward = spots[i];
      pz.v.set(dirX * R(1.5, 3.2) + (toward.x - pos.x) * 0.5, R(8.5, 11), (toward.z - pos.z) * 0.7 + R(-0.4, 0.4));
      pz.w.set(R(-9, 9), R(-6, 6), R(-9, 9)); pz.mesh.rotation.set(R(0, 6), R(0, 6), R(0, 6)); pz.sc = 0.25; pz.mesh.scale.setScalar(0.25);
    });
  }
  function updatePrizes(dt, realDt) {
    if (Toy.on) return;
    for (let i = 0; i < prizes.length; i++) {
      const pz = prizes[i]; if (!pz.live) continue; pz.t += dt; const m = pz.mesh;
      if (i === 0 && (gag.run || gag.k > 0 || gag.burnt)) { pz.halo.visible = false; m.position.copy(pz.p); continue; }
      pz.sc = lerp(pz.sc, 1, damp(5, dt)); m.scale.setScalar(pz.sc);
      if (pz.t < 1.15) {
        pz.v.y -= 30 * dt; pz.v.x *= Math.exp(-0.8 * dt); pz.p.addScaledVector(pz.v, dt);
        m.rotation.x += pz.w.x * dt; m.rotation.y += pz.w.y * dt; m.rotation.z += pz.w.z * dt;
        if (pz.p.y < pz.fy + pz.half * 0.5) { pz.p.y = pz.fy + pz.half * 0.5; if (pz.v.y < -1) { pz.v.y *= -0.35; pz.w.multiplyScalar(0.5); Snd.clink(i === 2 ? 'metal' : 'soft', 0.3, 0); } }
      } else {
        const k = damp(4.5, dt), sp = spots[i];
        pz.p.x = lerp(pz.p.x, sp.x, k); pz.p.z = lerp(pz.p.z, sp.z, k); pz.p.y = lerp(pz.p.y, pz.fy + (pz.opened ? 0 : 0.06 + Math.sin(realT * 2.2 + pz.ph) * 0.04), k);
        const yawT = portrait ? Math.PI / 2 : 0;
        m.rotation.x = lerp(m.rotation.x, 0, k); m.rotation.z = lerp(m.rotation.z, 0, k); m.rotation.y = lerp(m.rotation.y, yawT + (i === 1 ? 0.25 : 0), k);
        pz.halo.visible = !pz.opened; pz.halo.position.set(pz.p.x, 0.02, pz.p.z); pz.halo.material.opacity = lerp(pz.halo.material.opacity, pz.opened ? 0 : 0.22 + Math.sin(realT * 2.2 + pz.ph) * 0.07, damp(3, realDt));
      }
      m.position.copy(pz.p);
    }
  }

  // ---------- the crown tries things on for size ----------
  const gag = { on: false, run: false, k: 0, t: 0, burnt: false, cam: 0, from: V(0, 0, 0), to: V(0, 0, 0), target: V(0, 0, 0), look: V(0, 0, 0), cur: null, fire: { k: 0 }, lit: false, landed: false, emberT: 0, puffT: 0, smokeT: 0, flakeT: 0, flames: null, tongues: [] };
  function gagTargets() {
    const sp = P.loose.concat(spilledSprouts).filter(p => p.mesh.visible)
      .sort((a, b) => portrait ? Math.abs(a.base.x) - Math.abs(b.base.x) : b.base.z - a.base.z)[0] || P.bowl;
    return [{ p: V(sp.base.x, sp === P.bowl ? 0.55 : Math.max(0, sp.base.y - 0.21), sp.base.z), kind: 'sprout' },
      portrait ? { p: V(candles[1].p.base.x, 1.04, candles[1].p.base.z), kind: 'candle', flameY: candles[1].top + 0.2 } : { p: V(P.pud.base.x, 1.24, P.pud.base.z), kind: 'pud' }];
  }
  function crownStart() { gag.on = true; gag.target.copy(prizes[0].p); gag.look.copy(prizes[0].p); }
  const CHAR = ['#0b0908', '#17110e', '#241b15', '#0f0c0b'];
  function crownStop() { gag.on = false; }
  function crownTry() {
    if (gag.run || gag.burnt || !gag.on || !prizes[0].live) return false;
    const tg = gagTargets()[Math.min(gag.k, 1)]; gag.cur = tg; gag.t = 0; gag.run = true; gag.lit = false; gag.landed = false; gag.from.copy(prizes[0].p); gag.to.copy(tg.p); gag.target.copy(tg.p); gag.target.y += 0.3; Snd.paper(); return true;
  }
  function updateGag(realDt) {
    if (!gag.run) return; const pz = prizes[0], m = pz.mesh, tg = gag.cur; gag.t += realDt; const t = gag.t, hover = tg.kind === 'candle' ? tg.flameY + 0.9 : tg.p.y + 1.5;
    if (t < 0.9) { const u = smooth(t / 0.9); pz.p.lerpVectors(gag.from, gag.to, u); pz.p.y = lerp(gag.from.y, hover, u) + Math.sin(u * Math.PI) * 0.7; m.rotation.y += 5 * realDt; m.rotation.x = lerp(m.rotation.x, 0, 0.2); m.rotation.z = Math.sin(u * Math.PI) * 0.3; }
    else if (t < 1.25) { const v = (t - 0.9) / 0.35; pz.p.x = gag.to.x; pz.p.z = gag.to.z; pz.p.y = lerp(hover, tg.p.y, v * v); m.rotation.z = 0;
      if (tg.kind === 'candle' && !gag.lit && pz.p.y < tg.flameY) { gag.lit = true; Snd.ignite(0); } }
    else {
      if (!gag.landed) { gag.landed = true; Snd.thud(0.5); pz.p.copy(tg.p); }
      const s2 = t - 1.25;
      if (tg.kind === 'sprout') { m.rotation.z = Math.sin(s2 * 15) * 0.14 * Math.exp(-s2 * 4); if (s2 > 0.9) { gag.run = false; gag.k++; on.crown('done', tg.kind); } }
      else {
        if (tg.kind === 'pud') { m.rotation.z = 0.13 + Math.sin(s2 * 12) * 0.05 * Math.exp(-s2 * 3); pz.p.y = tg.p.y + 0.1; if (!gag.lit && s2 > 0.55) { gag.lit = true; Snd.ignite(0); } }
        if (gag.lit) { const b = clamp((s2 - (tg.kind === 'pud' ? 0.55 : 0)) / 3.0, 0, 1), B = b * 1.45, fk = Math.min(1, b * 8) * (1 - smooth(clamp((b - 0.84) / 0.16, 0, 1)));
          crownU.uBurn.value = Math.max(0.0005, b); crownU.uTime.value = realT; gag.fire.k = fk; Fire.lightK = fk; Fire.lightP.set(pz.p.x, pz.p.y + 0.45, pz.p.z); Snd.fire(fk);
          m.castShadow = b < 0.45;
          gag.puffT -= realDt; let guard = 0; while (gag.puffT <= 0 && guard++ < 6) { gag.puffT += 1 / (40 + 85 * fk); if (fk > 0.05 && crownFront(B, v1)) firePuff(v1, 0.3 * (0.6 + 0.4 * fk) * (Math.random() < 0.2 ? 1.5 : 1), 0.46, 1.3); }
          gag.emberT -= realDt; if (gag.emberT <= 0 && fk > 0.05) { gag.emberT = 0.05; if (crownFront(B, v1)) fireEmber(v1, 0.04, 2.1); if (Math.random() < 0.1) Snd.ember(); }
          gag.smokeT -= realDt; if (gag.smokeT <= 0 && b > 0.08) { gag.smokeT = 0.17; v1.set(pz.p.x + R(-0.2, 0.2), pz.p.y + 0.9, pz.p.z + R(-0.2, 0.2)); puffSmoke(v1, 1.5, 0.3, 1.9, 0.26 * Math.max(fk, 0.4), 0.5); }
          gag.flakeT -= realDt; if (gag.flakeT <= 0 && b > 0.25 && b < 0.95) { gag.flakeT = 0.3; if (crownFront(Math.max(0.1, B - 0.12), v1)) pools[0].burst(v1, 1, CHAR, 0, 0.06); }
          if (b >= 1) { gag.fire.k = 0; Fire.lightK = 0; Snd.fire(0); gag.run = false; gag.burnt = true; gag.k++; m.visible = false; m.castShadow = true; crownU.uBurn.value = 0; v1.set(pz.p.x, pz.p.y + 0.25, pz.p.z); pools[0].burst(v1, 7, CHAR, 0, 0.05); for (let q = 0; q < 4; q++) { v2.set(v1.x + R(-0.25, 0.25), v1.y + R(0, 0.3), v1.z + R(-0.25, 0.25)); puffSmoke(v2, R(0.7, 1.3), 0.4, 2.8, 0.3, 0.55); fireEmber(v2, 0.2, 1.2); }
            pz.opened = true; pz.p.copy(spots[0]); on.crown('burnt', tg.kind); } }
      }
    }
    m.position.copy(pz.p);
  }

  // ---------- spec ----------
  let spec = boxSpec();
  function setSpec(s, opt) {
    spec = s; const w = WRAPS.find(x => x.id === s.wrap) || WRAPS[0];
    paintWrap(w, { to: niceText(s.to), from: niceText(s.from), golden: !!s.golden });
    for (const m of matFront) { m.envMapIntensity = w.metal ? 1.55 : 0.5; m.normalScale.setScalar(w.metal ? 0.55 : 0.3); }
    crownMat.color.set(CROWN_COLORS[s.crown.c]); crownMat.emissive.set(CROWN_COLORS[s.crown.c]).multiplyScalar(0.2); paintToken();
    if (!opt || !opt.keep) resetSim();
  }
  function resetSim() {
    if (sling) pointerUp(sling.id, true);
    if (bottleDrag) pointerUp(bottleDrag.id, true);
    barrelTaps = 0;
    const s = sim; s.phase = 'ready'; s.grabs = [null, null]; s.a = [0, 0]; s.aT = [0, 0]; s.z = [0, 0]; s.zT = [0, 0]; s.lift = 0; s.roll = 0; s.rollV = 0; s.lag = 0; s.lagV = 0;
    s.S = 0; s.strain = 0; s.damage = 0; s.tear = [0, 0]; s.crush = [0, 0]; s.grip = [0, 0]; s.stretch = [0, 0]; s.torn = -1; s.conn = [1, 1]; s.open = [0, 0]; s.relax = 0; s.relaxV = 0;
    s.fate = Math.random(); s.noise = [R(-0.09, 0.09), R(-0.09, 0.09)]; s.power = [0, 0]; s.small = s.big = null; s.bangReal = -1; s.prizeShown = false; s.keyPull = 0; s.winner = -1; s.twoUp = false; s.whooshed = false; s.idleT = 0;
    rollRips(); snapStrip.visible = true; s.dirty = true;
    for (const pz of prizes) { pz.live = false; pz.mesh.visible = false; pz.halo.visible = false; }
    camKick = 0; prizePose = 0; bangCam = 0; gag.on = false; gag.run = false; gag.k = 0; jokeKill(); gag.burnt = false; gag.fire.k = 0; crownU.uBurn.value = 0; Fire.lightK = 0; Snd.fire(0); prizes[0].mesh.castShadow = true; prizes[0].mesh.scale.setScalar(1); if (Toy.on) toyStop();
  }

  // ---------- the pull ----------
  const ray = new T.Raycaster(), ndc = new T.Vector2(), plane = new T.Plane(V(0, 1, 0), -CR.Y), hit = V(0, 0, 0);
  function aimRay(cx, cy) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
  }
  function toWorld(cx, cy, out) { aimRay(cx, cy); if (!ray.ray.intersectPlane(plane, hit)) hit.set(0, CR.Y, 0); out.wx = hit.x; out.wz = hit.z; return out; }
  function toScreen(v, out) { v2.copy(v).project(camera); const r = canvas.getBoundingClientRect(); out.x = r.left + (v2.x * 0.5 + 0.5) * r.width; out.y = r.top + (-v2.y * 0.5 + 0.5) * r.height; return out; }
  const scr = { x: 0, y: 0 }, wpt = V(0, 0, 0);
  function endDist(side, cx, cy) { let best = 1e9; const f = side === 0 ? 0 : 2, sg = side === 0 ? -1 : 1; for (const ax of [1.85, 2.4, 2.95]) { apply(f, sg * ax, 0, 0, wpt); toScreen(wpt, scr); best = Math.min(best, Math.hypot(scr.x - cx, scr.y - cy)); } return best; }
  function grabRadius() { return Math.max(36, Math.min(W, H) * 0.068); }
  function hitEnd(cx, cy) {
    if (sim.keyPull || (sim.phase !== 'ready' && sim.phase !== 'pulling')) return -1;
    const left = sim.grabs[0] ? Infinity : endDist(0, cx, cy);
    const right = sim.grabs[1] ? Infinity : endDist(1, cx, cy);
    if (Math.min(left, right) > grabRadius()) return -1;
    return left < right ? 0 : 1;
  }
  function hitPrize(cx, cy) {
    if (sim.phase !== 'after' || Toy.on || gag.on || Slip.on) return -1;
    aimRay(cx, cy);
    const meshes = [];
    let nearest = -1, radius = 22;
    for (let i = 0; i < prizes.length; i++) {
      const pz = prizes[i];
      if (!pz.live || !pz.mesh.visible || pz.t <= 1.5) continue;
      meshes.push(pz.mesh);
      // Leave the crown's centre open once it's sitting on a playable sprout.
      if (i === 0 && (gag.k || gag.run)) continue;
      toScreen(pz.p, scr);
      const d = Math.hypot(scr.x - cx, scr.y - cy);
      if (d <= radius) { nearest = i; radius = d; }
    }
    // Prefer a real surface hit. The 44 px target also covers small pieces and the hollow crown.
    const [front] = ray.intersectObjects(meshes, false);
    return front ? prizes.findIndex(pz => pz.mesh === front.object) : nearest;
  }
  function touchProp(p, id, cx, cy) {
    if (p === P.bottle) {
      bottleDrag = toWorld(cx, cy, { id });
      bottleDrag.ox = p.base.x - bottleDrag.wx; bottleDrag.oz = p.base.z - bottleDrag.wz;
      Snd.clink('glass', 0.55, clamp(p.base.x / 6, -1, 1));
      if (on.poke) on.poke('拖动红酒瓶到空酒杯上方，就会自动倾斜倒酒啦～');
      return 'bottle';
    }
    if (isSprout(p)) {
      sling = toWorld(cx, cy, { id, p });
      sling.sx = sling.wx; sling.sz = sling.wz;
      if (on.poke) on.poke('往后拖，松手把甘蓝弹进碗里！');
      return 'sling';
    }
    const msg = pokeProp(p);
    if (msg && on.poke) on.poke(msg);
    return 'prop';
  }
  function pointerDown(id, cx, cy) {
    const s = sim, reach = grabRadius();
    if (s.phase === 'ready' || s.phase === 'pulling') {
      if (s.keyPull || s.grabs.some(g => g && g.id === id)) return null;
      const side = hitEnd(cx, cy);
      if (side >= 0) {
        const g = toWorld(cx, cy, { id, side, ox: 0, oz: 0, d: 0, dPrev: 0, vel: 0 });
        g.sx = g.wx; g.sz = g.wz;
        apply(side === 0 ? 0 : 2, 0, 0, 0, wpt);
        s.gripX[side] = clamp(g.wx - wpt.x, side === 0 ? -2.9 : 1.9, side === 0 ? -1.9 : 2.9);
        s.grabs[side] = g; s.phase = 'pulling'; s.twoUp = !!(s.grabs[0] && s.grabs[1]);
        Snd.crinkle(0.9, side ? 0.5 : -0.5); on.grab(side, s.twoUp); return 'end';
      }
      if (s.phase === 'pulling') return null;
      const p = hitProp(cx, cy);
      if (p && s.pulls > 0) return touchProp(p, id, cx, cy);
      apply(1, 0, 0, 0, wpt); toScreen(wpt, scr);
      if (Math.hypot(scr.x - cx, scr.y - cy) < reach * 0.85) {
        s.rollV += R(-1, 1) > 0 ? 5 : -5; s.dirty = true; Snd.crinkle(0.5, 0);
        if (s.pulls > 0) {
          if (realT - barrelTapT < 1.8) barrelTaps++; else barrelTaps = 1;
          barrelTapT = realT;
          if (!spec.golden && barrelTaps === 5) makeGolden();
          else if (!spec.golden && barrelTaps >= 3 && on.poke) on.poke('再连点 ' + (5 - barrelTaps) + ' 下试试…✨');
        }
        return 'barrel';
      }
      if (p) {
        if (on.poke) on.poke('先拉响圣诞拉炮，再来探索餐桌彩蛋吧～');
        return 'prop';
      }
    }
    if (s.phase === 'bang' || s.phase === 'after') {
      const prize = hitPrize(cx, cy);
      if (prize >= 0) { on.prize(prize); return 'prize'; }
      const p = hitProp(cx, cy);
      if (p) return touchProp(p, id, cx, cy);
      for (const b of [s.small, s.big]) {
        if (!b || b.held) continue;
        toScreen(b.p, scr);
        if (Math.hypot(scr.x - cx, scr.y - cy) < reach * 0.9) {
          const g = toWorld(cx, cy, { id });
          g.ox = b.p.x - g.wx; g.oz = b.p.z - g.wz;
          b.held = g; b.yaw0 = b.yaw; Snd.crinkle(0.7, 0); return 'piece';
        }
      }
    }
    return null;
  }
  function pointerMove(id, cx, cy) {
    if (bottleDrag && bottleDrag.id === id) { toWorld(cx, cy, bottleDrag); return; }
    if (sling && sling.id === id) { toWorld(cx, cy, sling); return; }
    const s = sim; for (const g of s.grabs) if (g && g.id === id) toWorld(cx, cy, g);
    for (const b of [s.small, s.big]) if (b && b.held && b.held.id === id) toWorld(cx, cy, b.held);
  }
  function pointerUp(id, cancelled = false) {
    if (bottleDrag && bottleDrag.id === id) {
      bottleDrag = null;
      if (P.pourStream) P.pourStream.visible = false;
      if (P.bottle) { P.bottle.mesh.rotation.z = 0; P.bottle.y = 0; P.bottle.vy = 0; }
      return;
    }
    if (sling && sling.id === id) {
      if (cancelled) { sling = null; return; }
      const dx = sling.sx - sling.wx, dz = sling.sz - sling.wz, dist = Math.hypot(dx, dz);
      const p = sling.p;
      p._arc = null; p.base.y = 0.21; p.y = 0;
      if (dist > 0.18) {
        p.vx = clamp(dx * 5.2, -11, 11); p.vz = clamp(dz * 5.2, -11, 11); p.vy = clamp(1.2 + dist * 1.4, 1.2, 4.2);
        Snd.boing();
      } else {
        p.vy = 5.4; p.vx = (p.vx || 0) + R(-3.2, 3.2); p.vz = (p.vz || 0) + R(-3.2, 3.2);
        Snd.boing();
      }
      sling = null; return;
    }
    const s = sim; for (let i = 0; i < 2; i++) if (s.grabs[i] && s.grabs[i].id === id) { s.grabs[i] = null; }
    s.twoUp = !!(s.grabs[0] && s.grabs[1]);
    for (const b of [s.small, s.big]) if (b && b.held && b.held.id === id) { b.held = null; }
    if (s.phase === 'pulling' && !s.grabs[0] && !s.grabs[1] && !s.keyPull) s.phase = 'ready';
  }
  const EGG_HINTS = {
    candle: () => wishMode ? '许个愿，再把蜡烛点亮。' : '逐一点灭三支蜡烛，许个愿吧。',
    cutlery: () => '试试轻敲一把银勺，刀叉也可以。',
    plate: () => '敲敲瓷盘或碗，听听和银勺有什么不同。',
    holly: () => '连点冬青枝五下，看看桌上的碎纸。',
    pud: () => pudBites === 4 ? '点一下盘子换块蛋糕，再找找幸运金币。' : '吃完一整块蛋糕，看看盘底藏了什么。',
    glass: () => '把酒瓶拖到两只杯子上方，倒好酒后点杯子干杯。',
    bauble: () => '敲敲彩球。先敲三次红色，再敲金、绿、银、红。',
    sprout: () => '往后拖动甘蓝，松手弹进碗里。已进碗 ' + bowlGoals + '/3，连点碗五下可补充甘蓝。'
  };
  const WISH_FORTUNES = [
    '愿你新的一年温暖如烛光，所遇皆温柔。',
    '圣诞愿望已寄出，好运正在雪夜赶来的路上！',
    '愿你口袋装满星光，饭桌上永远有热乎乎的烤土豆。',
    '今年没实现的遗憾，留给明年的圣诞惊喜慢慢补上。',
    '愿你拥有像圣诞布丁一样甜、像壁炉火光一样暖的日子。',
    '愿望签已盖章：接下来一整年都会顺顺利利！',
    'Merry Christmas! 愿你永远保持像拆拉炮一样的好奇与快乐。',
    '雪花落满屋顶，愿烦恼全部清零，好运从今晚开始加倍。',
  ];
  const BELL_NOTES = [
    { f: 659.25, n: '红彩球 (Mi)' },
    { f: 783.99, n: '金彩球 (So)' },
    { f: 523.25, n: '绿彩球 (Do)' },
    { f: 587.33, n: '银彩球 (Re)' },
  ];
  const BELL_TARGET = [0, 0, 0, 1, 2, 3, 0];
  function discover(key) {
    if (!key || discovered.has(key)) return;
    discovered.add(key);
    if (on.egg) on.egg(discovered.size, 8, false);
    if (discovered.size === 8) {
      partyLightsForever = true;
      partyBurst();
      makeGolden();
      if (on.egg) on.egg(8, 8, true);
    }
  }
  function makeGolden(forceReset) {
    const wasGolden = !!spec.golden;
    spec.golden = true;
    const w = WRAPS.find(x => x.id === spec.wrap) || WRAPS[0];
    paintWrap(w, { to: niceText(spec.to), from: niceText(spec.from), golden: true });
    for (const m of matFront) { m.envMapIntensity = 1.65; m.normalScale.setScalar(0.55); }
    // If already pulled or explicitly requested, spawn a fresh intact Golden Legend Cracker to pull right now!
    if (sim.phase !== 'ready' || forceReset) resetSim();
    Snd.win(); Snd.firework(0);
    if (P.spawnFirework) P.spawnFirework(0, 3.6, -1.6, 0xffd65c);
    for (let q = 0; q < 16; q++) { v1.set(R(-2.5, 2.5), CR.Y + 0.4, R(-0.6, 0.6)); fireEmber(v1, 0.22, 2.5); }
    if (on.golden) on.golden(!wasGolden);
    return true;
  }
  function triggerWishGranted() {
    wishMode = false;
    discover('candle');
    lightCandles(false);
    tableSnowOn = true; if (tableSnow) tableSnow.visible = true;
    fairyWaveT = realT + 7.0;
    Snd.unlockTune(3); Snd.setTune(3); Snd.win();
    if (P.spawnFirework) {
      P.spawnFirework(-2.2, 3.7, -2.0, 0xa8d8ff);
      setTimeout(() => P.spawnFirework(2.2, 3.9, -2.2, 0xffd87a), 420);
      setTimeout(() => P.spawnFirework(0.0, 4.2, -2.4, 0xfff5e0), 860);
    }
    const f = WISH_FORTUNES[Math.floor(Math.random() * WISH_FORTUNES.length)];
    if (on.wish) on.wish(false, f);
  }
  function partyBurst() {
    tableSnowOn = true; if (tableSnow) tableSnow.visible = true;
    fairyWaveT = realT + 8.0;
    Snd.firework(-0.5); setTimeout(() => Snd.firework(0.5), 360); setTimeout(() => { Snd.firework(0); Snd.win(); }, 760);
    for (const p of props) {
      if (!p.mesh.visible) continue;
      p.vy = Math.max(p.vy, R(2.6, 5.2));
      p.tv += R(-6, 6);
      if (p.roll) p.sv += R(9, 14) * (Math.random() < 0.5 ? 1 : -1);
    }
    const fwSpecs = [
      [-2.8, 3.4, -2.0, 0xffd56b, 0],
      [2.6, 3.6, -2.2, 0xff4d5a, 260],
      [0.0, 4.2, -2.6, 0x6bffa8, 520],
      [-1.8, 4.0, -1.8, 0xfff3d0, 820],
      [2.1, 3.2, -1.6, 0xffb347, 1080],
      [0.2, 3.6, -1.5, 0xff6fa8, 1340],
    ];
    if (P.spawnFirework) {
      fwSpecs.forEach(([x, y, z, col, delay]) => setTimeout(() => { P.spawnFirework(x, y, z, col); Snd.firework(clamp(x / 5, -1, 1)); }, delay));
    }
  }
  function eggSummary() {
    if (!sim.pulls) return '拉响第一支拉炮，就能点灭蜡烛许愿了。';
    const next = Object.keys(EGG_HINTS).find(key => !discovered.has(key));
    return next ? '彩蛋 ' + discovered.size + '/8　' + EGG_HINTS[next]() : '🎉 全部唤醒！晚宴主理人已解锁黄金拉炮与烟花狂欢！';
  }
  function toggleSnow() {
    tableSnowOn = !tableSnowOn;
    if (tableSnow) tableSnow.visible = tableSnowOn;
    Snd.bell();
    return tableSnowOn;
  }
  function hitProp(cx, cy) {
    aimRay(cx, cy);
    let best = null, bestD = 1e9;
    const list = props.filter(p => p.mesh && p.mesh.visible);
    const meshes = [];
    for (const p of list) { p.mesh.traverseVisible(o => { if (o.isMesh && !o.isSprite && !o.userData.noShadow) { o.userData._ownerProp = p; meshes.push(o); } }); }
    const hits = ray.intersectObjects(meshes, false);
    for (const h of hits) {
      const p = h.object.userData._ownerProp;
      if (p && h.distance < bestD) { best = p; bestD = h.distance; }
    }
    return best;
  }
  function pokeProp(p) {
    if (!p) return null;
    const pan = clamp(p.base.x / 6, -1, 1);
    // 1. Candles: blow out / re-light + secret 3-candle wish ritual!
    const cd = candles.find(c => c.p === p);
    if (cd) {
      if (cd.litT > 0.5) {
        cd.litT = 0; cd.igniteAt = -1; cd.wisp = 1.4; cd.wispT = 0.08;
        Snd.puff();
        if (candles.every(x => x.litT < 0.5)) {
          wishMode = true; pudT = 0.35;
          if (on.wish) on.wish(true, '');
          return '三支蜡烛都灭了…默念一个愿望吧';
        }
        return '呼～蜡烛吹灭了，再点一次重新点燃';
      } else {
        if (wishMode) { triggerWishGranted(); return null; }
        cd.litT = 1; cd.flare = 1.25; cd.igniteAt = -1;
        Snd.ignite(pan);
        v1.set(cd.p.mesh.position.x, cd.top + 0.14, cd.p.mesh.position.z);
        for (let q = 0; q < 4; q++) firePuff(v1, 0.22, 0.26, 1.0);
        for (let q = 0; q < 7; q++) fireEmber(v1, 0.05, 1.6);
        return '烛火重燃！暖洋洋的～';
      }
    }
    // 2. Christmas Pudding: bounce, brandy flame flare & EAT IT bite by bite!
    if (p === P.pud) {
      const cakeNames = ['白兰地圣诞布丁', '树莓丝绒圣诞蛋糕', '巧克力树根蛋糕'];
      const cakeServeMsg = [
        '🔥 端上经典款：【白兰地圣诞布丁】！',
        '🍰 端上新品种：【树莓丝绒圣诞蛋糕】！',
        '🪵 端上新品种：【巧克力树根蛋糕】！'
      ];
      const cakeBites = [
        ['', '切掉 1/4！香甜软糯～', '又吃掉 1/4！白兰地酒香超浓', '只剩最后 1/4 啦，会是幸运蛋糕吗…'],
        ['', '切开一角！丝绒红和奶霜分层超治愈～', '酸甜树莓爆汁！再来一口', '只剩最后 1/4 啦，猜猜盘底有没有藏着金币…'],
        ['', '切下一片树根蛋糕！奶油螺旋卷超诱人～', '浓郁黑巧配香草奶油，圣诞夜太幸福啦', '只剩最后一片树根啦，最后一口试试手气！']
      ];
      if (pudBites >= 4) {
        // Cycle to the NEXT Christmas cake variety (0 → 1 → 2 → 0)!
        pudStyle = (pudStyle + 1) % 3;
        pudBites = 0; pudT = pudStyle === 0 ? 1 : 0; pudIgnite = -1;
        pudHasCoin = cakesSinceCoin >= 3 ? true : (Math.random() < 0.42);
        if (P.pudGroups) P.pudGroups.forEach((g, idx) => g.visible = idx === pudStyle);
        P.pudSlices = P.pudSliceSets[pudStyle];
        P.pudSprig = P.pudToppers[pudStyle];
        if (P.pudSlices) P.pudSlices.forEach(s => s.visible = true);
        if (P.pudSprig) P.pudSprig.visible = true;
        if (P.luckyCoin) P.luckyCoin.visible = false;
        p.vy = 3.2; if (pudStyle === 0) Snd.ignite(pan); Snd.bell();
        v1.set(p.base.x, 1.0, p.base.z);
        for (let q = 0; q < 14; q++) fireEmber(v1, 0.22, 2.3);
        return cakeServeMsg[pudStyle];
      }
      if (P.pudSlices && P.pudSlices[pudBites]) P.pudSlices[pudBites].visible = false;
      pudBites++;
      if (pudBites === 2 && P.pudSprig) P.pudSprig.visible = false;
      if (pudBites >= 4) {
        pudT = 0; pudIgnite = -1;
        if (pudHasCoin) {
          discover('pud');
          cakesSinceCoin = 0;
          coinCount++;
          if (P.luckyCoin) P.luckyCoin.visible = true;
          if (on.coin) on.coin(coinCount);
          Snd.win(); Snd.firework(pan);
          if (P.spawnFirework) P.spawnFirework(p.base.x, 2.6, p.base.z, 0xffd56b);
          v1.set(p.mesh.position.x, 0.65, p.mesh.position.z);
          for (let q = 0; q < 16; q++) fireEmber(v1, 0.24, 2.4);
          return '✨ 哇是幸运蛋糕！你在' + cakeNames[pudStyle] + '里吃出第 ' + coinCount + ' 枚幸运金币！再点一下换新口味蛋糕～';
        } else {
          cakesSinceCoin++;
          if (P.luckyCoin) P.luckyCoin.visible = false;
          Snd.pop();
          v1.set(p.mesh.position.x, 0.65, p.mesh.position.z);
          for (let q = 0; q < 5; q++) firePuff(v1, 0.2, 0.22, 0.9);
          return '😋 ' + cakeNames[pudStyle] + '吃光啦！这块没有藏金币，再点一下换块蛋糕试试手气～';
        }
      }
      p.vy = 2.6; p.tv += R(-3.5, 3.5);
      pudT = pudStyle === 0 ? 1 : 0; pudIgnite = -1;
      Snd.crunch(pan); if (pudStyle === 0) Snd.ignite(pan);
      v1.set(p.mesh.position.x, 0.95, p.mesh.position.z);
      for (let q = 0; q < 10; q++) fireEmber(v1, 0.22, 1.8);
      for (let q = 0; q < 3; q++) firePuff(v1, 0.22, 0.24, 1.0);
      return cakeBites[pudStyle][pudBites];
    }
    // 3a. Red Wine Bottle: guide user to drag it onto a glass!
    if (p === P.bottle) {
      Snd.clink('glass', 0.6, pan);
      return '按住红酒瓶拖到空酒杯上方，就能倒出红酒啦～';
    }
    // 3b. Wine Glasses: must pour first; cheers drinks 1/3 from BOTH glasses together!
    if (p === P.glass || p === P.glass2) {
      const isFirst = p === P.glass;
      const other = isFirst ? P.glass2 : P.glass;
      p.tv += R(4.5, 7.2) * (Math.random() < 0.5 ? 1 : -1); p.axis = Math.random() * 6.28;
      Snd.clink('glass', 0.95, pan);
      const curFill = isFirst ? wineFill : wineFill2;
      if (curFill < 0.08) {
        return '杯子里空空如也～';
      }
      const bothFilled = wineFill >= 0.08 && wineFill2 >= 0.08;
      if (bothFilled) {
        discover('glass');
        if (other) { other.tv += R(4.5, 7.2) * (Math.random() < 0.5 ? 1 : -1); other.axis = Math.random() * 6.28; }
        for (const gl of [P.glass, P.glass2]) {
          if (!gl) continue;
          v1.set(gl.mesh.position.x, 1.35, gl.mesh.position.z);
          for (let q = 0; q < 6; q++) fireEmber(v1, 0.14, 1.6);
        }
        wineSips = Math.min(3, wineSips + 1);
        wineFill = Math.max(0, 1 - wineSips / 3);
        wineSips2 = Math.min(3, wineSips2 + 1);
        wineFill2 = Math.max(0, 1 - wineSips2 / 3);
        if (wineFill < 0.05 && wineFill2 < 0.05) return '叮！两杯都干杯喝光啦～拖起酒瓶可以再倒满！';
        return '叮！干杯～ Merry Christmas!';
      }
      v1.set(p.mesh.position.x, 1.35, p.mesh.position.z);
      for (let q = 0; q < 8; q++) fireEmber(v1, 0.14, 1.6);
      if (isFirst) {
        wineSips = Math.min(3, wineSips + 1);
        wineFill = Math.max(0, 1 - wineSips / 3);
      } else {
        wineSips2 = Math.min(3, wineSips2 + 1);
        wineFill2 = Math.max(0, 1 - wineSips2 / 3);
      }
      return '叮！先一个人抿了一口～把另一只杯子也倒满再干杯吧！';
    }
    // 4. Metallic baubles: 4-note Christmas handbells! (Mi-Mi-Mi-So-Do-Re-Mi)
    if (P.baubles && P.baubles.includes(p)) {
      const bi = P.baubles.indexOf(p);
      const bn = BELL_NOTES[bi % BELL_NOTES.length];
      p.vy = 3.2; p.sv += R(9, 14) * (Math.random() < 0.5 ? 1 : -1); p.tv += R(-3.5, 3.5);
      p.vx = (p.vx || 0) + R(-1.6, 1.6); p.vz = (p.vz || 0) + R(-1.6, 1.6);
      Snd.pauseForPlay();
      Snd.handbell(bn.f, pan);
      v1.set(p.mesh.position.x, 0.6, p.mesh.position.z);
      for (let q = 0; q < 5; q++) fireEmber(v1, 0.1, 1.5);
      bellSeq.push(bi);
      if (bellSeq.length > BELL_TARGET.length) bellSeq.shift();
      const matched = bellSeq.length === BELL_TARGET.length && BELL_TARGET.every((v, i) => bellSeq[i] === v);
      if (matched) {
        bellSeq = []; bellSolved = true; discover('bauble'); fairyWaveT = realT + 6.5;
        Snd.unlockTune(2); Snd.setTune(2); Snd.win(); Snd.firework(0);
        if (P.spawnFirework) { P.spawnFirework(-2.0, 3.6, -2.0, 0xffd56b); setTimeout(() => P.spawnFirework(2.0, 3.8, -2.0, 0xff5566), 250); setTimeout(() => P.spawnFirework(0, 4.1, -2.2, 0x70ffaa), 500); }
        return '🎵 隐藏旋律解锁！背景音乐已切换为《铃儿响叮当》！';
      }
      if (bellSeq.length >= 3 && bellSeq.slice(-3).every(x => x === 0)) {
        Snd.pop();
        return '♪ 1/2 接上啦！提示：接下来是 亮金 → 翠绿 → 银白 → 绯红';
      }
      if (!bellSolved && bellSeq.length >= 2 && bellSeq.slice(-2).every(x => x === 0)) {
        return '♪ 好像有点像《铃儿响叮当》的开头…再敲一下红铃？';
      }
      return '♪ ' + bn.n + (bellSolved ? '' : '（试试三声红铃起头）');
    }
    // 5. Loose sprouts: cheeky hop!
    if (isSprout(p)) {
      p.vy = 5.4; p.vx = (p.vx || 0) + R(-3.4, 3.4); p.vz = (p.vz || 0) + R(-3.4, 3.4);
      Snd.boing();
      return '小抱子甘蓝跳起来了！';
    }
    // 6. Cutlery: silver clatter & pop!
    if (p === P.knife || p === P.fork || p === P.spoon) {
      discover('cutlery');
      p.vy = 3.8; p.sv += R(6, 11) * (Math.random() < 0.5 ? 1 : -1); p.tv += R(-5, 5);
      Snd.clink('metal', 0.9, pan);
      return '叮当！银餐具也想跳个舞';
    }
    // 7. Plate / Bowl: rebake pudding on plate, OR tap bowl 5 times to SPILL the sprouts!
    if (p === P.plate || p === P.bowl) {
      discover('plate');
      if (p === P.plate && pudBites >= 4 && P.pud) {
        return pokeProp(P.pud);
      }
      if (p === P.bowl) {
        if (bowlSpilled) {
          bowlSpilled = false; bowlTaps = 0;
          if (P.bowlSprouts) P.bowlSprouts.forEach(bs => bs.visible = true);
          if (P.loose) P.loose.forEach(ls => { if (ls._eaten) { ls._eaten = false; ls.mesh.visible = true; ls.base.set(p.base.x + R(-1.2, 1.2), 0.21, p.base.z + R(-1.2, 1.2)); ls.y = 0.6; ls.vy = 2.6; } });
          for (const sp of spilledSprouts) { scene.remove(sp.mesh); const idx = props.indexOf(sp); if (idx >= 0) props.splice(idx, 1); }
          spilledSprouts = [];
          p.vy = 2.2; p.tv += R(-2.5, 2.5); Snd.good();
          return '把洒出来的抱子甘蓝全部收进碗里啦～';
        }
        if (realT - bowlTapT < 2.2) bowlTaps++; else bowlTaps = 1;
        bowlTapT = realT;
        if (bowlTaps >= 5) {
          bowlSpilled = true; bowlTaps = 0;
          if (P.bowlSprouts) P.bowlSprouts.slice(-6).forEach(bs => bs.visible = false);
          p.vy = 4.2; p.tv += 7.5; Snd.clink('plate', 1.0, pan); Snd.boing();
          for (let i = 0; i < 6; i++) {
            const ang = (i / 6) * 6.283 + R(-0.25, 0.25);
            const sp = addProp(new T.Mesh(P.sproutG, P.sproutM), 'soft', 0.5);
            sp.roll = true; sp.rad = 0.21;
            sp.base.set(p.base.x + Math.cos(ang) * 0.95, 0.21, p.base.z + Math.sin(ang) * 0.95);
            sp.y = 0.85; sp.vy = R(3.6, 5.8);
            sp.vx = Math.cos(ang) * R(3.0, 5.6); sp.vz = Math.sin(ang) * R(3.0, 5.6);
            sp.sv = R(5, 10);
            sp._goalCool = realT + 2.2;
            spilledSprouts.push(sp);
          }
          return '哎呀！抱子甘蓝全洒出来啦！（再点碗可以收回去）';
        }
        p.vy = 1.6 + bowlTaps * 0.45; p.tv += (2.5 + bowlTaps * 1.4) * (bowlTaps % 2 ? 1 : -1);
        Snd.clink('plate', 0.85, pan);
        return bowlTaps >= 3 ? '碗晃得好厉害，再点 ' + (5 - bowlTaps) + ' 下就要洒出来了！' : '满满一碗圣诞甘蓝～';
      }
      p.vy = 2.4; p.tv += R(-3.2, 3.2);
      Snd.clink('plate', 0.85, pan);
      return '骨瓷金边餐盘叮当响';
    }
    // 8. Holly sprigs: tap 5 times to SPIN fast and unlock the holly egg!
    if (P.sprigs && P.sprigs.includes(p)) {
      if (realT - hollyTapT < 2.2) hollyTaps++; else hollyTaps = 1;
      hollyTapT = realT;
      if (hollyTaps >= 5) {
        hollyTaps = 0;
        p.vy = 4.5; p.sv = 58; p.tv += 9;
        discover('holly');
        Snd.win(); Snd.bell();
        // Sweep up the REAL cracker confetti (paper scraps, discs, foil & stars) into a swirling vortex!
        activeVortex = { cx: p.base.x, cz: p.base.z, r: 2.65, age: 0, life: 1.75 };
        let swept = 0;
        for (const pl of pools) if (pl.swirl) swept += pl.swirl(p.base.x, p.base.z, 2.65, 1.05);
        // Subtle golden glitter accent alongside the real flying cracker confetti
        const CN = 68, cg = new T.BufferGeometry(), cp = new Float32Array(CN * 3), ccol = new Float32Array(CN * 3), items = [];
        const pal = [[0.92, 0.16, 0.22], [0.98, 0.82, 0.35], [0.18, 0.72, 0.38], [0.98, 0.94, 0.84]];
        for (let i = 0; i < CN; i++) {
          const a = Math.random() * 6.283, r = 0.28 + Math.random() * 0.55, y = 0.08 + Math.random() * 0.22;
          cp[i * 3] = p.base.x + Math.cos(a) * r; cp[i * 3 + 1] = y; cp[i * 3 + 2] = p.base.z + Math.sin(a) * r;
          const cl = pal[i % pal.length]; ccol[i * 3] = cl[0]; ccol[i * 3 + 1] = cl[1]; ccol[i * 3 + 2] = cl[2];
          items.push({ a, r, y, va: 7.5 + Math.random() * 6.5, vr: 0.45 + Math.random() * 0.5, vy: 1.1 + Math.random() * 1.4 });
        }
        cg.setAttribute('position', new T.BufferAttribute(cp, 3));
        cg.setAttribute('color', new T.BufferAttribute(ccol, 3));
        const cm = new T.Points(cg, new T.PointsMaterial({ size: 0.2, map: dotTex('glow'), vertexColors: true, transparent: true, opacity: 1, blending: T.AdditiveBlending, depthWrite: false }));
        scene.add(cm);
        hollySwirls.push({ m: cm, items, cx: p.base.x, cz: p.base.z, age: 0, life: 1.9 });
        return swept > 0 ? '🌀 冬青枝狂飙旋风，把礼炮里的 ' + swept + ' 片碎纸屑卷起来啦！' : '🌀 冬青枝狂飙旋风卷起金粉！成功解锁彩蛋！';
      }
      p.vy = 2.0 + hollyTaps * 0.28; p.sv += 3 + hollyTaps * 1.6; p.tv += R(-4, 4);
      Snd.crinkle(0.55, pan); Snd.bell();
      return hollyTaps >= 2 ? '冬青枝转起来了～再连点 ' + (5 - hollyTaps) + ' 下试试！' : '冬青枝轻轻晃了晃（连点它看看？）';
    }
    return null;
  }
  function hoverEnd(cx, cy) {
    if (sim.phase !== 'ready' && sim.phase !== 'pulling') return hitPrize(cx, cy) >= 0 || !!hitProp(cx, cy);
    return hitEnd(cx, cy) >= 0 || (sim.pulls > 0 && !!hitProp(cx, cy));
  }
  function keyPull(onoff) {
    const s = sim;
    if (s.phase !== 'ready' && s.phase !== 'pulling') return;
    if (s.grabs[0] || s.grabs[1]) return;
    if (onoff && !s.keyPull) { s.keyPull = 0.001; s.phase = 'pulling'; on.grab(1, false); Snd.crinkle(0.9, 0.4); }
    if (!onoff) { s.keyPull = 0; s.phase = 'ready'; }
  }

  const rubberA = 1.5, BREAK = 1.0;
  function updatePull(dt) {
    const s = sim, g0 = s.grabs[0], g1 = s.grabs[1]; let d = [0, 0], held = [!!g0, !!g1];
    if (s.keyPull) { s.keyPull += dt; held[1] = true; d[1] = Math.min(2.4, s.keyPull * 1.5 + Math.max(0, s.keyPull - 0.9) * 2.5); s.power[1] = d[1]; }
    for (let i = 0; i < 2; i++) { const g = s.grabs[i]; if (!g) continue; const sg = i === 0 ? -1 : 1; g.d = (g.wx - g.sx) * sg; const vel = dt > 0 ? (g.d - g.dPrev) / dt : 0; g.vel = lerp(g.vel, vel, 0.35); g.dPrev = g.d; d[i] = g.d; s.zT[i] = clamp((g.wz - g.sz) * 0.6, -0.7, 0.7); s.power[i] = g.d + 0.12 * clamp(g.vel, -6, 6); }
    const any = held[0] || held[1], both = held[0] && held[1];
    if (any) {
      const Sraw = d[0] + d[1], Sn = Sraw > 0 ? rubberA * (1 - Math.exp(-Sraw / rubberA)) : 0, lost = Sraw - Sn;
      const w0 = both ? 0.5 : held[0] ? 1 : 0, w1 = 1 - w0;
      s.aT[0] = d[0] - lost * w0; s.aT[1] = d[1] - lost * w1;
      if (!both) { const free = held[0] ? 1 : 0; s.zT[free] = 0; }
    } else { s.aT[0] = s.aT[1] = 0; s.zT[0] = s.zT[1] = 0; }
    const k = damp(any ? 34 : 9, dt), prevS = s.S;
    for (let i = 0; i < 2; i++) { s.a[i] = lerp(s.a[i], s.aT[i], k); s.z[i] = lerp(s.z[i], s.zT[i], damp(14, dt)); s.grip[i] = lerp(s.grip[i], s.grabs[i] || (i === 1 && s.keyPull) ? 1 : 0, damp(16, dt)); }
    s.lift = lerp(s.lift, any ? 0.5 : 0, damp(any ? 9 : 6, dt));
    s.S = Math.max(0, s.a[0] + s.a[1]); s.strain = s.S / BREAK;
    const dS = dt > 0 ? (s.S - prevS) / dt : 0;
    // barrel lags and bounces between the two ends
    const jerk = (s.a[1] - s.a[0]) / 2; s.lagV += ((0 - s.lag) * 420 - s.lagV * 16) * dt + (s._jerkPrev != null ? -(jerk - s._jerkPrev) * 9 : 0); s._jerkPrev = jerk; s.lag += s.lagV * dt; s.lag = clamp(s.lag, -0.2, 0.2);
    s.rollV += (-s.roll * 30 - s.rollV * 5) * dt + (g0 || g1 ? ((g1 ? g1.wz - g1.sz : 0) - (g0 ? g0.wz - g0.sz : 0)) * 6 * dt : 0); s.roll += s.rollV * dt;
    if (any) { s.damage += dt * Math.max(0, s.strain - 0.5) * 0.6; } else s.damage = Math.max(0, s.damage - dt * 0.12);
    for (let i = 0; i < 2; i++) s.crush[i] = Math.min(1, s.crush[i] + dt * (s.grip[i] * 0.8 + s.strain * 0.6) * 0.9);
    // which crimp is losing
    const load = clamp((s.strain + s.damage - 0.42) / 0.58, 0, 1);
    let weakL;
    if (both) weakL = 1 / (1 + Math.exp(((s.power[0] + s.noise[0]) - (s.power[1] + s.noise[1])) * 4));
    else { const player = held[0] ? 0 : 1, wins = s.fate < 0.72; const tearSide = wins ? 1 - player : player; weakL = tearSide === 0 ? 0.85 : 0.15; }
    s.tear[0] = lerp(s.tear[0], load * (0.3 + 0.7 * weakL), damp(10, dt)); s.tear[1] = lerp(s.tear[1], load * (0.3 + 0.7 * (1 - weakL)), damp(10, dt));
    // sound of it
    const motion = Math.abs(dS) * 0.5 + Math.abs(s.rollV) * 0.02;
    if (any && motion > 0.25 && Math.random() < dt * 30 * Math.min(1, motion)) Snd.crinkle(Math.min(1, motion * 0.5), both ? 0 : held[0] ? -0.4 : 0.4);
    if (any && s.strain > 0.45) { s.tickAcc += dt * (4 + 50 * Math.pow(load, 2)); while (s.tickAcc > 1) { s.tickAcc -= 1; Snd.tick(load, R(-0.5, 0.5)); } }
    if (Math.abs(s.a[0]) + Math.abs(s.a[1]) + Math.abs(s.lag) + s.lift + Math.abs(s.roll) + s.grip[0] + s.grip[1] > 0.0005 || any) s.dirty = true;
    if (any && s.strain + s.damage >= 1 && s.strain > 0.4) snap(weakL > 0.5 ? 0 : 1, held, both);
  }

  function snap(tornNeck, held, both) {
    const s = sim; frames();
    s.torn = tornNeck; s.phase = 'bang'; s.bangReal = 0; s.bangSim = 0; s.pulls++; s.tornT = 0;
    const sideS = tornNeck, sgS = sideS === 0 ? -1 : 1, fs = sideS === 0 ? 0 : 2;
    const yaw = Math.asin(clamp((s.z[0] - s.z[1]) / 4.8, -0.5, 0.5));
    const pivS = sgS * 2.35, pivB = -sgS * 0.75;
    const sm = mkBody({ piv: pivS, half: 0.7, Rr: 0.47, yaw, roll: s.roll, side: sgS }); apply(fs, pivS, 0, 0, sm.p);
    const bg = mkBody({ piv: pivB, half: 2.2, Rr: 0.47, yaw, roll: s.roll, side: -sgS }); apply(1, pivB, 0, 0, bg.p);
    const power = clamp(0.8 + s.strain * 0.3, 0.8, 1.25) * (spec.golden ? 1.3 : 1);
    sm.v.set(sgS * 7.5 * power, 4.2, R(-0.6, 0.6)); sm.wp = sgS * R(3, 6); sm.wy = R(-2.5, 2.5); sm.wr = R(-6, 6);
    bg.v.set(-sgS * 4.4 * power, 3.2, R(-0.4, 0.4)); bg.wp = -sgS * R(0.6, 1.6); bg.wy = R(-1, 1);
    // whoever still has hold of an end keeps hold of their piece
    const gS = s.grabs[sideS], gB = s.grabs[1 - sideS];
    if (gS) { gS.ox = sm.p.x - gS.wx; gS.oz = sm.p.z - gS.wz; sm.held = gS; sm.yaw0 = yaw; }
    if (gB) { gB.ox = bg.p.x - gB.wx; gB.oz = bg.p.z - gB.wz; bg.held = gB; bg.yaw0 = yaw; }
    s.grabs = [null, null]; s.keyPull = 0;
    s.relax = -sgS * -1 * 0; // set below
    const intact = 1 - tornNeck; s.relax = (intact === 0 ? -1 : 1) * s.stretch[intact]; s.relaxV = 0;
    s.small = sm; s.big = bg; s.grip = [0, 0];
    placePieces(sm, bg);
    s.winner = both ? 1 - sideS : (held[sideS] ? -2 : -3); // -2: lone puller lost, -3: lone puller won
    apply(1, sgS * CR.SEAM, 0, 0, wpt);
    snapStrip.visible = false;
    Snd.bang(clamp(wpt.x / 6, -1, 1)); try { navigator.vibrate && navigator.vibrate([30, 40, 120]); } catch (e) {}
    tearPos.copy(wpt); bangSide = -sgS; fxBang(wpt, sgS, power); launchPrizes(wpt, sgS);
    camKick = 1;
    on.bang({ pos: wpt.clone(), torn: tornNeck, winner: s.winner, two: both });
  }
  function placePieces(sm, bg) {
    const sgS = sm.side;
    if (portrait) for (const spot of spots) spot.x = sgS * 0.9;
    sm.tidy = { x: sgS * (portrait ? 1.95 : 4.4), z: portrait ? -0.55 : -0.35, yaw: sgS * (portrait ? 0.14 : -0.4) };
    bg.tidy = { x: -sgS * (portrait ? 1.35 : 1.7), z: portrait ? 0.55 : -1.05, yaw: sgS * (portrait ? -0.08 : 0.1) };
    sm.sleeping = bg.sleeping = false;
  }
  function updateAfter(dt) {
    const s = sim;
    if (s.prizeShown && s.small.sleeping && s.big.sleeping && !s.small.held && !s.big.held) return;
    s.tornT += dt; s.bangSim += dt;
    const t = s.tornT; s.conn[s.torn] = t > 0.6 ? 0 : Math.exp(-t * 16) * Math.cos(t * 42);
    s.open[s.torn] = Math.min(1, s.open[s.torn] + dt * 9); s.tear[s.torn] = 1; s.tear[1 - s.torn] *= Math.exp(-6 * dt);
    s.relaxV += (-s.relax * 520 - s.relaxV * 11) * dt; s.relax += s.relaxV * dt;
    stepBody(s.small, dt); stepBody(s.big, dt);
    s.dirty = true;
    if (!s.prizeShown && s.bangSim > 1.75) { s.prizeShown = true; s.phase = 'after'; on.prizes(); }
  }

  // ---------- camera ----------
  let camBase = { pos: V(0, 8, 9), target: V(0, 0.4, -1.2), up: V(0, 1, 0) }, camKick = 0, prizePose = 0, camPush = 0, userZoom = 1, userZoomT = 1;
  let camView = 0, orbitYaw = 0, orbitYawT = 0, orbitPitch = 0, orbitPitchT = 0, layoutMode = 'auto';
  const CAM_PRESETS = [
    { name: '默认视角', yaw: 0, pitch: 0, zoom: 1.0 },
    { name: '俯瞰全景', yaw: 0, pitch: 0.42, zoom: 1.18 },
    { name: '特写微距', yaw: 0.14, pitch: -0.18, zoom: 0.62 },
    { name: '侧面剧场', yaw: -0.56, pitch: -0.06, zoom: 1.02 },
  ];
  const toyZoomPos = V(0, 0, 0);
  function wheelZoom(deltaY, isPinch) { const s = isPinch ? 0.008 : 0.0014; userZoomT = clamp(userZoomT * Math.exp(deltaY * s), 0.45, 1.75); }
  function cycleView() {
    camView = (camView + 1) % CAM_PRESETS.length;
    const pr = CAM_PRESETS[camView];
    orbitYawT = pr.yaw; orbitPitchT = pr.pitch; userZoomT = pr.zoom;
    return pr.name;
  }
  function orbitBy(dx, dy) {
    const maxY = Toy.on ? 0.72 : 1.35, minP = Toy.on ? -0.22 : -0.34, maxP = Toy.on ? 0.42 : 0.56;
    orbitYawT = clamp(orbitYawT - dx * 0.0055, -maxY, maxY);
    orbitPitchT = clamp(orbitPitchT + dy * 0.0045, minP, maxP);
  }
  function resetZoom() { camView = 0; orbitYawT = 0; orbitPitchT = 0; userZoomT = 1; }
  function rotateOrbit(vec, yaw, pitch) {
    // yaw around Y
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    let x = vec.x * cy + vec.z * sy, z = -vec.x * sy + vec.z * cy, y = vec.y;
    // pitch elevation in vertical plane containing the horizontal direction
    const h = Math.hypot(x, z), ang = Math.atan2(y, Math.max(0.001, h));
    const na = clamp(ang + pitch, 0.09, Math.PI * 0.475), rad = Math.hypot(h, y);
    const nh = Math.cos(na) * rad, ny = Math.sin(na) * rad, hs = h > 0.001 ? nh / h : 0;
    vec.set(x * hs, ny, z * hs);
  }
  const camPos = V(0, 0, 0), camTgt = V(0, 0, 0);
  let propsLaidOut = false;
  function layout() {
    const r = canvas.getBoundingClientRect(); W = Math.max(1, r.width); H = Math.max(1, r.height);
    const vw = Math.max(1, W - inset.right), vh = Math.max(1, H - inset.bottom), wasPortrait = portrait;
    portrait = layoutMode === 'auto' ? (vw / vh < 0.82) : (layoutMode === 'mobile');
    renderer.setSize(W, H, false); camera.aspect = W / H; camera.fov = portrait ? 38 : (vw / vh < 0.82 ? 44 : 30);
    const tanV = Math.tan(camera.fov * Math.PI / 360), tanVv = tanV * (vh / H), tanHv = tanV * (W / H) * (vw / W);
    if (portrait) { const dist = Math.max(6.35 / tanVv, 3.15 / tanHv); camBase.target.set(0.15, 0.2, 0); camBase.pos.set(-0.34 * dist + 0.15, 0.94 * dist, 0); camBase.up.set(1, 0, 0); }
    else { const dist = Math.max((vw / vh < 0.82 ? 7.6 : 5.7) / tanHv, 4.1 / tanVv); const dir = V(0, 0.56, 0.83).normalize(); camBase.target.set(0, 0.55, -1.45); camBase.pos.copy(camBase.target).addScaledVector(dir, dist); camBase.up.set(0, 1, 0); }
    if (portrait) nearFill.position.set(-9, 6, 3.5); else nearFill.position.set(-4.5, 3.2, 8);
    if (inset.right || inset.bottom) camera.setViewOffset(W, H, inset.right / 2, inset.bottom / 2, W, H); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    // A render-resolution change must not reset moved props or reveal them through a game.
    if (!propsLaidOut || wasPortrait !== portrait) {
      if (Toy.on) restoreToySpace();
      layoutProps(); propsLaidOut = true;
      if (sim.torn >= 0) placePieces(sim.small, sim.big);
      if (Toy.on) clearToySpace();
    }
    if (Toy.on) { Toy.stage.position.set(0, 0, portrait ? 0 : 1.15); Toy.stage.rotation.y = portrait ? -Math.PI / 2 : 0; toyPose(); }
    if (wasPortrait !== portrait && wrapTexC) { paintWrap(WRAPS.find(x => x.id === spec.wrap) || WRAPS[0], { to: niceText(spec.to), from: niceText(spec.from), golden: !!spec.golden }); sim.dirty = true; }
    // A rotation or mobile browser toolbar resize may happen mid-reveal.
    // Preserve the unfurl progress and the text already being read.
    if (Slip.on && slipSize()) paintSlip();
    updateCamera(0, 0);
  }
  const tearPos = V(0, 0.5, 0), camOff = V(0, 0, 0); let bangCam = 0, bangSide = 1;
  function updateCamera(dt, realDt) {
    const s = sim; camKick *= Math.exp(-6 * realDt);
    prizePose = lerp(prizePose, s.phase === 'after' ? 1 : 0, damp(1.5, realDt));
    camPush = lerp(camPush, s.torn < 0 ? s.strain : 0, damp(3, realDt));
    // the bang: shove in toward the tear, lean, swing round a little, then let go
    const bt = s.bangReal, bTarget = bt >= 0 && bt < (spec.golden ? 1.9 : 1.25) ? 1 : 0; bangCam = lerp(bangCam, bTarget, damp(bTarget ? 14 : 1.7, realDt)); const b = reduced ? 0 : bangCam;
    camPos.copy(camBase.pos); camTgt.copy(camBase.target);
    if (!portrait) { camTgt.z += prizePose * 1.5; camTgt.y -= prizePose * 0.1; }
    camTgt.lerp(tearPos, b * (portrait ? 0.35 : 0.6));
    gag.cam = lerp(gag.cam, gag.on ? 1 : 0, damp(3, realDt)); gag.look.lerp(gag.target, damp(4, realDt)); if (gag.cam > 0.001) camTgt.lerp(gag.look, gag.cam * 0.8);
    userZoom = lerp(userZoom, userZoomT, damp(8.5, realDt));
    orbitYaw = lerp(orbitYaw, orbitYawT, damp(6.5, realDt));
    orbitPitch = lerp(orbitPitch, orbitPitchT, damp(6.5, realDt));
    const zoom = (1 - (reduced ? 0 : 0.06 * Math.min(1.3, camPush)) - prizePose * (portrait ? 0.04 : 0.1) - b * (portrait ? 0.16 : 0.3) - gag.cam * (portrait ? 0.34 : 0.42)) * userZoom;
    camOff.copy(camBase.pos).sub(camBase.target).multiplyScalar(zoom);
    if (Math.abs(orbitYaw) > 0.0005 || Math.abs(orbitPitch) > 0.0005) rotateOrbit(camOff, portrait ? orbitYaw * 0.65 : orbitYaw, portrait ? orbitPitch * 0.6 : orbitPitch);
    if (!portrait && b > 0.001) { const a = 0.2 * b * bangSide, cs = Math.cos(a), sn = Math.sin(a), x = camOff.x, z = camOff.z; camOff.x = x * cs + z * sn; camOff.z = -x * sn + z * cs; camOff.y *= 1 - 0.18 * b; }
    camPos.copy(camTgt).add(camOff);
    if (!reduced) {
      const sh = 0.014 * Math.pow(Math.min(1, s.torn < 0 ? s.strain : 0), 2) + camKick * 0.34;
      camPos.x += (Math.sin(realT * 47) + Math.sin(realT * 31.7)) * sh * 0.5; camPos.y += Math.sin(realT * 39.1) * sh * 0.6; camPos.z += Math.sin(realT * 53.3) * sh * 0.5;
      // breathing: the camera is hand-held, barely
      camPos.x += Math.sin(realT * 0.31) * 0.05; camPos.y += Math.sin(realT * 0.23 + 1) * 0.03;
    }
    Toy.cam = lerp(Toy.cam, Toy.on ? 1 : 0, damp(3.2, realDt)); camera.up.copy(camBase.up);
    if (Toy.cam > 0.001) { toyZoomPos.copy(Toy.pose).sub(Toy.look).multiplyScalar(userZoom); if (Math.abs(orbitYaw) > 0.0005 || Math.abs(orbitPitch) > 0.0005) rotateOrbit(toyZoomPos, clamp(orbitYaw, -0.72, 0.72), clamp(orbitPitch, -0.22, 0.42)); toyZoomPos.add(Toy.look); camPos.lerp(toyZoomPos, Toy.cam); camTgt.lerp(Toy.look, Toy.cam); camera.up.lerp(Toy.up, Toy.cam).normalize(); }
    camera.position.copy(camPos); camera.lookAt(camTgt);
    if (b > 0.001) camera.rotateZ(0.028 * b * bangSide * (portrait ? 0.5 : 1));
    // focus follows the story: the cracker, then the tear, then what fell out
    if (Toy.on) Post.focusT.copy(Toy.look); else if (gag.on) Post.focusT.copy(gag.look); else if (s.phase === 'after') Post.focusT.set(spots[1].x, 0.2, spots[1].z); else if (s.torn >= 0) Post.focusT.copy(tearPos); else Post.focusT.set(0, CR.Y, 0);
    Post.focus.lerp(Post.focusT, damp(5, realDt)); Post.dof = lerp(Post.dof, Toy.on && Toy.view === 'stand' ? 0 : 1, damp(4, realDt));
  }

  // ---------- init ----------
  function init(cv) {
    canvas = cv;
    try { renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false }); } catch (e) { return false; }
    if (!renderer || !renderer.getContext()) return false;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, QUALITY[qLevel]));
    renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = exposure;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
    try { initPost(); } catch (e) { Post.ok = false; }
    scene = new T.Scene(); scene.background = new T.Color(0x040201);
    camera = new T.PerspectiveCamera(30, 1, 0.5, 120);
    // what the shiny things reflect: a dark room with candles, fairy lights and one cold window
    const pm = new T.PMREMGenerator(renderer), es = new T.Scene();
    es.add(new T.Mesh(new T.SphereGeometry(40, 24, 12), new T.MeshBasicMaterial({ color: 0x120a06, side: T.BackSide })));
    const lamp = (x, y, z, r, rr, gg, bb) => { const m = new T.Mesh(new T.SphereGeometry(r, 12, 8), new T.MeshBasicMaterial({ color: new T.Color(rr, gg, bb) })); m.position.set(x, y, z); es.add(m); };
    lamp(-9, 5, -10, 1.4, 34, 16, 5); lamp(11, 4, -8, 1.2, 28, 13, 4); lamp(13, 2.5, -2, 0.8, 22, 10, 3); lamp(-3, 3, -13, 0.9, 16, 8, 3); lamp(2, 18, 4, 7, 1.5, 1.0, 0.65); lamp(20, 9, 12, 5, 0.5, 0.85, 1.8); lamp(-16, 9, 12, 4, 1.3, 0.55, 0.3);
    for (let i = 0; i < 22; i++) { const c = [[9, 4, 2], [7, 6, 3], [10, 7, 2], [5, 5, 6]][i % 4]; lamp(R(-22, 22), R(1.5, 12), R(-24, -17), 0.3, c[0], c[1], c[2]); }
    for (let i = 0; i < 12; i++) lamp(R(-14, 14), R(6, 14), R(10, 22), 0.45, 4, 3, 1.6);
    scene.environment = pm.fromScene(es, 0.025).texture; pm.dispose();
    hemi = new T.HemisphereLight(0x4a3428, 0x060302, 0.42); scene.add(hemi);
    fill = new T.DirectionalLight(0x6f86c8, 0.22); fill.position.set(9, 8, 11); scene.add(fill);
    const spot = (I, size) => { const l = new T.SpotLight(0xffa857, I, 44, 1.25, 1, 1.7); l.userData.I = I; l.castShadow = true; l.shadow.mapSize.set(size, size); l.shadow.bias = -0.0012; l.shadow.normalBias = 0.025; l.shadow.radius = 7; l.shadow.camera.near = 1; l.shadow.camera.far = 34; scene.add(l); scene.add(l.target); return l; };
    keySpot = spot(260, 2048); keySpot2 = spot(150, 1024);
    // the candles on our side of the table, which we never see
    nearFill = new T.PointLight(0xffa24f, 90, 40, 1.6); scene.add(nearFill);
    const wd = woodTex();
    table = new T.Mesh(new T.PlaneGeometry(90, 90), new T.MeshStandardMaterial({ map: wd.map, roughnessMap: wd.rough, roughness: 1, metalness: 0, envMapIntensity: 0.6 })); table.rotation.x = -Math.PI / 2; table.receiveShadow = true; scene.add(table); reflective(table.material, 1); Refl.hide.push(table);
    const dm = damaskTex();
    runner = new T.Mesh(new T.PlaneGeometry(90, 3.7), new T.MeshStandardMaterial({ map: dm.map, bumpMap: dm.bump, bumpScale: 1.2, roughness: 0.78, envMapIntensity: 0.25 })); runner.rotation.x = -Math.PI / 2; runner.position.y = 0.006; runner.receiveShadow = true; scene.add(runner); Refl.hide.push(runner);
    buildCracker(); buildProps(); buildFx(); buildFire(); buildPrizes(); buildSlip();
    setSpec(spec); layout(); frames(); deform();
    return true;
  }

  function draw() { if (Post.ok) renderPost(); else { renderer.setRenderTarget(null); renderer.render(scene, camera); } }
  function timeScale(t) { if (t < 0) return 1; if (reduced) return t < 0.5 ? 0.5 : 1; const hold = spec.golden ? 1.5 : 0.8; if (t < 0.06) return 0.0; if (t < hold) return spec.golden ? 0.11 : 0.085; if (t < hold + 1.15) { const k = (t - hold) / 1.15; return lerp(0.085, 1, k * k); } return 1; }
  function frame(realDt, opts) {
    const gameDt = clamp(realDt, 0, 0.1);
    realDt = clamp(realDt, 0, 0.05); realT += realDt; frameReal = realDt; const s = sim;
    let ts = 1; if (s.bangReal >= 0) { s.bangReal += realDt; ts = timeScale(s.bangReal); if (!s.whooshed && s.bangReal > 1.45) { s.whooshed = true; Snd.whoosh(); } }
    const dt = Math.min(realDt, 1 / 30) * ts; simT += dt;
    dimK = lerp(dimK, dimTarget, damp(dimTarget < dimK ? 9 : 4, realDt)); renderer.toneMappingExposure = exposure * dimK * Post.adapt;
    if (s.torn < 0) updatePull(dt); else if (dt > 0) updateAfter(dt);
    if (s.dirty) { frames(); deform(); s.dirty = false; }
    updateProps(dt); updateFx(dt, realDt); updateGag(realDt); updateFire(realDt, dt); toyStep(gameDt); updatePrizes(dt, realDt); updateCamera(dt, realDt); updateSlip(realDt);
    if (!opts || opts.render !== false) draw();
  }

  return {
    init, frame, layout, setSpec, resetSim, pointerDown, pointerMove, pointerUp, hitEnd, hoverEnd, keyPull, wheelZoom, resetZoom, cycleView, orbitBy, toggleLayoutMode() { const cur = portrait; layoutMode = cur ? 'desktop' : 'mobile'; camView = 0; orbitYawT = 0; orbitPitchT = 0; userZoomT = 1; layout(); return portrait ? '竖屏桌面（完整彩蛋）' : '横屏全景（电脑餐桌）'; }, toggleSnow, triggerWishGranted, eggSummary, partyBurst, makeGolden, on, sim,
    render() { draw(); }, get __post() { return Post; }, get hasPost() { return Post.ok; }, setPost(v) { Post.ok = v && !!matComp; },
    get portrait() { return portrait; }, get spec() { return spec; }, reduced,
    setInset(r, b) { if (inset.right === r && inset.bottom === b) return; inset.right = r; inset.bottom = b; layout(); },
    dim(k) { dimTarget = k; }, get dimK() { return dimK; }, light: lightCandles, snuff: snuffCandles,
    __toy() { return Toy; }, toyStart, toyStop, toyPointer,
    toyKey(key, pressed, repeat) { return Toy.on && handleToyKey(Toy.game, key, pressed, repeat); },
    toyRestart() { toyMake(); }, toyHud() { return Toy.game ? Toy.game.hud() : ['', '', '']; }, get toyOn() { return Toy.on; },
    crownStart, crownStop, crownTry, get crownBurnt() { return gag.burnt; }, get crownBusy() { return gag.run; },
    endScreen(side, out) { apply(side === 0 ? 0 : 2, (side === 0 ? -1 : 1) * 2.45, 0, 0, wpt); return toScreen(wpt, out); },
    prizeScreen(i, out) { return toScreen(prizes[i].p, out); },
    prizeReady(i) { return prizes[i].live && prizes[i].t > 1.5; },
    openPrize(i) { prizes[i].opened = true; },
    // drop resolution a step when frames run slow; never goes back up mid-session
    lowerQuality() { if (qLevel >= QUALITY.length - 1) return false; qLevel++; if (qLevel >= 2) { Post.msaa = 0; keySpot2.castShadow = false; } renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, QUALITY[qLevel])); layout(); return true; },
    jokeStart, jokeReveal, jokeStop, get jokeOn() { return Slip.on; },
    get pulls() { return sim.pulls; }, get coinCount() { return coinCount; },
    info() { return { geo: renderer.info.memory.geometries, tex: renderer.info.memory.textures, prog: renderer.info.programs.length, calls: renderer.info.render.calls, tris: renderer.info.render.triangles }; },
  };
})();


