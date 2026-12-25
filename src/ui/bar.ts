import { anchorLabel, nudgeWord } from '../core/plan';
import type { Film } from '../core/types';
import { colourOf } from './canvas';
import { h } from './dom';
import { stepLabel, type Place } from './history';

/** How many views the trail shows before the older ones fold into "+3". */
const shown = () => (innerWidth < 1100 ? 3 : 5);

/** The trail: one small picture per view of this visit, in the order they came. */
export function createBar(films: Film[], press: (i: number) => void) {
  const more = h('button', { type: 'button', class: 'more-views' });
  const list = h('div', { class: 'maps' }, more);
  const el = h('nav', { class: 'glass bar', 'aria-label': 'History', hidden: '' }, list);
  const buttons: HTMLButtonElement[] = [];
  let unfolded = false;
  let last: [readonly Place[], number] = [[], 0];
  more.addEventListener('click', () => {
    unfolded = true;
    show(...last);
    buttons.find((b) => !b.hidden)?.focus({ preventScroll: true });
  });

  /** The film's picture, or a card with the name of a person, a kind or a mood. */
  function picture({ anchor, nudges }: Place['spec']) {
    const art = h('span', { class: 'thumb', 'aria-hidden': 'true' });
    if (anchor.kind === 'group') art.append(h('span', { class: 'card-name' }, anchor.label));
    else {
      const film = films.find((f) => f.id === anchor.id)!;
      art.style.backgroundColor = colourOf(film.id);
      if (film.picture) {
        const img = h('img', { alt: '', draggable: 'false' });
        img.addEventListener('error', () => img.remove());
        img.src = `https://image.tmdb.org/t/p/w300${film.picture}`;
        art.append(img);
      }
    }
    if (nudges.length) art.append(h('span', { class: 'word' }, nudges.map(nudgeWord).join(', ')));
    return art;
  }

  function show(places: readonly Place[], at: number) {
    last = [places, at];
    for (let i = buttons.length; i < places.length; i++) {
      const { spec } = places[i];
      const full = i ? stepLabel(spec, films) : 'Home';
      const under = !i ? 'Home' : spec.anchor.kind === 'group' ? `${spec.anchor.ids.length} ${spec.anchor.ids.length === 1 ? 'film' : 'films'}` : anchorLabel(spec.anchor, films);
      const button = h('button', { type: 'button', class: 'view', title: full, 'aria-label': full }, picture(spec), h('span', { class: 'name' }, under));
      button.addEventListener('click', () => {
        // Not every browser focuses a clicked button.
        button.focus({ preventScroll: true });
        press(i);
      });
      buttons.push(button);
      list.append(button);
      unfolded = false;
    }
    const trail = places.map((_, i) => i).filter((i) => !places[i].undone);
    const open = new Set(unfolded ? trail : trail.slice(-shown()));
    // The current one is always to be seen, in place of the oldest.
    if (!open.has(at)) {
      open.delete([...open][0]);
      open.add(at);
    }
    buttons.forEach((b, i) => {
      b.hidden = !open.has(i);
      if (i === at) b.setAttribute('aria-current', 'true');
      else b.removeAttribute('aria-current');
    });
    const folded = trail.length - open.size;
    more.hidden = !folded;
    more.textContent = `+${folded}`;
    more.setAttribute('aria-label', `Show ${folded} earlier`);
    el.hidden = trail.length < 2;
    buttons[at].scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  addEventListener('resize', () => last[0].length && show(...last));
  return { el, show };
}
