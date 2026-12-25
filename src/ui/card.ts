import { SCALES, type Film, type Scale } from '../core/types';
import { colourOf, still } from './canvas';
import { h } from './dom';
import { icon } from './icons';
import { pictureOf } from './pictures';
import { but } from './say';

export interface CardHooks {
  isSaved: (film: Film) => boolean;
  toggleSaved: (film: Film) => void;
  person: (name: string) => void;
  /** Opens the view around this film with more of the quality, or null when that would bring no new films. */
  scale: (scale: Scale, film: Film) => (() => void) | null;
  moreLike: (film: Film) => void;
  /** Whether "See more like this" would lead anywhere new. */
  canRecentre: (film: Film) => boolean;
  /** The film's tile when it is in the window: the card grows out of it and goes back into it. */
  tileOf: (film: Film) => HTMLElement | null;
}

/** Saving films is out of sight for now (Felix, 2026-12-25). The code stays: true brings the button and the list back. */
const BOOKMARKS = false as boolean;
const GROW_MS = 250;
const FADE_MS = 150;

/** One form for all nine, as something a film is. */
const QUALITY: Record<Scale, string> = {
  comedy: 'Funny',
  action: 'Action-packed',
  dark: 'Dark',
  romantic: 'Romantic',
  tense: 'Tense',
  strange: 'Strange',
  warm: 'Warm',
  fast: 'Fast',
  grand: 'Grand',
};

/** The film's highest scores of 50 or more, at most four and at least one. */
function why(film: Film) {
  const ranked = SCALES.map((scale, i) => ({ scale, score: film.scores[i] })).sort((a, b) => b.score - a.score);
  return ranked.filter((r, i) => i === 0 || r.score >= 50).slice(0, 4).map((r) => r.scale);
}

export function createCard(hooks: CardHooks) {
  const el = h('dialog', { class: 'card', 'aria-labelledby': 'card-title' });
  let film: Film;
  /** The tile that is out of sight while its film is on the card. */
  let hidden: HTMLElement | null = null;
  let motions: Animation[] = [];

  /** The card's way in, out of the tile if there is one to grow from. Played backwards it is the way out. */
  function motion(tile: HTMLElement | null): Animation[] {
    const fill = 'both' as const;
    if (!tile || still()) return [el.animate({ opacity: [0, 1] }, { duration: FADE_MS, easing: 'ease-out', fill })];
    const from = tile.getBoundingClientRect();
    const to = el.getBoundingClientRect();
    // At the start the card is as large as the tile and shows only the picture. Its corners scale with it.
    const scale = from.width / to.width;
    const x = from.x + from.width / 2 - to.x - to.width / 2;
    const y = from.y + from.height / 2 - to.y - to.height / 2;
    const height = `${from.height / scale}px`;
    const top = el.querySelector<HTMLElement>('.card-top')!;
    const grow = { duration: GROW_MS, easing: 'ease-out', fill };
    return [
      el.animate([{ transform: `translate(${x}px, ${y}px) scale(${scale})`, height }, { transform: 'none', height: `${to.height}px` }], grow),
      top.animate([{ height }, { height: `${top.offsetHeight}px` }], grow),
      el.querySelector('.card-art')!.animate({ opacity: [0, 1] }, { ...grow, pseudoElement: '::after' }),
      // The words and buttons come in the second half.
      ...[...el.querySelectorAll('.card-head, .close, .card-info')].map((n) => n.animate({ opacity: [0, 0, 1] }, { duration: GROW_MS, fill })),
    ];
  }

  const unmove = () => {
    for (const m of motions) m.cancel();
    motions = [];
  };

  /** Closes at once. */
  function reset() {
    unmove();
    el.classList.remove('closing');
    // Seen again before the dialog closes, so that it can take the focus back.
    hidden?.style.removeProperty('visibility');
    hidden = null;
    if (el.open) el.close();
    // Emptying the card also stops the trailer.
    el.replaceChildren();
  }

  /** Closes the way it opened, from wherever the opening has got to. */
  function shut() {
    if (!el.open || el.classList.contains('closing')) return;
    el.classList.add('closing');
    const opening = motions[0];
    const reached = opening?.playState === 'running' ? Number(opening.currentTime) : Infinity;
    unmove();
    motions = motion(el.querySelector('iframe') ? null : hooks.tileOf(film));
    for (const m of motions) {
      m.currentTime = Math.min(reached, Number(m.effect!.getTiming().duration));
      m.reverse();
    }
    motions[0].onfinish = reset;
  }

  // The browser may close the dialog on its own. A late event must not empty a card opened since.
  el.addEventListener('close', () => !el.open && reset());
  // Kept from the dialog, which would close without the way back.
  el.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    shut();
  });
  el.addEventListener('cancel', (e) => {
    e.preventDefault();
    shut();
  });
  // The content fills the dialog, so only the backdrop has the dialog itself as target.
  el.addEventListener('click', (e) => e.target === el && shut());

  const button = (attrs: Record<string, string>, act: () => void, ...kids: (Node | string)[]) => {
    const node = h('button', { type: 'button', ...attrs }, ...kids);
    node.addEventListener('click', act);
    return node;
  };
  /** What is spoken starts with the word that is shown. */
  const chip = (text: string, title: string, act: () => void) =>
    button(
      { class: 'tag', title, 'aria-label': `${text}: ${title}` },
      () => {
        reset();
        act();
      },
      text,
    );
  const row = (heading: string, chips: Node[]) =>
    h('div', { class: 'row' }, h('h3', {}, heading), h('div', { class: 'tags' }, ...chips));

  function open(of: Film) {
    reset();
    film = of;
    const art = h('div', { class: 'card-art' });
    art.style.backgroundColor = colourOf(film.id);
    const large = pictureOf(film, 1280);
    if (large) {
      // The size the tile has loaded stands in until the large one is there.
      art.style.backgroundImage = `url(${pictureOf(film, 780)})`;
      const img = h('img', { alt: '' });
      img.addEventListener('error', () => img.remove());
      img.src = large;
      art.append(img);
    }

    const close = button({ class: 'close', 'aria-label': 'Close' }, shut, icon('close', 14));
    const time = film.runtime ? ` · ${[film.runtime >= 60 ? `${Math.floor(film.runtime / 60)} h` : '', film.runtime % 60 ? `${film.runtime % 60} min` : ''].filter(Boolean).join(' ')}` : '';
    const mark = button({ class: 'mark-button', 'aria-label': 'Bookmark', 'aria-pressed': String(hooks.isSaved(film)) }, () => {
      hooks.toggleSaved(film);
      mark.setAttribute('aria-pressed', String(hooks.isSaved(film)));
    }, icon('bookmark', 20));
    const actions = h('div', { class: 'actions' });
    const top = h('div', { class: 'card-top' }, art);
    if (film.trailer) {
      const key = film.trailer;
      actions.append(
        button({ class: 'play', 'aria-describedby': 'trailer-note' }, () => {
          // Nothing is asked of YouTube before this click.
          const frame = h('iframe', {
            title: film.title,
            allow: 'autoplay; encrypted-media; picture-in-picture',
            allowfullscreen: '',
            referrerpolicy: 'strict-origin-when-cross-origin',
          });
          frame.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(key)}?autoplay=1`;
          unmove();
          art.replaceWith(frame);
          top.classList.add('playing');
          // Not the player: Escape pressed inside it would not close the card.
          close.focus();
        }, icon('play', 14), 'Play trailer'),
      );
    }
    if (BOOKMARKS) actions.append(mark);
    top.append(
      h(
        'div',
        { class: 'card-head' },
        h(
          'div',
          { class: 'names' },
          h('h2', { id: 'card-title', tabindex: '-1' }, film.title),
          h('p', {}, `${film.year}${time}`),
        ),
        actions,
        ...(film.trailer ? [h('p', { class: 'trailer-note' }, h('span', { id: 'trailer-note' }, 'Plays from YouTube, which then gets your IP address.'), ' ', h('a', { href: 'privacy/', target: '_blank', rel: 'noopener' }, 'Privacy'))] : []),
      ),
    );

    const people = [...new Set([...film.director.split(','), ...film.cast].map((p) => p.trim()).filter(Boolean))];
    const info = h(
      'div',
      { class: 'card-info' },
      h('p', { class: 'overview' }, film.overview),
      row('Strongest qualities', why(film).map((s) => {
        const act = hooks.scale(s, film);
        return act ? chip(`${QUALITY[s]} +`, `show films like this, but ${but([{ scale: s, dir: 1 }])}`, act) : h('span', { class: 'plain-tag' }, QUALITY[s]);
      })),
      row('Cast and crew', people.map((p) => chip(p, 'show films with or by them', () => hooks.person(p)))),
    );
    if (hooks.canRecentre(film)) {
      info.append(
        button({ class: 'more' }, () => {
          reset();
          hooks.moreLike(film);
        }, 'See more like this'),
      );
    }

    // Close comes last for the keyboard: trailer, chips, more like this, close.
    el.replaceChildren(top, info, close);
    el.showModal();
    el.querySelector<HTMLElement>('#card-title')!.focus({ preventScroll: true });
    hidden = hooks.tileOf(film);
    motions = motion(hidden);
    if (hidden) hidden.style.visibility = 'hidden';
    // Nothing is held once it is open, so that the card is free to change.
    motions[0].onfinish = unmove;
  }

  return { el, open, close: reset };
}
