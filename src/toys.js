// ---------- toys: six small engines, each themed entirely by the baked spec ----------
const EMOJI_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji","Twemoji Mozilla",sans-serif';
const glyphCache = new Map();
function drawSprout(c, s) {
  const r = s * 0.43;
  const g = c.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r);
  g.addColorStop(0, '#b9dd72'); g.addColorStop(0.6, '#6ea63a'); g.addColorStop(1, '#3d6f22');
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
  c.strokeStyle = 'rgba(40,80,20,.55)'; c.lineWidth = Math.max(1, s * 0.035); c.lineCap = 'round';
  [[-0.1, 0.95, 0.35], [0.25, 0.8, -0.5], [-0.45, 0.7, 0.9]].forEach(([ox, k, rot]) => {
    c.beginPath(); c.ellipse(ox * r, 0.1 * r, r * k * 0.62, r * k, rot, -0.3, 2.2); c.stroke();
  });
  c.fillStyle = 'rgba(255,255,255,.28)'; c.beginPath(); c.ellipse(-r * 0.35, -r * 0.42, r * 0.22, r * 0.13, -0.6, 0, 7); c.fill();
  c.fillStyle = '#e4eeb8'; c.beginPath(); c.ellipse(r * 0.05, r * 0.86, r * 0.2, r * 0.1, 0, 0, 7); c.fill();
}
function drawPud(c, s) {
  const r = s * 0.4;
  const g = c.createRadialGradient(-r * 0.3, -r * 0.2, r * 0.1, 0, r * 0.1, r * 1.1);
  g.addColorStop(0, '#7a4326'); g.addColorStop(1, '#3a1c10');
  c.fillStyle = g; c.beginPath(); c.arc(0, r * 0.12, r, 0, 7); c.fill();
  c.fillStyle = '#1e0d07'; [[-0.4, 0.5], [0.3, 0.6], [0.55, 0.2], [-0.1, 0.75], [-0.62, 0.15]].forEach(([x, y]) => { c.beginPath(); c.arc(x * r, y * r, r * 0.07, 0, 7); c.fill(); });
  c.fillStyle = '#fbf4e2'; c.beginPath(); c.moveTo(-r * 0.98, r * 0.02);
  c.bezierCurveTo(-r * 0.95, -r * 1.2, r * 0.95, -r * 1.2, r * 0.98, r * 0.02);
  c.bezierCurveTo(r * 0.8, r * 0.45, r * 0.6, -r * 0.1, r * 0.42, r * 0.2);
  c.bezierCurveTo(r * 0.3, r * 0.5, r * 0.08, r * 0.45, 0, r * 0.12);
  c.bezierCurveTo(-r * 0.15, -r * 0.1, -r * 0.4, r * 0.55, -r * 0.55, r * 0.22);
  c.bezierCurveTo(-r * 0.7, -r * 0.05, -r * 0.85, r * 0.3, -r * 0.98, r * 0.02); c.fill();
  c.fillStyle = '#1f8a46';
  [[-0.5, -1], [0.5, 1]].forEach(([rot, sx]) => { c.save(); c.translate(0, -r * 0.82); c.rotate(rot); c.beginPath(); c.ellipse(sx * r * 0.36, 0, r * 0.4, r * 0.17, 0, 0, 7); c.fill(); c.restore(); });
  c.fillStyle = '#d5202c'; [[-0.1, -0.86], [0.12, -0.8], [0.01, -1.0]].forEach(([x, y]) => { c.beginPath(); c.arc(x * r, y * r, r * 0.12, 0, 7); c.fill(); });
}
function glyphCanvas(g, px) {
  const key = g + '|' + px; let cv = glyphCache.get(key); if (cv) return cv;
  cv = document.createElement('canvas'); const d = Math.ceil(px * 1.4); cv.width = cv.height = d;
  const c = cv.getContext('2d'); c.translate(d / 2, d / 2);
  if (g === ':sprout:') drawSprout(c, px); else if (g === ':pud:') drawPud(c, px);
  else { c.font = px + 'px ' + EMOJI_FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.fillText(g, 0, px * 0.07); }
  if (glyphCache.size > 300) glyphCache.clear();
  glyphCache.set(key, cv); return cv;
}
function glyph(ctx, g, x, y, size, rot, sx) {
  const px = Math.max(16, Math.ceil(size * 2.5 / 8) * 8), im = glyphCanvas(g, px), d = size * 1.4;
  ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot); if (sx != null) ctx.scale(sx, 1);
  ctx.drawImage(im, -d / 2, -d / 2, d, d); ctx.restore();
}
const TINT = {
  green: { a:'#2f7d46', b:'#2a7341', ink:'#f8f2dc', rail:'#1b4d2b' }, snow: { a:'#e6eef6', b:'#dae5f0', ink:'#1e2a3a', rail:'#9fb3c8' },
  wood:  { a:'#8f5f38', b:'#875832', ink:'#fff3dc', rail:'#5a3a1f' }, sea:  { a:'#1f7392', b:'#1c6985', ink:'#f1fbff', rail:'#124a5e' },
  night: { a:'#1d2547', b:'#1a2141', ink:'#f3ecd6', rail:'#0e1330' }, pink: { a:'#d889a8', b:'#d1809f', ink:'#3a1326', rail:'#a85c7b' },
};
const UI_FONT = '"Schibsted Grotesk","Noto Sans SC","PingFang SC","Microsoft YaHei",system-ui,sans-serif';
function paintField(c, W, H, tint, stripes) {
  const p = TINT[tint] || TINT.green;
  c.fillStyle = p.a; c.fillRect(0, 0, W, H);
  if (stripes) { c.fillStyle = p.b; for (let y = 0; y < H; y += 60) c.fillRect(0, y, W, 30); }
  return p;
}
function hud(c, W, p, left, right) {
  c.font = '600 15px ' + UI_FONT; c.fillStyle = p.ink; c.textBaseline = 'top';
  c.textAlign = 'left'; c.fillText(left, 14, 12); c.textAlign = 'right'; c.fillText(right, W - 14, 12);
}
const cyc = (a, i) => a[((i % a.length) + a.length) % a.length];
const rnd = (a, b) => a + Math.random() * (b - a);

// Derive the instructions from the pieces in the card, including themed links.
function toyGuide(t, touchy) {
  const name = g => g === ':sprout:' ? '甘蓝' : g === ':pud:' ? '布丁' : g;
  const pieces = list => list.map(name).join('');
  const click = touchy ? '点击' : '点击或按空格';
  const grid = touchy ? '点击' : '点击或方向键选格后按空格';
  switch (t.kind) {
    case 'putt': {
      const goal = t.goal === '🐶' ? '狗狗碗' : name(t.goal);
      return '反向拖动，松手送进' + goal + '。10杆内进三洞' + (touchy ? '' : '。←→瞄准，按住空格蓄力');
    }
    case 'catch':
      return (touchy ? '滑动' : '滑动或按←→') + '接' + pieces(t.goods) + '，躲开' + pieces(t.bads) + '。接满12个，撑过30秒';
    case 'whack':
      return grid + '，只敲' + pieces(t.bads) + '。拿到12分，误敲扣2分';
    case 'stack':
      return '对齐后' + click + '放下' + pieces(t.goods) + '，叠满10层就赢';
    case 'dash':
      return click + '跳过' + pieces(t.bads) + '，空中还能再跳一次。跑满30秒就赢';
    case 'pairs':
      return grid + '翻牌，找齐6对就赢。13步内获「记忆高手」';
    default:
      return t.blurb || '';
  }
}

// Both renderers feed elapsed seconds to the same simulation. A restart creates
// a new game object and discards any unspent fraction of the previous frame.
const TOY_HZ = 60;
function advanceToyGame(game, dt) {
  if (!game || !Number.isFinite(dt) || dt <= 0) return;
  const ticks = (game.pendingTicks || 0) + dt * TOY_HZ;
  const count = Math.floor(ticks + 1e-9);
  game.pendingTicks = Math.max(0, ticks - count);
  for (let i = 0; i < count; i++) game.update(1 / TOY_HZ);
}

function handleToyKey(game, key, pressed, repeat = false) {
  if (!game || !game.key) return false;
  if (key === 'Spacebar' || key === 'Space') key = ' ';
  if (key === '') { game.key('', false, false); return false; } // Lost focus.
  return game.key(key, pressed, repeat) === true;
}
const toyAction = key => key === ' ' || key === 'Enter';
function toyGridMove(index, cols, rows, key) {
  const x = index % cols, y = Math.floor(index / cols);
  if (key === 'ArrowLeft') return x > 0 ? index - 1 : index;
  if (key === 'ArrowRight') return x + 1 < cols ? index + 1 : index;
  if (key === 'ArrowUp') return y > 0 ? index - cols : index;
  if (key === 'ArrowDown') return y + 1 < rows ? index + cols : index;
  return -1;
}
function toyGridFocus(c, x, y, w, h) {
  c.save();
  c.lineWidth = 6; c.strokeStyle = '#291511'; c.strokeRect(x, y, w, h);
  c.lineWidth = 3; c.strokeStyle = '#ffe18b'; c.strokeRect(x, y, w, h);
  c.restore();
}

const GAMES = {
  // drag back, let go: flick the hero past the bumpers into the goal, three holes
  putt(spec, env) {
    const { W, H } = env, M = 14, BR = 11;
    const defs = [
      { cup:[180, 92], b:[[118, 262], [242, 262], [180, 176]] },
      { cup:[84, 96],  b:[[92, 318], [180, 262], [270, 318], [140, 178], [236, 160], [58, 206]] },
      { cup:[282, 90], b:[[72, 338], [162, 338], [252, 338], [116, 248], [206, 248], [296, 248]], mv:[180, 158, 96] },
    ];
    let hi = 0, total = 0, strokes = 0, ball, vel, aim = null, sunk = 0, bumpers, cup, t = 0, over = false, msg = '', msgT = 0;
    let angle = 0, turnLeft = false, turnRight = false, chargeKey = '', power = 0;
    function cancelKeys() {
      turnLeft = turnRight = false; chargeKey = ''; power = 0;
      if (aim && aim.keyboard) aim = null;
    }
    function previewAim() {
      const distance = chargeKey ? power : 62;
      aim = { keyboard: true, x0: 0, y0: 0, x: -Math.sin(angle) * distance, y: Math.cos(angle) * distance };
    }
    function load(i) {
      cancelKeys(); angle = 0;
      const d = defs[i]; cup = { x: d.cup[0], y: d.cup[1] }; ball = { x: 180, y: 428 }; vel = { x: 0, y: 0 }; strokes = 0; sunk = 0;
      bumpers = d.b.map(([x, y], k) => ({ x, y, r: 19, w: 0, g: cyc(spec.bads, k) }));
      if (d.mv) bumpers.push({ x: d.mv[0], y: d.mv[1], x0: d.mv[0], amp: d.mv[2], r: 19, w: 0, g: cyc(spec.bads, 7) });
    }
    load(0);
    const resting = () => Math.hypot(vel.x, vel.y) < 1;
    const tip = () => chargeKey ? '力度 ' + Math.round(power / 130 * 100) + '%' : msgT > 0 ? msg : '';
    // Show the opposite drag and shot directions twice before the first input.
    const demo = !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let interacted = false;
    function aimingDots(dot, finger) {
      if (aim) {
        const dx = aim.x0 - aim.x, dy = aim.y0 - aim.y, len = Math.hypot(dx, dy);
        if (len <= 4) return;
        const step = Math.min(len, 130) * 0.2 / len;
        for (let i = 1; i <= 7; i++) dot(ball.x + dx * step * i, ball.y + dy * step * i, 1 - i / 9);
      } else if (demo && !interacted && t > 0.65 && t < 4.65) {
        const phase = (t - 0.65) % 2, pull = Math.min(1, phase / 1.3);
        const alpha = Math.min(1, phase * 5, (2 - phase) * 3);
        finger(180 - 74 * pull, 272 + 74 * pull, alpha);
        for (let i = 1; i <= 7; i++) dot(ball.x + 15 * i * pull, ball.y - 15 * i * pull, alpha * (1 - i / 9));
      }
    }
    return {
      key(key, pressed, repeat) {
        if (!key) { cancelKeys(); aim = null; return false; }
        const turn = key === 'ArrowLeft' || key === 'ArrowRight';
        if (!turn && !toyAction(key) && key !== 'ArrowUp' && key !== 'ArrowDown') return false;
        if (!pressed) {
          if (key === 'ArrowLeft') turnLeft = false;
          if (key === 'ArrowRight') turnRight = false;
          if (key === chargeKey) this.up(true);
          return true;
        }
        if (repeat || over || sunk || !resting() || (aim && !aim.keyboard)) return true;
        interacted = true;
        if (turn) {
          if (key === 'ArrowLeft') turnLeft = true; else turnRight = true;
          angle += key === 'ArrowLeft' ? -0.035 : 0.035;
        } else if (key === 'ArrowUp') angle = 0;
        else if (key === 'ArrowDown') angle = Math.PI;
        else if (!chargeKey) { chargeKey = key; power = 15; }
        previewAim();
        return true;
      },
      down(x, y) { if (resting() && !sunk && !over) { interacted = true; cancelKeys(); aim = { x0: x, y0: y, x, y }; } },
      move(x, y) { if (aim && !aim.keyboard) { aim.x = x; aim.y = y; } },
      up(keyboard) {
        if (!aim || !!aim.keyboard !== (keyboard === true)) return;
        const dx = aim.x0 - aim.x, dy = aim.y0 - aim.y, len = Math.hypot(dx, dy);
        aim = null; cancelKeys();
        if (len < 10) { msg = '往后拖动再松手'; msgT = 1.6; return; }
        const k = Math.min(len, 130) / len * 5.8; vel.x = dx * k; vel.y = dy * k; strokes++; total++; Snd.blip(320, 0.14);
      },
      update(dt) {
        if (over) return;
        if (aim && aim.keyboard) {
          angle += (Number(turnRight) - Number(turnLeft)) * dt * 1.75;
          if (chargeKey) power = Math.min(130, power + dt * 100);
          previewAim();
        }
        t += dt; msgT -= dt;
        for (const b of bumpers) { if (b.amp) b.x = b.x0 + Math.sin(t * 1.3) * b.amp; b.w = Math.max(0, b.w - dt * 3); }
        if (sunk) { sunk += dt; ball.x += (cup.x - ball.x) * 0.25; ball.y += (cup.y - ball.y) * 0.25;
          if (sunk > 0.9) { hi++; if (hi >= defs.length) { over = true; env.end(total <= 10, '三洞共 ' + total + ' 杆'); } else load(hi); }
          return; }
        const N = 4, h = dt / N;
        for (let s = 0; s < N; s++) {
          ball.x += vel.x * h; ball.y += vel.y * h;
          if (ball.x < M + BR) { ball.x = M + BR; vel.x = Math.abs(vel.x) * 0.78; Snd.bounce(Math.abs(vel.x) / 500); }
          if (ball.x > W - M - BR) { ball.x = W - M - BR; vel.x = -Math.abs(vel.x) * 0.78; Snd.bounce(Math.abs(vel.x) / 500); }
          if (ball.y < 40 + BR) { ball.y = 40 + BR; vel.y = Math.abs(vel.y) * 0.78; Snd.bounce(Math.abs(vel.y) / 500); }
          if (ball.y > H - M - BR) { ball.y = H - M - BR; vel.y = -Math.abs(vel.y) * 0.78; Snd.bounce(Math.abs(vel.y) / 500); }
          for (const b of bumpers) {
            const dx = ball.x - b.x, dy = ball.y - b.y, d = Math.hypot(dx, dy), min = b.r + BR;
            if (d < min && d > 0.001) {
              const nx = dx / d, ny = dy / d, vn = vel.x * nx + vel.y * ny;
              ball.x = b.x + nx * min; ball.y = b.y + ny * min;
              if (vn < 0) { vel.x -= 1.9 * vn * nx; vel.y -= 1.9 * vn * ny; b.w = 1; Snd.bounce(-vn / 400); }
            }
          }
          const f = Math.exp(-1.45 * h); vel.x *= f; vel.y *= f;
          const sp = Math.hypot(vel.x, vel.y); if (sp < 12) { vel.x = vel.y = 0; }
          const dc = Math.hypot(ball.x - cup.x, ball.y - cup.y);
          if (dc < 15) {
            if (sp < 440) { sunk = 0.001; vel.x = vel.y = 0; Snd.good(); msg = strokes === 1 ? '一杆进洞！' : strokes + ' 杆进洞'; msgT = 1; break; }
            else if (!this._lip || t - this._lip > 0.3) { this._lip = t; const a = 0.5; const c = Math.cos(a), s2 = Math.sin(a); const vx = vel.x * c - vel.y * s2; vel.y = (vel.x * s2 + vel.y * c) * 0.7; vel.x = vx * 0.7; msg = '用力太猛了'; msgT = 0.8; }
          }
        }
        if (strokes >= 9 && resting() && !sunk) { msg = '本洞已用满 9 杆'; msgT = 1.2; sunk = 0.5; }
      },
      view: 'flat', rails: true,
      hud() { return ['第 ' + Math.min(hi + 1, 3) + '/3 洞', total + ' / 10 杆', tip()]; },
      ents(E) {
        E.disc(cup.x, cup.y, 16, 0x050302, 0.92); E.glyph(spec.goal, cup.x + 22, cup.y - 4, 36, { stand: true });
        for (const b of bumpers) E.glyph(b.g, b.x, b.y, 40 * (1 + b.w * 0.2), { rot: Math.sin(b.w * 18) * 0.25 * b.w, stand: true });
        aimingDots(E.dot, (x, y, a) => E.disc(x, y, 14, 0xffe18b, a * 0.8));
        E.ball(ball.x, ball.y, BR * (sunk ? Math.max(0.2, 1 - sunk * 1.4) : 1), spec.hero);
      },
      draw(c) {
        const p = paintField(c, W, H, spec.tint, true);
        c.strokeStyle = p.rail; c.lineWidth = M; c.strokeRect(M / 2, 40 - M / 2 + 7, W - M, H - 40 - 7);
        c.fillStyle = 'rgba(0,0,0,.55)'; c.beginPath(); c.ellipse(cup.x, cup.y, 15, 13, 0, 0, 7); c.fill();
        glyph(c, spec.goal, cup.x + 2, cup.y - 22, 30);
        for (const b of bumpers) { c.fillStyle = 'rgba(0,0,0,.2)'; c.beginPath(); c.ellipse(b.x + 3, b.y + 6, b.r, b.r * 0.8, 0, 0, 7); c.fill(); glyph(c, b.g, b.x, b.y, 32 * (1 + b.w * 0.22), Math.sin(b.w * 18) * 0.25 * b.w); }
        const point = (x, y, a, r) => { c.globalAlpha = a; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
        c.fillStyle = p.ink;
        aimingDots((x, y, a) => point(x, y, a, 3.2), (x, y, a) => point(x, y, a * 0.8, 14));
        c.globalAlpha = 1;
        if (aim) {
          let dx = aim.x0 - aim.x, dy = aim.y0 - aim.y; const len = Math.hypot(dx, dy);
          if (len > 4) { const pw = Math.min(len, 130); dx /= len; dy /= len;
            c.globalAlpha = 0.5; c.strokeStyle = p.ink; c.lineWidth = 2; c.beginPath(); c.moveTo(ball.x, ball.y); c.lineTo(ball.x - dx * pw * 0.45, ball.y - dy * pw * 0.45); c.stroke(); c.globalAlpha = 1; }
        }
        const sc = sunk ? Math.max(0.2, 1 - sunk * 1.4) : 1;
        c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(ball.x + 2, ball.y + 5, BR * sc, BR * 0.7 * sc, 0, 0, 7); c.fill();
        glyph(c, spec.hero, ball.x, ball.y, 20 * sc, (ball.x + ball.y) * 0.04);
        const [hole, score, message] = this.hud();
        hud(c, W, p, hole, score);
        if (message) { c.font = '700 18px ' + UI_FONT; c.textAlign = 'center'; c.fillStyle = p.ink; c.globalAlpha = chargeKey ? 1 : Math.min(1, msgT * 3); c.fillText(message, W / 2, chargeKey ? 12 : H / 2 - 8); c.globalAlpha = 1; }
      },
    };
  },
  // slide the hero under falling goods, avoid the bads
  catch(spec, env) {
    const { W, H } = env; let x = W / 2, tx = W / 2, items = [], spawn = 0.4, time = 30, score = 0, lives = 3, shake = 0, over = false, pops = [];
    let left = false, right = false;
    const slide = distance => { tx = Math.max(28, Math.min(W - 28, tx + distance)); };
    return {
      key(key, pressed, repeat) {
        if (!key) { left = right = false; return false; }
        if (key !== 'ArrowLeft' && key !== 'ArrowRight') return false;
        if (key === 'ArrowLeft') left = pressed; else right = pressed;
        if (pressed && !repeat) slide(key === 'ArrowLeft' ? -15 : 15);
        return true;
      },
      down(px) { left = right = false; tx = px; }, move(px) { if (!left && !right) tx = px; }, up() {},
      update(dt) {
        if (over) return; time -= dt; shake = Math.max(0, shake - dt * 3);
        if (left || right) slide((Number(right) - Number(left)) * dt * 430);
        x += (Math.max(28, Math.min(W - 28, tx)) - x) * Math.min(1, dt * 18);
        const prog = 1 - time / 30; spawn -= dt;
        if (spawn <= 0) { spawn = 0.78 - prog * 0.4 + rnd(0, 0.15); const bad = Math.random() < 0.24 + prog * 0.1;
          items.push({ x: rnd(26, W - 26), y: 30, vy: 135 + prog * 150 + rnd(0, 40), bad, g: bad ? cyc(spec.bads, items.length) : cyc(spec.goods, Math.floor(rnd(0, 9))), r: rnd(-0.5, 0.5), w: rnd(-2, 2) }); }
        for (const it of items) { it.y += it.vy * dt; it.r += it.w * dt;
          if (!it.gone && it.y > 398 && it.y < 446 && Math.abs(it.x - x) < 36) { it.gone = true;
            if (it.bad) { lives--; shake = 1; Snd.bad(); pops.push({ x: it.x, y: 400, t: 0, s: '哎呀' }); } else { score++; Snd.blip(600 + score * 14); pops.push({ x: it.x, y: 400, t: 0, s: '+1' }); } } }
        items = items.filter(it => !it.gone && it.y < H + 30);
        pops.forEach(p => p.t += dt); pops = pops.filter(p => p.t < 0.6);
        if (lives <= 0 || time <= 1e-9) {
          over = true;
          env.end(lives > 0 && score >= 12, (lives > 0 ? '时间到' : '爱心用完了') + ' · 接住 ' + score + ' / 12 个');
        }
      },
      view: 'stand', gy: 452,
      hud() { return ['接住 ' + score + '/12', Math.max(0, Math.ceil(time - 1e-9)) + ' 秒', (score >= 12 && !over ? '坚持住 ' : '') + '\u2665'.repeat(Math.max(0, lives))]; },
      ents(E) { for (const it of items) E.glyph(it.g, it.x, it.y, 36, { rot: it.r }); E.disc(x, 452, 26, 0x000000, 0.35); E.glyph(spec.hero, x + Math.sin(shake * 40) * shake * 6, 424, 58); },
      draw(c) {
        const p = paintField(c, W, H, spec.tint, false);
        c.fillStyle = p.b; c.fillRect(0, 452, W, H - 452);
        c.save(); c.translate(Math.sin(shake * 40) * shake * 6, 0);
        for (const it of items) glyph(c, it.g, it.x, it.y, 34, it.r);
        glyph(c, spec.hero, x, 424, 50);
        c.restore();
        c.font = '700 16px ' + UI_FONT; c.textAlign = 'center'; c.fillStyle = p.ink;
        for (const q of pops) { c.globalAlpha = 1 - q.t / 0.6; c.fillText(q.s, q.x, q.y - 30 - q.t * 40); } c.globalAlpha = 1;
        const [count, remaining, hearts] = this.hud();
        hud(c, W, p, count + '   ' + hearts, remaining);
      },
    };
  },
  // nine holes: tap the bads, leave the goods
  whack(spec, env) {
    const { W, H } = env; const holes = []; for (let r = 0; r < 3; r++) for (let q = 0; q < 3; q++) holes.push({ x: 70 + q * 110, y: 150 + r * 112, up: 0, t: 0, g: null, bad: false, hit: 0 });
    let time = 25, score = 0, next = 0.5, over = false, mx = W / 2, my = H / 2, swing = 0;
    let focus = 4, keyboard = false;
    return {
      key(key, pressed, repeat) {
        const index = toyGridMove(focus, 3, 3, key);
        if (index < 0 && !toyAction(key)) return false;
        if (!pressed || over) return true;
        if (index >= 0) focus = index;
        keyboard = true;
        mx = holes[focus].x; my = holes[focus].y - 18;
        if (toyAction(key) && !repeat) this.down(mx, my, true);
        return true;
      },
      down(x, y, byKey = false) { keyboard = byKey; mx = x; my = y; swing = 1; if (over) return;
        for (const h of holes) if (h.g && h.up > 0.4 && !h.hit && Math.hypot(x - h.x, y - (h.y - 18)) < 46) {
          h.hit = 0.001; if (h.bad) { score++; Snd.blip(520 + score * 12, 0.16); } else { score = Math.max(0, score - 2); Snd.bad(); } return; }
      },
      move(x, y) { keyboard = false; mx = x; my = y; }, up() {},
      update(dt) {
        if (over) return; time -= dt; swing = Math.max(0, swing - dt * 6); next -= dt; const prog = 1 - time / 25;
        if (next <= 0) { next = 0.62 - prog * 0.3 + rnd(0, 0.2); const free = holes.filter(h => !h.g);
          if (free.length) { const h = free[Math.floor(rnd(0, free.length))]; h.bad = Math.random() < 0.72; h.g = h.bad ? cyc(spec.bads, Math.floor(rnd(0, 9))) : cyc(spec.goods, Math.floor(rnd(0, 9))); h.t = 1.15 - prog * 0.4; h.up = 0; h.hit = 0; } }
        for (const h of holes) if (h.g) {
          if (h.hit) { h.hit += dt; h.up = Math.max(0, h.up - dt * 7); if (h.hit > 0.25) h.g = null; }
          else { h.t -= dt; h.up = h.t > 0 ? Math.min(1, h.up + dt * 7) : h.up - dt * 6; if (h.up <= 0 && h.t <= 0) h.g = null; }
        }
        if (time <= 1e-9) { over = true; env.end(score >= 12, '得分 ' + score + ' · 目标 12 分'); }
      },
      view: 'flat',
      hud() { return [score + ' / 12 分', Math.max(0, Math.ceil(time - 1e-9)) + ' 秒', keyboard ? '第 ' + (focus + 1) + ' 格' : '误敲 −2']; },
      ents(E) {
        if (keyboard) E.disc(holes[focus].x, holes[focus].y, 49, 0xffd354, 1);
        for (const h of holes) { E.disc(h.x, h.y, 40, 0x030201, 0.85); if (h.g) E.glyph(h.g, h.x, h.y, 54, { grow: Math.max(0.05, h.up), rot: h.hit ? Math.sin(h.hit * 60) * 0.3 : 0, stand: true }); }
        E.glyph(spec.hero, mx + 10, my - 6, 40, { lift: 0.5 - swing * 0.35, rot: -0.5 + swing * 0.9, stand: true });
      },
      draw(c) {
        const p = paintField(c, W, H, spec.tint, false);
        for (const h of holes) {
          c.fillStyle = 'rgba(0,0,0,.45)'; c.beginPath(); c.ellipse(h.x, h.y, 44, 17, 0, 0, 7); c.fill();
          if (h.g) { c.save(); c.beginPath(); c.rect(h.x - 50, h.y - 90, 100, 96); c.clip();
            glyph(c, h.g, h.x, h.y + 34 - h.up * 52, 50, h.hit ? Math.sin(h.hit * 60) * 0.3 : 0); c.restore();
            if (h.hit && h.hit < 0.2) { c.font = '700 18px ' + UI_FONT; c.textAlign = 'center'; c.fillStyle = p.ink; c.fillText(h.bad ? '+1' : '−2', h.x, h.y - 70 - h.hit * 60); } }
          c.fillStyle = p.b; c.beginPath(); c.ellipse(h.x, h.y + 13, 46, 12, 0, 0, Math.PI); c.fill();
        }
        if (keyboard) toyGridFocus(c, holes[focus].x - 49, holes[focus].y - 56, 98, 84);
        glyph(c, spec.hero, mx + 14, my - 16 + swing * 10, 34, -0.5 + swing * 0.9);
        const [count, remaining, status] = this.hud();
        hud(c, W, p, count + '   ' + status, remaining);
      },
    };
  },
  // tap to drop each sliding block on the tower; ten high wins
  stack(spec, env) {
    const { W, H } = env, BH = 32; let tower = [{ x: W / 2 - 80, w: 160 }], cur = { x: 0, w: 160, dir: 1 }, count = 0, cam = 0, over = false, falling = null, spark = 0, endT = 0;
    const cols = ['#e7bd62', '#d94a3a', '#4d9c6a', '#f1e3c0', '#5b7fd6'];
    function block(c, x, y, w, i) {
      c.fillStyle = cols[i % cols.length]; c.beginPath(); c.roundRect ? c.roundRect(x, y, w, BH - 3, 6) : c.rect(x, y, w, BH - 3); c.fill();
      c.save(); c.beginPath(); c.rect(x, y, w, BH); c.clip(); const n = Math.max(1, Math.floor(w / 30)), step = w / n;
      for (let k = 0; k < n; k++) glyph(c, cyc(spec.goods, i + k), x + step * (k + 0.5), y + BH / 2 - 2, 20); c.restore();
    }
    return {
      key(key, pressed, repeat) {
        if (!toyAction(key)) return false;
        if (pressed && !repeat) this.down();
        return true;
      },
      down() {
        if (over || falling) return; const top = tower[tower.length - 1], a = Math.max(cur.x, top.x), b = Math.min(cur.x + cur.w, top.x + top.w), ov = b - a;
        if (ov <= 6) { falling = { x: cur.x, w: cur.w, y: 0, vy: 0, r: 0 }; over = true; Snd.bad(); return; }
        if (Math.abs(cur.x - top.x) < 6) { tower.push({ x: top.x, w: top.w }); spark = 1; Snd.good(); }
        else { tower.push({ x: a, w: ov }); Snd.blip(380 + count * 40, 0.15); }
        count++; if (count >= 10) { over = true; endT = 0.001; Snd.blip(900); return; }
        const nw = tower[tower.length - 1].w; cur = { x: Math.random() < 0.5 ? -nw : W, w: nw, dir: 1 }; if (cur.x > 0) cur.dir = -1;
      },
      move() {}, up() {},
      update(dt) {
        spark = Math.max(0, spark - dt * 2);
        const want = Math.max(0, tower.length * BH - 230); cam += (want - cam) * Math.min(1, dt * 6);
        if (endT) { endT += dt; if (endT > 0.5) { endT = 0; env.end(true, '叠满 10 层'); } return; }
        if (falling) { falling.vy += 1400 * dt; falling.y += falling.vy * dt; falling.r += dt * 3; if (falling.y > 500) { falling = null; env.end(false, '叠了 ' + count + ' 层'); } return; }
        if (over) return;
        const sp = 150 + count * 24; cur.x += cur.dir * sp * dt;
        if (cur.x > W - cur.w + 30) cur.dir = -1; if (cur.x < -30) cur.dir = 1;
      },
      view: 'stand', gy: 452,
      hud() { return [count + ' / 10 层', spark > 0.3 ? '完美！' : '对齐放下', '']; },
      ents(E) {
        tower.forEach((b, i) => E.box(b.x, 452 - (i + 1) * BH, b.w, BH - 3, cols[i % cols.length], { glyph: cyc(spec.goods, i) }));
        const ty = 452 - (tower.length + 1) * BH - 14, cc = cols[tower.length % cols.length], gg = cyc(spec.goods, tower.length);
        if (falling) E.box(falling.x, ty + falling.y, falling.w, BH - 3, cc, { rot: falling.r, glyph: gg }); else if (!over) E.box(cur.x, ty, cur.w, BH - 3, cc, { glyph: gg });
      },
      draw(c) {
        const p = paintField(c, W, H, spec.tint, false);
        c.fillStyle = p.b; c.fillRect(0, 452 + cam, W, H);
        c.save(); c.translate(0, cam);
        tower.forEach((b, i) => block(c, b.x, 452 - (i + 1) * BH, b.w, i));
        const ty = 452 - (tower.length + 1) * BH - 14;
        if (falling) { c.save(); c.translate(falling.x + falling.w / 2, ty + falling.y); c.rotate(falling.r); block(c, -falling.w / 2, 0, falling.w, tower.length); c.restore(); }
        else if (!over) block(c, cur.x, ty, cur.w, tower.length);
        if (spark > 0) { const b = tower[tower.length - 1]; c.strokeStyle = p.ink; c.globalAlpha = spark; c.lineWidth = 3; c.strokeRect(b.x - 4 - (1 - spark) * 10, 452 - tower.length * BH - 4 - (1 - spark) * 10, b.w + 8 + (1 - spark) * 20, BH + 5 + (1 - spark) * 20); c.globalAlpha = 1; }
        c.restore();
        const [height, tip] = this.hud();
        hud(c, W, p, height, tip);
      },
    };
  },
  // the hero runs; tap to jump the bads, grab the goods
  dash(spec, env) {
    const { W, H } = env, GY = 392; let y = 0, vy = 0, jumps = 0, obs = [], bits = [], time = 30, next = 1.1, nextBit = 0.8, score = 0, over = false, scroll = 0, bob = 0, dead = 0;
    return {
      key(key, pressed, repeat) {
        if (!toyAction(key) && key !== 'ArrowUp') return false;
        if (pressed && !repeat) this.down();
        return true;
      },
      down() { if (over || dead) return; if (jumps < 2) { vy = jumps === 0 ? -560 : -470; jumps++; Snd.blip(jumps === 1 ? 420 : 560, 0.1); } },
      move() {}, up() {},
      update(dt) {
        if (dead) { dead += dt; vy += 1500 * dt; y += vy * dt; if (dead > 0.9) { dead = 0; env.end(false, '拿到 ' + score + ' 个'); over = true; } return; }
        if (over) return; time -= dt; const prog = 1 - time / 30, sp = 215 + prog * 150; scroll += sp * dt; bob += dt * 14;
        vy += 1500 * dt; y += vy * dt; if (y >= 0) { y = 0; vy = 0; jumps = 0; }
        next -= dt; if (next <= 0) { next = rnd(0.95, 1.7) - prog * 0.35; const tall = prog > 0.35 && Math.random() < 0.28; obs.push({ x: W + 30, g: cyc(spec.bads, obs.length), tall }); }
        nextBit -= dt; if (nextBit <= 0) { nextBit = rnd(0.9, 1.8); bits.push({ x: W + 30, y: GY - rnd(70, 150), g: cyc(spec.goods, bits.length) }); }
        for (const o of obs) { o.x -= sp * dt; const top = o.tall ? 76 : 40;
          if (Math.abs(o.x - 78) < 26 && -y < top - 8) { dead = 0.001; vy = -420; Snd.bad(); } }
        for (const b of bits) { b.x -= sp * dt; if (!b.got && Math.abs(b.x - 78) < 30 && Math.abs(b.y - (GY - 22 + y)) < 34) { b.got = true; score++; Snd.blip(700 + score * 10); } }
        obs = obs.filter(o => o.x > -40); bits = bits.filter(b => b.x > -40 && !b.got);
        if (!dead && time <= 1e-9) { over = true; env.end(true, '跑满 30 秒 · 拿到 ' + score + ' 个'); }
      },
      view: 'stand', gy: 392,
      hud() { return ['拿到 ' + score, '剩 ' + Math.max(0, Math.ceil(time - 1e-9)) + ' 秒', '可二段跳']; },
      ents(E) {
        for (let i = 0; i < 8; i++) E.box(((i * 60 - scroll) % 480 + 480) % 480 - 60, 392, 30, 5, 0x2a1a10, { depth: 0.9 });
        for (const b of bits) E.glyph(b.g, b.x, b.y + Math.sin(bob * 0.4 + b.x * 0.02) * 4, 32);
        for (const o of obs) { E.glyph(o.g, o.x, 392 - 20, 42); if (o.tall) E.glyph(o.g, o.x, 392 - 56, 42); }
        E.disc(78, 392, 18 * (1 + y / 400), 0x000000, 0.35); E.glyph(spec.hero, 78, 392 - 22 + y, 46, { rot: dead ? dead * 7 : 0, mirror: true });
      },
      draw(c) {
        const p = paintField(c, W, H, spec.tint, false);
        c.fillStyle = p.b; for (let i = 0; i < 9; i++) { const x = ((i * 97 - scroll * 0.25) % (W + 80) + W + 80) % (W + 80) - 40; c.beginPath(); c.arc(x, 120 + (i * 53) % 150, 14 + (i % 3) * 8, 0, 7); c.fill(); }
        c.fillStyle = p.rail; c.fillRect(0, GY, W, H - GY);
        c.fillStyle = p.b; for (let i = 0; i < 8; i++) { const x = ((i * 60 - scroll) % 480 + 480) % 480 - 60; c.fillRect(x, GY + 14, 30, 4); }
        for (const b of bits) glyph(c, b.g, b.x, b.y + Math.sin(bob * 0.4 + b.x * 0.02) * 4, 30);
        for (const o of obs) { glyph(c, o.g, o.x, GY - 20, 40); if (o.tall) glyph(c, o.g, o.x, GY - 56, 40); }
        c.fillStyle = 'rgba(0,0,0,.22)'; c.beginPath(); c.ellipse(78, GY + 3, 18 * (1 + y / 400), 5, 0, 0, 7); c.fill();
        glyph(c, spec.hero, 78, GY - 22 + y + (y === 0 ? Math.sin(bob) * 2 : 0), 44, dead ? dead * 7 : 0, -1);
        const [count, remaining, tip] = this.hud();
        hud(c, W, p, count + '   ' + tip, remaining);
      },
    };
  },
  // flip two at a time, match six pairs
  pairs(spec, env) {
    const { W, H } = env; const pool = Array.from(new Set(spec.goods)).slice(0, 6); const extra = ['🎄', '🎁', '⛄', '🔔', '🕯️', '⭐', ':pud:', ':sprout:'];
    for (const e of extra) if (pool.length < 6 && !pool.includes(e)) pool.push(e);
    const deck = pool.concat(pool).map((g, i) => ({ g, k: Math.random(), i })).sort((a, b) => a.k - b.k);
    const cards = deck.map((d, i) => ({ g: d.g, x: 17 + (i % 4) * 84, y: 74 + Math.floor(i / 4) * 128, f: 0, up: false, done: false }));
    let first = null, second = null, wait = 0, moves = 0, left = 6, over = false, endT = 0;
    let focus = 0, keyboard = false;
    return {
      key(key, pressed, repeat) {
        const index = toyGridMove(focus, 4, 3, key);
        if (index < 0 && !toyAction(key)) return false;
        if (!pressed || over) return true;
        keyboard = true;
        if (index >= 0) focus = index;
        else if (!repeat) this.down(cards[focus].x + 37, cards[focus].y + 58, true);
        return true;
      },
      down(x, y, byKey = false) {
        keyboard = byKey;
        if (over || wait > 0) return;
        const cd = cards.find(q => !q.up && !q.done && x > q.x && x < q.x + 74 && y > q.y && y < q.y + 116); if (!cd) return;
        focus = cards.indexOf(cd);
        cd.up = true; Snd.blip(500, 0.08);
        if (!first) first = cd; else { second = cd; moves++;
          if (first.g === second.g) { first.done = second.done = true; first = second = null; left--; Snd.good(); if (!left) { over = true; endT = 0.001; } }
          else wait = 0.75; }
      },
      move() {}, up() {},
      update(dt) {
        if (wait > 0) { wait -= dt; if (wait <= 0) { first.up = second.up = false; first = second = null; } }
        for (const q of cards) q.f += ((q.up || q.done ? 1 : 0) - q.f) * Math.min(1, dt * 14);
        if (endT) { endT += dt; if (endT > 0.7) { endT = 0; env.end(true, '六对找齐 · 用了 ' + moves + ' 步' + (moves <= 13 ? ' · 记忆高手！' : '')); } }
      },
      view: 'flat',
      hud() { return ['第 ' + moves + ' 步', '剩 ' + left + ' 对', keyboard ? '第 ' + (focus + 1) + ' 格' : '']; },
      ents(E) {
        for (const q of cards) E.card(q.x + 37, q.y + 58, 70, 110, q.f, q.g, spec.hero, q.done);
        if (keyboard) {
          const { x, y } = cards[focus];
          for (const dx of [0, 74]) for (const dy of [0, 58, 116]) E.dot(x + dx, y + dy, 1);
          E.dot(x + 37, y, 1); E.dot(x + 37, y + 116, 1);
        }
      },
      draw(c) {
        const p = paintField(c, W, H, spec.tint, false);
        for (const q of cards) {
          const s = Math.abs(1 - q.f * 2), face = q.f > 0.5;
          c.save(); c.translate(q.x + 37, q.y + 58); c.scale(Math.max(0.04, s), 1);
          c.fillStyle = face ? '#fbf4e2' : p.rail; c.beginPath(); c.roundRect ? c.roundRect(-37, -58, 74, 116, 9) : c.rect(-37, -58, 74, 116); c.fill();
          if (face) { c.globalAlpha = q.done ? 0.55 : 1; glyph(c, q.g, 0, 0, 40); c.globalAlpha = 1; }
          else { c.strokeStyle = p.ink; c.globalAlpha = 0.35; c.lineWidth = 2; c.strokeRect(-28, -49, 56, 98); c.globalAlpha = 0.5; glyph(c, spec.hero, 0, 0, 24); c.globalAlpha = 1; }
          c.restore();
        }
        if (keyboard) toyGridFocus(c, cards[focus].x - 2, cards[focus].y - 2, 78, 120);
        const [count, remaining] = this.hud();
        hud(c, W, p, count, remaining);
      },
    };
  },
};

function createToy(canvas, spec, onEnd) {
  const W = 360, H = 480, ctx = canvas.getContext('2d'); let dpr = 1, raf = 0, last = 0, game = null, ended = false, alive = true;
  function fit() { dpr = Math.min(window.devicePixelRatio || 1, 2.5); canvas.width = W * dpr; canvas.height = H * dpr; }
  function make() { ended = false; game = GAMES[spec.kind](spec, { W, H, end(won, detail) { if (!ended) { ended = true; onEnd(won, detail); } } }); }
  const pt = (e) => {
    // The CSS canvas uses object-fit:contain on short screens.
    const r = canvas.getBoundingClientRect(), scale = Math.min(r.width / W, r.height / H);
    return [(e.clientX - r.left - r.width / 2) / scale + W / 2, (e.clientY - r.top - r.height / 2) / scale + H / 2];
  };
  let pointer = null;
  const onDown = e => {
    if (ended || pointer !== null || e.button > 0) return;
    const [x, y] = pt(e);
    if (x < 0 || x > W || y < 0 || y > H) return;
    e.preventDefault(); Snd.unlock(); canvas.focus({ preventScroll: true });
    pointer = e.pointerId;
    try { canvas.setPointerCapture(pointer); } catch {}
    game.down(x, y);
  };
  const onMove = e => {
    if (ended || (pointer !== null && e.pointerId !== pointer)) return;
    game.move(...pt(e));
  };
  const onUp = e => {
    if (pointer !== e.pointerId) return;
    pointer = null;
    if (ended) return;
    const [x, y] = pt(e);
    game.move(x, y); game.up(x, y);
  };
  const onKey = e => {
    if (ended || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
    if (handleToyKey(game, e.key, e.type === 'keydown', e.repeat)) {
      e.preventDefault();
      if (e.type === 'keydown' && !e.repeat) Snd.unlock();
    }
  };
  const onBlur = () => { pointer = null; handleToyKey(game, '', false); };
  const onCancel = e => { if (pointer === e.pointerId) onBlur(); };
  canvas.addEventListener('pointerdown', onDown); canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp); canvas.addEventListener('pointercancel', onCancel);
  canvas.addEventListener('lostpointercapture', onCancel);
  canvas.addEventListener('keydown', onKey); canvas.addEventListener('keyup', onKey);
  canvas.addEventListener('blur', onBlur); window.addEventListener('blur', onBlur);
  function frame(now) {
    if (!alive) return; raf = requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000); last = now; step(dt);
  }
  function step(dt) { if (!ended) advanceToyGame(game, dt); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); game.draw(ctx); }
  fit(); make(); last = performance.now(); raf = requestAnimationFrame(frame);
  return {
    restart() { pointer = null; last = performance.now(); make(); },
    step, get game() { return game; },
    stop() {
      alive = false; cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onDown); canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp); canvas.removeEventListener('pointercancel', onCancel);
      canvas.removeEventListener('lostpointercapture', onCancel);
      canvas.removeEventListener('keydown', onKey); canvas.removeEventListener('keyup', onKey);
      canvas.removeEventListener('blur', onBlur); window.removeEventListener('blur', onBlur);
    },
  };
}

// ---------- the paper crown: three ways for it not to fit ----------
function createCrown(canvas, color, onBeat) {
  const W = 320, H = 340, ctx = canvas.getContext('2d'); let dpr = 1, raf = 0, last = 0, alive = true;
  let mode = -1, t = 0, tries = 0, blink = 0, said = false;
  const HX = W / 2, HY = 196, HR = 62;
  function fit() { dpr = Math.min(window.devicePixelRatio || 1, 2.5); canvas.width = W * dpr; canvas.height = H * dpr; }
  const ease = (x) => x < 0 ? 0 : x > 1 ? 1 : 1 - Math.pow(1 - x, 3);
  const bounce = (x) => { x = Math.max(0, Math.min(1, x)); const n = 7.5625, d = 2.75; return x < 1 / d ? n * x * x : x < 2 / d ? n * (x -= 1.5 / d) * x + 0.75 : x < 2.5 / d ? n * (x -= 2.25 / d) * x + 0.9375 : n * (x -= 2.625 / d) * x + 0.984375; };
  // a band of tissue with a zigzag top, drawn centred; a0..a1 selects part of the band (for the rip)
  function crown(c, w, h, a0, a1, alpha) {
    const n = 7, x0 = -w / 2 + w * a0, x1 = -w / 2 + w * a1;
    c.beginPath(); c.moveTo(x0, h / 2);
    c.lineTo(x0, -h * 0.05);
    for (let i = 0; i <= n * 2; i++) { const u = i / (n * 2), x = -w / 2 + w * u; if (x < x0 - 0.01 || x > x1 + 0.01) continue; c.lineTo(x, i % 2 ? -h / 2 : -h * 0.05); }
    c.lineTo(x1, -h * 0.05); c.lineTo(x1, h / 2); c.closePath();
    c.globalAlpha = alpha; c.fillStyle = color; c.fill();
    c.globalAlpha = alpha * 0.22; c.strokeStyle = '#fff'; c.lineWidth = 1;
    for (let i = 1; i < 6; i++) { const x = x0 + (x1 - x0) * i / 6; c.beginPath(); c.moveTo(x, h / 2); c.lineTo(x + (i % 2 ? 4 : -5), -h * 0.2); c.stroke(); }
    c.globalAlpha = alpha * 0.25; c.fillStyle = '#000'; c.fillRect(x0, h * 0.32, x1 - x0, h * 0.18); c.globalAlpha = 1;
  }
  function head(c, eyes) {
    c.fillStyle = '#20283f'; c.beginPath(); c.ellipse(HX, HY + 150, 118, 92, 0, 0, 7); c.fill();
    c.beginPath(); c.arc(HX, HY, HR, 0, 7); c.fill();
    c.fillStyle = '#2a3452'; c.beginPath(); c.arc(HX - 16, HY - 18, HR * 0.62, 0, 7); c.fill();
    if (eyes) { const eh = blink > 0 ? 1 : 7; c.fillStyle = '#f4e6c8';
      c.beginPath(); c.ellipse(HX - 21, HY + 4, 6, eh, 0, 0, 7); c.fill(); c.beginPath(); c.ellipse(HX + 21, HY + 4, 6, eh, 0, 0, 7); c.fill(); }
  }
  function draw() {
    const c = ctx; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    // gilt mirror
    c.save(); c.beginPath(); c.ellipse(W / 2, H / 2 + 4, 138, 158, 0, 0, 7); c.clip();
    const g = c.createRadialGradient(W / 2 - 40, 90, 20, W / 2, H / 2, 200); g.addColorStop(0, '#5a6a8e'); g.addColorStop(1, '#161c30'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    let cy = 70, sc = 1, rot = 0, cx = HX, front = true, eyes = true, alpha = 0.94;
    if (mode < 0) { cy = 64 + Math.sin(t * 2.2) * 5; rot = Math.sin(t * 1.6) * 0.05; }
    if (mode === 0) { // too small: perches, wobbles, pings off
      sc = 0.42; const d = bounce(t / 0.7); cy = 60 + (HY - HR - 8 - 60) * d; rot = t > 0.7 ? Math.sin((t - 0.7) * 16) * 0.22 * Math.max(0, 1 - (t - 0.7)) : 0;
      if (t > 1.5) { const k = t - 1.5; cx = HX + k * 330; cy = HY - HR - 8 - k * 420 + k * k * 600; rot = k * 9; if (!said) { said = true; Snd.boing(); } }
    }
    if (mode === 1) { // too big: drops straight past the face
      sc = 1.7; const d = ease(t / 0.75); cy = 40 + (HY + 92 - 40) * d; if (d > 0.999 && !said) { said = true; Snd.flump(); }
      rot = d >= 1 ? Math.sin((t - 0.75) * 9) * 0.05 * Math.max(0, 1.6 - t) : 0; eyes = true;
    }
    if (mode === 2) { // right size: stretches, strains, splits
      const d = ease(t / 0.55); cy = 60 + (HY - HR * 0.72 - 60) * d; sc = 1.02 + (t > 0.55 ? Math.min(0.2, (t - 0.55) * 0.25) : 0);
      if (t > 0.55 && t < 1.3) cx = HX + Math.sin(t * 70) * 1.6;
      if (t >= 1.3 && !said) { said = true; Snd.rip(); }
    }
    head(c, eyes);
    if (mode === 2 && t >= 1.3) { const k = t - 1.3, w = 150 * sc, hh = 58;
      [[-1, 0, 0.5], [1, 0.5, 1]].forEach(([s, a0, a1]) => { c.save(); c.translate(HX + s * w * 0.5, cy); c.rotate(s * Math.min(1.9, k * 5)); c.translate(-s * w * 0.5, k * k * 260); crown(c, w, hh, a0, a1, Math.max(0, alpha - k * 0.5)); c.restore(); });
    } else if (!(mode === 0 && t > 2.4)) {
      c.save(); c.translate(cx, cy); c.rotate(rot); crown(c, 150 * sc, 58 * (mode === 1 ? 0.8 : 1), 0, 1, alpha); c.restore();
      if (mode === 1 && t > 0.3) { c.fillStyle = '#f4e6c8'; const eh = blink > 0 ? 1 : 7; c.globalAlpha = 0.9; c.beginPath(); c.ellipse(HX - 21, HY + 4, 6, eh, 0, 0, 7); c.fill(); c.beginPath(); c.ellipse(HX + 21, HY + 4, 6, eh, 0, 0, 7); c.fill(); c.globalAlpha = 1; }
    }
    c.restore();
    c.lineWidth = 9; const fg = c.createLinearGradient(40, 0, 280, H); fg.addColorStop(0, '#f3d98a'); fg.addColorStop(0.5, '#a97b28'); fg.addColorStop(1, '#e7bd62');
    c.strokeStyle = fg; c.beginPath(); c.ellipse(W / 2, H / 2 + 4, 138, 158, 0, 0, 7); c.stroke();
  }
  function step(dt) {
    t += dt; blink -= dt; if (blink < -2.6) blink = 0.13;
    if (mode >= 0 && t > 2.9 && !this_done) { this_done = true; onBeat('done', mode); }
    draw();
  }
  let this_done = true;
  function frame(now) { if (!alive) return; raf = requestAnimationFrame(frame); const dt = Math.min(0.034, (now - last) / 1000 || 0.016); last = now; step(dt); }
  fit(); last = performance.now(); raf = requestAnimationFrame(frame);
  return {
    tryOn() { if (!this_done) return; mode = tries % 3; tries++; t = 0; said = false; this_done = false; Snd.paper(); onBeat('start', mode); },
    step, get busy() { return !this_done; }, get tries() { return tries; },
    stop() { alive = false; cancelAnimationFrame(raf); },
  };
}

