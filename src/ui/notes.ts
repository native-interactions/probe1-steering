import { h } from './dom';
import { icon } from './icons';
import { asked, choose, onChoice, terms } from './pictures';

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
      for (const back of article.querySelectorAll('.way-back')) back.remove();
      const title = article.querySelector('h1')!;
      title.tabIndex = -1;
      scroll.replaceChildren(document.adoptNode(article));
      title.focus({ preventScroll: true });
    } catch {
      location.href = link.href;
    }
  }
  const opens = (link: HTMLAnchorElement) => link.addEventListener('click', (e) => {
    // A new tab or window is the visitor's own choice. On a small screen the page itself is easier to read.
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || innerWidth < 900) return;
    e.preventDefault();
    void open();
  });
  opens(link);
  return { el, opens, close: () => el.close() };
}

/** The window in which the probe is shown. The same line as in style.css, turned around. */
const SMALL = '(max-width: 899px), (pointer: coarse) and (hover: none) and (max-height: 599px)';

/** Once: what this is, what to expect, and whether movie images may load. Nothing about how to use it. Nothing else can be used before it is read. */
export function firstNote(layer: (link: HTMLAnchorElement) => void) {
  if (asked()) return;
  const answer = (text: string, on: boolean) => {
    const button = h('button', { type: 'button', class: 'pill yes' }, text);
    button.addEventListener('click', () => choose(on));
    return button;
  };
  const what = h('a', { href: 'about/' }, 'What is this?');
  layer(what);
  const el = h(
    'dialog',
    { class: 'first', 'aria-labelledby': 'first-title', 'aria-describedby': 'first-text first-pictures' },
    h('h2', { id: 'first-title', tabindex: '-1', autofocus: '' }, 'Welcome to Probe 1'),
    h('p', { id: 'first-text' }, 'A screen full of movies that you steer by dragging and typing. It is an exploratory proof of concept from Native Interactions, so expect rough edges. A language model reads what you type, and it sometimes gets it wrong.'),
    h('p', { id: 'first-pictures' }, ...terms('privacy/')),
    h('div', { class: 'choices' }, answer('Show movie images', true), answer('Continue without images', false)),
    h('p', { class: 'what' }, what),
  );
  // Not on a small screen, which shows its own text. When the window grows, the note is there.
  const small = matchMedia(SMALL);
  const fit = () => (small.matches ? el.close() : el.open || el.showModal());
  // Escape does not close it. The browser would let a second one through, so the key itself is kept from it.
  el.addEventListener('keydown', (e) => e.key === 'Escape' && e.preventDefault());
  el.addEventListener('cancel', (e) => e.preventDefault());
  small.addEventListener('change', fit);
  // Here, or on the privacy page.
  onChoice(() => {
    if (!asked()) return;
    small.removeEventListener('change', fit);
    el.close();
    el.remove();
  });
  document.body.append(el);
  fit();
}

/** What a phone or a narrow window sees: a drawn still, no movie images, and what this is. */
export function smallScreen() {
  const still = document.createElement('template');
  // Our own markup: the middle tile and its neighbours, in the four greens of the probe.
  still.innerHTML = `<svg viewBox="0 0 320 180" aria-hidden="true"><rect width="320" height="180" rx="12" fill="#0f1f1a"/><g fill="#2f5d50"><rect x="-22" y="14" width="66" height="37" rx="7"/><rect x="66" y="8" width="84" height="47" rx="8"/><rect x="170" y="8" width="84" height="47" rx="8"/><rect x="276" y="14" width="66" height="37" rx="7"/><rect x="-22" y="129" width="66" height="37" rx="7"/><rect x="66" y="125" width="84" height="47" rx="8"/><rect x="170" y="125" width="84" height="47" rx="8"/><rect x="276" y="129" width="66" height="37" rx="7"/></g><g fill="#7fae8f"><rect x="8" y="68" width="78" height="44" rx="8"/><rect x="234" y="68" width="78" height="44" rx="8"/></g><rect x="103" y="58" width="114" height="64" rx="11" fill="#dfeedd"/></svg>`;
  return h(
    'div',
    { class: 'note' },
    still.content.firstChild!,
    h('p', {}, 'Probe 1 is a screen full of movies that you steer by dragging and typing. It needs a wide screen. Open this link on a computer, or ', h('a', { href: 'about/' }, 'read what it is about'), '.'),
  );
}
