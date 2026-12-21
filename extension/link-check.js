// GoGoChay — check a link *before* you click it.
//
// Two tricks are caught, both offline (nothing is sent anywhere):
//   * the link really goes to a fake address: "paypa1.com", "pаypal.com" with a Cyrillic "а"…
//     Links wrapped by Facebook, Messenger, Instagram, YouTube or Google are unwrapped
//     first, so the real destination is checked, not the redirect page.
//   * the link *shows* one site but goes to another: text "vietcombank.com.vn",
//     real target "vietcombank-xacminh.top".
// Uses domain-check.js (AdTrayDomain). Works in the browser and in Node (unit tests).

(function (root) {
  // Redirect pages that carry the real destination in a query parameter.
  const WRAPPERS = [
    { host: /(^|\.)(facebook|messenger)\.com$/, path: /^\/l\.php$/, param: ['u'] },
    { host: /^l\.instagram\.com$/, path: /^\/?$/, param: ['u'] },
    { host: /(^|\.)youtube\.com$/, path: /^\/redirect$/, param: ['q'] },
    { host: /(^|\.)google\.[a-z.]+$/, path: /^\/url$/, param: ['q', 'url'] },
  ];
  // Short links we cannot open without a network call: the text they show is not checked
  // against them (on X/Twitter every link is t.co while the text shows the real site).
  const SHORTENERS = /^(t\.co|bit\.ly|tinyurl\.com|goo\.gl|ow\.ly|buff\.ly|lnkd\.in|fb\.me|youtu\.be|is\.gd|rebrand\.ly|cutt\.ly|shorturl\.at|s\.id|t\.ly)$/;
  // Common endings, so "Node.js" or "index.html" are not taken for web addresses.
  const TLDS = /^(com|net|org|info|biz|fr|vn|uk|de|be|ch|eu|us|ca|io|co|me|app|dev|shop|store|online|site|xyz|top|club|vip|live|link|click|asia|cc|tk|ru|cn|it|es|nl|pl|pt|gov|edu|mobi|pro|tv|in|jp|kr|sg|au|nz)$/i;

  function parse(href, base) {
    try {
      const u = new URL(href, base);
      return /^https?:$/.test(u.protocol) ? u : null;
    } catch { return null; }
  }

  /** The address a link really leads to, with known redirect wrappers removed. */
  function destination(href, base) {
    let u = parse(href, base);
    for (let i = 0; u && i < 3; i++) {
      const w = WRAPPERS.find((x) => x.host.test(u.hostname) && x.path.test(u.pathname));
      const inner = w && w.param.map((p) => u.searchParams.get(p)).find(Boolean);
      const next = inner && parse(inner);
      if (!next) break;
      u = next;
    }
    return u;
  }

  /** If the visible text of a link is itself a web address, its host name; else null. */
  function shownHost(text) {
    let t = String(text || '').trim().replace(/[\u2026]+$|\.{3}$/, '').trim();
    if (!t || t.length > 300 || /\s/.test(t)) return null;
    const hasScheme = /^https?:\/\//i.test(t);
    if (!hasScheme && !/^[^/?#:@]+\.[^/?#:@.]+([/?#:].*)?$/.test(t)) return null;
    const u = parse(hasScheme ? t : 'http://' + t);
    if (!u || !u.hostname.includes('.') || /^[\d.]+$/.test(u.hostname)) return null;
    const tld = u.hostname.split('.').pop();
    if (!hasScheme && !/^www\./i.test(t) && !TLDS.test(tld) && !tld.startsWith('xn--')) return null;
    return u.hostname;
  }

  /**
   * @param check  AdTrayDomain.check (or a cached wrapper of it)
   * @returns null for non-web links, else { url, host, risk: 'none'|'warn'|'high', reasons, mismatch }
   */
  function inspect(href, text, base, domain = root.AdTrayDomain, check = domain.check) {
    const dest = destination(href, base);
    if (!dest) return null;
    const r = check(dest.hostname);
    const out = {
      url: dest.href, host: r.host, unicode: r.unicode, risk: r.risk, reasons: [...r.reasons],
      special: r.special || [], shortener: SHORTENERS.test(dest.hostname), mismatch: null,
    };
    const shown = shownHost(text);
    if (shown && !out.shortener) {
      const a = domain.registrableDomain(shown);
      const b = domain.registrableDomain(dest.hostname);
      if (a !== b) out.mismatch = { shown: domain.toUnicode(shown), real: r.unicode };
    }
    return out;
  }

  /**
   * How loud to be, by the level chosen in the tray:
   *   off   — links are not checked (the page address is still checked when it opens)
   *   basic — default: red + stop on clearly fake addresses; yellow note for text ≠ target
   *   high  — also stop text ≠ target and "paypal.com.xyz.top"-style addresses
   *   max   — also ask before any short link, or an address with characters outside a–z
   * @returns null (say nothing) or { ...res, risk: 'warn'|'high', reasons, quiet }
   *   quiet: stop on click but don't outline the link (e.g. every t.co link on X)
   */
  function rate(res, level = 'basic') {
    if (!res || level === 'off') return null;
    const strict = level === 'high' || level === 'max';
    let risk = res.risk === 'high' ? 'high' : res.risk === 'warn' ? (strict ? 'high' : 'warn') : 'none';
    const reasons = [...res.reasons];
    if (res.mismatch) {
      reasons.unshift({ type: 'mismatch', label: res.mismatch.shown, realDomain: res.mismatch.real });
      if (risk !== 'high') risk = strict ? 'high' : 'warn';
    }
    let quiet = false;
    if (level === 'max' && risk !== 'high') {
      if (res.shortener) {
        reasons.push({ type: 'shortener', label: res.unicode });
        risk = 'high';
        quiet = true;
      } else if (res.special.length) {
        const label = res.unicode.split('.').find((l) => [...l].some((c) => res.special.includes(c))) || res.unicode;
        reasons.push({ type: 'link-special', label, chars: res.special });
        risk = 'high';
      }
    }
    return risk === 'none' ? null : { ...res, risk, reasons, quiet };
  }

  const LEVELS = ['off', 'basic', 'high', 'max'];
  root.AdTrayLink = { destination, shownHost, inspect, rate, LEVELS };
})(typeof self !== 'undefined' ? self : globalThis);
