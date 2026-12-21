// GoGoChay — recognise Facebook posts that are ads (used when the user turns on
// "Hide sponsored posts on Facebook", off by default).
//
// Facebook breaks the label into scrambled pieces and renames its classes often, so this
// looks only at what it must keep readable: the link to "Why am I seeing this ad?"
// (/ads/about), the label ("Ad", "Sponsored", "Publicité"…) as a screen reader or a person
// sees it in the post header, and ad buttons ("Learn more"…) on a link that leaves Facebook.
// If Facebook changes its page, the worst case is that sponsored posts show again.
// Kept separate from content.js so the e2e test can run it on a local page.

(function (root) {
  // The label above a post: "Sponsored" in older layouts, just "Ad" in newer ones.
  const SPONSOR_WORDS = new Set(['sponsored', 'ad', 'sponsorisé', 'sponsorisée', 'sponsorise', 'publicité', 'commandité',
    'đượctàitrợ', 'quảngcáo', 'gesponsert', 'anzeige', 'werbung', 'patrocinado', 'patrocinada', 'anuncio', 'anúncio',
    'sponsorizzato', 'annuncio', 'gesponsord', 'advertentie', 'sponsorowane', 'reklama', 'sponzorováno', 'реклама',
    'sponsrad', 'annons', 'sponset', 'annonse', 'sponsoreret', 'annonce', 'sponsoroitu', 'mainos', 'χορηγούμενη',
    'διαφήμιση', 'sponsorlu', 'reklam', 'disponsori', 'bersponsor', 'iklan', '赞助内容', '贊助', '广告', '廣告', '広告',
    '광고', 'ได้รับการสนับสนุน', 'โฆษณา', 'ממומן', 'מודעה', 'ممول', 'إعلان']);
  // Buttons only ads carry ("Learn more", "Shop now"…), when they lead off Facebook.
  const CTA_WORDS = new Set(['learnmore', 'shopnow', 'signup', 'booknow', 'download', 'applynow', 'getoffer', 'installnow',
    'ordernow', 'getquote', 'contactus', 'subscribe', 'buynow', 'seemenu', 'getdirections', 'playgame', 'useapp',
    'enplussavoir', 'acheter', 'achetermaintenant', 'sinscrire', 'réserver', 'télécharger', 'commander', 'obtenirloffre',
    'nousconsulter', 'tìmhiểuthêm', 'muangay', 'đăngký', 'đặtngay', 'tảixuống', 'nhậnưuđãi', 'đặthàngngay', 'liênhệ',
    'mehrdazu', 'jetztkaufen', 'registrieren', 'másinformación', 'comprar', 'registrarte', 'scoprildipiù', 'acquista']);
  const squash = (t) => (t || '').replace(/[^\p{L}]/gu, '').toLowerCase();
  const shown = (el) => (el.innerText ?? el.textContent ?? '');
  const offFacebook = (href) => {
    try {
      const u = new URL(href, location.href);
      return !/(^|\.)(facebook|fb|messenger|instagram)\.com$/.test(u.hostname) || /^l[m]?\.facebook\.com$/.test(u.hostname);
    } catch { return false; }
  };

  function isSponsored(post) {
    if (post.querySelector('a[href*="/ads/about"], a[href*="ad_preferences"], a[href*="/ads/preferences"]')) return true;
    // Only the header, i.e. what comes before the post's text: a comment that just says "Ad" must not count.
    const all = post.querySelectorAll('*');
    let bodyStart = null;
    for (const el of all) {
      if (el.childElementCount === 0 && el.textContent.trim().length > 80) { bodyStart = el; break; }
    }
    const inHeader = (el) => !bodyStart || !!(el.compareDocumentPosition(bodyStart) & Node.DOCUMENT_POSITION_FOLLOWING);
    for (const el of post.querySelectorAll('[aria-label]')) {
      if (inHeader(el) && SPONSOR_WORDS.has(squash(el.getAttribute('aria-label')))) return true;
    }
    for (const el of post.querySelectorAll('[aria-labelledby]')) {
      if (!inHeader(el)) continue;
      for (const id of el.getAttribute('aria-labelledby').split(/\s+/)) {
        const ref = id && document.getElementById(id);
        if (ref && SPONSOR_WORDS.has(squash(shown(ref)))) return true;
      }
    }
    let n = 0;
    for (const el of post.querySelectorAll('a, [role="link"], [role="button"], svg text, span[dir], span')) {
      if (!inHeader(el)) break;
      if (el.textContent.length > 60) continue;
      if (++n > 120) break;
      if (SPONSOR_WORDS.has(squash(shown(el)))) return true;
    }
    // an ad's call-to-action button ("Learn more"…) on a post that links off Facebook
    // (a normal shared link has the link card, but never such a button)
    if ([...post.querySelectorAll('a[href]')].some((a) => offFacebook(a.getAttribute('href')))) {
      let m = 0;
      for (const el of post.querySelectorAll('[role="button"], a, span')) {
        if (el.textContent.length > 30) continue;
        if (++m > 300) break;
        if (CTA_WORDS.has(squash(shown(el)))) return true;
      }
    }
    return false;
  }


  const POSTS = '[aria-posinset], [data-pagelet^="FeedUnit"], div[role="article"]';
  const sponsorName = (post) => post.querySelector('h2, h3, h4, strong')?.textContent.replace(/\s+/g, ' ').trim().slice(0, 60) || '';

  root.GoGoChayFB = { isSponsored, sponsorName, POSTS };
})(typeof self !== 'undefined' ? self : globalThis);
