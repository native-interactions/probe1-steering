import { anchorLabel, nudgeWord } from '../core/plan';
import type { Film, FilmMap } from '../core/types';
import { colourOf } from './canvas';
import { h } from './dom';
import type { Place } from './history';

/** The trail of maps: one small picture per map built in this visit. */
export function createBar(films: Film[], press: (i: number) => void) {
  const list = h('div', { class: 'maps' });
  const el = h('nav', { class: 'glass bar', 'aria-label': 'History', hidden: '' }, list);
  const buttons: HTMLButtonElement[] = [];

  /** The anchor film, or the first of a person's or a wish's films that is on the map. */
  function picture({ anchor }: Place['spec'], map: FilmMap) {
    const id = anchor.kind === 'film' ? anchor.id : (anchor.ids.find((i) => map.tiles.some((t) => t.film.id === i)) ?? anchor.ids[0]);
    const film = films.find((f) => f.id === id)!;
    const art = h('span', { class: 'thumb', 'aria-hidden': 'true' });
    art.style.backgroundColor = colourOf(id);
    if (film.picture) {
      const img = h('img', { alt: '', draggable: 'false' });
      img.addEventListener('error', () => img.remove());
      img.src = `https://image.tmdb.org/t/p/w300${film.picture}`;
      art.append(img);
    }
    return art;
  }

  /** `map` is the current one's: a new place is always the current one. */
  function show(places: readonly Place[], at: number, map: FilmMap) {
    for (let i = buttons.length; i < places.length; i++) {
      const { spec } = places[i];
      const name = !i ? 'Home' : spec.nudges.length ? spec.nudges.map(nudgeWord).join(' · ') : anchorLabel(spec.anchor, films);
      const button = h('button', { type: 'button', title: name, 'aria-label': name }, picture(spec, map), h('span', { class: 'name' }, name));
      button.addEventListener('click', () => {
        // Not every browser focuses a clicked button.
        button.focus({ preventScroll: true });
        press(i);
      });
      buttons.push(button);
      if (i) list.append(h('span', { class: 'sep', 'aria-hidden': 'true' }, '›'));
      list.append(button);
    }
    buttons.forEach((b, i) => (i === at ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
    el.hidden = places.length < 2;
    buttons[at].scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  return { el, show };
}
