import { leadsNowhere, nudgeWord, plan, spent } from '../core/plan';
import { buildMap, tileAt } from '../core/map';
import { plainSearch, sameTitle } from '../core/search';
import { isScale, type Film, type FilmMap, type Move, type Pos, type Reading } from '../core/types';
import { h } from './dom';
import { stepLabel } from './history';
import { icon } from './icons';

const RELAY: string = import.meta.env.VITE_RELAY_URL || (import.meta.env.DEV ? 'http://localhost:8787' : '');
const TIMEOUT_MS = 20_000;
const UNAVAILABLE = 'The model that reads longer prompts is not available right now. Titles and names still work, and so does the map.';
const UNREADABLE = 'That could not be read as a film, a person or a wish. Try a title, a plot you half remember, or a mood.';
const KINDS = ['film', 'person', 'category', 'mood', 'nudge', 'none'];

/** The relay's answer, or an error when it does not have the shape of a reading. */
function toReading(answer: unknown): Reading {
  const r = answer as Reading;
  const ok =
    r !== null &&
    typeof r === 'object' &&
    KINDS.includes(r.kind) &&
    typeof r.sure === 'boolean' &&
    typeof r.label === 'string' &&
    Array.isArray(r.films) &&
    r.films.every((f) => typeof f === 'string') &&
    Array.isArray(r.nudges) &&
    r.nudges.every((n) => isScale(n?.scale) && (n.dir === 1 || n.dir === -1));
  if (!ok) throw new Error('Not a reading');
  return r;
}

export interface PromptHooks {
  films: Film[];
  state: { map: FilmMap; pan: Pos };
  act: (move: Move) => void;
  dismissed: () => void;
  /** Tags these films on the current map as the other guesses. */
  mark: (ids: string[]) => void;
}

/** The reading block: what was understood and what will happen. Nothing moves until a button is pressed. */
export function createPrompt({ films, state, act, dismissed, mark }: PromptHooks) {
  // Always in the page, so that what appears in it is read out.
  const el = h('div', { class: 'reading-slot', 'aria-live': 'polite' });
  let request: AbortController | null = null;

  const titleOf = (id: string | undefined) => {
    const film = films.find((f) => f.id === id);
    return film && (sameTitle(film, films) ? `${film.title} (${film.year})` : film.title);
  };

  /** The two sentences and the other button's text, or null when nothing can be done. */
  function say(reading: Reading, prompt: string) {
    const moves = plan(reading, state.map, state.pan, films);
    if (!moves) return null;
    const { kind, nudges } = reading;
    const known = reading.films.filter((id) => titleOf(id) !== undefined);
    const title = titleOf(known[0]);
    const label = reading.label || prompt.slice(0, 60);
    const words = nudges.map(nudgeWord).join(', ');
    const one = {
      film: reading.sure ? `You mean “${title}”.` : `This sounds like “${title}”. It is a guess.`,
      person: `Films with or by ${label}.`,
      category: `A kind of film: ${label}.`,
      mood: `A wish: ${label}.`,
      nudge: `From here: ${words}.`,
      none: `“${label}” is not in this probe. The closest here is “${title}”.`,
    }[kind];
    const { first, other } = moves;
    const stuck = leadsNowhere(first, state.map, state.pan);
    let two: string;
    if (stuck) {
      if (kind === 'nudge') two = nudges.some((n) => n.scale === 'comedy' || n.scale === 'action') ? 'The map ends here in that direction.' : '';
      else if (first.do === 'pan') two = `“${first.toward}” is already in the middle.`;
      else two = `This map is already built around ${stepLabel(first.spec, films)}.`;
    } else if (first.do === 'pan') {
      if (kind === 'nudge') two = 'The view moves on this map.';
      else if (kind === 'film' || kind === 'none') two = 'It is on this map, and the view moves there.';
      else two = `The view moves to “${first.toward}” on this map.`;
    } else if (kind === 'nudge') {
      // Only the nudges the new map really carries.
      const added = first.spec.nudges.slice(state.map.spec.nudges.length).map(nudgeWord).join(', ');
      two = `The map is built again around ${stepLabel({ ...first.spec, nudges: [] }, films)}, ${added}.`;
      const visible = nudges.filter((n) => n.scale === 'comedy' || n.scale === 'action').map(nudgeWord).join(', ');
      if (visible) two += ` Then the view moves: ${visible}.`;
    } else {
      two = `A new map is built around ${kind === 'film' || kind === 'none' ? `“${title}”` : `${label}. The films ${kind === 'person' ? 'with or by them' : 'that fit it'} are marked`}.`;
      const opens = first.pan && tileAt(buildMap(first.spec, films), first.pan);
      if (opens) two += ` The view opens at the nearest of them, “${opens.film.title}”.`;
    }
    const over = kind === 'nudge' ? spent(nudges, state.map, films) : [];
    if (over.length) two = `This map cannot get ${over.map(nudgeWord).join(' or ')}. ${two}`.trim();
    // What the second button does is said as well, or left out when it would do nothing.
    let or = '';
    if (!leadsNowhere(other, state.map, state.pan)) {
      if (other.do === 'pan') or = `Or stay on this map, at “${other.toward}”.`;
      else {
        const { anchor, guesses } = other.spec;
        const name = stepLabel(other.spec, films);
        or = `Or build a new map around ${anchor.kind === 'film' ? `“${name}”` : name}${guesses.length ? ', with the other guesses marked on it' : ''}.`;
      }
    }
    return { moves, one, two, or, go: !stuck, flip: other.do === 'pan' ? 'Stay on this map' : 'Build a new map' };
  }

  const clear = () => {
    request?.abort();
    request = null;
    el.replaceChildren();
  };
  const dismiss = () => {
    clear();
    mark([]);
    dismissed();
  };

  function block(...content: Node[]) {
    const close = h('button', { type: 'button', class: 'dismiss', 'aria-label': 'Dismiss' }, icon('close', 12));
    close.addEventListener('click', dismiss);
    el.replaceChildren(h('div', { class: 'reading' }, ...content, close));
  }

  /** `reading` as it will be acted on; `note` says that the model could not be asked. */
  function show(reading: Reading | null, prompt: string, note = '') {
    // A group needs a name for its tile, the breadcrumb and the link.
    const named = reading && { ...reading, label: reading.label || prompt.slice(0, 60) };
    const said = named && say(named, prompt);
    const aside = note ? [h('p', { class: 'aside' }, note)] : [];
    if (!named || !said) return block(...(note ? aside : [h('p', {}, reading?.label ? `Nothing here was found for “${reading.label}”. Try a title, a plot you half remember, or a mood.` : UNREADABLE)]));

    const press = (which: 'first' | 'other') => () => {
      // The visitor may have panned or moved on since the text was written.
      const now = say(named, prompt);
      if (!now || now.one !== said.one || now.two !== said.two || now.or !== said.or) return show(reading, prompt, note);
      clear();
      act(now.moves[which]);
    };
    const go = h('button', { type: 'button', class: 'do' }, 'Go');
    go.addEventListener('click', press('first'));
    const flip = h('button', { type: 'button', class: 'flip' }, said.flip);
    flip.addEventListener('click', press('other'));
    const choices = [...(said.go ? [go] : []), ...(said.or ? [flip] : [])];
    const lines = [said.one, said.two, said.or].filter(Boolean).map((line) => h('p', {}, line));
    // The other guesses: tagged where they are on this map, offered as chips where they are not.
    const known = named.kind === 'film' || named.kind === 'none' ? named.films.filter((id) => titleOf(id) !== undefined) : [];
    const rest = known.slice(1, 4);
    const here = rest.filter((id) => state.map.tiles.some((t) => t.film.id === id));
    mark(here);
    const chips = rest
      .filter((id) => !here.includes(id))
      .map((id) => {
        const chip = h('button', { type: 'button', class: 'chip' }, titleOf(id)!);
        // Picked by the visitor, so it is no guess any more. Go is still theirs.
        chip.addEventListener('click', () => show({ ...named, kind: 'film', sure: true, films: [id, ...known.filter((k) => k !== id)] }, prompt, note));
        return chip;
      });
    if (chips.length) lines.push(h('p', { class: 'others' }, 'Or this?', ...chips));
    block(...lines, ...aside, h('div', { class: 'choices' }, ...choices));
    choices[0]?.focus({ preventScroll: true });
  }

  async function submit(prompt: string) {
    clear();
    mark([]);
    const plain = plainSearch(prompt, films);
    if (plain?.sure) return show(plain, prompt);
    if (!RELAY) return show(plain, prompt, UNAVAILABLE);

    const mine = (request = new AbortController());
    block(h('p', {}, 'Reading…'));
    try {
      const middle = tileAt(state.map, state.pan)?.film.title ?? '';
      const response = await fetch(`${RELAY}/read`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, anchor: stepLabel(state.map.spec, films), middle }),
        // Safari before 17.4 has no AbortSignal.any. There a request has no time limit, and a new prompt still ends it.
        signal: 'any' in AbortSignal ? AbortSignal.any([mine.signal, AbortSignal.timeout(TIMEOUT_MS)]) : mine.signal,
      });
      if (!response.ok) throw new Error(`relay: ${response.status}`);
      const reading = toReading(await response.json());
      // When the model finds nothing, a name or part of a title that was found in the prompt is still an answer.
      if (!mine.signal.aborted) show(reading.kind === 'none' && !reading.films.length && plain ? plain : reading, prompt);
    } catch {
      if (!mine.signal.aborted) show(plain, prompt, UNAVAILABLE);
    }
  }

  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && el.firstChild && !document.querySelector('dialog[open]')) dismiss();
  });

  return { el, submit, clear };
}
