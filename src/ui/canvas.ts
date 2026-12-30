import { project, STEP_X, STEP_Y, type Box } from '../core/geometry';
import { freePlaces, limits, marked, radius } from '../core/map';
import { anchorLabel, edge, nudgeWord, once } from '../core/plan';
import type { Anchor, Film, FilmMap, Nudge, Pos, Tile } from '../core/types';
import { h } from './dom';
import { createGlass, type Kind, type Lens, type Thing } from './glass';
import { icon } from './icons';
import { createLight } from './light';
import { pictureOf } from './pictures';
import { but, capital, quote } from './say';

const COLOURS = ['#652f32', '#6c3d26', '#564521', '#2e4d32', '#234945', '#264355', '#2a3d63', '#3c3460', '#522e52', '#642f42'];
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
/** A move glides, longer the further it goes. Only a rebuild lets films fly and appear. */
const glideMs = (tiles: number) => Math.min(650, 200 + 100 * tiles);
/** How near the middle of the window a free place beside the films must be to speak. */
const END_NEAR = 0.6;
/** The words on the window's edges: how large they get, in px, and after how many tiles that way without turning. */
const LARGEST = 24;
const GROWN_AT = 3.5;
/** Their size at rest, as in the style sheet, and how long they keep a larger one when the view stands still. */
const REST_SIZE = 13;
const KEEP_MS = 1000;
/** Less than this, in tiles, is a wobble and no turn. */
const TURN = 0.25;
/** How quickly a label follows its size, as a spring without overshoot, per second. */
const PULL = 9;
/** Free places further out are drawn fainter. The first ring is a dashed outline. */
const EMPTY_OPACITY = [1, 0.3, 0.12];

export const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export interface CanvasState {
  map: FilmMap;
  pan: Pos;
}

export interface CanvasHooks {
  openFilm: (film: Film) => void;
  removeNudge: (nudge: Nudge) => void;
  /** A new map around this film, from the end of the map. */
  newMap: (film: Film) => void;
  /** The visitor has dragged or scrolled this far, in widths of the window. */
  dragged: (part: number) => void;
}

export function colourOf(id: string) {
  let n = 0;
  for (const c of id) n = (n * 31 + c.charCodeAt(0)) >>> 0;
  return COLOURS[n % COLOURS.length];
}

/** The film's small picture, on its colour. */
export function thumb(film: Film) {
  const art = h('span', { class: 'thumb', 'aria-hidden': 'true' });
  art.style.backgroundColor = colourOf(film.id);
  const url = pictureOf(film, 300);
  if (url) {
    const img = h('img', { alt: '', draggable: 'false' });
    img.addEventListener('error', () => img.remove());
    img.src = url;
    art.append(img);
  }
  return art;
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
  const url = pictureOf(film, 780);
  if (!url) colour();
  else {
    // "anonymous", or the glass may not use the image.
    const img = h('img', { alt: '', loading: 'lazy', decoding: 'async', draggable: 'false', crossorigin: 'anonymous' });
    art.classList.add('loading');
    img.addEventListener('load', () => art.classList.remove('loading'));
    /**
     * TMDB says that an image may be used here only when it is asked that way. A copy the browser has kept from an earlier version
     * or from the card does not say it, and is refused. Then the image is asked for anew, once.
     */
    const anew = async () => {
      // Not when the visitor has turned the images off meanwhile.
      if (!pictureOf(film, 780)) return colour();
      try {
        const response = await fetch(url, { cache: 'reload' });
        if (!response.ok) throw new Error(String(response.status));
        img.src = URL.createObjectURL(await response.blob());
        img.addEventListener('load', () => URL.revokeObjectURL(img.src), { once: true });
        img.addEventListener('error', colour);
      } catch {
        colour();
      }
    };
    img.addEventListener('error', () => void anew(), { once: true });
    img.src = url;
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
    'aria-label': 'Movies. Those further up have more action. Those further right in a row are funnier. Between rows that holds only roughly. Arrow keys move the view.',
  });
  const notice = h('p', { class: 'sr-only', role: 'status' });
  /** The words in the dashed outline that is near the middle of the window. */
  const speaker = h('div', { class: 'tile end' });
  /** Leads back to what the view is about when that is out of sight. */
  const pointer = h('button', { type: 'button', class: 'pointer', hidden: '' });
  const arrow = icon('send', 18);
  pointer.addEventListener('click', () => {
    moveTo({ x: 0, y: 0 });
    focusView();
  });
  const labels = [
    ['top', '↑ More action'],
    ['bottom', '↓ Less action'],
    ['right', 'Funnier →'],
    ['left', '← More serious'],
  ].map(([side, text]) => h('p', { class: `edge ${side}` }, text));
  /**
   * What is drawn from the boxes of this frame waits for its end, after everything in it has moved and before it is shown, so that
   * the glass and the movies are never a frame apart. A size observer runs at exactly that moment: a hidden box changes its width.
   */
  const beat = h('i', { class: 'beat' });
  let width = 0;
  /** At the end of a frame what has changed is drawn anyway. */
  let ending = false;
  const changed = () => {
    if (ending) return;
    width = (width % 9) + 1;
    beat.style.width = `${width}px`;
  };
  const light = createLight(() => {
    pane.lit();
    changed();
  }, still);
  const pane = createGlass(light.room, changed);
  // Above the movies and the glass, below the direction labels and the way back.
  const stamp = h('p', { class: 'stamp' }, 'Proof of ', h('br'), 'concept');
  const el = h('main', {}, ...light.behind, h('div', { class: 'at-end' }, beat), root, light.dusk, pane.el, stamp, ...labels, pointer, notice);
  const travelled = (px: number) => hooks.dragged(px / area.width);

  let items: Item[] = [];
  /** Until then the films are on their way, and nothing says where they end. */
  let ready = 0;
  let building = 0;
  /** Every place that holds a tile, the text tile included. */
  let spots: Pos[] = [];
  /** The free places next to a film: the arrow keys reach them and can say what lies beside them. */
  let ends: { node: HTMLElement; at: Pos }[] = [];
  let end: (typeof ends)[number] | null = null;
  let frame = 0;

  /**
   * The sizes that drawing needs. They are kept, because asking the browser for one after something has moved
   * makes it work out the whole layout again. Measured when one of them changes.
   */
  let area = new DOMRect();
  let glass: DOMRect[] = [];
  let sheets: { kind: Kind; r: DOMRect }[] = [];
  let words: DOMRect[] = [];
  let sign = { x: 0, y: 0, w: 0, h: 0 };
  let covers: [Kind, HTMLElement][] = [];
  /** Each label at rest: its size, and the point it grows from, which `from` gives as parts of its size. */
  let rests: { x: number; y: number; w: number; h: number; from: number[] }[] = [];
  const wordAt = (i: number, scale: number) => {
    const { x, y, w, h, from } = rests[i];
    return new DOMRect(x - w * scale * from[0], y - h * scale * from[1], w * scale, h * scale);
  };
  function measure() {
    area = root.getBoundingClientRect();
    sheets = covers.map(([kind, node]) => ({ kind, r: node.getBoundingClientRect() })).filter(({ r }) => r.width);
    glass = sheets.map(({ r }) => r);
    // The panel or the trail over the label on the left: it stands beside them.
    const largest = LARGEST / REST_SIZE;
    const left = labels[3];
    const middle = area.top + area.height / 2;
    const tall = (left.offsetHeight * largest) / 2;
    const beside = Math.max(0, ...glass.filter((r) => r.left < area.width / 2 && r.top < middle + tall && r.bottom > middle - tall).map((r) => r.right - area.left));
    left.style.left = beside ? `${beside + 8}px` : '';
    rests = labels.map((label, i) => {
      const r = label.getBoundingClientRect();
      const scale = sized[i].size / REST_SIZE;
      const from = [[0.5, 0], [0.5, 1], [1, 0.5], [0, 0.5]][i];
      return { x: r.x + r.width * from[0], y: r.y + r.height * from[1], w: r.width / scale, h: r.height / scale, from };
    });
    // The room each label takes when it is largest, so that nothing has to move when it grows.
    words = labels.map((_, i) => wordAt(i, largest));
    // Out of sight it has no size, and keeps the last one.
    const { width: w, height: h } = pointer.getBoundingClientRect();
    if (w) sign = { ...sign, w, h };
    root.style.setProperty('--w', `${380 * unit()}px`);
  }
  const sizes = new ResizeObserver(() => {
    measure();
    if (items.length) render();
  });
  /** What lies over the canvas: the panel, the trail and the switch for the pictures. Everything on it keeps clear of them. */
  function keepClear(nodes: Partial<Record<Kind, HTMLElement>>) {
    covers = Object.entries(nodes) as [Kind, HTMLElement][];
    for (const node of [root, pointer, ...labels, ...Object.values(nodes)]) sizes.observe(node);
    new ResizeObserver(finish).observe(beat);
  }

  /** Until then something on the canvas appears or goes, and is looked at in every frame. */
  let fading = 0;
  const fade = (ms: number) => {
    fading = Math.max(fading, performance.now() + ms);
    changed();
  };
  /** Tiles of the old map on their way out. */
  let leaving: Thing[] = [];
  /** The tile nearest to the middle of the window. */
  let nearest: HTMLElement | undefined;
  /** The end of a frame: the light and the glass, from the boxes that were just drawn. */
  function finish() {
    ending = true;
    if (nearest) light.from(nearest);
    ending = false;
    const lens = (kind: Kind, r: DOMRect, show = 1): Lens => ({ kind, x: r.x - area.x, y: r.y - area.y, w: r.width, h: r.height, show });
    const lenses = [
      ...sheets.map(({ kind, r }) => lens(kind, r)),
      ...labels.map((label, i) => lens('edge', wordAt(i, sized[i].size / REST_SIZE), Number(getComputedStyle(label).opacity))),
      ...(pointer.hidden ? [] : [{ ...sign, kind: 'pointer' as const, show: 1 }]),
    ];
    const things = [...leaving, ...items.filter((i): i is Item & Thing => Boolean(i.box && i.node.parentNode))];
    if (end) things.push({ node: speaker, box: offsetBox(end.at) });
    // Also until every label is quite there or quite gone, however slowly the frames come.
    const goesOn = performance.now() < fading || lenses.some(({ show }) => show > 0 && show < 1);
    pane.draw(area.width, area.height, things, lenses, goesOn);
    if (goesOn) requestAnimationFrame(changed);
  }
  // An image that has come, and a name that shows under the pointer or on the keyboard's focus.
  for (const type of ['load', 'error', 'pointerover', 'pointerout', 'focusin', 'focusout', 'scroll']) root.addEventListener(type, changed, true);

  const unit = () => area.width / 1280;
  const offsetBox = (at: Pos, pan = state.pan) => project({ x: at.x - pan.x, y: at.y - pan.y }, area.width);

  function draw(node: HTMLElement, box: Box) {
    node.style.transform = `translate(${box.x}px, ${box.y}px) scale(${box.w / (380 * unit())})`;
  }

  function showEnd(next: typeof end) {
    end = next;
    speaker.hidden = !next;
    notice.textContent = '';
    if (!next) return;
    fade(200);
    const { film, text, button } = edge(state.map, next.at);
    speaker.replaceChildren(h('p', { class: 'says' }, text));
    if (button) {
      const go = h('button', { type: 'button' }, `More like ${film.title}`);
      go.addEventListener('click', () => hooks.newMap(film));
      speaker.append(go);
    }
    notice.textContent = text;
  }

  /** The way the view is moving: the label on that side, where it began, and the last place that was further that way. */
  let way = -1;
  let began: Pos = { x: 0, y: 0 };
  let furthest: Pos = { x: 0, y: 0 };
  let drawn: Pos = { x: 0, y: 0 };
  let settling = 0;
  let resting = 0;
  /** From one place to another: the stronger direction, and how many tiles that is. */
  function direction(a: Pos, b: Pos) {
    const x = b.x - a.x;
    const y = b.y - a.y;
    return Math.abs(y * STEP_Y) > Math.abs(x * STEP_X) ? { side: y > 0 ? 0 : 1, tiles: Math.abs(y) } : { side: x > 0 ? 2 : 3, tiles: Math.abs(x) };
  }
  /** Each label's size now, how fast it changes, and where it is going. */
  const sized = labels.map(() => ({ size: REST_SIZE, speed: 0, goal: REST_SIZE }));
  let growing = 0;
  let grewAt = 0;
  function grow(now: number) {
    const dt = Math.min(0.032, Math.max(0, (now - grewAt) / 1000));
    grewAt = now;
    let busy = false;
    sized.forEach((s, i) => {
      if (s.size === s.goal && !s.speed) return;
      // Solved exactly, so that it moves the same at any frame rate.
      const off = s.size - s.goal;
      const k = s.speed + PULL * off;
      const fade = Math.exp(-PULL * dt);
      s.size = s.goal + (off + k * dt) * fade;
      s.speed = (s.speed - PULL * k * dt) * fade;
      if (still() || (Math.abs(s.size - s.goal) < 0.01 && Math.abs(s.speed) < 0.05)) Object.assign(s, { size: s.goal, speed: 0 });
      else busy = true;
      labels[i].style.scale = s.size === REST_SIZE ? '' : String(s.size / REST_SIZE);
      labels[i].classList.toggle('grown', s.size !== REST_SIZE);
    });
    changed();
    growing = busy ? requestAnimationFrame(grow) : 0;
  }
  function resize(size: number) {
    sized.forEach((s, i) => (s.goal = i === way ? size : REST_SIZE));
    if (growing || sized.every((s) => s.size === s.goal)) return;
    grewAt = performance.now();
    if (still()) grow(grewAt);
    else growing = requestAnimationFrame(grow);
  }
  /** The label of the direction the view moves in grows with the way it has gone. */
  function follow() {
    const { pan } = state;
    if (pan.x === drawn.x && pan.y === drawn.y) return;
    drawn = pan;
    root.classList.add('moving');
    clearTimeout(resting);
    resting = window.setTimeout(() => root.classList.remove('moving'), 150);
    const { side, tiles } = direction(furthest, pan);
    if (side === way) furthest = pan;
    else if (tiles >= TURN) {
      way = side;
      began = furthest;
      furthest = pan;
    }
    if (way >= 0) {
      const gone = way < 2 ? Math.abs(furthest.y - began.y) : Math.abs(furthest.x - began.x);
      // Quick at first, then slower and slower until it is as large as it gets.
      const t = Math.min(1, Math.max(0, (gone - TURN) / (GROWN_AT - TURN)));
      resize(REST_SIZE + (LARGEST - REST_SIZE) * (1 - (1 - t) ** 2));
    }
    clearTimeout(settling);
    settling = window.setTimeout(settle, KEEP_MS);
  }
  function settle() {
    way = -1;
    began = furthest = drawn = state.pan;
    resize(REST_SIZE);
  }

  /** Whether a place is clear of the panel and the trail, now or with the view at another position. */
  function clear(at: Pos, pan?: Pos) {
    const box = offsetBox(at, pan);
    const x = box.x + area.left + area.width / 2;
    const y = box.y + area.top + area.height / 2;
    return !glass.some((r) => x - box.w / 2 < r.right && x + box.w / 2 > r.left && y - box.h / 2 < r.bottom && y + box.h / 2 > r.top);
  }

  /** Whether a place can be seen: clear of them, and at least a quarter of the way into the window. */
  const visible = (at: Pos, pan?: Pos) => {
    const box = offsetBox(at, pan);
    return Math.abs(box.x) - box.w / 4 < area.width / 2 && Math.abs(box.y) - box.h / 4 < area.height / 2 && clear(at, pan);
  };

  /** At the window's edge, on the way to the middle of the view, clear of the labels, the panel and the trail. */
  function point() {
    // At Home nothing is what the view is about.
    if (state.map.spec.home) {
      pointer.hidden = true;
      return;
    }
    const box = offsetBox({ x: 0, y: 0 });
    const half = { x: area.width / 2, y: area.height / 2 };
    /** The middle of the part that is inside the window. */
    const seen = (at: number, size: number, edge: number) => (Math.max(-edge, at - size / 2) + Math.min(edge, at + size / 2)) / 2;
    const mid = { x: seen(box.x, box.w, half.x) + half.x + area.left, y: seen(box.y, box.h, half.y) + half.y + area.top };
    // Out of sight: past the window's edge, or what is left of it lies under the panel or the trail.
    const out =
      Math.abs(box.x) - box.w / 2 > half.x ||
      Math.abs(box.y) - box.h / 2 > half.y ||
      glass.some((r) => mid.x > r.left && mid.x < r.right && mid.y > r.top && mid.y < r.bottom);
    if (pointer.hidden === out) pointer.hidden = !out;
    if (!out) return;
    // Half its size and some air, on every side.
    const w = sign.w / 2 + 10;
    const tall = sign.h / 2 + 10;
    const k = Math.min(1, (half.x - w) / Math.abs(box.x), (half.y - tall) / Math.abs(box.y));
    const best = { x: box.x * k, y: box.y * k };
    const taken = [...glass, ...words].map((r) => ({ left: r.left - area.left - half.x - w, right: r.right - area.left - half.x + w, top: r.top - area.top - half.y - tall, bottom: r.bottom - area.top - half.y + tall }));
    // The free place nearest to there: right on the way, or beside something that is in the way.
    const free = [best.x, ...taken.flatMap((r) => [r.left, r.right])]
      .flatMap((x) => [best.y, ...taken.flatMap((r) => [r.top, r.bottom])].map((y) => ({ x, y })))
      .filter((p) => Math.abs(p.x) <= half.x - w + 0.5 && Math.abs(p.y) <= half.y - tall + 0.5)
      .filter((p) => !taken.some((r) => p.x > r.left && p.x < r.right && p.y > r.top && p.y < r.bottom));
    const away = (p: Pos) => Math.hypot(p.x - best.x, p.y - best.y);
    const { x, y } = free.reduce((a, b) => (away(b) < away(a) ? b : a), free[0] ?? best);
    pointer.style.translate = `calc(${x}px - 50%) calc(${y}px - 50%)`;
    sign = { ...sign, x: x + half.x - sign.w / 2, y: y + half.y - sign.h / 2 };
    arrow.style.rotate = `${Math.atan2(box.x - x, y - box.y)}rad`;
  }

  /** In the window, or within the width of a tile around it, so that its picture is there when it comes into view. */
  const near = (box: Box) => Math.abs(box.x) < area.width / 2 + box.w * 1.5 && Math.abs(box.y) < area.height / 2 + box.h / 2 + box.w;

  /** The tile that is about to get the keyboard's focus. */
  let wanted: Item | undefined;

  function render() {
    const now = performance.now();
    const active = document.activeElement;
    // From the last to the first, so that each tile put in goes before the one that follows it.
    let next: HTMLElement = speaker;
    let best = Infinity;
    for (const item of [...items].reverse()) {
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
      const { node } = item;
      // A tile on its way to a new view, or with the focus, stays wherever it is.
      if (near(box) || item === wanted || (node.parentNode && (item.from || node.contains(active)))) {
        draw(node, box);
        if (!node.parentNode) {
          // Its picture has waited until now.
          node.querySelector('img')?.setAttribute('loading', 'eager');
          root.insertBefore(node, next);
        }
        next = node;
        // A step up or down counts more, because the rows are closer together.
        const far = Math.hypot(box.x, box.y * 1.4);
        if (far < best && node.matches('[data-film], .group')) {
          best = far;
          nearest = node;
        }
      } else if (node.parentNode) {
        node.remove();
        node.classList.add('travel'); // no second fade when it comes back
      }
    }
    const { x, y } = state.pan;
    root.dataset.x = x.toFixed(3);
    root.dataset.y = y.toFixed(3);
    // Of two places equally near, the one in the row of the view.
    const far = (p: Pos) => radius({ x: p.x - x, y: p.y - y }) + Math.abs(p.y - y) / 20;
    let last: typeof end = ends.reduce((a, b) => (far(b.at) < far(a.at) ? b : a));
    if (now < ready || far(last.at) > END_NEAR || !clear(last.at)) last = null;
    if (last !== end) showEnd(last);
    if (end) draw(speaker, offsetBox(end.at));
    // A direction with nothing left that way steps back.
    const { tiles } = state.map;
    const row = tiles.filter((t) => Math.abs(t.y - y) <= 1);
    const left = [tiles.some((t) => t.y > y + 0.5), tiles.some((t) => t.y < y - 0.5), row.some((t) => t.x > x + 0.5), row.some((t) => t.x < x - 0.5)];
    labels.forEach((label, i) => {
      if (label.classList.contains('over') !== left[i]) return;
      label.classList.toggle('over', !left[i]);
      fade(300);
    });
    follow();
    point();
    changed();
  }

  /** Free places between films can be crossed. Only the outer edge stops the view. */
  let clamp = limits([{ x: 0, y: 0 }]);

  const set = (p: Pos) => {
    state.pan = p;
    render();
  };
  /** Wheel and pointer can report more often than the screen draws. They only note where the view is. */
  let due = 0;
  const note = (p: Pos) => {
    state.pan = p;
    due ||= requestAnimationFrame(() => {
      due = 0;
      render();
    });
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
    const ms = glideMs(radius({ x: goal.x - from.x, y: goal.y - from.y }));
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / ms));
      const e = 1 - (1 - t) ** 3;
      set({ x: from.x + (goal.x - from.x) * e, y: from.y + (goal.y - from.y) * e });
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  }

  function filmTile({ film, x, y }: Tile, art = face(film)) {
    const button = h('button', { type: 'button', class: 'tile', 'aria-label': `${film.title}, ${film.year}`, 'data-film': film.id }, art);
    // Not every picture says which film it is. Under the pointer and on the keyboard's focus every one does.
    button.append(h('span', { class: 'caption' }, h('span', {}, `${film.title}, ${film.year}`)));
    const { anchor, home } = state.map.spec;
    if (!home && anchor.kind === 'film' && anchor.id === film.id) button.classList.add('anchor');
    if (anchor.kind === 'group') {
      if (anchor.ids.includes(film.id)) {
        button.classList.add('marked');
        button.append(h('span', { class: 'own' }, anchor.label));
        // The mark is read out too.
        button.setAttribute('aria-label', `${film.title}, ${film.year}, ${anchor.label}`);
      } else button.classList.add('dim');
    }
    button.addEventListener('click', () => {
      // Not every browser focuses a clicked button, and the card gives the focus back to where it was.
      button.focus({ preventScroll: true });
      hooks.openFilm(film);
    });
    button.addEventListener('focus', () => {
      if (!button.matches(':focus-visible')) return;
      const box = offsetBox({ x, y });
      if (Math.abs(box.x) + box.w / 2 > area.width / 2 || Math.abs(box.y) + box.h / 2 > area.height / 2) moveTo({ x, y });
    });
    return button;
  }

  /** The tile in the middle of a person's, a kind's or a mood's films: its name, how many there are, and for a person the way to each. */
  function nameTile(anchor: Extract<Anchor, { kind: 'group' }>) {
    const own = marked(state.map).sort((a, b) => a.film.year - b.film.year);
    const count = `${own.length} ${own.length === 1 ? 'movie' : 'movies'}, highlighted`;
    const node = h('div', { class: 'tile group anchor', tabindex: '-1', role: 'group', 'aria-label': `${anchor.label}: ${count}` }, h('span', { class: 'title' }, anchor.label), h('span', { class: 'count' }, count));
    if (anchor.of === 'person') {
      const list = h(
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
      );
      /** The last row fades while there is more below. */
      const fade = () => list.classList.toggle('fades', list.scrollHeight - list.clientHeight - list.scrollTop > 1);
      list.addEventListener('scroll', fade);
      // Also called when the tile is put into the page.
      new ResizeObserver(fade).observe(list);
      node.append(list);
    }
    return node;
  }

  /** A tile of the old map dims and is gone. */
  function leave(node: HTMLElement, ms: number, box?: Box) {
    node.inert = true;
    node.setAttribute('aria-hidden', 'true');
    delete node.dataset.film;
    if (box) leaving.push({ node, box });
    node.animate({ opacity: 0 }, { duration: ms, fill: 'forwards' }).onfinish = () => {
      node.remove();
      leaving = leaving.filter((l) => l.node !== node);
    };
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
    fade(ready - now + 100);
    // A film whose picture is not there yet has nothing to keep lit: it appears with its ring.
    const before = new Map(calm ? [] : items.flatMap((i) => (i.node.dataset.film && !i.node.querySelector('.loading') ? [[i.node.dataset.film, i] as const] : [])));
    const shared = new Set<Item>();
    const old = items;
    const delay = (at: Pos) => `${start + Math.round(Math.min(radius(at), LAST_RING) * RING_MS)}ms`;
    const { spec, tiles } = state.map;
    const { anchor } = spec;
    const nudges = once(spec.nudges);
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
    if (nudges.length || (anchor.kind === 'film' && !spec.home)) {
      // Laid over the middle tile, not inside it: a button cannot hold buttons.
      const ways = nudges.map((n, i) => {
        const way = h('button', { type: 'button', 'aria-label': `Remove ${nudgeWord(n)}` }, `${!spec.home ? but([n]) : i ? nudgeWord(n) : capital(nudgeWord(n))} ×`);
        way.addEventListener('click', () => hooks.removeNudge(n));
        return way;
      });
      const text = `Movies like ${anchor.kind === 'film' ? 'this' : 'these'}${ways.length ? ', but ' : ''}`;
      items.splice(1, 0, { node: h('div', { class: 'tile over-middle' }, h('div', { class: 'sign' }, ...(spec.home ? [] : [h('span', {}, text)]), ...ways)), at: centre });
    }
    const empty = freePlaces(state.map).map(({ x, y, ring }) => {
      const node = h('div', { class: `tile empty${ring === 1 ? ' rim' : ''}`, 'aria-hidden': 'true' });
      node.style.opacity = String(EMPTY_OPACITY[ring - 1]);
      node.style.setProperty('--delay', delay({ x, y }));
      return { node, at: { x, y }, ring };
    });
    ends = empty.filter((e) => e.ring === 1);
    for (const item of old)
      if (shared.has(item)) item.node.remove();
      else if (item.node.parentNode) leave(item.node, calm ? FADE_MS.cross : FADE_MS.dim, item.box);
    end = null;
    speaker.hidden = true;
    notice.textContent = '';
    items = [...empty, ...items];
    state.pan = clamp(state.pan);
    // A new view is not a movement.
    settle();
    const label = anchorLabel(anchor, films);
    const name = anchor.kind === 'group' && anchor.of === 'mood' ? quote(label) : label;
    pointer.replaceChildren(arrow, ...(anchor.kind === 'film' ? [thumb(films.find((f) => f.id === anchor.id)!)] : []), h('span', {}, `Back to ${name}`));
    root.dataset.anchor = anchor.kind === 'film' ? anchor.id : anchor.label;
    // After the tiles that leave. Drawing puts the new ones in before it.
    root.append(speaker);
    // Shown for a moment, because out of sight it has no size.
    pointer.hidden = false;
    measure();
    // Only what is to be seen at once fades in. The others are there when the view comes to them.
    for (const { node, at } of items) if (!near(offsetBox(at))) node.classList.add('travel');
    // The words on the edges come back last.
    if (!calm) for (const label of labels) label.animate({ opacity: [0, 1] }, { delay: start + 500, duration: 200, fill: 'backwards' });
    const tick = () => {
      // Asked before drawing, so that the view is drawn once more when it is ready.
      const goesOn = performance.now() < ready;
      render();
      if (goesOn) building = requestAnimationFrame(tick);
    };
    tick();
    for (const { node } of calm ? items : []) if (node.parentNode) node.animate([{ opacity: 0, offset: 0 }], FADE_MS.cross);
  }

  /** With or without pictures: only what is on the tiles changes. */
  function repaint() {
    for (const { node } of items) {
      const film = films.find((f) => f.id === node.dataset.film);
      if (!film) continue;
      const art = face(film);
      // Tiles out of sight wait for their picture until they are put in.
      if (node.parentNode) art.querySelector('img')?.setAttribute('loading', 'eager');
      node.classList.add('travel');
      node.querySelector('.art')!.replaceWith(art);
    }
    const { anchor } = state.map.spec;
    if (anchor.kind === 'film') pointer.querySelector('.thumb')?.replaceWith(thumb(films.find((f) => f.id === anchor.id)!));
    changed();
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
    note({ x: limit.x + (wanted.x - limit.x) / 4, y: limit.y + (wanted.y - limit.y) / 4 });
    drag.trail.push({ t: e.timeStamp, ...state.pan });
    while (drag.trail[0].t < e.timeStamp - 80) drag.trail.shift();
  });
  const release = (e: PointerEvent) => {
    if (drag?.id !== e.pointerId) return;
    const { moved, trail, x, y } = drag;
    drag = null;
    root.classList.remove('dragging');
    if (!moved) return;
    travelled(Math.hypot(e.clientX - x, e.clientY - y));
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
  const shown = () => area.width > 0;

  addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey || !shown()) return; // pinch and ctrl-wheel stay the browser's zoom
      if ((e.target as Element).closest('dialog, .maps, .saved-list, .talk, textarea, .to-films')) return; // these scroll themselves
      e.preventDefault();
      stop();
      const k = e.deltaMode === 1 ? 16 : 1;
      const d = travel(e.deltaX * k, e.deltaY * k);
      note(clamp({ x: state.pan.x + d.x, y: state.pan.y + d.y }));
      travelled(Math.hypot(e.deltaX * k, e.deltaY * k));
    },
    { passive: false },
  );

  addEventListener('keydown', (e) => {
    const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    if (!dir || e.altKey || e.ctrlKey || e.metaKey || (e.target as Element).closest('textarea, dialog') || (e.target as Element).matches('.talk') || !shown()) return;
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
      focusOn(items.find((i) => i.at === next && i.node.matches('button, .group')));
  });

  addEventListener('keydown', (e) => (e.key === 'Tab' || e.key.startsWith('Arrow')) && root.classList.remove('quiet'), true);

  /** Puts the keyboard on a tile, which may have to be put into the page first. */
  function focusOn(item?: Item) {
    wanted = item;
    render();
    item?.node.focus({ preventScroll: true });
    wanted = undefined;
  }

  /** Puts the keyboard on the film at a place, after a button that is gone has moved the map. */
  function focusAt(p: Pos) {
    const far = (at: Pos) => radius({ x: at.x - p.x, y: at.y - p.y });
    const films = items.filter((i) => i.node.matches('button'));
    focusOn(films.sort((a, b) => far(a.at) - far(b.at))[0]);
  }

  /**
   * Puts the keyboard on what the view is about: the name tile or the film in the middle. When the view opens elsewhere, on the film there.
   * After a typed prompt it does so quietly: the focus shows once the keyboard is used to move.
   */
  function focusView(quiet = false) {
    root.classList.toggle('quiet', quiet);
    if (radius(state.pan) > 2) return focusAt(state.pan);
    const { anchor } = state.map.spec;
    focusOn(items.find((i) => (anchor.kind === 'film' ? i.node.dataset.film === anchor.id : i.node.matches('.group'))));
  }

  /** The film's tile, when it is to be seen in the window. */
  function tileOf(id: string) {
    const node = items.find((i) => i.node.dataset.film === id)?.node;
    const box = node?.getBoundingClientRect();
    return node && box && box.right > 0 && box.left < innerWidth && box.bottom > 0 && box.top < innerHeight ? node : null;
  }

  return { el, build, repaint, measure, keepClear, moveTo, focusView, tileOf, visible };
}
