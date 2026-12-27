import { buildMap, opening } from '../core/map';
import { isSpent, sameName, sameNudge, sameSpec, toGroup } from '../core/plan';
import { filmsWith } from '../core/search';
import type { Film, MapSpec, Move, Pos } from '../core/types';
import { createBar } from './bar';
import { createCanvas, type CanvasState } from './canvas';
import { createCard } from './card';
import { h } from './dom';
import { createHistory, stepLabel } from './history';
import { createLayer, firstNote, smallScreen } from './notes';
import { createPanel, EXAMPLES } from './panel';
import { onChoice, pictureSwitch } from './pictures';
import { createPrompt } from './prompt';
import { suggestions } from './say';
import { keepVisit, readVisit, type Visit } from './visit';

const START = 'baby-driver-2017';
const startSpec: MapSpec = { anchor: { kind: 'film', id: START }, nudges: [], home: true };

/** What the browser keeps with each step of its history. */
interface Entry {
  at?: number;
  chat?: number;
  entry?: number;
}

export async function startApp(body: HTMLElement) {
  const layer = createLayer(document.querySelector<HTMLAnchorElement>('#what')!);
  layer.opens(document.querySelector<HTMLAnchorElement>('.tag-bar')!);
  body.append(smallScreen(), layer.el);
  let films: Film[];
  try {
    const response = await fetch('data/films.json');
    if (!response.ok) throw new Error(`films.json: ${response.status}`);
    films = await response.json();
  } catch (error) {
    body.append(h('p', { class: 'failed', role: 'alert' }, 'The movies could not be loaded. Please reload the page.'));
    throw error;
  }

  const kept = readVisit(films);
  const turns = kept?.turns ?? [];
  const wasOpen = Boolean(kept?.open);
  const state: CanvasState = { map: buildMap(startSpec, films), pan: { x: 0, y: 0 } };
  const steps = createHistory(startSpec, () => state.pan, kept ?? undefined);
  const saved = new Set<string>();
  /** Which chat of this tab is shown, and what "Bring the last chat back" returns to. */
  let chat = kept?.chat ?? 0;
  let before: { visit: Visit; entry: number } | null = null;
  /** How many of the browser's steps lie before this one. */
  let entry = 0;

  /** Opens a view without typing. It gets a line in the conversation like any other. */
  function open(spec: MapSpec, pan?: Pos) {
    if (sameSpec(spec, state.map.spec)) middle();
    else prompt.opened({ do: 'map', spec, pan });
    canvas.focusView();
  }
  function goHome() {
    goTo(0);
    canvas.focusView();
  }
  const around = (film: Film) => open({ anchor: { kind: 'film', id: film.id }, nudges: [] });

  const canvas = createCanvas(state, films, {
    newMap: around,
    openFilm: (film) => card.open(film),
    removeNudge: (nudge) => {
      const { spec } = state.map;
      const nudges = spec.nudges.filter((n) => !sameNudge(n, nudge));
      // Without a direction this is Home, which is there already.
      if (spec.home && !nudges.length) goHome();
      else open({ ...spec, nudges }, state.pan);
    },
    // After about a screen of dragging with nothing pending the panel makes room.
    dragged: (part) => {
      way += part;
      if (way > 1 && !prompt.busy) panel.rest();
    },
  });
  let way = 0;

  const card = createCard({
    tileOf: (film) => canvas.tileOf(film.id),
    isSaved: (film) => saved.has(film.id),
    toggleSaved: (film) => {
      if (!saved.delete(film.id)) saved.add(film.id);
      panel.showSaved([...saved].map((id) => films.find((f) => f.id === id)!));
    },
    canRecentre: (film) => {
      const { anchor, nudges, home } = state.map.spec;
      return home || nudges.length > 0 || anchor.kind !== 'film' || anchor.id !== film.id;
    },
    moreLike: around,
    person: (name) => open(toGroup('person', name, filmsWith(name, films).map((f) => f.id)).spec),
    scale: (scale, film) => {
      const { anchor, home } = state.map.spec;
      // The film the view is built around keeps the directions it already has.
      const from = !home && anchor.kind === 'film' && anchor.id === film.id ? state.map : buildMap({ anchor: { kind: 'film', id: film.id }, nudges: [] }, films);
      if (isSpent({ scale, dir: 1 }, from, films)) return null;
      return () => open({ ...from.spec, nudges: [...from.spec.nudges, { scale, dir: 1 }] });
    },
  });

  const panel = createPanel({
    submit: (text) => {
      way = 0;
      void prompt.submit(text);
    },
    random: () => {
      way = 0;
      prompt.surprise(films[Math.floor(Math.random() * films.length)]);
    },
    home: goHome,
    middle,
    close: () => {
      back();
      canvas.focusView();
    },
    open: (film) => card.open(film),
    // From here it takes a whole screen of dragging again.
    grown: () => (way = 0),
    lastChat,
  });

  const prompt = createPrompt({
    films,
    state,
    turns,
    act: (move) => {
      const from = state.pan;
      const was = steps.at;
      const { spec } = state.map;
      const { start } = steps.current;
      carryOut(move);
      return () => {
        if (steps.at === was) {
          if (sameSpec(spec, state.map.spec)) return canvas.moveTo(from);
          steps.replace(spec, from, start);
          return show();
        }
        steps.undo();
        history.back();
      };
    },
    here: () => steps.at,
    goTo: lead,
    back,
    suggest: panel.suggest,
    talking: panel.talking,
    focusField: panel.focus,
    focusView: () => canvas.focusView(true),
    resting: panel.resting,
    newChat,
  });
  panel.hold(prompt.el);

  const bar = createBar(films, (i) => lead(i), newChat, prompt.el);

  /** Draws the current step. */
  function show() {
    const { spec, pan } = steps.current;
    state.map = buildMap(spec, films);
    state.pan = pan;
    canvas.build();
    panel.show(stepLabel(spec, films), !steps.at);
    bar.show(steps.places, steps.at);
    prompt.mark();
    panel.suggest(!steps.at && !turns.length ? EXAMPLES : suggestions(state, films));
    keep();
  }
  const keep = () => keepVisit(visitNow());
  const visitNow = (): Visit => ({ ...steps.keep(), turns: [...turns], chat, open: panel.open });
  function middle() {
    canvas.moveTo({ x: 0, y: 0 });
  }
  /** Each view is a step in the browser's history, held in its state and kept out of the address. */
  const remember = () => {
    entry++;
    history.pushState({ at: steps.at, chat, entry }, '');
  };
  const relabel = () => history.replaceState({ at: steps.at, chat, entry }, '');
  /** Shows another chat, or an empty one. */
  function load(visit?: Visit) {
    prompt.settle();
    steps.load(visit);
    turns.splice(0, turns.length, ...(visit?.turns ?? []));
    prompt.load();
    bar.clear();
  }
  function newChat() {
    prompt.settle();
    before = { visit: visitNow(), entry };
    chat++;
    load();
    panel.empty();
    show();
    panel.focus();
    // To the browser's first step of this visit, so that Back does not lead into a view that is gone.
    if (entry) history.go(-entry);
    else relabel();
  }
  function lastChat() {
    if (!before) return;
    const { visit, entry: left } = before;
    chat = visit.chat!;
    load(visit);
    panel.talking(true);
    show();
    canvas.focusView();
    // Nothing was opened since, so its steps still lie ahead in the browser.
    history.replaceState({ at: 0, chat, entry }, '');
    if (left) history.go(left);
    else relabel();
  }
  /** In a small window the conversation covers a good part of the films, so it hides once a view has opened. Not while a guess waits or something is being typed. */
  const makeRoom = () => {
    if (!matchMedia('(max-width: 1099px)').matches || prompt.busy || panel.typing) return;
    if (prompt.el.contains(document.activeElement)) canvas.focusView();
    panel.rest();
  };
  function goTo(i: number, pan?: Pos) {
    if (i === steps.at) return canvas.moveTo(pan ?? { x: 0, y: 0 });
    prompt.settle();
    steps.go(i, pan);
    remember();
    show();
    // After the click that opened the view, because a click on the panel makes it large.
    setTimeout(makeRoom);
  }
  /** From a message or the trail: its film or its name in the middle. A kind's or a mood's films may lie far from its name, so there it is where the view first opened. */
  function lead(i: number, pan?: Pos) {
    const { spec: { anchor }, start } = steps.places[i];
    goTo(i, pan ?? (anchor.kind === 'group' && anchor.of !== 'person' ? start : { x: 0, y: 0 }));
  }
  function back() {
    const { from } = steps.current;
    if (from >= 0) goTo(from);
    return from >= 0;
  }
  function visit(spec: MapSpec, pan?: Pos) {
    // What is shown already only comes back to the middle.
    if (sameSpec(spec, state.map.spec)) return canvas.moveTo(pan ?? { x: 0, y: 0 });
    prompt.settle();
    // A direction asked again takes the place of the step before, or two steps would look the same.
    const again = sameName(spec, state.map.spec);
    if (again) steps.replace(spec, pan);
    else steps.push(spec, pan);
    // The chat makes room and the trail grows first: where the view opens depends on what they cover.
    makeRoom();
    bar.show(steps.places, steps.at);
    canvas.measure();
    if (!pan) steps.open(opening(buildMap(spec, films), canvas.visible));
    if (!again) remember();
    show();
    setTimeout(makeRoom);
  }
  function carryOut(move: Move) {
    if (move.do === 'pan') canvas.moveTo(move.to);
    else visit(move.spec, move.pan);
  }

  addEventListener('popstate', (e) => {
    const now = (e.state ?? {}) as Entry;
    const { at = 0 } = now;
    entry = now.entry ?? 0;
    // A step of a chat that is gone. The first one belongs to the chat that is shown now.
    if ((now.chat ?? 0) !== chat) return entry ? history.go(-entry) : relabel();
    if (at === steps.at || !steps.places[at]) return;
    card.close();
    layer.close();
    prompt.settle();
    steps.go(at);
    show();
  });
  addEventListener('pagehide', keep);
  const pictures = pictureSwitch('privacy/');
  onChoice(() => {
    canvas.repaint();
    bar.repaint();
  });
  canvas.keepClear({ panel: panel.el, bar: bar.el, switch: pictures.button });

  // The dialogs come before the canvas, so that the style sheet can blur what follows an open one.
  body.append(panel.el, bar.el, pictures.el, card.el, canvas.el);
  // After a reload the browser still knows the step. A tab that comes back without it opens where it was left.
  const now = (history.state ?? {}) as Entry;
  const at = (now.chat ?? 0) === chat ? now.at : undefined;
  entry = now.entry ?? 0;
  // Before the first exchange there is nothing to return to.
  if (!turns.length) steps.open({ x: 0, y: 0 });
  state.pan = steps.current.pan;
  if (at !== undefined && at !== steps.at && steps.places[at]) steps.go(at);
  relabel();
  show();
  if (turns.length) {
    // Back from the privacy page the conversation is as it was. A reload makes it small.
    const [how] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
    panel.talking(wasOpen && how?.type !== 'reload');
  }
  firstNote(layer.opens);
}
