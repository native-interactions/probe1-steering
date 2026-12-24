import { nudgeWord } from '../core/plan';
import { SCALES, type Film, type Scale } from '../core/types';
import { colourOf } from './canvas';
import { h } from './dom';
import { icon } from './icons';

export interface CardHooks {
  isSaved: (film: Film) => boolean;
  toggleSaved: (film: Film) => void;
  person: (name: string) => void;
  /** What "more of this" does from this film, or null when there is no more of it. */
  scale: (scale: Scale, film: Film) => (() => void) | null;
  moreLike: (film: Film) => void;
  /** Whether "See more like this" would lead anywhere new. */
  canRecentre: (film: Film) => boolean;
}

const capital = (s: string) => s[0].toUpperCase() + s.slice(1);

/** The film's highest scores of 50 or more, at most four and at least one. */
function why(film: Film) {
  const ranked = SCALES.map((scale, i) => ({ scale, score: film.scores[i] })).sort((a, b) => b.score - a.score);
  return ranked.filter((r, i) => i === 0 || r.score >= 50).slice(0, 4).map((r) => r.scale);
}

export function createCard(hooks: CardHooks) {
  const el = h('dialog', { class: 'card', 'aria-labelledby': 'card-title' });
  // Emptying the card also stops the trailer.
  el.addEventListener('close', () => el.replaceChildren());
  // The content fills the dialog, so only the backdrop has the dialog itself as target.
  el.addEventListener('click', (e) => e.target === el && el.close());

  const button = (attrs: Record<string, string>, act: () => void, ...kids: (Node | string)[]) => {
    const node = h('button', { type: 'button', ...attrs }, ...kids);
    node.addEventListener('click', act);
    return node;
  };
  const chip = (text: string, title: string, act: () => void) =>
    button(
      { class: 'tag', title, 'aria-label': title },
      () => {
        el.close();
        act();
      },
      text,
    );
  const row = (heading: string, chips: Node[]) =>
    h('div', { class: 'row' }, h('h3', {}, heading), h('div', { class: 'tags' }, ...chips));

  function open(film: Film) {
    const art = h('div', { class: 'card-art' });
    art.style.backgroundColor = colourOf(film.id);
    if (film.picture) {
      const img = h('img', { alt: '' });
      img.addEventListener('error', () => img.remove());
      img.src = `https://image.tmdb.org/t/p/w1280${film.picture}`;
      art.append(img);
    }

    const close = button({ class: 'close', 'aria-label': 'Close', autofocus: '' }, () => el.close(), icon('close', 14));
    const time = film.runtime ? ` ${Math.floor(film.runtime / 60)}h ${film.runtime % 60}m` : '';
    const mark = button({ class: 'mark-button', 'aria-label': 'Bookmark', 'aria-pressed': String(hooks.isSaved(film)) }, () => {
      hooks.toggleSaved(film);
      mark.setAttribute('aria-pressed', String(hooks.isSaved(film)));
    }, icon('bookmark', 20));
    const actions = h('div', { class: 'actions' });
    const top = h('div', { class: 'card-top' }, art);
    if (film.trailer) {
      const key = film.trailer;
      actions.append(
        button({ class: 'play' }, () => {
          // Nothing is asked of YouTube before this click.
          const frame = h('iframe', {
            title: film.title,
            allow: 'autoplay; encrypted-media; picture-in-picture',
            allowfullscreen: '',
            referrerpolicy: 'strict-origin-when-cross-origin',
          });
          frame.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(key)}?autoplay=1`;
          art.replaceWith(frame);
          top.classList.add('playing');
          // Not the player: Escape pressed inside it would not close the card.
          close.focus();
        }, icon('play', 14), 'Play trailer'),
      );
    }
    actions.append(mark);
    top.append(
      h(
        'div',
        { class: 'card-head' },
        h(
          'div',
          { class: 'names' },
          h('span', { class: 'kind' }, 'Film'),
          h('h2', { id: 'card-title' }, film.title),
          h('p', {}, `${film.year}${time}`),
        ),
        actions,
      ),
    );

    const people = [...new Set([...film.director.split(','), ...film.cast].map((p) => p.trim()).filter(Boolean))];
    const info = h(
      'div',
      { class: 'card-info' },
      h('p', { class: 'overview' }, film.overview),
      row('Why it sits here', why(film).map((s) => {
        const act = hooks.scale(s, film);
        return act ? chip(capital(s), `More of this: ${nudgeWord({ scale: s, dir: 1 })}`, act) : h('span', { class: 'tag' }, capital(s));
      })),
      row('Cast and crew', people.map((p) => chip(p, `Films with or by ${p}`, () => hooks.person(p)))),
    );
    if (hooks.canRecentre(film)) {
      info.append(
        button({ class: 'more' }, () => {
          el.close();
          hooks.moreLike(film);
        }, 'See more like this'),
      );
    }

    el.replaceChildren(top, close, info);
    if (!el.open) el.showModal();
  }

  const close = () => el.open && el.close();
  return { el, open, close };
}
