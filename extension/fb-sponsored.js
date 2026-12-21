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
  // Text as a person sees it. Facebook may draw the label as an SVG that only *refers*
  // (<use href="#id">) to a text kept elsewhere in the page: follow those references.
  function shown(el) {
    let t = el.innerText ?? el.textContent ?? '';
    if (el instanceof SVGElement && !t.trim()) t = el.textContent || '';
    for (const u of el.matches?.('use') ? [el] : el.querySelectorAll?.('use') || []) {
      const id = (u.getAttribute('href') || u.getAttribute('xlink:href') || '').replace(/^#/, '');
      const ref = id && document.getElementById(id);
      if (ref) t += ref.textContent;
    }
    return t;
  }
  // The small grey site name of a link card ("AMAZON.FR"): ads and shared links have one.
  const DOMAIN_CAPTION = /^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i;
  const offFacebook = (href) => {
    if (!/^https?:\/\//i.test(href || '')) return false; // "/messages/…", "#", "?__cft__…": Facebook's own pages
    try {
      const u = new URL(href, location.href);
      return !/(^|\.)(facebook|fb|messenger|instagram)\.com$/.test(u.hostname) || /^l[m]?\.facebook\.com$/.test(u.hostname);
    } catch { return false; }
  };

  function isSponsored(post) {
    if (post.querySelector('a[href*="/ads/about"], a[href*="ad_preferences"], a[href*="/ads/preferences"]')) return true;
    // The ad's button ("Order now", "Jouer"…) sits in a box Facebook marks for its own ad
    // rendering, and draws its text as an SVG. Normal posts, shared links included, don't have it.
    if (post.querySelector('[data-ad-rendering-role^="cta"]')) return true;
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
    for (const el of post.querySelectorAll('a, [role="link"], [role="button"], svg, span[dir], span')) {
      if (!inHeader(el)) break;
      if (el.textContent.length > 60) continue;
      if (++n > 120) break;
      if (SPONSOR_WORDS.has(squash(shown(el)))) return true;
    }
    // an ad's call-to-action button ("Learn more", "Order now"…) on a link card. Facebook
    // fills in the card's real address only on hover, so the card is also recognised by
    // its site-name caption. A normal shared link has the card, but never such a button.
    const hasCard = [...post.querySelectorAll('a[href]')].some((a) => offFacebook(a.getAttribute('href')))
      || [...post.querySelectorAll('span, div')].some((el) => el.childElementCount === 0 && DOMAIN_CAPTION.test(el.textContent.trim()));
    if (hasCard) {
      let m = 0;
      for (const el of post.querySelectorAll('[role="button"], a, span')) {
        if (el.textContent.length > 30) continue;
        if (++m > 300) break;
        if (CTA_WORDS.has(squash(shown(el)))) return true;
      }
    }
    return false;
  }


  // A feed post: Safari gets aria-posinset on it, Chrome only data-virtualized (2026).
  const POSTS = '[aria-posinset], [data-virtualized], [data-pagelet^="FeedUnit"], div[role="article"]';
  const sponsorName = (post) => post.querySelector('h2, h3, h4, strong, [data-ad-rendering-role="profile_name"]')
    ?.textContent.replace(/\s+/g, ' ').trim().slice(0, 60) || '';

  // The feed post a node belongs to (not a comment inside it).
  // Never climbs to a box that holds more than one post (that would hide the whole feed).
  const onePost = (el) => el.querySelectorAll('[data-ad-rendering-role="profile_name"]').length <= 1;
  function postOf(node) {
    let post = node.closest(POSTS);
    if (post && !onePost(post)) return null;
    for (let up = post?.parentElement?.closest(POSTS); up && onePost(up); up = up.parentElement?.closest(POSTS)) post = up;
    return post;
  }

  // Facebook first inserts an empty post, then fills it in over several seconds (and
  // empties it again when it scrolls far away). So a post is checked again every time
  // its content changes, not a fixed number of times.
  const seen = new WeakMap(); // post -> size of its content when last checked
  /** Finds ad posts under `root` that aren't marked yet; calls mark(post, sponsorName). */
  // The "Sponsored" box in the right column: a <section> in the complementary area whose
  // links all leave Facebook (through l.facebook.com in Chrome, straight to the
  // advertiser in Safari). Contacts, birthdays and group chats there only link inside
  // Facebook, so they are never touched.
  function railAds(root) {
    const found = new Set();
    for (const sec of root.querySelectorAll('[role="complementary"] section')) {
      const links = [...sec.querySelectorAll('a[href]')];
      if (links.length && links.every((l) => offFacebook(l.getAttribute('href')))) found.add(sec);
    }
    return [...found];
  }
  const railName = (sec) => 'rail:' + [...sec.querySelectorAll('div, span')]
    .filter((e) => e.childElementCount === 0 && DOMAIN_CAPTION.test(e.textContent.trim()))
    .map((e) => e.textContent.trim()).slice(0, 3).join(', ');

  function scan(root, isMarked, mark) {
    for (const sec of railAds(root)) if (!isMarked(sec)) mark(sec, railName(sec));
    // fast path: the "Why am I seeing this ad?" link
    for (const a of root.querySelectorAll('a[href*="/ads/about"], a[href*="ad_preferences"]')) {
      const post = postOf(a);
      if (post && !isMarked(post)) mark(post, sponsorName(post));
    }
    for (const post of root.querySelectorAll(POSTS)) {
      if (isMarked(post) || postOf(post) !== post) continue;
      const size = post.textContent.length + post.querySelectorAll('a[href]').length * 1000;
      if (seen.get(post) === size) continue;
      seen.set(post, size);
      if (size > 0 && isSponsored(post)) mark(post, sponsorName(post));
    }
  }

  root.GoGoChayFB = { isSponsored, sponsorName, scan, POSTS };
})(typeof self !== 'undefined' ? self : globalThis);
