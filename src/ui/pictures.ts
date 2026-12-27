import type { Film } from '../core/types';
import { h } from './dom';

/** Movie images come from TMDB, and only after the visitor has said yes. Every picture's address is made here. */
const KEY = 'probe1-pictures';
/** The mark of the note before it asked about pictures. */
const OLD = 'probe1-note-seen';
const read = () => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
};

/** "on", "off", or null while the visitor has not been asked. */
let choice = read();
const heard: (() => void)[] = [];
export const onChoice = (act: () => void) => heard.push(act);
export const asked = () => choice !== null;

export function choose(on: boolean) {
  choice = on ? 'on' : 'off';
  try {
    localStorage.setItem(KEY, choice);
    localStorage.removeItem(OLD);
  } catch {
    // Storage is switched off: the choice lasts until the page is left.
  }
  for (const act of heard) act();
}
const again = () => {
  choice = read();
  for (const act of heard) act();
};
// Changed in another tab.
addEventListener('storage', (e) => (e.key === KEY || e.key === null) && again());
// Or on the privacy page in this tab, while the browser held the probe as it was. It hears nothing meanwhile.
addEventListener('pageshow', (e) => e.persisted && choice !== read() && again());

/** The address of a film's picture. Null when there is none or the visitor does not want any. */
export const pictureOf = (film: Film, width: 300 | 780 | 1280) => (choice === 'on' && film.picture ? `https://image.tmdb.org/t/p/w${width}${film.picture}` : null);

/** What happens when pictures are shown, wherever that is asked. */
export const terms = (privacy: string) => [
  'The movie images come from TMDB, a service of Xperi in the USA. If you show them, TMDB gets your IP address, and your data may be less protected there than in the EU. ',
  h('a', { href: privacy }, 'Privacy'),
];

/** Off acts at once. On first says what happens then, and stays off until "Show movie images" is pressed. */
export function pictureSwitch(privacy: string) {
  const button = h('button', { type: 'button', class: 'switch', role: 'switch' }, 'Movie images', h('span', { class: 'track', 'aria-hidden': 'true' }));
  const show = h('button', { type: 'button', class: 'show' }, 'Show movie images');
  const bubble = h('div', { class: 'bubble', role: 'group', 'aria-label': 'Movie images', tabindex: '-1', hidden: '' }, h('p', {}, ...terms(privacy)), show);
  const el = h('div', { class: 'pictures' }, button, bubble);
  const open = (on: boolean) => {
    bubble.hidden = !on;
    if (choice === 'on') button.removeAttribute('aria-expanded');
    else button.setAttribute('aria-expanded', String(on));
  };
  const draw = () => {
    button.setAttribute('aria-checked', String(choice === 'on'));
    open(false);
  };
  button.addEventListener('click', () => {
    if (choice === 'on') return choose(false);
    open(Boolean(bubble.hidden));
    if (!bubble.hidden) bubble.focus();
  });
  show.addEventListener('click', () => {
    choose(true);
    button.focus();
  });
  el.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || bubble.hidden) return;
    e.stopPropagation(); // a guess that waits stays
    open(false);
    button.focus();
  });
  addEventListener('pointerdown', (e) => !bubble.hidden && !el.contains(e.target as Node) && open(false));
  onChoice(draw);
  draw();
  return { el, button };
}
