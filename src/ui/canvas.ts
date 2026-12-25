import { project, STEP_X, STEP_Y, type Box } from '../core/geometry';
import { freePlaces, limits, marked, radius } from '../core/map';
import { edge, nudgeWord } from '../core/plan';
import type { Anchor, Film, FilmMap, Pos, Tile } from '../core/types';
import { h } from './dom';

const COLOURS = ['#8c2f39', '#9a4a1c', '#75580f', '#2f6638', '#14605a', '#1f5673', '#2b4a8b', '#4b3a86', '#6d2f6f', '#8a2f55'];
const RING_MS = 75;
/** Rings further out than this appear together, so that a map is whole after about a second. */
const LAST_RING = 4;
/** Films on both maps travel to their new places, the new middle first. */
const FLY_MS = 380;
const FLY_LATER = 80;
/** Where empty tiles start to appear on a new map, and how long until the map is whole. */
const BUILD_AT = 300;
const BUILD_MS = 700;
const FADE_MS = { dim: 250, cross: 200 };
const TWEEN_MS = 250;
/** How near the view must be to a free place beside the map for it to say that the map ends there. */
const END_NEAR = 1.7;
/** How much nearer another such place must be before the dashed tile jumps to it. */
const END_HOLD = 0.35;
const EMPTY_OPACITY = [0.9, 0.45, 0.18];

export const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export interface CanvasState {
  map: FilmMap;
  pan: Pos;
}

export interface CanvasHooks {
  openFilm: (film: Film) => void;
  removeNudge: (index: number) => void;
  /** A new map around this film, from the end of the map. */
  newMap: (film: Film) => void;
  /** The visitor has dragged or scrolled this far, in px. */
  dragged: (px: number) => void;
}

export function colourOf(id: string) {
  let n = 0;
  for (const c of id) n = (n * 31 + c.charCodeAt(0)) >>> 0;
  return COLOURS[n % COLOURS.length];
}

interface Item {
  node: HTMLElement;
  at: Pos;
  /** Where it was last drawn. */
  box?: Box;
  /** Set while it travels from an old map. */
  from?: Box;
  start?: number;
}

/** The picture with its title if it needs one, or the colour tile. */
function face(film: Film) {
  const art = h('span', { class: 'art' });
  const title = h('span', { class: `title${film.title.length > 28 ? ' long' : film.title.length > 14 ? ' mid' : ''}` }, film.title);
  const colour = () => {
    art.className = 'art plain';
    art.style.backgroundColor = colourOf(film.id);
    art.replaceChildren(title);
  };
  if (!film.picture) colour();
  else {
    const img = h('img', { alt: '', loading: 'lazy', decoding: 'async', draggable: 'false' });
    art.classList.add('loading');
    img.addEventListener('load', () => art.classList.remove('loading'));
    img.addEventListener('error', colour);
    img.src = `https://image.tmdb.org/t/p/w780${film.picture}`;
    art.append(img);
    if (!film.titled) {
      art.classList.add('captioned');
      art.append(title);
    }
  }
  return art;
}

export function createCanvas(state: CanvasState, films: Film[], hooks: CanvasHooks) {
  const root = h('div', {
    id: 'canvas',
    role: 'group',
    'aria-label': 'Film map. Further up has more action. Further right in a row is funnier, between rows only roughly. Arrow keys pan.',
  });
  const notice = h('p', { class: 'sr-only', role: 'status' });
  /** The one dashed tile: it takes the place of an empty tile next to the view. */
  const dashed = h('div', { class: 'tile end' });
  const labels = [
    ['top', '↑ More action'],
    ['bottom', '↓ Less action'],
    ['right', 'Funnier →'],
    ['left', '← More serious'],
  ].map(([side, text]) => h('p', { class: `edge ${side}` }, text));
  const el = h('main', {}, root, ...labels, notice);

  let items: Item[] = [];
  /** Until then the map is building, and nothing says where it ends. */
  let ready = 0;
  let building = 0;
  /** Every place that holds a tile, the text tile included. */
  let spots: Pos[] = [];
  /** The free places next to a film: the arrow keys reach them and the dashed tile can stand there. */
  let ends: { node: HTMLElement; at: Pos }[] = [];
  let end: (typeof ends)[number] | null = null;
  let frame = 0;

  const unit = () => innerWidth / 1280;
  const offsetBox = (at: Pos) => project({ x: at.x - state.pan.x, y: at.y - state.pan.y }, innerWidth);

  function draw(node: HTMLElement, box: Box) {
    node.style.transform = `translate(${box.x}px, ${box.y}px) scale(${box.w / (380 * unit())})`;
  }

  function showEnd(next: typeof end) {
    if (end) end.node.hidden = false;
    end = next;
    dashed.hidden = !next;
    if (!next) {
      notice.textContent = '';
      return;
    }
    next.node.hidden = true;
    const { film, text, button } = edge(state.map, next.at, films);
    dashed.replaceChildren(h('p', { class: 'small' }, 'End of this map'), h('p', { class: 'says' }, text));
    if (button) {
      const go = h('button', { type: 'button' }, `New map from ${film.title}`);
      go.addEventListener('click', () => hooks.newMap(film));
      dashed.append(go);
    }
    notice.textContent = text;
  }

  function render() {
    root.style.setProperty('--w', `${380 * unit()}px`);
    const now = performance.now();
    for (const item of items) {
      let box = offsetBox(item.at);
      const { from } = item;
      if (from) {
        // A blend of the old box and the live one, so that panning works on the way.
        const t = Math.min(1, Math.max(0, (now - item.start!) / FLY_MS));
        const e = 1 - (1 - t) ** 3;
        const mix = (a: number, b: number) => a + (b - a) * e;
        box = { x: mix(from.x, box.x), y: mix(from.y, box.y), w: mix(from.w, box.w), h: mix(from.h, box.h) };
        if (t === 1) {
          item.from = undefined;
          item.node.classList.remove('flying');
        }
      }
      item.box = box;
      draw(item.node, box);
    }
    const { x, y } = state.pan;
    root.dataset.x = x.toFixed(3);
    root.dataset.y = y.toFixed(3);
    // Of two places equally near, the one in the row of the view.
    const far = (p: Pos) => radius({ x: p.x - x, y: p.y - y }) + Math.abs(p.y - y) / 20;
    let next: typeof end = ends.reduce((a, b) => (far(b.at) < far(a.at) ? b : a));
    if (now < ready || far(next.at) > END_NEAR) next = null;
    else if (end && far(end.at) <= END_NEAR && far(next.at) > far(end.at) - END_HOLD) next = end;
    if (next !== end) showEnd(next);
    if (end) draw(dashed, offsetBox(end.at));
  }

  /** Free places between films can be crossed. Only the outer edge stops the view. */
  let clamp = limits([{ x: 0, y: 0 }]);

  const set = (p: Pos) => {
    state.pan = p;
    render();
  };
  /** Where the view is heading, so that quick arrow presses add up. */
  let aim: Pos | null = null;
  const stop = () => {
    cancelAnimationFrame(frame);
    aim = null;
  };

  function moveTo(to: Pos) {
    stop();
    const goal = clamp(to);
    if (still()) return set(goal);
    const from = state.pan;
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / TWEEN_MS));
      const e = 1 - (1 - t) ** 3;
      set({ x: from.x + (goal.x - from.x) * e, y: from.y + (goal.y - from.y) * e });
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  }

  function filmTile({ film, x, y }: Tile, art = face(film)) {
    const button = h('button', { type: 'button', class: 'tile', 'aria-label': `${film.title}, ${film.year}`, 'data-film': film.id }, art);
    const { anchor } = state.map.spec;
    if (anchor.kind === 'group') {
      if (anchor.ids.includes(film.id)) button.append(h('span', { class: 'own' }, anchor.label));
      else button.classList.add('dim');
    }
    button.addEventListener('click', () => {
      // Not every browser focuses a clicked button, and the card gives the focus back to where it was.
      button.focus({ preventScroll: true });
      hooks.openFilm(film);
    });
    button.addEventListener('focus', () => {
      if (!button.matches(':focus-visible')) return;
      const box = offsetBox({ x, y });
      if (Math.abs(box.x) + box.w / 2 > innerWidth / 2 || Math.abs(box.y) + box.h / 2 > root.clientHeight / 2) moveTo({ x, y });
    });
    return button;
  }

  /** The tile in the middle of a person's, a kind's or a mood's films: its name, how many there are, and for a person the way to each. */
  function nameTile(anchor: Extract<Anchor, { kind: 'group' }>) {
    const own = marked(state.map).sort((a, b) => a.film.year - b.film.year);
    const count = `${own.length} ${own.length === 1 ? 'film' : 'films'} here, marked`;
    const node = h('div', { class: 'tile group', tabindex: '-1', role: 'group', 'aria-label': `${anchor.label}: ${count}` }, h('span', { class: 'title' }, anchor.label), h('span', { class: 'count' }, count));
    if (anchor.of === 'person')
      node.append(
        h(
          'span',
          { class: 'to-films' },
          ...own.map((t) => {
            const button = h('button', { type: 'button', class: 'pill' }, t.film.title);
            button.addEventListener('click', () => {
              moveTo(t);
              focusAt(t);
            });
            return button;
          }),
        ),
      );
    return node;
  }

  /** A tile of the old map dims and is gone. */
  function leave(node: HTMLElement, ms: number) {
    node.inert = true;
    node.setAttribute('aria-hidden', 'true');
    delete node.dataset.film;
    node.animate({ opacity: 0 }, { duration: ms, fill: 'forwards' }).onfinish = () => node.remove();
  }

  /** Draws state.map. Films also on the map before travel to their places, the rest appears ring by ring from the middle. */
  function build() {
    stop();
    cancelAnimationFrame(building);
    const calm = still();
    const first = !items.length;
    const start = first || calm ? 0 : BUILD_AT;
    const now = performance.now();
    ready = now + (calm ? FADE_MS.cross : start + BUILD_MS);
    // A film whose picture is not there yet has nothing to keep lit: it appears with its ring.
    const before = new Map(calm ? [] : items.flatMap((i) => (i.node.dataset.film && !i.node.querySelector('.loading') ? [[i.node.dataset.film, i] as const] : [])));
    const shared = new Set<Item>();
    const old = items;
    const delay = (at: Pos) => `${start + Math.round(Math.min(radius(at), LAST_RING) * RING_MS)}ms`;
    const { spec, tiles } = state.map;
    const { anchor, nudges } = spec;
    const centre = { x: 0, y: 0 };
    items = [...tiles]
      .sort((a, b) => radius(a) - radius(b) || b.y - a.y || a.x - b.x)
      .map((tile): Item => {
        const was = before.get(tile.film.id);
        if (!was) return { node: filmTile(tile), at: tile };
        shared.add(was);
        // Its picture comes along, so that it stays lit on the way.
        const node = filmTile(tile, was.node.querySelector<HTMLSpanElement>('.art')!);
        node.classList.add('travel', 'flying');
        return { node, at: tile, from: was.box, start: now + (radius(tile) ? FLY_LATER : 0) };
      });
    if (anchor.kind === 'group') items.unshift({ node: nameTile(anchor), at: centre });
    spots = items.map((i) => i.at);
    clamp = limits(spots);
    for (const { node, at } of items) node.style.setProperty('--delay', delay(at));
    if (nudges.length) {
      // Laid over the middle tile, not inside it: a button cannot hold buttons.
      const chips = nudges.map((n, i) => {
        const chip = h('button', { type: 'button', class: 'chip', 'aria-label': `Remove ${nudgeWord(n)}` }, `${nudgeWord(n)} ×`);
        chip.addEventListener('click', () => hooks.removeNudge(i));
        return chip;
      });
      items.splice(1, 0, { node: h('div', { class: 'tile chips' }, ...chips), at: centre });
    }
    const empty = freePlaces(state.map).map(({ x, y, ring }) => {
      const node = h('div', { class: 'tile empty', 'aria-hidden': 'true' });
      node.style.opacity = String(EMPTY_OPACITY[ring - 1]);
      node.style.setProperty('--delay', delay({ x, y }));
      return { node, at: { x, y }, ring };
    });
    ends = empty.filter((e) => e.ring === 1);
    for (const item of old)
      if (shared.has(item)) item.node.remove();
      else leave(item.node, calm ? FADE_MS.cross : FADE_MS.dim);
    end = null;
    dashed.hidden = true;
    notice.textContent = '';
    items = [...empty, ...items];
    state.pan = clamp(state.pan);
    root.dataset.anchor = anchor.kind === 'film' ? anchor.id : anchor.label;
    // Appended, not replaced: a tile put in again would start its fade anew.
    root.append(...items.map((i) => i.node), dashed);
    for (const node of calm ? items.map((i) => i.node) : []) node.animate([{ opacity: 0, offset: 0 }], FADE_MS.cross);
    // The words on the edges come back last.
    if (!calm) for (const label of labels) label.animate({ opacity: [0, 1] }, { delay: start + 500, duration: 200, fill: 'backwards' });
    const tick = () => {
      render();
      if (performance.now() < ready) building = requestAnimationFrame(tick);
    };
    tick();
  }

  /** Pointer or wheel travel in px, as pan units. Positive moves the view right and down. */
  const travel = (dx: number, dy: number): Pos => ({ x: dx / (STEP_X * unit()), y: -dy / (STEP_Y * unit()) });

  let drag: { id: number; x: number; y: number; from: Pos; moved: boolean; trail: { t: number; x: number; y: number }[] } | null = null;
  let dragged = false;

  root.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || drag) return;
    stop();
    dragged = false;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, from: state.pan, moved: false, trail: [] };
  });
  root.addEventListener('pointermove', (e) => {
    if (drag?.id !== e.pointerId) return;
    if (!drag.moved) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 5) return;
      drag.moved = dragged = true;
      root.setPointerCapture(e.pointerId);
      root.classList.add('dragging');
    }
    const d = travel(drag.x - e.clientX, drag.y - e.clientY);
    const wanted = { x: drag.from.x + d.x, y: drag.from.y + d.y };
    const limit = clamp(wanted);
    // Soft limit: past it the map follows at a quarter of the pace.
    set({ x: limit.x + (wanted.x - limit.x) / 4, y: limit.y + (wanted.y - limit.y) / 4 });
    drag.trail.push({ t: e.timeStamp, ...state.pan });
    while (drag.trail[0].t < e.timeStamp - 80) drag.trail.shift();
  });
  const release = (e: PointerEvent) => {
    if (drag?.id !== e.pointerId) return;
    const { moved, trail, x, y } = drag;
    drag = null;
    root.classList.remove('dragging');
    if (!moved) return;
    hooks.dragged(Math.hypot(e.clientX - x, e.clientY - y));
    const first = trail[0];
    const last = trail.at(-1);
    let v = { x: 0, y: 0 };
    if (!still() && first && last && last.t > first.t && e.timeStamp - last.t < 60)
      v = { x: (last.x - first.x) / (last.t - first.t), y: (last.y - first.y) / (last.t - first.t) };
    if (Math.hypot(v.x, v.y) < 0.0003) return moveTo(state.pan);
    let before = performance.now();
    const glide = (now: number) => {
      const dt = Math.min(32, Math.max(0, now - before));
      before = now;
      const next = { x: state.pan.x + v.x * dt, y: state.pan.y + v.y * dt };
      set(clamp(next));
      const fade = Math.exp(-dt / 220);
      v = { x: v.x * fade, y: v.y * fade };
      if (Math.hypot(v.x, v.y) > 0.00005) frame = requestAnimationFrame(glide);
    };
    frame = requestAnimationFrame(glide);
  };
  root.addEventListener('pointerup', release);
  root.addEventListener('pointercancel', release);
  // A drag that ends on a tile is not a click.
  root.addEventListener(
    'click',
    (e) => {
      // e.detail is 0 for a click from the keyboard, which is never part of a drag.
      if (dragged && e.detail) e.stopPropagation();
      dragged = false;
    },
    true,
  );

  // Not checkVisibility(): Safari before 17.4 does not have it. A hidden canvas has no boxes in any browser.
  const shown = () => root.getClientRects().length > 0;

  addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey || !shown()) return; // pinch and ctrl-wheel stay the browser's zoom
      if ((e.target as Element).closest('dialog, .maps, .saved-list, .talk, textarea, .to-films')) return; // these scroll themselves
      e.preventDefault();
      stop();
      const k = e.deltaMode === 1 ? 16 : 1;
      const d = travel(e.deltaX * k, e.deltaY * k);
      set(clamp({ x: state.pan.x + d.x, y: state.pan.y + d.y }));
      hooks.dragged(Math.hypot(e.deltaX * k, e.deltaY * k));
    },
    { passive: false },
  );

  addEventListener('keydown', (e) => {
    const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    if (!dir || e.altKey || e.ctrlKey || e.metaKey || (e.target as Element).closest('textarea, .talk, dialog') || !shown()) return;
    e.preventDefault();
    const at = aim ?? state.pan;
    const [dx, dy] = dir;
    // Left and right stay in the row; up and down take the next row, then the nearest tile in it.
    const rowOf = Math.round(at.y);
    // From a free place beside the map the only way is back to a film.
    const beside = ends.some((e) => radius({ x: e.at.x - at.x, y: e.at.y - at.y }) < 0.01);
    const reach = beside ? spots : [...spots, ...ends.map((e) => e.at)];
    const ahead = reach.filter((p) => (dx ? p.y === rowOf && (p.x - at.x) * dx > 0.25 : (p.y - at.y) * dy > 0.25));
    const next = ahead.sort((a, b) =>
      dx ? (a.x - b.x) * dx : (a.y - b.y) * dy || Math.abs(a.x - at.x) - Math.abs(b.x - at.x),
    )[0];
    if (!next) return;
    moveTo(next);
    aim = next;
    if (document.activeElement?.matches('button.tile, .tile.group, .end button'))
      items.find((i) => i.at === next && i.node.matches('button, .group'))?.node.focus({ preventScroll: true });
  });

  addEventListener('resize', render);

  /** Puts the keyboard on the film at a place, after a button that is gone has moved the map. */
  function focusAt(p: Pos) {
    const far = (at: Pos) => radius({ x: at.x - p.x, y: at.y - p.y });
    const films = items.filter((i) => i.node.matches('button'));
    films.sort((a, b) => far(a.at) - far(b.at))[0]?.node.focus({ preventScroll: true });
  }

  /** Puts the keyboard on what the view is about: the name tile or the film in the middle. When the view opens elsewhere, on the film there. */
  function focusView() {
    if (radius(state.pan) > 2) return focusAt(state.pan);
    const { anchor } = state.map.spec;
    root.querySelector<HTMLElement>(anchor.kind === 'film' ? `[data-film="${anchor.id}"]` : '.tile.group')?.focus({ preventScroll: true });
  }

  /** The film's tile, when it is to be seen in the window. */
  function tileOf(id: string) {
    const node = items.find((i) => i.node.dataset.film === id)?.node;
    const box = node?.getBoundingClientRect();
    return node && box && box.right > 0 && box.left < innerWidth && box.bottom > 0 && box.top < innerHeight ? node : null;
  }

  return { el, build, moveTo, focusView, tileOf };
}
