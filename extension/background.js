// GoGoChay — background service worker.
// Responsibilities (and nothing else):
//   * show the number of blocked requests on the toolbar badge (computed by the browser)
//   * turn the user's "paused sites" list into allow rules
//   * switch the optional cookie-banner list on or off, and hand its selectors to a page
// It makes no network requests and never reads page content.

const PAUSE_PRIORITY = 100; // above every EasyList rule (max 3)

async function syncPausedSites() {
  const { paused = [] } = await chrome.storage.local.get('paused');
  const existing = await chrome.declarativeNetRequest.getDynamicRules();
  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: existing.map((r) => r.id),
    addRules: paused.map((host, i) => ({
      id: i + 1,
      priority: PAUSE_PRIORITY,
      action: { type: 'allowAllRequests' },
      condition: { requestDomains: [host], resourceTypes: ['main_frame', 'sub_frame'] },
    })),
  });
}

async function init() {
  try {
    await chrome.declarativeNetRequest.setExtensionActionOptions({ displayActionCountAsBadgeText: true });
  } catch {
    // Not supported in every browser (e.g. some Safari versions) — badge is optional.
  }
  try {
    await chrome.action.setBadgeBackgroundColor({ color: '#1b7f4a' });
  } catch { /* optional */ }
  await syncPausedSites();
  await syncCookieList();
}

// ---- optional: cookie banners (off by default) --------------------------------
// The network part is a static ruleset shipped disabled; the hiding part is a list of
// selectors in data/cookies.json, read from the extension itself (never downloaded).
async function syncCookieList() {
  const { cookies = false } = await chrome.storage.local.get('cookies');
  try {
    await chrome.declarativeNetRequest.updateEnabledRulesets(cookies ? { enableRulesetIds: ['cookies'] } : { disableRulesetIds: ['cookies'] });
  } catch { /* the hiding part still works */ }
}

let cookieData = null;
async function cookieSelectors(host) {
  cookieData ??= await fetch(chrome.runtime.getURL('data/cookies.json')).then((r) => r.json());
  const chain = [host];
  for (let parts = host.split('.').slice(1); parts.length >= 2; parts = parts.slice(1)) chain.push(parts.join('.'));
  const on = (list) => chain.some((h) => list.includes(h));
  if (on(cookieData.elemHide)) return [];
  const set = new Set(on(cookieData.genericHide) ? [] : cookieData.generic);
  for (const h of chain) for (const sel of cookieData.specific[h] || []) set.add(sel);
  for (const h of chain) for (const sel of cookieData.exceptions[h] || []) set.delete(sel);
  return [...set];
}

chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  await init();
  // first install only: show what GoGoChay does (a local page, nothing is downloaded)
  if (reason === 'install') chrome.tabs.create({ url: chrome.runtime.getURL('welcome/welcome.html') });
});
chrome.runtime.onStartup.addListener(init);
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.paused) syncPausedSites();
  if (area === 'local' && changes.cookies) syncCookieList();
});

// The in-page warning asks for its strings in the chosen language. Only our own
// content scripts can send this; only our own locale files are returned.
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  // a ClickFix copy caught inside a frame: show the warning in the tab's top frame
  if (msg?.type === 'gogochay:clickfix' && sender.id === chrome.runtime.id && sender.tab?.id != null) {
    chrome.tabs.sendMessage(sender.tab.id, { type: 'gogochay:clickfix', text: String(msg.text || '').slice(0, 300) }, { frameId: 0 }).catch(() => {});
    return false;
  }
  if (msg?.type === 'adtray:cookieSelectors' && sender.id === chrome.runtime.id) {
    cookieSelectors(String(msg.host || '').toLowerCase()).then(reply, () => reply([]));
    return true;
  }
  if (msg?.type !== 'adtray:messages' || sender.id !== chrome.runtime.id) return false;
  if (!['en', 'vi', 'fr'].includes(msg.lang)) { reply(null); return false; }
  fetch(chrome.runtime.getURL(`_locales/${msg.lang}/messages.json`))
    .then((r) => r.json())
    .then(reply, () => reply(null));
  return true; // async reply
});
