import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { buildCard } from '../build.mjs';

const read = name => readFileSync(new URL(name, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
// content.js starts the card's IIFE. Close it here before any UI or rendering code runs.
const content = read('../src/content.js');
const { encodeSpec, decodeSpec, cleanSpec, presetContents, boxSpec, BOX_TOYS, THEMES, WRAPS } =
  Function('return ' + content +
    '\nreturn {encodeSpec, decodeSpec, cleanSpec, presetContents, boxSpec, BOX_TOYS, THEMES, WRAPS}; })();')();

// Legacy sample cards. These catch accidental changes to the link format and dictionary.
const oldChinese = 'c-WzEsIueUsiIsIuS5mSIsInRhcnRhbiIsMSwi5aW977yBIiwi6Zeu77yfIiwi562U44CCIiwiZGFzaCIsIui3kSIsIiIsIvCfjYMiLFsi8J-OgSJdLFsi8J-SpyJdLCIiLCLotaIiLCLovpMiLCJncmVlbiJd';
const oldEnglish = 'x-3FoHdxRjyM1d3mnt3qqAlow8n6eMh9jLa9S8VJlbTv0veyfNzoo2';
const payload = code => JSON.parse(Buffer.from(code.slice(2), 'base64url').toString());

test('the original Chinese and English links still open', () => {
  const cn = decodeSpec('#' + oldChinese).spec;
  assert.equal(cn.to, '甲');
  assert.equal(cn.from, '乙');
  assert.equal(cn.toy.hero, '🍃');
  assert.equal(cn.note, '');
  assert.equal(encodeSpec(cn).code, oldChinese);
  const en = decodeSpec(oldEnglish).spec;
  assert.equal(en.to, 'Dad');
  assert.equal(en.from, 'Mum');
  assert.equal(en.wrap, 'sprout');
  assert.equal(en.toy.title, 'The Sprout Open');
  assert.equal(en.note, '');
});

test('all 6 games and 30 themes survive a code, URL and second encoding', () => {
  assert.equal(BOX_TOYS.length, 6);
  assert.equal(THEMES.length, 30);
  assert.equal(WRAPS.length, 7);
  const toys = BOX_TOYS.concat(THEMES.map(theme => theme.toy));
  for (const [index, toy] of toys.entries()) {
    const spec = cleanSpec({
      to: '小鹿🎄', from: '圣诞老人', wrap: WRAPS[index % WRAPS.length].id, toy,
      joke: { q: '雪人为什么笑？', a: '他收到你的卡片了。' },
      crown: { c: index % 7, line: '今年的冠军是你。' },
      note: '明年还要一起玩！' + index,
    });
    const { code } = encodeSpec(spec);
    assert.match(code, /^c-[\w-]+$/);
    assert.equal(spec.toy.kind, toy.kind);
    assert.equal(spec.toy.title, toy.title);
    assert.deepEqual(decodeSpec(code).spec, spec);
    const link = decodeSpec('https://example.invalid/card.html#' + code);
    assert.deepEqual(link.spec, spec);
    assert.equal(encodeSpec(link.spec).code, code);
  }
});

test('optional greeting extends the compact array only when present', () => {
  const spec = decodeSpec(oldChinese).spec;
  const withNote = encodeSpec({ ...spec, note: '  一起\n过冬  🎉  ' });
  const arr = payload(withNote.code);
  assert.equal(arr.length, 19);
  assert.deepEqual(arr.slice(0, 18), payload(oldChinese));
  assert.equal(arr[18], '一起 过冬 🎉');
  assert.equal(decodeSpec(withNote.code).spec.note, arr[18]);
  assert.equal(encodeSpec({ ...spec, note: ' \n ' }).code, oldChinese);
  const long = encodeSpec({ ...spec, note: '福'.repeat(105) });
  assert.equal(decodeSpec(long.code).spec.note, '福'.repeat(100));
  const cut = encodeSpec({ ...spec, note: '福'.repeat(99) + '🎄', to: '甲'.repeat(19) + ' 乙' });
  assert.equal(cut.spec.note, '福'.repeat(99));
  assert.equal(cut.spec.to, '甲'.repeat(19));
  assert.deepEqual(decodeSpec(cut.code).spec, cut.spec);
});

test('damaged links fail cleanly and leave the next decode intact', () => {
  const arr = payload(oldChinese);
  const malformed = [arr.slice(0, -1), [2, ...arr.slice(1)], [...arr, {}], arr.with(12, null), arr.with(1, [])];
  const codes = malformed.map(value => 'c-' + Buffer.from(JSON.stringify(value)).toString('base64url'));
  for (const code of [...codes, '', 'c-00000000', 'c-' + 'x'.repeat(8193), oldEnglish.slice(0, -1)]) {
    assert.throws(() => decodeSpec(code));
  }
  assert.equal(decodeSpec(oldEnglish).spec.to, 'Dad');
  assert.equal(decodeSpec(oldChinese).spec.to, '甲');
});

test('box rotation covers every game and custom names are inserted literally', () => {
  const kinds = Array.from({ length: 6 }, () => boxSpec().toy.kind);
  assert.equal(new Set(kinds).size, 6);
  const gift = presetContents('$&', '高尔夫');
  assert.equal(gift.themed, true);
  assert.equal(gift.toy.kind, 'putt');
  assert.ok(gift.joke.q.includes('$&'));
  assert.equal(presetContents('', '').themed, false);
});

test('changing the joke works offline even for a theme with just one joke', () => {
  for (const about of ['猫', '读书', '高尔夫', '猫和咖啡', '']) {
    let avoid = '';
    for (let i = 0; i < 5; i++) {
      const { joke, toy } = presetContents('小鹿', about, avoid);
      const current = joke.q + ' / ' + joke.a;
      assert.notEqual(current, avoid);
      if (about === '猫') assert.equal(toy.title, '抓老鼠行动');
      if (about === '猫和咖啡') assert.match(joke.q + joke.a, /猫|冰美式/);
      avoid = current;
    }
  }
});

test('offline bundle is deterministic and carries the complete Three.js license and runtime', () => {
  const html = buildCard();
  assert.ok(read('../docs/index.html') === html, 'Run node build.mjs and include docs/index.html');
  assert.equal(buildCard(), html);
  assert.match(html, /<\/body>\n<\/html>\n$/);
  const shell = html.slice(0, html.indexOf('<script>'));
  assert.doesNotMatch(shell, /<script\b|@import\b|(?:url\(\s*|(?:src|href)\s*=\s*)["']?(?:https?:)?\/\//i);
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(match => match[1]);
  assert.equal(scripts.length, 2);
  assert.ok(scripts[0].includes(read('../vendor/LICENSE').trim()));
  const context = { console: { warn() {} } };
  runInNewContext(scripts[0], context);
  assert.equal(context.THREE.REVISION, '160');
  assert.ok(scripts[1].includes(content));
  assert.doesNotMatch(scripts[1], /\bfetch\s*\(|\bXMLHttpRequest\b|\bimport\s*\(/);
});

test('each exported HTML gift replaces the previous private card and keeps both scripts', () => {
  const template = /<template id="giftData">([\s\S]*?)<\/template>/;
  const app = read('../src/app.js');
  // Run the actual snapshot and packPage code with just the template DOM it uses.
  const start = app.indexOf('const giftData =');
  const end = app.indexOf("const canvas = $('gl')", start);
  assert.ok(start >= 0 && end > start);
  const snapshot = Function('$', 'document', app.slice(start, end) + '\nreturn {originalGift, packPage};');
  function open(html) {
    const [, data] = html.match(template);
    const giftData = {
      innerHTML: data,
      get content() { return { textContent: this.innerHTML }; },
      get outerHTML() { return '<template id="giftData">' + this.innerHTML + '</template>'; },
    };
    const documentElement = {
      get outerHTML() { return html.slice(html.indexOf('<html')).replace(template, () => giftData.outerHTML); },
    };
    return snapshot(id => id === 'giftData' ? giftData : null, { documentElement });
  }
  const html = buildCard();
  const original = open(html);
  const privateGift = JSON.parse(original.originalGift);
  assert.equal(privateGift.wrap, 'sprout');
  const first = encodeSpec({ to: '新朋友', from: '小树', note: '礼物 🎄 </template> & <3', toy: BOX_TOYS[0] });
  const second = encodeSpec({ to: '小鹿', from: '小雪', note: '祝你快乐！', toy: BOX_TOYS[2] });
  const reply = original.packPage(first.code);
  const forwarded = open(reply).packPage(second.code);
  for (const [page, gift] of [[reply, first], [forwarded, second]]) {
    const opened = open(page);
    assert.equal(opened.originalGift, gift.code);
    assert.deepEqual(decodeSpec(opened.originalGift).spec, gift.spec);
    assert.equal(page.replace(template, ''), html.replace(template, ''));
    for (const text of [privateGift.to, privateGift.from, privateGift.joke.a, privateGift.note]) {
      assert.equal(page.includes(text), false);
    }
  }
  assert.equal(forwarded.includes(first.code), false);
  assert.throws(() => original.packPage(first.code + '</template>'));
});
