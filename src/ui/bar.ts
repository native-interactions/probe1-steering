import { anchorLabel, nudgeWord, once } from '../core/plan';
import type { Film } from '../core/types';
import { thumb } from './canvas';
import { h } from './dom';
import { icon } from './icons';
import { stepLabel, type Place } from './history';
import { tip } from './tip';

/** How many views the trail shows before the older ones fold into "+3". As many as fit into its largest width beside the bin. */
const shown = () => (innerWidth < 920 ? 2 : innerWidth < 1100 ? 3 : innerWidth < 1240 ? 4 : 5);

/** The trail: one small picture per view of this visit, in the order they came. */
export function createBar(films: Film[], press: (i: number) => void, startFresh: () => void, talk: HTMLElement) {
  const more = h('button', { type: 'button', class: 'more-views' });
  const list = h('div', { class: 'maps' }, more);
  // Outside the list, so that it stays in place when the views scroll.
  const bin = h('button', { type: 'button', class: 'bin', 'aria-label': 'Clear history and start fresh' }, icon('bin', 16));
  tip(bin, 'Clear history and start fresh');
  bin.addEventListener('click', startFresh);
  const el = h('nav', { class: 'glass bar', 'aria-label': 'History', hidden: '' }, bin, h('span', { class: 'line' }), list);
  const buttons: HTMLButtonElement[] = [];
  let unfolded = false;
  let last: [readonly Place[], number] = [[], 0];
  more.addEventListener('click', () => {
    unfolded = true;
    show(...last);
    buttons.find((b) => !b.hidden)?.focus({ preventScroll: true });
  });

  const card = (...content: Node[]) => h('span', { class: 'thumb', 'aria-hidden': 'true' }, h('span', { class: 'card-name' }, ...content));
  /** The film's picture, or a card with the name of a person, a kind or a mood, with the directions asked for at Home, or with the house. */
  function picture(spec: Place['spec']) {
    const { anchor, nudges, home } = spec;
    if (home) return card(nudges.length ? h('span', {}, stepLabel(spec, films)) : icon('home', 20));
    const art = anchor.kind === 'film' ? thumb(films.find((f) => f.id === anchor.id)!) : card(h('span', {}, anchor.label));
    // Over a picture, but under a name, which it would cut in half.
    if (nudges.length) (art.querySelector('.card-name') ?? art).append(' ', h('span', { class: 'word' }, once(nudges).map(nudgeWord).join(', ')));
    return art;
  }

  function show(places: readonly Place[], at: number) {
    last = [places, at];
    for (let i = buttons.length; i < places.length; i++) {
      const { spec } = places[i];
      const full = stepLabel(spec, films);
      const count = spec.anchor.kind === 'group' ? `${spec.anchor.ids.length} ${spec.anchor.ids.length === 1 ? 'movie' : 'movies'}` : '';
      const under = spec.home ? full : count || anchorLabel(spec.anchor, films);
      const button = h('button', { type: 'button', class: 'view', title: full, 'aria-label': count ? `${full}, ${count}` : full }, picture(spec), ' ', h('span', { class: 'name' }, under));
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
    el.classList.toggle('unfolded', unfolded);
    const folded = trail.length - open.size;
    more.hidden = !folded;
    more.textContent = `+${folded}`;
    more.setAttribute('aria-label', `Show ${folded} earlier`);
    presence();
    buttons[at].scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  /** There as long as there is something to clear: a message, or a view besides Home, also an undone one. */
  function presence() {
    el.hidden = last[0].length < 2 && !talk.querySelector('.turn');
  }
  // A message that opens no view changes the chat too.
  new MutationObserver(presence).observe(talk, { childList: true });

  /** With or without pictures. */
  function repaint() {
    buttons.forEach((b, i) => b.querySelector('.thumb')!.replaceWith(picture(last[0][i].spec)));
  }

  /** Another chat has other views. */
  function clear() {
    for (const b of buttons.splice(0)) b.remove();
    unfolded = false;
  }

  addEventListener('resize', () => last[0].length && show(...last));
  return { el, show, clear, repaint };
}
