import { anchorLabel, nudgeWord } from '../core/plan';
import { buildMap } from '../core/map';
import type { Film, MapSpec, Pos } from '../core/types';
import { createBar } from './bar';
import { createCanvas, type CanvasState } from './canvas';
import { h } from './dom';
import { createPanel } from './panel';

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

  // Hooks for the tasks that bring the card, the prompt and the history.
  const openFilm: (film: Film) => void = () => {};
  const submitPrompt: (prompt: string) => void = () => {};
  const exit = () => {};
  const back = () => {};
  const share = () => {};

  const canvas = createCanvas(state, {
    openFilm,
    removeNudge: (index) => {
      const { spec } = state.map;
      showMap({ ...spec, nudges: spec.nudges.filter((_, i) => i !== index) }, state.pan);
    },
  });
  const panel = createPanel({
    submit: submitPrompt,
    random: () => {
      const film = films[Math.floor(Math.random() * films.length)];
      showMap({ anchor: { kind: 'film', id: film.id }, nudges: [], guesses: [] });
    },
  });

  function showMap(spec: MapSpec, pan: Pos = { x: 0, y: 0 }) {
    state.map = buildMap(spec, films);
    state.pan = pan;
    const { anchor, nudges } = spec;
    const home = anchor.kind === 'film' && anchor.id === START && !nudges.length;
    panel.show(home ? '' : [anchorLabel(anchor, films), ...nudges.map(nudgeWord)].join(' · '));
    canvas.build();
  }
  const panTo = (pos: Pos) => canvas.moveTo(pos);

  body.append(panel.el, canvas.el, createBar({ exit, back, share }));
  showMap(startSpec);
  return { state, showMap, panTo };
}
