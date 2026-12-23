// GoGoChay — two small guards, both offline:
//
//  * ClickFix: fake "I'm not a robot" pages copy a command into your clipboard and ask
//    you to paste it into the Windows Run box (Win+R), PowerShell or the Terminal. That
//    command installs malware. classifyCommand() tells such a copy from a normal one.
//  * Paste guard: sensitiveKind() recognises a card number (Luhn check) or an IBAN
//    (mod-97 check) in pasted text, so a page with an address warning can ask first.
//
// Pure functions; used by content.js and by the unit tests (Node).

(function (root) {
  // Commands that download or run code. Kept to what ClickFix campaigns actually use.
  const DANGER = [
    /\b(powershell|pwsh)(\.exe)?\b/i,
    /\bmshta(\.exe)?\b/i,
    /\b(cmd(\.exe)?)\s+\/[ck]\b/i,
    /\b(rundll32|regsvr32|certutil|bitsadmin|wscript|cscript|forfiles|conhost)(\.exe)?\b/i,
    /\bmsiexec(\.exe)?\b[^\n]*\bhttps?:/i,
    /\b(iex|invoke-expression|invoke-webrequest|iwr|irm|invoke-restmethod|start-process|downloadstring)\b/i,
    /-e(nc(odedcommand)?)?\s+[A-Za-z0-9+/=]{20,}/i,
    /\b(curl|wget)\b[^\n|]*\|\s*(sudo\s+)?(ba|z|da)?sh\b/i,
    /\b(ba|z)?sh\s+-c\s+["']?\$\((curl|wget)\b/i,
    /\bosascript\b/i,
    /\bbase64\s+(-d|-D|--decode)\b[^\n]*\|\s*(ba|z)?sh\b/i,
    /\becho\s+[A-Za-z0-9+/=]{40,}\s*\|\s*base64/i,
  ];
  // What only ClickFix pages say: open Run / Spotlight / Terminal and paste, or a fake
  // "I'm not a robot" check. Kept narrow on purpose: install guides (brew.sh…) also
  // say "paste in Terminal", and they must keep working.
  const INSTRUCTIONS = new RegExp([
    'win(dows)?\\s*(key|logo)?\\s*\\+\\s*r\\b', '⊞\\s*\\+?\\s*r\\b', 'touche\\s+windows', 'phím\\s+windows',
    '(cmd|command|⌘)\\s*\\+\\s*space', 'run\\s+dialog', 'boîte\\s+(de\\s+dialogue\\s+)?exécuter', 'hộp\\s+run',
    'verify\\s+you\\s+are\\s+(a\\s+)?human', "i'?\\s*a?m\\s+not\\s+a\\s+robot", 'vérifie[rz]?\\s+que\\s+vous\\s+(n.)?êtes',
    'je\\s+ne\\s+suis\\s+pas\\s+un\\s+robot', 'tôi\\s+không\\s+phải\\s+(là\\s+)?robot', 'verification\\s+id', 'captcha',
  ].join('|'), 'i');
  // The trick of hiding a fake "verification" comment after the real command.
  const DISGUISE = /(#|\brem\b|::)\s*.{0,40}(robot|human|humain|captcha|verif|vérif|cloudflare|xác\s*minh)/i;

  const squeeze = (t) => String(t || '').replace(/\s+/g, ' ').trim();

  /**
   * @param text      what a page put in the clipboard
   * @param pageText  the visible text of the page (document.body.innerText)
   * @returns { danger, block } — block: replace it and warn
   */
  function classifyCommand(text, pageText = '') {
    const t = String(text || '');
    if (t.length < 6 || t.length > 20000) return { danger: false, block: false };
    const danger = DANGER.some((re) => re.test(t));
    if (!danger) return { danger: false, block: false };
    const head = squeeze(t).slice(0, 60);
    const visible = head.length > 0 && squeeze(pageText).includes(head);
    const block = !visible || INSTRUCTIONS.test(pageText) || DISGUISE.test(t);
    return { danger, block };
  }

  function luhn(digits) {
    let sum = 0;
    for (let i = 0; i < digits.length; i++) {
      let d = digits.charCodeAt(digits.length - 1 - i) - 48;
      if (i % 2 === 1) { d *= 2; if (d > 9) d -= 9; }
      sum += d;
    }
    return sum % 10 === 0;
  }

  function isCardNumber(text) {
    const t = String(text || '').trim();
    if (!/^[\d][\d \-]{11,22}[\d]$/.test(t)) return false;
    const digits = t.replace(/[ -]/g, '');
    return digits.length >= 13 && digits.length <= 19 && /^[2-6]/.test(digits) && luhn(digits);
  }

  function isIban(text) {
    const t = String(text || '').replace(/\s+/g, '').toUpperCase();
    if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(t)) return false;
    const moved = t.slice(4) + t.slice(0, 4);
    let rest = 0;
    for (const ch of moved) {
      const v = ch >= 'A' ? String(ch.charCodeAt(0) - 55) : ch;
      for (const d of v) rest = (rest * 10 + (d.charCodeAt(0) - 48)) % 97;
    }
    return rest === 1;
  }

  /** 'card' | 'iban' | null */
  const sensitiveKind = (text) => (isCardNumber(text) ? 'card' : isIban(text) ? 'iban' : null);

  root.GoGoChayGuard = { classifyCommand, isCardNumber, isIban, sensitiveKind };
})(typeof self !== 'undefined' ? self : globalThis);
