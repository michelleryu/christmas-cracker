// ---------- app: flow, UI, composer, link ----------
const HOME = /^https?:$/.test(location.protocol) && !['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
  ? location.origin + location.pathname : '';
const $ = (id) => document.getElementById(id);
const App = {
  mode: 'box', spec: null, code: '', gl: false, stage: null, modal: null, composing: false,
  opened: [false, false, false], manual: false, partyDone: false, greeted: false, gift: null
};
// Snapshot the unopened page once. Outgoing files contain only the newly wrapped gift.
const giftData = $('giftData');
const originalGift = giftData.content.textContent.trim();
giftData.innerHTML = '';
const blankPage = '<!DOCTYPE html>\n' + document.documentElement.outerHTML;
function packPage(code) {
  if (!/^c-[0-9A-Za-z_-]+$/.test(code)) throw Error('Invalid gift');
  const empty = giftData.outerHTML;
  if (!blankPage.includes(empty)) throw Error('Missing gift template');
  return blankPage.replace(empty, empty.replace('</template>', code + '</template>'));
}
const canvas = $('gl');
const touchy = window.matchMedia && window.matchMedia('(pointer:coarse)').matches;

function toast(msg, ms) { const t = $('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), ms || 2600); }
function setTag() {
  const s = App.spec, named = App.mode === 'sent' && s.to;
  $('tagSmall').textContent = named ? (s.golden ? 'GOLDEN CRACKER FOR' : 'A CRACKER FOR') : 'MERRY CHRISTMAS';
  $('tagTo').textContent = named ? niceText(s.to) : s.golden ? '黄金拉炮' : '圣诞拉炮';
  $('tagFrom').textContent = named ? (s.from ? 'from ' + niceText(s.from) : '') :
    s.golden ? '每隔五份，都有一次黄金惊喜。' : '把快乐拉响吧。';
  const w = WRAPS.find(w => w.id === (s.golden ? 'gold' : s.wrap)) || WRAPS[0];
  for (const k of ['base', 'deep', 'accent']) $('flatPull').style.setProperty('--' + k, w[k]);
}
let hintState = 'ready', pullT = 0, swapping = false, lit = false, crownTried = false;
let verdictTok = 0, transition = 0, activePrize = -1;
function setAfter(show) {
  $('after').classList.toggle('on', show);
  $('after').setAttribute('aria-hidden', String(!show));
  $('readNote').hidden = !App.gift;
  $('sendBtn').textContent = App.gift?.from ? '回赠一份' : '写一份贺卡';
  $('againBtn').disabled = !show;
}
function dismissVerdict() {
  verdictTok++;
  $('verdictA').classList.remove('on');
  $('verdictB').classList.remove('on');
  $('verdictA').textContent = $('verdictB').textContent = '';
}
function resetUi() {
  App.opened = [false, false, false];
  activePrize = -1;
  for (let i = 0; i < 3; i++) $('prize' + i).classList.remove('on', 'done');
  dismissVerdict();
  setAfter(false);
  $('bang').classList.remove('go');
  document.body.classList.remove('banged');
  $('hint').classList.remove('off');
  $('hint').innerHTML = App.gl
    ? '<b>抓住一端往外拉。</b> ' + (touchy ? '两个人可以各拉一端。' : '也可按住空格键。')
    : '<b>轻点拉炮，拆开三件礼物。</b>';
  hintState = 'ready'; pullT = 0; crownTried = false;
  $('prize0').querySelector('span').textContent = '纸皇冠';
  if (!lit && App.gl) {
    hintState = 'dark';
    $('hint').innerHTML = '<b>' + (touchy ? '轻点屏幕' : '点击页面') + '，点亮烛光。</b>';
  }
}
// the first tap strikes a match: candles catch one by one, and the music box starts
function wake(instant) {
  if (lit) return; lit = true;
  if (App.gl) Scene.light(!!instant); if (!instant) Snd.strike(); setTimeout(() => Snd.musicStart(), instant ? 0 : 1700);
  if (hintState === 'dark') resetUi();
}
window.addEventListener('pointerdown', () => { if (!lit) { Snd.unlock(); wake(); } }, true);
// candles dip, a new cracker is on the table when they come back up
async function freshCracker(spec, quick = false) {
  const turn = ++transition;
  swapping = true;
  cancelInput();
  activePrize = -1;
  closeModal(); closeStage(); setAfter(false);
  $('partyCard').classList.remove('on');
  // If WebGL is lost during the fade the paper card should already have this gift.
  App.spec = spec;
  if (App.gl && !quick) {
    Scene.snuff(); Snd.puff();
    await new Promise(resolve => setTimeout(resolve, Scene.reduced ? 80 : 560));
    if (turn !== transition) return;
  }
  if (App.gl) {
    Scene.setSpec(spec);
    if (!quick) { Scene.light(false); Snd.strike(); }
  }
  resetUi(); setTag(); swapping = false;
  (App.gl ? canvas : $('flatPull')).focus({ preventScroll: true });
}

// Only two contacts that both started on empty table space control the camera.
const pointers = new Map();
let pinchDist = 0;
const isDrag = kind => ['end', 'piece', 'bottle', 'sling'].includes(kind);
function distance() {
  const [a, b] = pointers.values();
  return Math.hypot(a.x - b.x, a.y - b.y);
}
function finishPointer(id, cancel, x, y) {
  const p = pointers.get(id);
  if (!p) return;
  pointers.delete(id);
  pinchDist = 0;
  if (p.kind === 'toy') Scene.toyPointer(cancel ? 'cancel' : 'up', x ?? p.x, y ?? p.y);
  else if (isDrag(p.kind)) Scene.pointerUp(id, cancel);
  if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
  canvas.classList.toggle('grabbing', [...pointers.values()].some(q => isDrag(q.kind)));
}
function cancelInput() {
  for (const id of [...pointers.keys()]) finishPointer(id, true);
  if (!App.gl) return;
  if (App.stage === 'toy') Scene.toyKey('', false);
  else Scene.keyPull(false);
}
function doCycleView() { const nm = Scene.cycleView(); toast('视角：' + nm, 1500); }
$('musicBtn').addEventListener('click', () => { Snd.unlock(); const nm = Snd.cycleTune(); toast('♪ ' + nm, 1800); });
$('snowBtn').addEventListener('click', () => { const on = Scene.toggleSnow(); $('snowBtn').setAttribute('aria-pressed', on ? 'true' : 'false'); toast(on ? '下雪啦～' : '飘雪已暂停', 1400); });
Scene.on.poke = (msg) => toast(msg, 1900);
Scene.on.egg = (n, total, done) => {
  const b = $('eggBadge'); b.textContent = done ? '👑 晚宴主理人 ' + n + '/' + total : '✨ 彩蛋 ' + n + '/' + total;
  if (done) { App.partyDone = true; b.classList.add('done'); $('snowBtn').setAttribute('aria-pressed', 'true'); $('partyCard').classList.add('on'); }
};
Scene.on.wish = (entering, fortune) => {
  const wc = $('wishCard');
  if (entering) { wc.classList.add('on'); }
  else { wc.classList.remove('on'); $('snowBtn').setAttribute('aria-pressed', 'true'); toast('🎵 解锁《平安夜》 · 愿望签：' + fortune, 5200); }
};
Scene.on.golden = () => {
  cancelInput(); activePrize = -1; closeStage();
  App.spec = Scene.spec;
  resetUi(); setTag();
  toast('黄金拉炮已上桌，再拉一次吧！', 3000);
};
Scene.on.coin = (n) => {
  const cb = $('coinBadge');
  cb.textContent = '🪙 金币 ' + n;
  cb.classList.remove('pop'); void cb.offsetWidth; cb.classList.add('pop');
};
$('eggBadge').addEventListener('click', () => {
  if (App.partyDone) $('partyCard').classList.add('on');
  else toast(Scene.pulls ? Scene.eggSummary() : '拉响第一份礼物后，试着点灭三支蜡烛。', 3800);
});
$('coinBadge').addEventListener('click', () => {
  const n = Scene.coinCount || 0;
  toast(n > 0 ? '🪙 ' + (App.gift?.to ? niceText(App.gift.to) + '的' : '') + '圣诞纪念金币 · ' + n + ' 枚' : '🪙 吃完一整份甜点，有机会找到幸运金币。', 3000);
});
$('wcLight').addEventListener('click', () => Scene.triggerWishGranted());
$('partyFire').addEventListener('click', () => { Scene.partyBurst(); toast('🎆 全桌烟花狂欢！', 1800); });
$('partyClose').addEventListener('click', () => $('partyCard').classList.remove('on'));
$('againBtn').addEventListener('click', () => {
  if (swapping || !App.opened.some(Boolean) || App.modal || App.stage) return;
  Snd.unlock();
  App.mode = 'box'; App.code = '';
  freshCracker(nextBox());
});
$('orientBtn').addEventListener('click', () => {
  if (App.stage === 'crown') closeStage();
  const nm = Scene.toggleLayoutMode();
  // The joke follows the lens. Keep the current fold and don't cover it with a toast.
  if (App.stage !== 'joke') toast('已切换：' + nm, 1800);
});
$('camBtn').addEventListener('click', doCycleView);
$('thCam').addEventListener('click', doCycleView);
canvas.addEventListener('pointerdown', e => {
  if (!App.gl || App.composing || App.modal || swapping || hintState === 'dark' || pointers.size >= 2) return;
  const { pointerId: id, clientX: x, clientY: y } = e;
  const [first] = pointers.values();
  let kind;
  if (App.stage === 'toy') {
    if (first || $('toyCard').classList.contains('on')) return;
    kind = 'toy';
  } else if (App.stage) return;
  else if (e.button === 2 || e.button === 1) {
    if (first) return;
    kind = 'orbit';
  } else {
    if (first && first.kind !== 'end' && first.kind !== 'empty') return;
    if (first?.kind === 'end' && Scene.hitEnd(x, y) < 0) return;
    kind = Scene.pointerDown(id, x, y);
    if (kind === 'prize' || kind === 'prop' || kind === 'barrel') return;
    if (!kind && e.pointerType !== 'touch') return;
    kind ||= 'empty';
  }
  Snd.unlock(); e.preventDefault();
  canvas.focus({ preventScroll: true });
  pointers.set(id, { x, y, kind });
  try { canvas.setPointerCapture(id); } catch {}
  if (kind === 'toy') Scene.toyPointer('down', x, y);
  if (isDrag(kind)) canvas.classList.add('grabbing');
  if (kind === 'empty' && first?.kind === 'empty') pinchDist = distance();
});
canvas.addEventListener('pointermove', e => {
  if (!App.gl || App.modal || App.composing || swapping) return;
  const { pointerId: id, clientX: x, clientY: y } = e;
  const p = pointers.get(id);
  if (!p) {
    if (e.pointerType === 'mouse' && !e.buttons) {
      if (App.stage === 'toy') Scene.toyPointer('move', x, y);
      else canvas.classList.toggle('grab', !App.stage && Scene.hoverEnd(x, y));
    }
    return;
  }
  const dx = x - p.x, dy = y - p.y;
  p.x = x; p.y = y;
  if (p.kind === 'empty' || p.kind === 'orbit') {
    if (pointers.size === 1) Scene.orbitBy(dx, dy);
    else if ([...pointers.values()].every(q => q.kind === 'empty')) {
      const d = distance();
      if (pinchDist > 8 && d > 8) Scene.wheelZoom((pinchDist - d) * 1.4, true);
      pinchDist = d;
    }
  } else if (p.kind === 'toy') Scene.toyPointer('move', x, y);
  else Scene.pointerMove(id, x, y);
});
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  canvas.addEventListener(type, e => finishPointer(e.pointerId, type !== 'pointerup', e.clientX, e.clientY));
}
canvas.addEventListener('wheel', e => {
  if (!App.gl || App.modal || App.composing || swapping || hintState === 'dark' || pointers.size) return;
  e.preventDefault(); Scene.wheelZoom(e.deltaY, e.ctrlKey);
}, { passive: false });
canvas.addEventListener('contextmenu', e => e.preventDefault());
window.addEventListener('blur', cancelInput);
canvas.addEventListener('blur', cancelInput);
function handleKey(e) {
  const down = e.type === 'keydown';
  if (e.isComposing || e.metaKey || e.altKey || e.ctrlKey) return;
  if (down && e.key === 'Escape') {
    if (App.modal) closeModal();
    else if (App.stage) closeStage();
    else if (App.composing) closeComposer();
    else $('partyCard').classList.remove('on');
    return;
  }
  if (!App.gl || App.modal || App.composing || swapping || e.defaultPrevented) return;
  if (e.target.closest?.('button, input, textarea, summary, a')) return;
  if (!lit && down) { Snd.unlock(); wake(); }
  if (hintState === 'dark') return;
  if (down && e.key.toLowerCase() === 'v') { e.preventDefault(); doCycleView(); return; }
  if (down && e.key.toLowerCase() === 'r') { e.preventDefault(); Scene.resetZoom(); toast('已恢复默认视角', 1300); return; }
  if (App.stage === 'toy') {
    if (Scene.toyKey(e.key, down, e.repeat)) e.preventDefault();
  } else if (!App.stage && (e.key === ' ' || e.key === 'Enter')) {
    e.preventDefault();
    if (down && !e.repeat) Snd.unlock();
    Scene.keyPull(down);
  }
}
window.addEventListener('keydown', handleKey);
window.addEventListener('keyup', handleKey);

Scene.on.grab = (side, two) => { hintState = 'pulling'; pullT = 0; };
Scene.on.bang = (info) => {
  document.body.classList.add('banged'); hintState = 'bang'; Snd.musicDuck(3); $('hint').classList.add('off'); $('hintTop').classList.add('off');
  if (!Scene.reduced && !Scene.hasPost) { const f = $('flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); }
  let a = '', bt = ''; const vi = (Scene.pulls - 1) % 3;
  if (info.two) {
    if (Scene.portrait) { const topWins = info.winner === 1; a = topWins ? '你拿到短的那半。' : '你拿到大的那半，赢了！'; bt = topWins ? '你拿到大的那半，赢了！' : '你拿到短的那半。'; }
    else a = (info.winner === 0 ? '左边' : '右边') + '拿到大的那半，赢了！';
  } else a = info.winner === -3 ? ['你拿到大的那半，赢了！', '大奖那一半归你。', '运气不错，拉赢了！'][vi] : ['这回是短的那半，不过奖品还是归你。', '虽然拉输了，礼物照样归你。', '这次手气差了一点点。'][vi];
  const tok = ++verdictTok;
  setTimeout(() => { if (tok !== verdictTok) return; $('verdictA').textContent = a; $('verdictA').classList.add('on'); $('verdictB').textContent = bt; if (bt) $('verdictB').classList.add('on'); }, 2100);
  setTimeout(() => { if (tok !== verdictTok) return; $('verdictA').classList.remove('on'); $('verdictB').classList.remove('on'); }, 6200);
};
Scene.on.prizes = () => {
  for (let i = 0; i < 3; i++) $('prize' + i).classList.add('on');
  hintState = 'prizes';
  if (!App.gl || document.activeElement === canvas) $('prize0').focus({ preventScroll: true });
  $('hint').classList.add('off');
};

// ----- prizes -----
const scr = { x: 0, y: 0 };
function limitFocus() {
  const current = App.modal || (App.composing ? 'composer' : '');
  for (const el of document.body.children) {
    if (!['STYLE', 'SCRIPT', 'TEMPLATE'].includes(el.tagName))
      el.inert = !!current && el.id !== current && el.id !== 'toast';
  }
}
function openModal(id) {
  App.modal = id; $(id).classList.add('on');
  limitFocus();
  $(id).querySelector('.btn:not([hidden]), canvas[tabindex], button')?.focus({ preventScroll: true });
}
function closeModal() {
  if (!App.modal) return;
  const id = App.modal;
  $(id).classList.remove('on');
  if (id === 'veilJoke') { jokeTurn++; hush(); }
  if (id === 'veilToy' && toy) { toy.stop(); toy = null; }
  if (id === 'veilCrown' && crownGag) { crownGag.stop(); crownGag = null; }
  App.modal = null; limitFocus();
  if (App.composing) $('pvTry').focus({ preventScroll: true });
  else if (id === 'veilNote') {
    restoreFocus();
    if (App.gl && !App.wishHint && !App.partyDone) {
      App.wishHint = true;
      toast(Scene.eggSummary?.() || '试试点灭三支蜡烛。', 3800);
    }
  }
  else returnToTable();
}
document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', closeModal));
document.querySelectorAll('.veil').forEach(v => v.addEventListener('pointerdown', e => { if (e.target === v) closeModal(); }));

let returnTarget = null;
function restoreFocus() {
  if (!swapping && returnTarget?.isConnected) returnTarget.focus({ preventScroll: true });
  returnTarget = null;
}
const genericNote = '愿你每一次拆开礼物，都有一个想和你分享快乐的人在身边。圣诞快乐！';
function readNote() {
  const s = App.gift;
  if (!s) return;
  $('noteTo').textContent = s.to ? '致 ' + niceText(s.to) : '亲爱的朋友';
  $('noteText').textContent = niceText(s.note || s.crown.line || genericNote);
  $('noteFrom').textContent = s.from ? '—— ' + niceText(s.from) : '';
  openModal('veilNote');
  Snd.paper();
}
$('readNote').addEventListener('click', () => { returnTarget = $('readNote'); readNote(); });
function returnToTable() {
  if (activePrize < 0 || swapping || App.composing) return;
  returnTarget = $('prize' + activePrize); activePrize = -1;
  setAfter(true);
  if (!App.greeted && App.gift) { App.greeted = true; readNote(); }
  else restoreFocus();
}
function choosePrize(i) {
  if (hintState !== 'prizes' || swapping || App.modal || App.stage || App.composing) return;
  cancelInput(); dismissVerdict(); Snd.unlock();
  activePrize = i; App.opened[i] = true;
  $('prize' + i).classList.add('done');
  if (App.gl) Scene.openPrize(i);
  [openCrown, openJoke, openToy][i]();
}
Scene.on.prize = choosePrize;
for (let i = 0; i < 3; i++) $('prize' + i).addEventListener('click', () => choosePrize(i));

let crownGag = null, toy = null;
const CROWN_SAYS = [
  ['太小了，直接弹飞。', '还是太小。', '它真的没有变大。'],
  ['太大了，直接套脖子上了。', '还是太大。', '依然是条纸项链。'],
  ['本来刚好，然后裂开了。', '从接缝胶水处撕开了。', '又撕开啦。'],
];
// ----- the table takes over: crown gag and toy are played in the scene when there is one -----
function closeStage() {
  if (!App.stage) return;
  cancelInput();
  if (App.stage === 'toy') Scene.toyStop();
  else if (App.stage === 'joke') { Scene.jokeStop(); jokeTurn++; hush(); Snd.paper(); }
  else Scene.crownStop();
  App.stage = null; document.body.classList.remove('staging', 'toying'); $('bar').classList.remove('on', 'joke'); $('barAlt').hidden = true; $('barGo').hidden = false; $('toyHud').classList.remove('on'); $('toyCard').classList.remove('on');
  returnToTable();
}
function openCrown(spec) {
  if (App.gl && !spec && !App.composing) {
    Snd.pop(); App.stage = 'crown'; document.body.classList.add('staging'); $('bar').classList.remove('joke'); $('bar').classList.add('on'); $('barAlt').hidden = true; Scene.crownStart();
    const burnt = Scene.crownBurnt;
    $('barSay').textContent = (burnt ? '皇冠烧掉了，祝福还在。' : '') + niceText(App.spec.crown.line);
    $('barGo').hidden = burnt; $('barGo').disabled = false; $('barGo').textContent = crownTried ? '换个大点的试试' : '戴上试试'; ($('barGo').hidden ? $('barX') : $('barGo')).focus({ preventScroll: true }); return;
  }
  spec = spec || App.spec; Snd.pop(); openModal('veilCrown'); $('crownSay').textContent = niceText(spec.crown.line); $('crownBtn').textContent = '戴上试试'; $('crownBtn').disabled = false;
  crownGag = createCrown($('crownCv'), CROWN_COLORS[spec.crown.c], (ev, mode) => {
    if (ev === 'start') { $('crownSay').textContent = '\u2026'; $('crownBtn').disabled = true; }
    else { const n = Math.floor((crownGag.tries - 1) / 3); $('crownSay').textContent = CROWN_SAYS[mode][n % 3]; $('crownBtn').disabled = false; $('crownBtn').textContent = '再试一次'; }
  });
}
$('barGo').addEventListener('click', () => { Snd.unlock(); if (App.stage === 'joke') { jokeTurn++; hush(); tellOnTable(); Snd.trombone(); setTimeout(() => Snd.stamp(), 860); return; } if (Scene.crownTry()) { $('barGo').disabled = true; $('barSay').textContent = '\u2026'; } });
$('barX').addEventListener('click', closeStage);
Scene.on.crown = (ev, kind) => {
  crownTried = true;
  if (ev !== 'done') $('prize0').querySelector('span').textContent = '纸皇冠（已烧）';
  if (App.stage !== 'crown') return;
  $('barGo').disabled = false;
  if (ev === 'done') { $('barSay').textContent = '给抱子甘蓝戴都嫌大。'; $('barGo').textContent = '换个大点的试试'; }
  else { $('barSay').textContent = kind === 'pud' ? '布丁戴着太小，火苗倒是很喜欢。' : '给蜡烛戴太大了，直接点着了。'; $('barGo').hidden = true; $('barX').focus({ preventScroll: true }); }
};
$('crownBtn').addEventListener('click', () => { Snd.unlock(); crownGag && crownGag.tryOn(); });
function writePaperLine(el, text, recipient) {
  const name = niceText(recipient).trim(), line = niceText(text);
  el.textContent = '';
  for (const [i, part] of (name ? line.split(name) : [line]).entries()) {
    if (i) {
      const span = document.createElement('span');
      span.textContent = name;
      el.append(span);
    }
    el.append(part);
  }
}
function openJoke(spec) {
  // on the table: the slip comes up to the lens and unrolls. the words are on the paper; the bar only holds the buttons
  if (App.gl && !spec && !App.composing) {
    const j = App.spec.joke; Snd.paper(); App.stage = 'joke'; document.body.classList.add('staging'); $('bar').classList.add('on', 'joke'); jokeNow = App.spec; jokeTurn++; jokeTold = false;
    Scene.jokeStart(niceText(j.q), niceText(j.a)); $('barSay').textContent = niceText(j.q);
    $('barGo').hidden = false; $('barGo').disabled = false; $('barGo').textContent = '揭晓谜底';
    $('barAlt').hidden = !(App.tts || (window.speechSynthesis && window.SpeechSynthesisUtterance)); $('barAlt').disabled = false; $('barAlt').textContent = '读给我听';
    $('barGo').focus({ preventScroll: true }); return;
  }
  spec = spec || App.spec; Snd.paper(); openModal('veilJoke'); $('slip').classList.remove('told'); jokeNow = spec; jokeTurn++;
  writePaperLine($('jokeQ'), spec.joke.q, spec.to);
  writePaperLine($('jokeA'), spec.joke.a, spec.to);
  $('jokeBtn').hidden = false; $('jokeSub').textContent = '大声读出来更有味道。';
  $('jokeRead').hidden = !(App.tts || (window.speechSynthesis && window.SpeechSynthesisUtterance));
  $('jokeRead').textContent = '读给我听'; $('jokeRead').disabled = false;
}
let jokeNow = null, jokeTurn = 0, jokeTold = false;
const hush = () => { try { window.speechSynthesis && window.speechSynthesis.cancel(); App.tts && App.tts.stop(); } catch (e) {} };
function tellOnTable() { jokeTold = true; Scene.jokeReveal(); $('barGo').hidden = true; $('barSay').textContent = niceText(jokeNow.joke.a); }
$('barAlt').addEventListener('click', async () => {
  Snd.unlock(); const turn = ++jokeTurn, j = jokeNow.joke; $('barAlt').disabled = true;
  if (!jokeTold) { await say(plainText(j.q)); if (turn !== jokeTurn) return; await pause(650); if (turn !== jokeTurn) return; tellOnTable(); await pause(450); if (turn !== jokeTurn) return; }
  await say(plainText(j.a)); if (turn !== jokeTurn) return; Snd.trombone(); setTimeout(() => Snd.stamp(), 860); $('barAlt').disabled = false; $('barAlt').textContent = '再读一遍';
});
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
// Claude's voice where the viewer has it, the browser's own otherwise
async function say(text) {
  if (Snd.muted) return; Snd.musicDuck(7);
  if (App.tts) { try { await App.tts.speak(text, { rate: 0.95 }); return; } catch (e) { if (e && (e.code === 'not_granted' || e.code === 'capability_removed')) App.tts = null; else return; } }
  await new Promise((res) => { try { const ss = window.speechSynthesis; if (!ss || !window.SpeechSynthesisUtterance) return res(); const u = new SpeechSynthesisUtterance(text); u.lang = 'zh-CN'; u.rate = 0.98; u.onend = res; u.onerror = res; ss.cancel(); ss.speak(u); setTimeout(res, 1800 + text.length * 95); } catch (e) { res(); } });
}
function tellAnswer() { $('slip').classList.add('told'); $('jokeBtn').hidden = true; $('jokeSub').textContent = ''; }
$('jokeBtn').addEventListener('click', () => { Snd.unlock(); jokeTurn++; try { window.speechSynthesis && window.speechSynthesis.cancel(); App.tts && App.tts.stop(); } catch (e) {} tellAnswer(); $('jokeRead').hidden = true; Snd.trombone(); setTimeout(() => Snd.stamp(), 860); });
$('jokeRead').addEventListener('click', async () => {
  Snd.unlock(); const turn = ++jokeTurn, j = jokeNow.joke, told = $('slip').classList.contains('told'); $('jokeRead').disabled = true;
  if (!told) { await say(plainText(j.q)); if (turn !== jokeTurn) return; await pause(650); if (turn !== jokeTurn) return; tellAnswer(); }
  await say(plainText(j.a)); if (turn !== jokeTurn) return; Snd.trombone(); setTimeout(() => Snd.stamp(), 860); $('jokeRead').disabled = false; $('jokeRead').textContent = '再读一遍';
});
let playing = null;
function openToy(spec) {
  Snd.pop();
  const inScene = App.gl && !spec && !App.composing;
  if (inScene) {
    App.stage = 'toy'; document.body.classList.add('staging', 'toying');
    $('toyHud').classList.add('on');
  } else {
    $('toyNext').hidden = App.composing;
    openModal('veilToy');
  }
  startGame((spec || App.spec).toy);
}
function startGame(t) {
  const gl = App.stage === 'toy';
  playing = t;
  $(gl ? 'thTitle' : 'toyH').textContent = niceText(t.title);
  const blurb = $(gl ? 'thBlurb' : 'toyBlurb');
  blurb.textContent = toyGuide(t, touchy);
  blurb.title = niceText(t.blurb);
  $(gl ? 'toyCard' : 'toyEnd').classList.remove('on');
  if (gl) {
    hudWas.fill('\u0000');
    Scene.toyStart(t);
  } else {
    toy?.stop();
    toy = createToy($('toyCv'), t, endGame);
  }
  (gl ? canvas : $('toyCv')).focus({ preventScroll: true });
}
function endGame(won, detail) {
  const gl = App.stage === 'toy', id = gl ? 'tc' : 'toyEnd';
  $(id + 'H').textContent = won ? '你赢了！' : '差一点';
  $(id + 'P').textContent = niceText(won ? playing.win : playing.lose);
  $(id + 'S').textContent = detail;
  $(gl ? 'toyCard' : 'toyEnd').classList.add('on');
  won ? Snd.win() : Snd.lose();
  $(gl ? 'tcAgain' : 'toyAgain').focus({ preventScroll: true });
}
Scene.on.toy = (ev, won, detail) => { if (ev === 'end' && App.stage === 'toy') endGame(won, detail); };
function nextGame() {
  cancelInput();
  const idx = BOX_TOYS.findIndex(t => t.kind === playing.kind);
  const next = BOX_TOYS[(idx + 1) % BOX_TOYS.length];
  startGame(next.kind === App.spec.toy.kind ? App.spec.toy : next);
}
$('thNext').addEventListener('click', nextGame);
$('tcNext').addEventListener('click', nextGame);
$('toyNext').addEventListener('click', nextGame);
$('tcAgain').addEventListener('click', () => {
  $('toyCard').classList.remove('on'); Scene.toyRestart(); canvas.focus({ preventScroll: true });
});
$('tcX').addEventListener('click', closeStage); $('thX').addEventListener('click', closeStage);
$('toyAgain').addEventListener('click', () => {
  $('toyEnd').classList.remove('on'); toy?.restart(); $('toyCv').focus({ preventScroll: true });
});

function nextBox() { const s = boxSpec(); App.boxN = (App.boxN || 0) + 1; if (App.boxN % 5 === 4) { s.golden = true; s.wrap = 'gold'; } return s; }


$('soundBtn').addEventListener('click', () => { Snd.unlock(); const m = !Snd.muted; Snd.setMuted(m); $('soundBtn').setAttribute('aria-pressed', String(!m)); $('soundBtn').setAttribute('aria-label', m ? '声效已静音' : '声效已开启'); $('soundWaves').style.display = m ? 'none' : ''; });

// ----- composer -----
const draft = { wrap: 'claret', spec: null, code: '', via: '', ctl: null, turn: 0 };
function buildWraps() {
  const box = $('wraps');
  WRAPS.forEach((w) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'wrap'; b.setAttribute('role', 'radio'); b.dataset.id = w.id;
    const i = document.createElement('i'); i.style.setProperty('--b', w.base); i.style.setProperty('--a', w.id === 'kraft' ? w.accent : w.accent); i.style.setProperty('--sh', w.metal ? '.5' : '.12');
    const s = document.createElement('span'); s.textContent = w.name; b.append(i, s);
    b.addEventListener('click', () => { Snd.unlock(); Snd.crinkle(0.6, 0); pickWrap(w.id); });
    box.append(b);
  });
}
function pickWrap(id) {
  draft.wrap = id; const w = WRAPS.find(x => x.id === id);
  document.querySelectorAll('.wrap').forEach(b => b.setAttribute('aria-checked', String(b.dataset.id === id)));
  $('wrapNote').textContent = w.note;
}
function showStep(id) {
  for (const s of ['stepForm', 'stepWork', 'stepPreview', 'stepSealed']) $(s).hidden = s !== id;
  $(id).scrollTop = 0;
}
function openComposer(e) {
  if (swapping || App.stage || App.modal || App.composing) return;
  cancelInput(); Snd.unlock(); if (!lit) wake(true);
  App.composing = true; document.body.classList.add('composing'); $('composer').classList.add('on');
  returnTarget = e.currentTarget;
  const recipient = App.gift;
  if (recipient?.from && !$('fTo').value) {
    $('fTo').value = recipient.from;
    if (!$('fFrom').value) $('fFrom').value = recipient.to;
  }
  showStep('stepForm'); $('formErr').textContent = ''; draft.spec = null;
  limitFocus(); pickWrap(draft.wrap);
  $('fTo').focus({ preventScroll: true });
}
function closeComposer() {
  draft.turn++; draft.ctl?.abort();
  App.composing = false; document.body.classList.remove('composing'); $('composer').classList.remove('on');
  limitFocus(); restoreFocus();
}
$('sendBtn').addEventListener('click', openComposer);
$('mailBtn').addEventListener('click', openComposer);
$('composerX').addEventListener('click', closeComposer);

function promptFor(to, about, from, avoid) {
  return [
    '你正在为一位特定朋友装填一份英式圣诞拉炮（Christmas Cracker），请用自然地道的简体中文写出里面的三样东西：冷笑话、纸皇冠吐槽语、迷你小游戏配置。',
    '收件人：' + to,
    '发件人对TA的描述："""' + (about || '没有特别描述，保持温暖有趣的圣诞氛围即可') + '"""',
    from ? '发件人：' + from : '',
    '',
    'JOKE（冷笑话）：一问一答形式，结合对方的爱好、习惯或职业写一个让人忍不住叹气的冷笑话或谐音梗。要善意温暖，不要调侃外貌、年龄、体重、健康、金钱或感情。问题控制在 35 字以内，答案控制在 25 字以内。',
    avoid ? '不要重复这个笑话，请换一个：' + avoid : '',
    'CROWN（纸皇冠）：圣诞拉炮里的纸皇冠永远不合头。"line" 是一句 18 字以内的冷幽默吐槽。"color" 取 0 到 6（红、绿、黄、蓝、粉、紫、橙）。',
    'TOY（小游戏）：选一个最契合对方兴趣的玩法引擎并用 Emoji 主题化：',
    '- "putt": 往后拖动松手，把 "hero" 绕过 "bads" 弹进 "goal"。',
    '- "catch": 左右滑动 "hero" 接住掉落的 "goods"，躲开 "bads"。',
    '- "whack": 九宫格冒头，点掉 "bads"，别点 "goods"，"hero" 是锤子。',
    '- "stack": 点击放下带有 "goods" 的方块，叠满十层赢。',
    '- "dash": "hero" 奔跑，点击跳过 "bads" 并收集 "goods"。',
    '- "pairs": 翻牌配对，"goods" 给恰好 6 个不同的 Emoji。',
    '"title" 12 字以内，"blurb" 24 字以内（用游戏情境说明玩法），"win" 和 "lose" 各 18 字以内。"tint" 选：green, snow, wood, sea, night 或 pink。',
    '每个 Emoji 字段必须是单个通用 Emoji，不要放文字。额外支持 ":sprout:"（抱子甘蓝）和 ":pud:"（圣诞布丁）。文字字段不要出现 Emoji。',
    '',
    '只回复以下 JSON，不要其他内容：',
    '{"joke":{"q":"","a":""},"crown":{"color":0,"line":""},"toy":{"kind":"","title":"","blurb":"","hero":"","goods":[""],"bads":[""],"goal":"","win":"","lose":"","tint":""}}',
  ].filter(x => x !== '').join('\n');
}
function validContents(j) { return j && typeof j === 'object' && j.joke && typeof j.joke.q === 'string' && j.joke.q.length > 4 && typeof j.joke.a === 'string' && j.joke.a.length > 0 && j.toy && TOY_KINDS.includes(j.toy.kind); }
async function askClaude(to, about, from, avoid, shorter) {
  if (!App.sample) return null;
  draft.ctl = new AbortController();
  try {
    const j = await App.sample.json(promptFor(to, about, from, avoid) + (shorter ? '\nYour last attempt was too long to fit in the link. Make every field much shorter: question under 55 characters, answer under 30.' : ''), { signal: draft.ctl.signal, cache: false });
    return validContents(j) ? j : null;
  } catch (e) { return null; } finally { draft.ctl = null; }
}
// Pack it straight away: what the sender previews is exactly what will come out of the link.
function packDraft(to, from, contents) {
  try {
    const r = encodeSpec({ to, from, wrap: draft.wrap, note: clampStr($('fNote').value, 100) || genericNote,
      joke: contents.joke, crown: contents.crown, toy: contents.toy });
    draft.spec = r.spec; draft.code = r.code; return true;
  }
  catch (e) { return false; }
}
async function fillCracker(avoid) {
  const to = clampStr($('fTo').value, 20), from = clampStr($('fFrom').value, 20), about = clampStr($('fAbout').value, 320);
  if (!to) { $('formErr').textContent = '请先填写收件人名字。'; $('fTo').focus(); return; }
  $('formErr').textContent = '';
  const turn = ++draft.turn, keepToy = avoid && draft.spec ? draft.spec.toy : null; let done = false;
  if (App.sample && $('useHost').checked) {
    showStep('stepWork'); $('workSay').textContent = avoid ? '正在换一个冷笑话…' : '正在构思专属冷笑话…';
    for (let attempt = 0; attempt < 2 && !done; attempt++) {
      const c = await askClaude(to, about, from, avoid, attempt > 0); if (turn !== draft.turn) return; if (!c) break;
      if (keepToy) c.toy = keepToy;
      done = packDraft(to, from, c); if (done) draft.via = 'claude'; else $('workSay').textContent = '刚才那条稍微有点长，正在精简…';
    }
  }
  if (!done) {
    const c = presetContents(to, about, avoid);
    if (keepToy) c.toy = keepToy;
    done = packDraft(to, from, c); draft.via = 'preset';
  }
  if (!done) { showStep('stepForm'); $('formErr').textContent = '生成失败，请试着缩短名字后再试。'; return; }
  showPreview();
}
function showPreview() {
  const s = draft.spec; showStep('stepPreview'); $('sealErr').textContent = '';
  $('viaNote').textContent = draft.via === 'claude' ? '已为「' + niceText(s.to) + '」专属创作完成。' : '已根据你的描述，匹配好一份冷笑话与小游戏。';
  $('pvQ').textContent = niceText(s.joke.q); $('pvA').textContent = niceText(s.joke.a); $('pvToyT').textContent = niceText(s.toy.title); $('pvToyB').textContent = niceText(s.toy.blurb);
  $('pvCrown').textContent = CROWN_NAMES[s.crown.c] + '。' + niceText(s.crown.line);
  $('pvNote').textContent = niceText(s.note || genericNote);
  $('sealBtn').focus({ preventScroll: true });
}
$('fillBtn').addEventListener('click', () => { Snd.unlock(); fillCracker(); });
$('workStop').addEventListener('click', () => { if (draft.ctl) draft.ctl.abort(); });
$('pvWorse').addEventListener('click', () => fillCracker(draft.spec ? draft.spec.joke.q + ' / ' + draft.spec.joke.a : ''));
$('pvTry').addEventListener('click', () => openToy(draft.spec));
$('backBtn').addEventListener('click', () => showStep('stepForm'));
$('anotherBtn').addEventListener('click', () => {
  for (const id of ['fTo', 'fAbout', 'fNote']) $(id).value = '';
  draft.spec = null; showStep('stepForm'); $('fTo').focus();
});
$('sealBtn').addEventListener('click', () => {
  if (!draft.spec) return;
  try {
    const { code, spec } = encodeSpec(draft.spec);
    draft.code = code;
    $('linkOut').value = HOME ? HOME + '#' + code : code;
    $('copyBtn').textContent = HOME ? '复制链接' : '复制口令码';
    $('sealedSay').textContent = '给「' + niceText(spec.to) + '」的拉炮已经装好啦！';
    $('sealedNote').textContent = HOME
      ? '请复制完整链接，保留 # 后的贺卡口令。拿到链接的人都能读卡，请勿填写敏感信息。也可以保存独立 HTML。'
      : '直接把新保存的 HTML 发给对方即可。已有这款贺卡的朋友也能点信封，用口令码打开。';
    showStep('stepSealed'); Snd.good(); $('saveCard').focus({ preventScroll: true });
  } catch { $('sealErr').textContent = '没能装好，请返回检查内容。'; }
});
$('saveCard').addEventListener('click', () => {
  try {
    const url = URL.createObjectURL(new Blob([packPage(draft.code)], { type: 'text/html;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = '圣诞拉炮-' + (draft.spec.to.replace(/[<>:"/\\|?*]/g, '').trim() || '礼物') + '.html';
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  } catch { toast('当前浏览器无法保存文件，可以复制下方的口令码。'); }
});
$('copyBtn').addEventListener('click', async () => {
  const el = $('linkOut');
  try { await navigator.clipboard.writeText(el.value); toast('已复制到剪贴板！'); }
  catch (e) { el.focus(); el.select(); toast('请手动全选并复制。'); }
});
$('linkOut').addEventListener('focus', () => $('linkOut').select());
$('pullMine').addEventListener('click', () => receiveGift(decodeSpec(draft.code)));
$('codeBtn').addEventListener('click', () => {
  try { receiveGift(decodeSpec($('codeIn').value)); }
  catch { toast('口令码无效，请检查是否完整复制。'); }
});

function receiveGift({ spec, code = '' }, first = false) {
  activePrize = -1;
  if (App.modal) closeModal();
  if (App.composing) closeComposer();
  for (const id of ['fTo','fFrom','fAbout','fNote','linkOut','codeIn']) $(id).value = '';
  $('useHost').checked = false;
  Object.assign(draft, { wrap: 'claret', spec: null, code: '' });
  App.mode = 'sent'; App.code = code; App.greeted = false; App.gift = spec;
  if (first) App.spec = spec;
  else freshCracker(spec, true);
}
function loadFromHash(first) {
  const h = location.hash.slice(1);
  if (!/^[cx]-/.test(h)) return false;
  if (h === App.code) return true;
  try { receiveGift(decodeSpec(h), first); return true; }
  catch {
    if (first) {
      App.spec = boxSpec(); App.gift = null; App.mode = 'box';
      toast('链接不完整，先拆一份普通圣诞拉炮吧。', 4200);
    } else toast('没有读懂这条链接，当前礼物已保留。', 3400);
    return true;
  }
}
window.addEventListener('hashchange', () => loadFromHash(false));

// ----- frame loop: the scene, plus the DOM bits that follow it -----
// Keep the labels near their models, even when a camera move brings two prizes
// together. Measure before writing so a longer, burnt-crown label fits too.
function positionPrizes() {
  const width = window.innerWidth, gap = 8;
  const top = document.querySelector('.hud').getBoundingClientRect().bottom + gap;
  const bottom = $('eggBadge').getBoundingClientRect().top - gap;
  const pills = [0, 1, 2].map(i => {
    const el = $('prize' + i);
    const { width: w, height: h } = el.getBoundingClientRect();
    const { x, y } = Scene.prizeScreen(i, scr);
    return { el, w, left: x - w / 2, top: Math.max(top, Math.min(y + 22, bottom - h)) };
  });
  const [a, b, c] = pills.sort((p, q) => p.left + p.w / 2 - q.left - q.w / 2);
  b.left = Math.max(a.w + gap * 2, Math.min(b.left, width - c.w - b.w - gap * 2));
  a.left = Math.max(gap, Math.min(a.left, b.left - a.w - gap));
  c.left = Math.min(width - c.w - gap, Math.max(c.left, b.left + b.w + gap));
  for (const p of pills) {
    p.el.style.left = p.left + 'px';
    p.el.style.top = p.top + 'px';
  }
}
function followUi(dt) {
  if (!App.gl) return;
  document.body.classList.toggle('portrait', Scene.portrait);
  const sim = Scene.sim, showRings = hintState === 'ready' && !App.composing && !swapping;
  for (let i = 0; i < 2; i++) { const r = $('ring' + i); if (showRings) { Scene.endScreen(i, scr); r.style.left = scr.x + 'px'; r.style.top = scr.y + 'px'; } r.classList.toggle('on', showRings); }
  $('hintTop').classList.toggle('off', !(showRings && touchy && Scene.portrait));
  if (hintState === 'pulling') { pullT += dt; const h = $('hint');
    if (sim.phase === 'ready') { hintState = 'ready'; h.innerHTML = '<b>力气还不够。</b> 抓住一端再拉一次。'; h.classList.remove('off'); }
    else if (pullT > 1.8 && sim.strain < 0.45) { h.innerHTML = '<b>再使点劲！</b> 把末端继续往外拖。'; h.classList.remove('off'); }
    else h.classList.add('off'); }
  if (App.stage === 'toy') { const h = Scene.toyHud(); if (h[0] !== hudWas[0]) $('thL').textContent = hudWas[0] = h[0]; if (h[1] !== hudWas[1]) $('thR').textContent = hudWas[1] = h[1]; if (h[2] !== hudWas[2]) $('thM').textContent = hudWas[2] = h[2]; }
  if (hintState === 'prizes' && !App.stage && !App.composing) positionPrizes();
}
let last = 0, slow = 0.016, slowN = 0; const hudWas = ['', '', ''];
function loop(now) {
  if (!App.gl) return;
  requestAnimationFrame(loop);
  if (App.manual) return;
  const dt = Math.max(0, Math.min(0.1, (now - last) / 1000 || 0.016)); last = now;
  if (App.gl) { const covered = App.modal === 'veilToy' || App.modal === 'veilCrown'; if (!covered) { Scene.frame(dt); slow = slow * 0.97 + dt * 0.03; if (++slowN > 90 && slow > 0.03) { slowN = 0; slow = 0.016; Scene.lowerQuality(); } } }
  followUi(dt);
}

// ----- The paper version uses the same prize, letter and replay flow. -----
function flatBang() {
  if (hintState !== 'ready' || App.modal || App.composing) return;
  Snd.unlock(); Snd.musicStart(); Snd.bang(0);
  hintState = 'bang';
  $('hint').classList.add('off'); document.body.classList.add('banged');
  const b = $('bang'); b.classList.remove('go'); void b.offsetWidth; b.classList.add('go');
  const turn = transition;
  setTimeout(() => {
    if (turn === transition && !App.gl && hintState === 'bang') Scene.on.prizes();
  }, window.matchMedia?.('(prefers-reduced-motion:reduce)').matches ? 0 : 900);
}

function startFlat() {
  ++transition; swapping = false;
  Snd.fire(0);
  $('hintTop').classList.add('off');
  App.gl = false; lit = true;
  document.body.classList.add('nogl');
  document.body.classList.remove('portrait', 'staging', 'toying');
  $('prizeRow').append($('prize0'), $('prize1'), $('prize2'));
  $('flatPull').addEventListener('click', flatBang);
}
function boot() {
  buildWraps();
  if (!loadFromHash(true)) {
    try {
      if (originalGift.startsWith('c-')) receiveGift(decodeSpec(originalGift), true);
      else {
        const data = JSON.parse(originalGift);
        const toy = { ...BOX_TOYS[0], win: data.toyWin, lose: data.toyLose };
        receiveGift({ spec: cleanSpec({ ...data, toy }) }, true);
      }
    } catch { App.spec = boxSpec(); }
  }
  try {
    App.gl = !!window.THREE && Scene.init(canvas);
    if (App.gl) Scene.setSpec(App.spec);
  } catch (e) { App.gl = false; console.warn('3D unavailable', e); }
  if (App.gl) {
    window.addEventListener('resize', () => { if (App.gl) { cancelInput(); Scene.layout(); } });
    document.fonts?.ready.then(() => { if (App.gl) Scene.setSpec(Scene.spec, { keep: true }); });
    canvas.addEventListener('webglcontextlost', () => {
      // Rotating a phone may cost us the GPU context. Transfer an open joke
      // to paper without treating the transition as the reader closing it.
      const reading = App.stage === 'joke' && activePrize === 1;
      const revealed = jokeTold;
      cancelInput(); activePrize = -1; closeStage(); startFlat();
      if (reading) {
        document.body.classList.add('banged');
        activePrize = 1;
        openJoke();
        if (revealed) tellAnswer();
        return;
      }
      resetUi(); setTag();
      toast('已切换到纸艺版，轻点拉炮即可继续。', 3400);
    }, { once: true });
    setTimeout(() => wake(), 9000);
    last = performance.now(); requestAnimationFrame(loop);
  } else startFlat();
  resetUi(); setTag();
  if (!window.AudioContext && !window.webkitAudioContext) $('soundBtn').hidden = $('musicBtn').hidden = true;
  try {
    if (window.claude?.use) {
      window.claude.use('sample').then(s => { App.sample = s; $('hostOption').hidden = !s; }).catch(() => {});
      window.claude.use('tts').then(t => { App.tts = t; }).catch(() => {});
    }
  } catch {}
}
window.__cracker = { wake, closeStage, App, Scene, Snd, boxSpec, presetContents, encodeSpec, decodeSpec, cleanSpec, openCrown, openJoke, openToy, get toy() { return toy; }, get crown() { return crownGag; }, followUi, freshCracker };
boot();

})();
