import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const ctx = { self: {}, URL };
for (const f of ['domain-check.js', 'link-check.js']) {
  vm.runInNewContext(readFileSync(new URL('../extension/' + f, import.meta.url), 'utf8'), ctx);
}
const { destination, shownHost, inspect, rate } = ctx.self.AdTrayLink;
const at = (level, href, text = '') => rate(inspect(href, text, 'https://www.facebook.com/'), level);
const fb = (url) => 'https://l.facebook.com/l.php?u=' + encodeURIComponent(url) + '&h=AT0x';

test('unwraps Facebook, Messenger, YouTube and Google redirect links', () => {
  assert.equal(destination(fb('https://paypa1.com/login')).hostname, 'paypa1.com');
  assert.equal(destination('https://l.messenger.com/l.php?u=' + encodeURIComponent('https://x.example/')).hostname, 'x.example');
  assert.equal(destination('https://www.youtube.com/redirect?event=video_description&q=' + encodeURIComponent('https://g00gle.com/')).hostname, 'g00gle.com');
  assert.equal(destination('https://www.google.fr/url?q=' + encodeURIComponent('https://arnazon.fr/')).hostname, 'arnazon.fr');
  assert.equal(destination(fb(fb('https://deep.example/'))).hostname, 'deep.example', 'nested wrappers');
});

test('leaves normal and non-web links alone', () => {
  assert.equal(destination('/news/1', 'https://vnexpress.net/').hostname, 'vnexpress.net');
  assert.equal(destination('mailto:a@b.c'), null);
  assert.equal(destination('javascript:void(0)'), null);
  assert.equal(inspect('javascript:void(0)', 'x', 'https://a.example/'), null);
});

test('a link to a fake address is high risk, even behind a Facebook redirect', () => {
  const r = inspect(fb('https://paypa1.com/'), 'Đăng nhập để nhận quà', 'https://www.facebook.com/');
  assert.equal(r.risk, 'high');
  assert.equal(r.host, 'paypa1.com');
  assert.ok(r.reasons.some((x) => x.type === 'lookalike' && x.looksLike === 'paypal'));
  assert.equal(inspect(fb('https://xn--pypal-4ve.com/'), '', 'https://www.facebook.com/').risk, 'high'); // Cyrillic а
});

test('text that shows one site while the link goes to another is flagged', () => {
  const r = inspect('https://vietcombank-xacminh.top/a', 'vietcombank.com.vn', 'https://www.facebook.com/');
  assert.deepEqual({ ...r.mismatch }, { shown: 'vietcombank.com.vn', real: 'vietcombank-xacminh.top' });
  assert.equal(rate(r, 'basic').risk, 'warn', 'basic: yellow note only (newsletters use tracking links)');
  assert.equal(rate(r, 'high').risk, 'high', 'high: stopped on click');
  assert.equal(rate(r, 'basic').reasons[0].type, 'mismatch');
  // display text in capitals with a path and an ellipsis, as Facebook and YouTube show it
  assert.ok(inspect(fb('https://evil.example/x'), 'HTTPS://WWW.AMELI.FR/assure…', 'https://www.facebook.com/').mismatch);
});

test('same site under another sub-domain is not a mismatch', () => {
  assert.equal(inspect('https://www.vietcombank.com.vn/vi', 'vietcombank.com.vn', 'https://x.example/').mismatch, null);
  assert.equal(inspect('https://vnexpress.net/', 'www.vnexpress.net', 'https://x.example/').risk, 'none');
  assert.equal(inspect('https://ameli.fr/', 'https://www.ameli.fr/assure', 'https://x.example/').risk, 'none');
});

test('short links and ordinary text are not compared', () => {
  assert.equal(inspect('https://t.co/abc', 'vnexpress.net/thoi-su…', 'https://x.com/').mismatch, null);
  assert.equal(shownHost('Node.js'), null);
  assert.equal(shownHost('index.html'), null);
  assert.equal(shownHost('Xem thêm'), null);
  assert.equal(shownHost('v1.0.2'), null);
  assert.equal(shownHost('www.example.zz'), 'www.example.zz');
  assert.equal(shownHost('vietcombank.com.vn/abc'), 'vietcombank.com.vn');
});

test('an ordinary link to a normal site is fine', () => {
  const r = inspect(fb('https://vnexpress.net/bai-viet'), 'VnExpress', 'https://www.facebook.com/');
  assert.equal(r.risk, 'none');
  assert.equal(r.mismatch, null);
});

test('levels: off says nothing, fake addresses are red at every level', () => {
  const fake = fb('https://paypa1.com/');
  assert.equal(at('off', fake), null);
  for (const l of ['basic', 'high', 'max']) assert.equal(at(l, fake).risk, 'high', l);
});

test('levels: "paypal.com.xac-minh.top" is yellow by default, red from "high"', () => {
  const h = 'https://paypal.com.xac-minh.top/';
  assert.equal(at('basic', h).risk, 'warn');
  assert.equal(at('high', h).risk, 'high');
});

test('levels: "max" also stops short links (without outlining them) and non a-z addresses', () => {
  assert.equal(at('high', 'https://bit.ly/abc'), null);
  const s = at('max', 'https://bit.ly/abc');
  assert.equal(s.risk, 'high');
  assert.equal(s.quiet, true);
  assert.equal(at('high', 'https://xn--caf-dma.fr/'), null); // café.fr
  assert.equal(at('max', 'https://xn--caf-dma.fr/').risk, 'high');
  assert.equal(at('max', 'https://vnexpress.net/'), null);
});
