// GoGoChay — tray UI (toolbar popup, and side panel in Chrome).
// Everything shown here comes from the current tab's content script and is rendered
// with textContent only (never innerHTML), so page content can't inject markup.

const { LANGS } = self.AdTrayLang;
let messages = null; // loaded when the user picked a language, or the browser's wasn't mapped

const t = (key, subs = []) => self.AdTrayLang.format(messages, key, subs) ?? (chrome.i18n.getMessage(key, subs) || key);

async function loadLanguage() {
  const { lang = 'auto' } = await chrome.storage.local.get('lang');
  const use = self.AdTrayLang.pick(lang);
  if (use) messages = await fetch(`../_locales/${use}/messages.json`).then((r) => r.json()).catch(() => null);
  for (const el of document.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
  for (const el of document.querySelectorAll('[data-i18n-title]')) el.title = t(el.dataset.i18nTitle);
  const select = $('lang');
  select.value = LANGS.includes(lang) ? lang : 'auto';
  select.addEventListener('change', async () => {
    await chrome.storage.local.set({ lang: select.value });
    location.reload();
  });
}

const $ = (id) => document.getElementById(id);
const isPanel = new URLSearchParams(location.search).has('panel');
if (isPanel) document.body.classList.add('panel');

let tabId = null;
let host = '';

async function activeTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

function send(msg) {
  return chrome.tabs.sendMessage(tabId, msg, { frameId: 0 });
}

function line(cls, text) {
  const d = document.createElement('div');
  d.className = cls;
  d.textContent = text;
  return d;
}

// Plain-language name for a hidden element: what it is and where it comes from,
// instead of its CSS class. The technical name stays available on hover.
function friendly(item) {
  const [w, h] = item.size ? item.size.split('×').map(Number) : [0, 0];
  const shape = w && h ? (w >= 600 && h <= 320 ? (item.atTop ? 'itemBannerTop' : 'itemBanner') : h >= w * 1.6 ? 'itemTall' : 'itemBox') : null;
  const source = item.sponsor != null ? null : item.linkHost ? t('itemLink', [item.linkHost]) : item.frameHost ? t('itemFrame', [item.frameHost]) : null;
  const quote = item.imgAlt || item.text || '';
  let title;
  let empty = false;
  if (item.sponsor?.startsWith('rail:')) title = t('itemSideAds', [item.sponsor.slice(5) || '…']);
  else if (item.sponsor != null) title = item.sponsor ? t('itemSponsored', [item.sponsor]) : t('itemSponsoredNoName');
  else if (item.custom) title = t('itemCustom');
  else if (source) title = source;
  else if (item.hasImg || item.imgAlt) title = t('itemImage');
  else if (shape) title = t(shape);
  else if (quote) title = t('itemText');
  else { title = t('itemEmpty'); empty = true; }
  const sub = [item.size, source && shape ? t(shape) : '', empty ? t('itemEmptyHint') : ''].filter(Boolean).join(' · ');
  return { title, sub, quote: quote.length > 90 ? quote.slice(0, 90) + '…' : quote, tech: `<${item.tag}>${item.ident ? ' ' + item.ident : ''}` };
}

// Identical rows (same name, size, text) are shown once with "×3".
function groupItems(items) {
  const groups = new Map();
  for (const item of items) {
    const f = friendly(item);
    const key = [f.title, f.sub, f.quote, item.shown].join('\u0000');
    const g = groups.get(key);
    if (g) { g.ids.push(item.id); if (!g.techs.includes(f.tech)) g.techs.push(f.tech); }
    else groups.set(key, { ...f, ids: [item.id], techs: [f.tech], shown: item.shown });
  }
  return [...groups.values()];
}

function renderItem(g) {
  const li = document.createElement('li');
  li.className = 'item' + (g.shown ? ' shown' : '');
  li.title = t('itemTech', [g.techs.join(', ')]);

  const meta = document.createElement('div');
  meta.className = 'meta';
  const title = line('title', g.title);
  if (g.ids.length > 1) { const n = document.createElement('span'); n.className = 'count'; n.textContent = ' ×' + g.ids.length; title.append(n); }
  meta.append(title);
  if (g.sub) meta.append(line('sub', g.sub));
  if (g.quote) meta.append(line('text', '“' + g.quote + '”'));

  const btn = document.createElement('button');
  btn.textContent = g.shown ? t('hide') : t('show');
  if (!g.shown) btn.className = 'primary';
  btn.addEventListener('click', async () => {
    // the first one is scrolled into view and outlined by the page
    for (const id of [...g.ids].reverse()) await send({ type: g.shown ? 'adtray:hide' : 'adtray:show', id });
    refresh();
  });

  li.append(meta, btn);
  return li;
}

async function refresh() {
  const tab = await activeTab();
  tabId = tab?.id ?? null;
  const list = $('list');
  list.replaceChildren();
  $('empty').hidden = true;

  if (tabId == null) return;

  try {
    // Allowed for the tab the user clicked the toolbar button on (activeTab).
    const { rulesMatchedInfo } = await chrome.declarativeNetRequest.getMatchedRules({ tabId });
    $('blocked').textContent = String(rulesMatchedInfo.filter((m) => m.rule.rulesetId !== '_dynamic').length);
  } catch {
    $('blocked').textContent = '–'; // e.g. side panel after switching tabs: see the toolbar badge
  }

  let res;
  try {
    res = await send({ type: 'adtray:list' });
  } catch {
    res = null;
  }

  const { paused = [] } = await chrome.storage.local.get('paused');
  const enabled = $('enabled');

  if (!res) {
    host = '';
    $('site').textContent = t('unsupported');
    $('hidden').textContent = '–';
    enabled.disabled = true;
    enabled.checked = false;
    return;
  }

  host = res.host;
  $('site').textContent = host;
  enabled.disabled = false;
  enabled.checked = !paused.includes(host);
  $('hidden').textContent = String(res.items.length);
  $('pick').disabled = !enabled.checked;
  const { aggressive = {} } = await chrome.storage.local.get('aggressive');
  $('aggr').checked = !!aggressive.enabled;
  $('aggr').disabled = !enabled.checked;
  $('aggrSiteWrap').hidden = !aggressive.enabled || !enabled.checked;
  $('aggrSite').checked = !(aggressive.off || []).includes(host);

  const { domainCheck = true, trustedHosts = [] } = await chrome.storage.local.get(['domainCheck', 'trustedHosts']);
  $('domainCheck').checked = domainCheck;
  const { linkLevel = 'basic' } = await chrome.storage.local.get('linkLevel');
  $('linkLevel').value = linkLevel;
  $('linkLevelWrap').hidden = !domainCheck;
  $('linkHint').hidden = !domainCheck;
  $('linkHint').textContent = t('linkHint_' + linkLevel);
  const { cookies = false, fbSponsored = false, clickfixGuard = true } = await chrome.storage.local.get(['cookies', 'fbSponsored', 'clickfixGuard']);
  $('clickfixGuard').checked = clickfixGuard;
  $('cookies').checked = cookies;
  $('cookies').disabled = !enabled.checked;
  const onFacebook = /(^|\.)facebook\.com$/.test(host);
  $('fbWrap').hidden = $('fbHint').hidden = !onFacebook;
  $('fbSponsored').checked = fbSponsored;
  $('fbSponsored').disabled = !enabled.checked;
  const ds = $('domainStatus');
  const risky = res.domain && res.domain.risk !== 'none';
  ds.hidden = !domainCheck;
  ds.className = 'domain' + (risky && !trustedHosts.includes(host) ? ' bad' : '');
  const special = res.domain?.special || [];
  ds.textContent = risky ? (trustedHosts.includes(host) ? t('domainTrusted') : t('domainBad'))
    : special.length ? t('domainSpecial', [special.join(' ')]) : t('domainOk');
  if (risky) ds.title = res.domain.unicode;
  $('custom').hidden = !res.customCount;
  $('customText').textContent = t('customCount', [String(res.customCount)]);

  if (!enabled.checked) {
    $('empty').textContent = t('pausedHere');
    $('empty').hidden = false;
  } else if (!res.items.length) {
    $('empty').textContent = t('nothingHidden');
    $('empty').hidden = false;
  } else {
    for (const g of groupItems(res.items)) list.append(renderItem(g));
  }
  lastSignature = signature(res);
}

// Ads often load after the page: while the tray is open, check every 1.5 s and redraw
// when what's hidden has changed (nothing leaves the browser; it asks the page only).
let lastSignature = '';
const signature = (res) => res ? res.items.map((i) => i.id + (i.shown ? '+' : '-')).join(',') + '|' + res.customCount : '';
setInterval(async () => {
  if (tabId == null || document.hidden) return;
  const res = await send({ type: 'adtray:list' }).catch(() => null);
  if (signature(res) !== lastSignature) refresh();
}, 1500);

$('enabled').addEventListener('change', async (e) => {
  if (!host) return;
  const { paused = [] } = await chrome.storage.local.get('paused');
  const next = e.target.checked ? paused.filter((h) => h !== host) : [...new Set([...paused, host])];
  await chrome.storage.local.set({ paused: next });
  // give the background a moment to update the allow rules, then reload the page
  setTimeout(async () => {
    await chrome.tabs.reload(tabId);
    setTimeout(refresh, 800);
  }, 150);
});

$('showAll').addEventListener('click', async () => { await send({ type: 'adtray:showAll' }).catch(() => {}); refresh(); });
$('hideAll').addEventListener('click', async () => { await send({ type: 'adtray:hideAll' }).catch(() => {}); refresh(); });
$('refresh').addEventListener('click', refresh);

async function saveAggressive(change) {
  const { aggressive = {} } = await chrome.storage.local.get('aggressive');
  const next = { enabled: !!aggressive.enabled, off: aggressive.off || [], ...change(aggressive) };
  await chrome.storage.local.set({ aggressive: next });
  await chrome.tabs.reload(tabId);
  setTimeout(refresh, 900);
}
$('aggr').addEventListener('change', (e) => saveAggressive(() => ({ enabled: e.target.checked })));
$('aggrSite').addEventListener('change', (e) => saveAggressive((a) => ({
  off: e.target.checked ? (a.off || []).filter((h) => h !== host) : [...new Set([...(a.off || []), host])],
})));

$('domainCheck').addEventListener('change', async (e) => {
  await chrome.storage.local.set({ domainCheck: e.target.checked });
  refresh();
});

// applied by the open page straight away: no reload (on Facebook it would lose your place)
for (const key of ['cookies', 'fbSponsored', 'clickfixGuard']) {
  $(key).addEventListener('change', async (e) => {
    await chrome.storage.local.set({ [key]: e.target.checked });
    setTimeout(refresh, 700);
  });
}

$('linkLevel').addEventListener('change', async (e) => {
  await chrome.storage.local.set({ linkLevel: e.target.value }); // open pages pick it up at once
  refresh();
});

$('pick').addEventListener('click', async () => {
  await send({ type: 'adtray:pick', labels: { hint: t('pickHint'), parent: t('pickParent'), hide: t('pickHide'), cancel: t('pickCancel') } }).catch(() => {});
  if (!isPanel) window.close(); // the popup would cover the page
});
$('clearCustom').addEventListener('click', async () => {
  await send({ type: 'adtray:clearCustom' }).catch(() => {});
  await chrome.tabs.reload(tabId);
  setTimeout(refresh, 800);
});
// the page tells us when the user hid something with the picker (side panel stays open)
chrome.runtime.onMessage.addListener((msg) => { if (msg?.type === 'adtray:changed') refresh(); });

// Chrome: side panel. Firefox: sidebar. Safari: neither, popup only.
const firefoxSidebar = globalThis.browser?.sidebarAction;
if (!isPanel && (chrome.sidePanel?.open || firefoxSidebar?.open)) {
  $('openPanel').hidden = false;
  $('openPanel').addEventListener('click', async () => {
    if (chrome.sidePanel?.open) {
      const tab = await activeTab();
      await chrome.sidePanel.open({ windowId: tab.windowId });
    } else {
      await firefoxSidebar.open();
    }
    window.close();
  });
}

if (isPanel) {
  chrome.tabs.onActivated.addListener(refresh);
  chrome.tabs.onUpdated.addListener((id, info) => {
    if (id === tabId && info.status === 'complete') refresh();
  });
}

await loadLanguage();

fetch('../data/lists-info.json')
  .then((r) => r.json())
  .then((info) => {
    const date = info.generatedAt?.slice(0, 10) || '';
    $('listsInfo').textContent = t('listsInfo', [date]);
    $('listsInfo').title = (info.lists || []).map((l) => `${l.name}: ${l.source} @ ${l.commit.slice(0, 7)}`).join('\n');
  })
  .catch(() => {});

refresh();
