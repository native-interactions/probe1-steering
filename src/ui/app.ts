import { decode, encode } from '../core/link';
import { buildMap } from '../core/map';
import { leadsNowhere, plan } from '../core/plan';
import { filmsWith } from '../core/search';
import type { Film, MapSpec, Move, Pos } from '../core/types';
import { createBar } from './bar';
import { createCanvas, type CanvasState } from './canvas';
import { createCard } from './card';
import { h } from './dom';
import { createHistory, stepLabel } from './history';
import { createPanel } from './panel';
import { createPrompt } from './prompt';

const START = 'baby-driver-2017';
const startSpec: MapSpec = { anchor: { kind: 'film', id: START }, nudges: [], guesses: [] };

export async function startApp(body: HTMLElement) {
  body.append(h('p', { class: 'note' }, 'This probe is made for a larger screen. Please open it on a computer.'));
  let films: Film[];
  try {
    const response = await fetch('data/films.json');
    if (!response.ok) throw new Error(`films.json: ${response.status}`);
    films = await response.json();
  } catch (error) {
    body.append(h('p', { class: 'failed', role: 'alert' }, 'The films could not be loaded. Please reload the page.'));
    throw error;
  }

  const state: CanvasState = { map: buildMap(startSpec, films), pan: { x: 0, y: 0 } };
  const steps = createHistory(startSpec, () => state.pan);
  /** Where the view was before each move on this map that a prompt or a chip made, for "One step back". */
  let before: Pos[] = [];
  const saved = new Set<string>();

  const canvas = createCanvas(state, {
    openFilm: (film) => card.open(film),
    removeNudge: (index) => {
      const { spec } = state.map;
      visit({ ...spec, nudges: spec.nudges.filter((_, i) => i !== index) }, state.pan);
    },
  });

  const prompt = createPrompt({
    films,
    state,
    act: (move) => {
      panel.clear();
      carryOut(move);
    },
    dismissed: () => panel.focus(),
  });

  const card = createCard({
    isSaved: (film) => saved.has(film.id),
    toggleSaved: (film) => {
      if (!saved.delete(film.id)) saved.add(film.id);
      panel.showSaved([...saved].map((id) => films.find((f) => f.id === id)!));
    },
    canRecentre: (film) => {
      const { anchor, nudges } = state.map.spec;
      return nudges.length > 0 || anchor.kind !== 'film' || anchor.id !== film.id;
    },
    moreLike: (film) => carryOut({ do: 'map', spec: { anchor: { kind: 'film', id: film.id }, nudges: [], guesses: [] } }),
    person: (name) => {
      const ids = filmsWith(name, films).map((f) => f.id);
      carryOut({ do: 'map', spec: { anchor: { kind: 'group', label: name, ids }, nudges: [], guesses: [] } });
    },
    scale: (scale, film) => {
      const { anchor } = state.map.spec;
      const isAnchor = anchor.kind === 'film' && anchor.id === film.id;
      // "More of this" is about this film: a hidden quality builds the map around it.
      if (scale !== 'comedy' && scale !== 'action' && !isAnchor)
        return () => visit({ anchor: { kind: 'film', id: film.id }, nudges: [{ scale, dir: 1 }], guesses: [] });
      const at = state.map.tiles.find((t) => t.film.id === film.id) ?? state.pan;
      const move = plan({ kind: 'nudge', sure: true, label: '', films: [], nudges: [{ scale, dir: 1 }] }, state.map, at, films)?.first;
      return move && !leadsNowhere(move, state.map, at) ? () => carryOut(move) : null;
    },
  });

  const panel = createPanel(
    {
      submit: (text) => void prompt.submit(text),
      random: () => {
        const film = films[Math.floor(Math.random() * films.length)];
        visit({ anchor: { kind: 'film', id: film.id }, nudges: [], guesses: [] });
      },
      step: (i) => {
        steps.to(i);
        show();
        canvas.focusAt(state.pan);
      },
      middle: () => canvas.moveTo({ x: 0, y: 0 }),
      open: (film) => card.open(film),
    },
    prompt.el,
  );

  const bar = createBar({
    exit: () => {
      prompt.clear();
      steps.reset();
      show();
    },
    back: () => {
      const pan = before.pop();
      if (pan) {
        canvas.moveTo(pan);
        bar.setHome(steps.steps.length === 1 && !before.length);
        return;
      }
      steps.to(steps.steps.length - 2);
      show();
    },
    link: () => `${location.origin}${location.pathname}#${encode({ spec: state.map.spec, pan: state.pan })}`,
  });

  /** Draws the current step. */
  function show() {
    const { spec, pan } = steps.current;
    state.map = buildMap(spec, films);
    state.pan = pan;
    before = [];
    canvas.build();
    panel.show(steps.steps.map((s) => stepLabel(s.spec, films)));
    bar.setHome(steps.steps.length === 1);
  }
  function visit(spec: MapSpec, pan?: Pos) {
    steps.push(spec, pan);
    show();
  }
  function carryOut(move: Move) {
    if (move.do === 'pan') {
      before.push(state.pan);
      bar.setHome(false);
      canvas.moveTo(move.to);
    } else visit(move.spec, move.pan);
    canvas.focusAt(move.do === 'pan' ? move.to : state.pan);
  }

  /** A shared link opens as Home and that place. */
  function openLink() {
    const place = decode(location.hash, films);
    if (!place) return;
    history.replaceState(null, '', location.pathname + location.search);
    card.close();
    prompt.clear();
    steps.reset(place);
    show();
  }
  addEventListener('hashchange', openLink);

  body.append(panel.el, bar.el, canvas.el, card.el);
  show();
  openLink();
}
