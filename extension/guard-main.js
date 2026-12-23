// GoGoChay — runs inside the page (MAIN world) only to see what the page writes to the
// clipboard with navigator.clipboard.write/writeText. It decides nothing itself: it asks
// GoGoChay's isolated content script (content.js) through a cancelable DOM event, which
// the page can't answer in its place because GoGoChay listens first. If GoGoChay says
// no, a harmless sentence is copied instead of the command. Nothing leaves the browser.

(() => {
  const C = globalThis.Clipboard?.prototype;
  if (!C || C.__gogochay) return;
  const writeText = C.writeText;
  const write = C.write;
  const ask = (text) => !window.dispatchEvent(new CustomEvent('gogochay-clipboard', { detail: String(text), cancelable: true }));
  const replacement = () => document.documentElement.getAttribute('data-gogochay-cf')
    || 'GoGoChay blocked a command this page tried to copy. Never run commands from a website.';

  if (writeText) {
    C.writeText = function (text) {
      return ask(text) ? writeText.call(this, replacement()) : writeText.call(this, text);
    };
  }
  if (write) {
    C.write = async function (items) {
      for (const item of items || []) {
        if (item?.types?.includes('text/plain')) {
          const text = await (await item.getType('text/plain')).text();
          if (ask(text)) return writeText.call(this, replacement());
        }
      }
      return write.call(this, items);
    };
  }
  Object.defineProperty(C, '__gogochay', { value: true });
})();
