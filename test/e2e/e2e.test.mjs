// End-to-end test: loads the unpacked extension in Chrome for Testing and checks
// blocking, hiding, the tray, and per-site pause against a local fake 'news' site.
// All hostnames are mapped to 127.0.0.1, so no real ad server is contacted.
import puppeteer from 'puppeteer-core';
import { start, hits } from './server.mjs';
import { existsSync, readdirSync } from 'node:fs';

// CHROME_PATH, else a Chrome for Testing downloaded with `npx @puppeteer/browsers install chrome@stable`
function findChrome() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const base = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../chrome');
  if (existsSync(base)) {
    for (const v of readdirSync(base).sort().reverse()) {
      for (const rel of [
        'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
        'chrome-mac-x64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
        'chrome-linux64/chrome',
        'chrome-win64/chrome.exe',
      ]) {
        const p = path.join(base, v, rel);
        if (existsSync(p)) return p;
      }
    }
  }
  return '/usr/bin/google-chrome';
}
import path from 'node:path'; import { fileURLToPath } from 'node:url';
const EXT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../extension');
const server = await start();
const PORT = server.address().port;
const browser = await puppeteer.launch({
  executablePath: findChrome(), headless: true,
  enableExtensions: [EXT],
  args: ['--no-sandbox', '--no-proxy-server', '--host-resolver-rules=MAP * 127.0.0.1', '--lang=vi'],
});
const ok = (c, m) => {
  console.log((c ? 'PASS ' : 'FAIL ') + m);
  if (!c) {
    process.exitCode = 1;
    if (process.env.GITHUB_ACTIONS) console.log(`::error::e2e FAIL ${m}`); // shows in the run summary
  }
};
for (const ev of ['unhandledRejection', 'uncaughtException']) {
  process.on(ev, (e) => {
    console.error(e);
    if (process.env.GITHUB_ACTIONS) console.log(`::error::e2e crashed: ${String(e?.message ?? e).split('\n')[0]}`);
    process.exit(1);
  });
}
const swTarget = await browser.waitForTarget(t => t.type() === 'service_worker' && t.url().endsWith('background.js'));
const sw = await swTarget.worker();

// Poll instead of fixed sleeps: CI machines are slower than a laptop.
async function until(fn, what, timeout = 10000) {
  const end = Date.now() + timeout;
  for (;;) {
    try { if (await fn()) return; } catch { /* not ready yet */ }
    if (Date.now() > end) { console.log((process.env.GITHUB_ACTIONS ? '::warning::' : '') + 'TIMEOUT waiting for ' + what); return; }
    await new Promise(r => setTimeout(r, 150));
  }
}
const dynamicRules = () => sw.evaluate(() => chrome.declarativeNetRequest.getDynamicRules().then(r => r.length));
await until(() => sw.evaluate(() => chrome.declarativeNetRequest.getEnabledRulesets().then(r => r.includes('easylist'))), 'static rules enabled');
const welcomeT = await browser.waitForTarget((t) => t.url().includes('welcome/welcome.html'), { timeout: 5000 }).catch(() => null);
ok(!!welcomeT, 'welcome / features page opens on first install');
if (welcomeT) {
  const w = await welcomeT.asPage();
  await new Promise((r) => setTimeout(r, 500));
  ok((await w.evaluate(() => document.querySelectorAll('.card').length)) === 4 && !(await w.evaluate(() => document.body.innerText.includes('w_'))), 'welcome page shows all feature sections, fully translated');
  await w.close();
}
const page = await browser.newPage();
await page.goto(`http://news.test:${PORT}/`, { waitUntil: 'load' });
await new Promise(r => setTimeout(r, 800));
const st = await page.evaluate(() => ({
  ad: !!window.adLoaded, own: !!window.ownLoaded,
  adbox: getComputedStyle(document.getElementById('AdBox2')).display,
  ins: getComputedStyle(document.querySelector('.adsbygoogle')).display,
  banner: getComputedStyle(document.querySelector('.ad-slot')).display,
  content: getComputedStyle(document.getElementById('content')).display,
}));
ok(!st.ad, 'ad scripts blocked');
ok(!(await page.evaluate(() => !!window.taboolaLoaded)), 'Taboola widget script blocked (ABPVN list)'); ok(st.own, 'first-party script still runs');
ok(st.adbox === 'none' && st.ins === 'none' && st.banner === 'none', 'ad elements hidden');
ok(st.content !== 'none', 'real content visible');
ok(!hits.some(h => h.startsWith('ib.adnxs.com') || h.includes('adsbygoogle')), 'blocked requests never reached server: ' + hits.join(' '));

const tabId = await sw.evaluate(async () => (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0].id);
const list = await sw.evaluate(id => chrome.tabs.sendMessage(id, { type: 'adtray:list' }, { frameId: 0 }), tabId);
ok(['#AdBox2', '.ad-slot', '.adsbygoogle'].every((k) => list.items.some((i) => i.ident.includes(k))), 'tray lists the hidden ads: ' + JSON.stringify(list.items.map(i => i.ident + '|' + (i.linkHost||i.frameHost))));
ok(await page.evaluate(() => getComputedStyle(document.getElementById('teads-box')).display === 'none'), 'empty Teads "Publicité" box hidden by default (seen on bfmtv.com)');
{
  const hidden = await page.evaluate(() => Object.fromEntries(['lemonde-slot', 'marmiton-slot', 'banner-abc123-xyz789', 'banner-editorial'].map((id) => [id, getComputedStyle(document.getElementById(id)).display === 'none'])));
  ok(hidden['lemonde-slot'], 'Le Monde "la suite après cette publicité" band hidden');
  ok(hidden['marmiton-slot'], 'Marmiton empty ad band hidden');
  ok(hidden['banner-abc123-xyz789'], 'Admicro banner hidden (tuoitre.vn)');
  ok(!hidden['banner-editorial'], 'a site\'s own banner- box without an ad link stays visible');
}
const scriptItem = list.items.find((i) => i.ident.includes('scriptslot'));
ok(scriptItem && !scriptItem.text.includes('appSettings'), 'the tray never quotes the code of a <script> hidden with an ad: ' + JSON.stringify(scriptItem?.text));
const badge = await sw.evaluate(id => chrome.action.getBadgeText({ tabId: id }), tabId);
console.log('badge text (rendered by Chrome):', badge);

// screenshot the tray: open popup
try { await sw.evaluate(() => chrome.action.openPopup()); } catch (e) { console.log('openPopup:', e.message); }
const popupT = await browser.waitForTarget(t => t.url().includes('tray.html'), { timeout: 5000 }).catch(() => null);
if (popupT) {
  const p = await popupT.asPage(); await new Promise(r => setTimeout(r, 1200)); await p.screenshot({ path: path.join(path.dirname(fileURLToPath(import.meta.url)), 'tray.png') }); console.log('screenshot saved');
  // an ad that appears while the tray is open shows up in it without pressing Refresh
  const rows = () => p.evaluate(() => document.querySelectorAll('#list .item').length);
  const before = await rows();
  await page.evaluate(() => { const d = document.createElement('div'); d.id = 'AdBox2'; d.className = 'late-ad'; d.innerHTML = '<a href="https://late.example.net/">Late ad</a>'; document.body.append(d); });
  await until(async () => (await rows()) > before, 'tray updates by itself', 6000);
  ok((await rows()) > before, 'the open tray shows an ad that appeared later, without pressing Refresh');
}

// reveal one
await sw.evaluate((id, item) => chrome.tabs.sendMessage(id, { type: 'adtray:show', id: item }, { frameId: 0 }), tabId, list.items[0].id);
const shown = await page.evaluate(() => [...document.querySelectorAll('[data-adtray-shown]')].map(e => getComputedStyle(e).display));
ok(shown.length === 1 && shown[0] !== 'none', 'Show brings one ad back: ' + shown);

// picker: hide an element no list knows about
await sw.evaluate((id) => chrome.tabs.sendMessage(id, { type: 'adtray:pick', labels: { hint: 'test' } }, { frameId: 0 }), tabId);
const r = await page.evaluate(() => { const b = document.getElementById('leftover-box').getBoundingClientRect(); return { x: b.x + 20, y: b.y + 20 }; });
await page.mouse.move(r.x, r.y);
await page.mouse.click(r.x, r.y);
await until(() => page.evaluate(() => getComputedStyle(document.getElementById('leftover-box')).display === 'none'), 'picked element hidden');
const custom = await sw.evaluate(() => chrome.storage.local.get('custom'));
ok(custom.custom?.['news.test']?.length === 1, 'picker saved a rule for this site: ' + JSON.stringify(custom.custom));
await page.reload({ waitUntil: 'load' });
await until(() => page.evaluate(() => getComputedStyle(document.getElementById('leftover-box')).display === 'none'), 'picked element hidden after reload');
ok(await page.evaluate(() => getComputedStyle(document.getElementById('leftover-box')).display === 'none'), 'picked element stays hidden after reload');
const l2 = await sw.evaluate(id => chrome.tabs.sendMessage(id, { type: 'adtray:list' }, { frameId: 0 }), tabId);
ok(l2.customCount === 1 && l2.items.some(i => i.custom), 'tray shows the custom-hidden element');
await sw.evaluate(id => chrome.tabs.sendMessage(id, { type: 'adtray:clearCustom' }, { frameId: 0 }), tabId);
await page.reload({ waitUntil: 'load' });
await until(() => page.evaluate(() => getComputedStyle(document.getElementById('leftover-box')).display !== 'none'), 'undo picker');
ok(await page.evaluate(() => getComputedStyle(document.getElementById('leftover-box')).display !== 'none'), 'Undo brings it back');

// picker by touch (phones): first tap selects, second tap hides
const tabPage = page;
const vp = tabPage.viewport();
await tabPage.setViewport({ ...(vp || { width: 1000, height: 800 }), hasTouch: true, isMobile: true });
await tabPage.reload({ waitUntil: 'load' });
await sw.evaluate((id) => chrome.tabs.sendMessage(id, { type: 'adtray:pick', labels: { hint: 'test' } }, { frameId: 0 }), tabId);
const r2 = await tabPage.evaluate(() => { const b = document.getElementById('leftover-2').getBoundingClientRect(); return { x: b.x + 20, y: b.y + 20 }; });
await tabPage.touchscreen.tap(r2.x, r2.y);
await new Promise((r) => setTimeout(r, 300));
ok(await tabPage.evaluate(() => getComputedStyle(document.getElementById('leftover-2')).display !== 'none'), 'touch: first tap only selects');
await tabPage.touchscreen.tap(r2.x, r2.y);
await until(() => tabPage.evaluate(() => getComputedStyle(document.getElementById('leftover-2')).display === 'none'), 'touch hide');
ok(await tabPage.evaluate(() => getComputedStyle(document.getElementById('leftover-2')).display === 'none'), 'touch: second tap hides it');
await sw.evaluate(id => chrome.tabs.sendMessage(id, { type: 'adtray:clearCustom' }, { frameId: 0 }), tabId);
await tabPage.setViewport(vp || { width: 800, height: 600 });
await tabPage.reload({ waitUntil: 'load' });

// aggressive mode: off by default, opt-in, per-site off
const vis = () => page.evaluate(() => Object.fromEntries(['ADS_99_box', 'story', 'mainnav', 'note', 'advsearch', 'csslabel', 'cssquote']
  .map((id) => [id, getComputedStyle(document.getElementById(id)).display !== 'none'])
  .concat([['pubwrap', getComputedStyle(document.querySelector('.pub-wrap')).display !== 'none']])));
let v = await vis();
ok(v.ADS_99_box && v.pubwrap && v.csslabel, 'aggressive mode is off by default');
await sw.evaluate(() => chrome.storage.local.set({ aggressive: { enabled: true, off: [] } }));
await page.reload({ waitUntil: 'load' });
await until(async () => !(await vis()).pubwrap, 'aggressive hides labelled box');
v = await vis();
ok(!v.ADS_99_box && !v.pubwrap && !v.csslabel, 'aggressive mode hides ad-slot IDs and "Publicité" boxes (text or CSS label): ' + JSON.stringify(v));
ok(v.story && v.mainnav && v.note && v.advsearch && v.cssquote, 'aggressive mode keeps article, nav, real content, forms: ' + JSON.stringify(v));
await sw.evaluate(() => chrome.storage.local.set({ aggressive: { enabled: true, off: ['news.test'] } }));
await page.reload({ waitUntil: 'load' });
await new Promise((r) => setTimeout(r, 800));
v = await vis();
ok(v.ADS_99_box && v.pubwrap, 'aggressive mode can be switched off for one site');
await sw.evaluate(() => chrome.storage.local.remove('aggressive'));

// spoofed web address: Cyrillic "а" in "pаypal.com" (xn--pypal-4ve.com)
ok(!(await page.evaluate(() => !!document.querySelector('adtray-warning'))), 'no address warning on a normal site');
const spoof = await browser.newPage();
await spoof.goto(`http://xn--pypal-4ve.com:${PORT}/`, { waitUntil: 'load' });
await until(() => spoof.evaluate(() => !!document.querySelector('adtray-warning')), 'spoof warning shown');
ok(await spoof.evaluate(() => !!document.querySelector('adtray-warning')), 'warning shown on a fake "paypal" address');
ok(await spoof.evaluate(() => document.querySelector('adtray-warning').shadowRoot === null), 'warning is in a closed shadow root (page cannot click it)');
const spoofTab = await sw.evaluate(async () => (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0].id);
const spoofInfo = await sw.evaluate((id) => chrome.tabs.sendMessage(id, { type: 'adtray:list' }, { frameId: 0 }), spoofTab);
ok(spoofInfo.domain.risk === 'high' && spoofInfo.domain.unicode === 'pаypal.com', 'tray gets the decoded address: ' + spoofInfo.domain.unicode);
await sw.evaluate(() => chrome.storage.local.set({ trustedHosts: ['xn--pypal-4ve.com'] }));
await spoof.reload({ waitUntil: 'load' });
await new Promise((r) => setTimeout(r, 600));
ok(!(await spoof.evaluate(() => !!document.querySelector('adtray-warning'))), '"I know this site" keeps it quiet next time');
await sw.evaluate(() => chrome.storage.local.set({ trustedHosts: [], domainCheck: false }));
await spoof.reload({ waitUntil: 'load' });
await new Promise((r) => setTimeout(r, 600));
ok(!(await spoof.evaluate(() => !!document.querySelector('adtray-warning'))), 'address warnings can be switched off');
await sw.evaluate(() => chrome.storage.local.remove(['trustedHosts', 'domainCheck']));
await spoof.close();
await page.bringToFront();

// rare Latin letters (no list needed): "ɑpple-support.com" with IPA "ɑ"
const rare = await browser.newPage();
await rare.goto(`http://xn--pple-support-z6e.com:${PORT}/`, { waitUntil: 'load' });
await until(() => rare.evaluate(() => !!document.querySelector('adtray-warning')), 'rare-latin warning');
ok(await rare.evaluate(() => !!document.querySelector('adtray-warning')), 'red warning for rare look-alike letters (ɑpple-support.com)');
await rare.close();

// accented name (café.fr): quiet while reading, note when typing a password
const acc = await browser.newPage();
await acc.goto(`http://xn--caf-dma.fr:${PORT}/login.html`, { waitUntil: 'load' });
await new Promise((r) => setTimeout(r, 600));
ok(!(await acc.evaluate(() => !!document.querySelector('adtray-warning'))), 'accented address: no warning while just reading');
await acc.focus('#user');
await new Promise((r) => setTimeout(r, 300));
ok(!(await acc.evaluate(() => !!document.querySelector('adtray-warning'))), 'accented address: no warning on a normal field');
await acc.focus('#pw');
await until(() => acc.evaluate(() => !!document.querySelector('adtray-warning')), 'login note');
ok(await acc.evaluate(() => !!document.querySelector('adtray-warning')), 'accented address: note appears when focusing the password field');
await acc.close();

// plain a-z address: never the note
const plain = await browser.newPage();
await plain.goto(`http://news.test:${PORT}/login.html`, { waitUntil: 'load' });
await plain.focus('#pw');
await new Promise((r) => setTimeout(r, 400));
ok(!(await plain.evaluate(() => !!document.querySelector('adtray-warning'))), 'plain a-z address: no note on password field');
await plain.close();
await page.bringToFront();

// pause site
await sw.evaluate(() => chrome.storage.local.set({ paused: ['news.test'] }));
await until(async () => (await dynamicRules()) === 1, 'pause rule added');
// The browser may need a moment to apply the new allow rule on a slow CI machine:
// reload until it does (at most 3 times) instead of failing on the first try.
let p2 = null;
for (let attempt = 1; attempt <= 3; attempt++) {
  hits.length = 0;
  await page.reload({ waitUntil: 'load' });
  await until(() => page.evaluate(() => !!window.adLoaded && getComputedStyle(document.getElementById('AdBox2')).display !== 'none'), 'page unhidden when paused', 5000);
  p2 = await page.evaluate(() => ({ ad: !!window.adLoaded, adbox: getComputedStyle(document.getElementById('AdBox2')).display }));
  if (p2.ad && p2.adbox !== 'none') break;
  await new Promise((r) => setTimeout(r, 1000));
}
ok(p2.ad && p2.adbox !== 'none', 'paused site: nothing blocked or hidden ' + JSON.stringify(p2));
await sw.evaluate(() => chrome.storage.local.set({ paused: [] }));
await until(async () => (await dynamicRules()) === 0, 'pause rule removed');
await page.reload({ waitUntil: 'load' });
ok(!(await page.evaluate(() => !!window.adLoaded)), 'resumed: blocking back on');

// real-world-ish performance: time to insert all generic rules
const perf = await page.evaluate(() => document.getElementById('adtray-style')?.sheet.cssRules.length);
console.log('css rule groups:', perf);
// links checked before they are opened (Facebook-style redirect, text vs real target)
const feed = await browser.newPage();
await feed.goto(`http://social.test:${PORT}/links.html`, { waitUntil: 'load' });
const mark = (id) => feed.evaluate((i) => document.getElementById(i).getAttribute('data-gogochay-link'), id);
await until(async () => (await mark('fake')) === 'high', 'link marked');
ok((await mark('fake')) === 'high', 'link to paypa1.com behind a Facebook redirect is marked red');
ok((await mark('mismatch')) === 'warn', 'basic level: link showing "vietcombank.com.vn" but going elsewhere gets a yellow note');
ok((await mark('wrapped-ok')) === null && (await mark('ok')) === null, 'normal links are left alone');
await feed.click('#fake');
await until(() => feed.evaluate(() => !!document.querySelector('adtray-warning')), 'link warning');
ok(await feed.evaluate(() => !!document.querySelector('adtray-warning')), 'clicking a red link shows a warning first');
ok(feed.url().includes('social.test'), 'the fake site was not opened');
await feed.evaluate(() => document.querySelector('adtray-warning').remove());
await Promise.all([feed.waitForNavigation({ waitUntil: 'load' }), feed.click('#ok')]);
ok(feed.url().includes('news.test'), 'a normal link opens straight away');
await feed.goBack({ waitUntil: 'load' });
await sw.evaluate(() => chrome.storage.local.set({ linkLevel: 'high' }));
await until(async () => (await mark('mismatch')) === 'high', 'level high applied');
ok((await mark('mismatch')) === 'high', 'high level: the same link is red, without reloading the page');
await sw.evaluate(() => chrome.storage.local.set({ linkLevel: 'off' }));
await until(async () => (await mark('fake')) === null, 'level off applied');
ok((await mark('fake')) === null, 'level "off": links are not marked');
await sw.evaluate(() => chrome.storage.local.set({ linkLevel: 'basic', domainCheck: false }));
await feed.goto(`http://social.test:${PORT}/links.html`, { waitUntil: 'load' });
await new Promise((r) => setTimeout(r, 900));
ok((await mark('fake')) === null, 'link checks follow the "fake address warnings" switch');
await sw.evaluate(() => chrome.storage.local.remove(['domainCheck', 'linkLevel']));
await feed.close();
await page.bringToFront();

// cookie banners: off by default, then hidden (and scrolling unlocked) when turned on
const ck = await browser.newPage();
await ck.goto(`http://news.test:${PORT}/cookies.html`, { waitUntil: 'load' });
await new Promise((r) => setTimeout(r, 700));
const bannerShown = () => ck.evaluate(() => getComputedStyle(document.getElementById('cookie-banner')).display !== 'none');
ok(await bannerShown(), 'cookie banners are left alone by default');
await ck.evaluate(() => { window.__noReload = true; });
await sw.evaluate(() => chrome.storage.local.set({ cookies: true }));
await until(async () => !(await bannerShown()), 'cookie banner hidden');
ok(!(await bannerShown()), 'cookie banner hidden when the option is on');
ok(await ck.evaluate(() => window.__noReload === true), 'turning it on did not reload the page');
await until(() => ck.evaluate(() => getComputedStyle(document.body).overflowY !== 'hidden'), 'scroll unlocked', 9000);
ok(await ck.evaluate(() => getComputedStyle(document.body).overflowY !== 'hidden'), 'page can scroll again after hiding the banner');
const enabledSets = await sw.evaluate(() => chrome.declarativeNetRequest.getEnabledRulesets());
ok(enabledSets.includes('cookies'), 'cookie network rules switched on: ' + enabledSets.join(','));
const ckTab = await sw.evaluate(async () => (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0].id);
const ckList = await sw.evaluate((id) => chrome.tabs.sendMessage(id, { type: 'adtray:list' }, { frameId: 0 }), ckTab);
ok(!ckList.items.some((i) => i.ident.includes('cookie-banner')), 'cookie banners are not listed as ads in the tray');
await sw.evaluate(() => chrome.storage.local.set({ cookies: false }));
await until(async () => bannerShown(), 'cookie banner back');
ok((await bannerShown()) && (await ck.evaluate(() => window.__noReload === true)), 'turning it off shows the banner again, still without reloading');
await sw.evaluate(() => chrome.storage.local.remove('cookies'));
await new Promise((r) => setTimeout(r, 300));
ok(!(await sw.evaluate(() => chrome.declarativeNetRequest.getEnabledRulesets())).includes('cookies'), 'cookie network rules off again');
await ck.close();

// Facebook ads: facebook.com can't be served over plain HTTP in a test (the browser forces
// HTTPS for it), so the detection (fb-sponsored.js) runs on a local copy of a feed.
const fbp = await browser.newPage();
await fbp.goto(`http://news.test:${PORT}/fb.html`, { waitUntil: 'load' });
await fbp.addScriptTag({ path: path.join(EXT, 'fb-sponsored.js') });
const flagged = await fbp.evaluate(() => [...document.querySelectorAll('[aria-posinset]')]
  .filter((p) => self.GoGoChayFB.isSponsored(p)).map((p) => p.id + '=' + self.GoGoChayFB.sponsorName(p)));
const chromeFeed = await fbp.evaluate(() => {
  const marked = new Set();
  self.GoGoChayFB.scan(document.getElementById('chrome-feed'), (p) => marked.has(p), (p) => marked.add(p));
  return [...marked].map((p) => p.id);
});
ok(chromeFeed.length === 1 && chromeFeed[0] === 'post-chrome-ad',
  'Facebook (Chrome layout, data-virtualized): only the ad post is hidden, never the whole feed: ' + chromeFeed.join(','));
const rail = await fbp.evaluate(() => {
  const marked = new Map();
  self.GoGoChayFB.scan(document.querySelector('[role="complementary"]').parentElement, (p) => marked.has(p), (p, n) => marked.set(p, n));
  return [...marked].filter(([p]) => p.id.startsWith('rail-')).map(([p, n]) => p.id + '=' + n);
});
ok(rail.length === 1 && rail[0] === 'rail-ads=rail:delonghi.com, bosch-homecomfort.com',
  'Facebook right column (Chrome and Safari links): the Sponsored box is hidden, the contacts are not: ' + rail.join(' | '));
const ids = flagged.map((x) => x.split('=')[0]);
ok(['post-adlink', 'post-scrambled', 'post-ad-label', 'post-fr', 'post-cta', 'post-svg', 'post-cta-lazy', 'post-svg-real'].every((id) => ids.includes(id)),
  'Facebook: ads recognised ("Sponsored", scrambled, "Ad", "Publicité", SVG label, "Learn more"/"Order now" button): ' + flagged.join(', '));
ok(!['post-normal', 'post-word', 'post-share', 'post-comment', 'post-share-lazy', 'post-svg-time'].some((id) => ids.includes(id)),
  'Facebook: normal posts stay (word in text, shared link, a comment saying "Ad")');
// Like the real feed: the post appears empty, is filled in seconds later, and the page
// never stops changing meanwhile (timestamps, videos). It must still be caught.
const late = await fbp.evaluate(() => new Promise((resolve) => {
  const feed = document.querySelector('[role="feed"]');
  const marked = new Set();
  const scan = () => self.GoGoChayFB.scan(document, (p) => marked.has(p), (p) => marked.add(p));
  let timer = null;
  new MutationObserver(() => { if (!timer) timer = setTimeout(() => { timer = null; scan(); }, 300); })
    .observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['href'] });
  const clock = document.createElement('span');
  feed.append(clock);
  const noise = setInterval(() => { clock.textContent = String(Date.now()); }, 50);
  const post = document.createElement('div');
  post.setAttribute('aria-posinset', '10');
  post.id = 'post-late';
  feed.append(post);
  for (let i = 1; i <= 8; i++) setTimeout(() => post.append(document.createElement('div')), i * 200); // placeholders
  setTimeout(() => {
    post.innerHTML = '<div data-ad-rendering-role="profile_name"><a href="/metaglasses">Meta Glasses</a></div>'
      + '<div><a href="#" id="late-ad">·</a> <span aria-label="Public">🌐</span></div>'
      + '<div><span>Deux nouveaux modèles de lunettes IA viennent de rejoindre le chat, à partir de 259 euros.</span></div>';
  }, 2200);
  setTimeout(() => document.getElementById('late-ad').setAttribute('href', '/ads/about/?__cft__[0]=AZ'), 3200); // "on hover"
  setTimeout(() => { clearInterval(noise); resolve([...marked].map((p) => p.id)); }, 4500);
}));
ok(late.includes('post-late'), 'Facebook: an ad filled in late, on a page that never stops changing, is still caught: ' + late.join(','));
await fbp.close();
await page.bringToFront();

// ClickFix: a fake captcha copies a command; it is replaced and a warning is shown
{
  const ctxB = browser.defaultBrowserContext();
  for (const origin of [`http://localhost:${PORT}`]) {
    for (const perm of ['clipboard-read', 'clipboard-sanitized-write', 'clipboard-write']) {
      await ctxB.overridePermissions(origin, [perm]).catch(() => {});
    }
    await ctxB.overridePermissions(origin, ['clipboard-read', 'clipboard-sanitized-write']).catch((e) => console.log('clipboard permissions:', e.message));
  }
  const cf = await browser.newPage();
  await cf.bringToFront();
  await sw.evaluate(() => chrome.storage.local.set({ lang: 'fr' })); // the tray language, not the browser's
  await cf.goto(`http://localhost:${PORT}/clickfix.html`, { waitUntil: 'load' });
  await new Promise((r) => setTimeout(r, 500));
  const clip = () => cf.evaluate(() => navigator.clipboard.readText());
  const notice = () => cf.evaluate(() => !!document.querySelector('gogochay-notice'));
  await cf.click('#verify-api');
  await new Promise((r) => setTimeout(r, 400));
  let c = await clip();
  ok(!c.includes('powershell') && c.includes('GoGoChay'), 'ClickFix (clipboard API): the command never reaches the clipboard: ' + JSON.stringify(c.slice(0, 60)));
  ok(c.includes('a bloqué'), 'ClickFix: the replacement sentence follows the language chosen in the tray (fr)');
  await sw.evaluate(() => chrome.storage.local.remove('lang'));
  await until(notice, 'ClickFix warning');
  ok(await notice(), 'ClickFix: a warning explains what happened');
  await cf.evaluate(() => document.querySelector('gogochay-notice')?.remove());
  await cf.evaluate(() => navigator.clipboard.writeText('reset'));
  await cf.click('#verify-exec');
  await new Promise((r) => setTimeout(r, 400));
  c = await clip();
  ok(!c.includes('powershell') && c.includes('GoGoChay'), 'ClickFix (execCommand copy): replaced too: ' + JSON.stringify(c.slice(0, 60)));

  // the same page with the guard switched off
  await cf.evaluate(() => document.querySelector('gogochay-notice')?.remove());
  await sw.evaluate(() => chrome.storage.local.set({ clickfixGuard: false }));
  await new Promise((r) => setTimeout(r, 300));
  await cf.click('#verify-api');
  await new Promise((r) => setTimeout(r, 400));
  c = await clip();
  ok(c.includes('powershell'), 'ClickFix guard off: the page copies what it wants (switch works): ' + JSON.stringify(c.slice(0, 50)) + ' notice=' + (await notice()) + ' title=' + (await cf.title()));
  await sw.evaluate(() => chrome.storage.local.remove('clickfixGuard'));

  // an install guide that shows its command keeps working
  await cf.goto(`http://localhost:${PORT}/install.html`, { waitUntil: 'load' });
  await new Promise((r) => setTimeout(r, 400));
  await cf.click('#copy');
  await new Promise((r) => setTimeout(r, 400));
  c = await clip();
  ok(c.startsWith('/bin/bash -c') && !(await notice()), 'install guide: a command shown on the page copies normally, no warning');
  await cf.close();
}

// Paste guard: a card number pasted on a site with an address warning is held back
{
  const pg = await browser.newPage();
  const pasteInto = (sel, text) => pg.evaluate((s, t) => {
    const el = document.querySelector(s); el.focus();
    const dt = new DataTransfer(); dt.setData('text/plain', t);
    const ev = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true });
    if (el.dispatchEvent(ev)) el.value += t; // what the browser would do if nobody stopped it
    return el.value;
  }, sel, text);
  await pg.goto(`http://paypa1.com:${PORT}/pay.html`, { waitUntil: 'load' });
  await new Promise((r) => setTimeout(r, 600));
  ok((await pasteInto('#card', '4111 1111 1111 1111')) === '', 'paste guard: card number held back on a flagged site');
  ok(await pg.evaluate(() => !!document.querySelector('gogochay-notice')), 'paste guard: asks first');
  const overlap = await pg.evaluate(() => {
    const w = document.querySelector('adtray-warning')?.getBoundingClientRect();
    const n = document.querySelector('gogochay-notice')?.getBoundingClientRect();
    return w && n ? Math.round(n.top - w.bottom) : 'missing';
  });
  ok(overlap === 0, 'paste guard: the question sits right below the address warning, not over it (gap ' + overlap + ')');
  await pg.evaluate(() => document.querySelector('adtray-warning')?.remove());
  await pg.evaluate(() => document.querySelector('gogochay-notice')?.remove());
  ok((await pasteInto('#name', 'Jean Dupont')) === 'Jean Dupont', 'paste guard: ordinary text pastes normally');
  await pg.goto(`http://news.test:${PORT}/pay.html`, { waitUntil: 'load' });
  await new Promise((r) => setTimeout(r, 600));
  ok((await pasteInto('#card', '4111 1111 1111 1111')) === '4111 1111 1111 1111', 'paste guard: a normal site is never asked');
  await pg.close();
}
await page.bringToFront();

await browser.close(); server.close();
