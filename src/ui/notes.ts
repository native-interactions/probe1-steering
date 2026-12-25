import { h } from './dom';
import { icon } from './icons';

/** "What is this?" as a layer: the article of the page the link leads to. Without it the link is an ordinary link. */
export function createLayer(link: HTMLAnchorElement) {
  const close = h('button', { type: 'button', class: 'close', 'aria-label': 'Close' }, icon('close', 16));
  const scroll = h('div', { class: 'scroll' });
  const el = h('dialog', { class: 'layer', 'aria-label': 'What is this?' }, scroll, close);
  close.addEventListener('click', () => el.close());
  // The content fills the dialog, so only the backdrop has the dialog itself as target.
  el.addEventListener('click', (e) => e.target === el && el.close());

  async function open() {
    el.showModal();
    if (scroll.querySelector('.about')) return;
    scroll.replaceChildren(h('p', { class: 'waiting' }, h('span', { class: 'dots', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')), 'One moment…'));
    try {
      const response = await fetch(link.href);
      const article = new DOMParser().parseFromString(await response.text(), 'text/html').querySelector('.about');
      if (!article) throw new Error('No text');
      // Written for the page the article comes from, so its addresses are read from there.
      for (const img of article.querySelectorAll('img')) img.src = new URL(img.getAttribute('src')!, link.href).href;
      for (const a of article.querySelectorAll('a')) a.href = new URL(a.getAttribute('href')!, link.href).href;
      const title = article.querySelector('h1')!;
      title.tabIndex = -1;
      scroll.replaceChildren(document.adoptNode(article));
      title.focus({ preventScroll: true });
    } catch {
      location.href = link.href;
    }
  }
  link.addEventListener('click', (e) => {
    // A new tab or window is the visitor's own choice. On a small screen the page itself is easier to read.
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || innerWidth < 900) return;
    e.preventDefault();
    void open();
  });
  return { el, open: () => void open(), close: () => el.close() };
}

const SEEN = 'probe1-note-seen';
const seen = () => {
  try {
    return localStorage.getItem(SEEN) !== null;
  } catch {
    return false;
  }
};

/** The window in which the probe is shown. The same line as in style.css, turned around. */
const SMALL = '(max-width: 899px), (pointer: coarse) and (hover: none) and (max-height: 599px)';

/** Once, on the first visit: what this is and what to expect. Nothing about how to use it. Nothing else can be used before it is read. */
export function firstNote(count: number, more: () => void) {
  if (seen()) return;
  const got = h('button', { type: 'button', class: 'pill yes' }, 'Okay, I understand');
  const what = h('button', { type: 'button', class: 'pill' }, 'What is this?');
  const el = h(
    'dialog',
    { class: 'first', 'aria-labelledby': 'first-title', 'aria-describedby': 'first-text' },
    h('h2', { id: 'first-title', tabindex: '-1', autofocus: '' }, 'This is a probe, not a product.'),
    h('p', { id: 'first-text' }, `An exploratory proof of concept from Native Interactions. It holds ${count} films, their scores are a model’s estimates, and a small free model reads what you type. Things will break.`),
    h('div', { class: 'choices' }, got, what),
  );
  // Not on a small screen, which shows its own text. When the window grows, the note is there.
  const small = matchMedia(SMALL);
  const fit = () => (small.matches ? el.close() : el.open || el.showModal());
  // Escape does not close it. The browser would let a second one through, so the key itself is kept from it.
  el.addEventListener('keydown', (e) => e.key === 'Escape' && e.preventDefault());
  el.addEventListener('cancel', (e) => e.preventDefault());
  got.addEventListener('click', () => {
    small.removeEventListener('change', fit);
    el.close();
    el.remove();
    try {
      localStorage.setItem(SEEN, '1');
    } catch {
      // Storage is switched off: the note comes back on the next visit.
    }
  });
  what.addEventListener('click', more);
  small.addEventListener('change', fit);
  document.body.append(el);
  fit();
}

/** What a phone or a narrow window sees: a drawn still, no film pictures, and what this is. */
export function smallScreen() {
  const still = document.createElement('template');
  // Our own markup: the middle tile and its neighbours, in the four greens of the probe.
  still.innerHTML = `<svg viewBox="0 0 320 180" aria-hidden="true"><rect width="320" height="180" rx="12" fill="#0f1f1a"/><g fill="#2f5d50"><rect x="-22" y="14" width="66" height="37" rx="7"/><rect x="66" y="8" width="84" height="47" rx="8"/><rect x="170" y="8" width="84" height="47" rx="8"/><rect x="276" y="14" width="66" height="37" rx="7"/><rect x="-22" y="129" width="66" height="37" rx="7"/><rect x="66" y="125" width="84" height="47" rx="8"/><rect x="170" y="125" width="84" height="47" rx="8"/><rect x="276" y="129" width="66" height="37" rx="7"/></g><g fill="#7fae8f"><rect x="8" y="68" width="78" height="44" rx="8"/><rect x="234" y="68" width="78" height="44" rx="8"/></g><rect x="103" y="58" width="114" height="64" rx="11" fill="#dfeedd"/></svg>`;
  return h(
    'div',
    { class: 'note' },
    still.content.firstChild!,
    h('p', {}, 'Probe 1 is a screen full of films that you steer by dragging and by typing. It needs a wide screen. Open this link on a computer, or ', h('a', { href: 'about/' }, 'read what it is about'), '.'),
  );
}
