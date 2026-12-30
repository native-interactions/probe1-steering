import { plan, readDirections } from '../core/plan';
import { tileAt } from '../core/map';
import { isNamed, plainSearch } from '../core/search';
import { isScale, type Film, type FilmMap, type Move, type Pos, type Reading } from '../core/types';
import { h } from './dom';
import { stepLabel } from './history';
import { icon } from './icons';
import * as say from './say';
import { STORED } from './stored';

const RELAY: string = import.meta.env.VITE_RELAY_URL || (import.meta.env.DEV ? 'http://localhost:8787' : '');
const TIMEOUT_MS = 20_000;
const STILL_MS = 5_000;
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

/** One exchange that is over, as it is kept for the visit. */
export interface Turn {
  /** What was typed. Empty when a view was opened without typing. */
  said: string;
  text: string;
  /** Which place of the visit the line leads back to. Without it the line is plain text. */
  at?: number;
  /** Where in that view, after a direction that only moved. */
  pan?: Pos;
}

export interface PromptHooks {
  films: Film[];
  state: { map: FilmMap; pan: Pos };
  /** Carries a move out and returns the way back to exactly where the visitor was. */
  act: (move: Move) => () => void;
  /** Which place of the visit is shown. */
  here: () => number;
  /** Brings a view of the visit back, with what it is about in the middle or at a given place in it. */
  goTo: (at: number, pan?: Pos) => void;
  /** One view back. False on the first one. */
  back: () => boolean;
  suggest: (words: string[]) => void;
  /** The conversation has begun or goes on. Without `open` the panel stays as large as it is. */
  talking: (open: boolean) => void;
  focusField: () => void;
  focusView: () => void;
  /** The model cannot be asked: titles and names are what works. */
  resting: (on: boolean) => void;
  newChat: () => void;
  turns: Turn[];
}

/** The conversation: what was typed, and what came of it. Sure readings act at once and can be undone, guesses wait for a yes. */
export function createPrompt({ films, state, act, here, goTo, back, suggest, talking, focusField, focusView, resting, newChat, turns }: PromptHooks) {
  // Always in the page, so that what appears in it is read out.
  const el = h('div', { class: 'talk', role: 'log', 'aria-label': 'Conversation', 'aria-live': 'polite', tabindex: '-1' });
  /** Under the latest message: Undo when there is one, and "New chat". */
  const fresh = h('button', { type: 'button', class: 'pill new-chat' }, icon('plus', 12), 'New chat');
  fresh.addEventListener('click', newChat);
  const foot = h('div', { class: 'foot' }, fresh);
  let request: AbortController | null = null;
  let answer: HTMLElement | null = null;
  /** A guess that waits. */
  let pending: Reading | null = null;
  /** What the relay is told a correction may refer to. */
  let last = '';

  const known = (r: Reading) => r.films.filter((id) => films.some((f) => f.id === id));
  const named = (id: string) => say.titleOf(films.find((f) => f.id === id)!, films);
  const suggestions = () => say.suggestions(state, films);

  /** Undo and buttons belong to the latest line only. */
  function settle() {
    request?.abort();
    request = null;
    pending = null;
    for (const node of el.querySelectorAll('.undo, .choices, .aside')) node.remove();
    el.querySelector('.turn.open')?.classList.remove('open');
    for (const node of el.querySelectorAll('.guess-block')) node.classList.remove('guess-block');
    // A reading that was broken off has no answer.
    for (const node of el.querySelectorAll('.waiting')) node.closest('.turn')!.remove();
  }

  const turnOf = (said: string, content: HTMLElement) => h('div', { class: 'turn' }, ...(said ? [h('p', { class: 'said' }, said)] : []), content);

  function begin(said: string) {
    settle();
    answer = h('div', { class: 'answer' });
    foot.before(turnOf(said, answer));
    talking(Boolean(said));
    el.scrollTop = el.scrollHeight;
  }

  function reply(...content: Node[]) {
    answer!.replaceChildren(...content);
    answer!.parentElement!.classList.remove('open');
    el.scrollTop = el.scrollHeight;
  }
  /** A reading that runs, or a guess that can still be answered. */
  function replyOpen(...content: Node[]) {
    reply(...content);
    answer!.parentElement!.classList.add('open');
  }
  const line = (text: string) => h('p', {}, text);

  /** The conversation is also the history: a done line leads back to its view. */
  function doneLine({ text, at, pan }: Turn) {
    if (at === undefined) return line(text);
    const button = h('button', { type: 'button', class: 'done' }, text);
    if (!pan) button.dataset.view = String(at);
    button.addEventListener('click', () => {
      // Not every browser focuses a clicked button. Without it the arrow keys would scroll the conversation.
      button.focus({ preventScroll: true });
      goTo(at, pan);
    });
    return h('p', {}, button);
  }

  // What was typed leads back like the answer to it. For the keyboard and when read out the two are one button, the answer.
  el.addEventListener('click', (e) => {
    const said = (e.target as Element).closest('.said');
    said?.closest('.turn')!.querySelector<HTMLElement>('.done')?.click();
  });

  /** Marks the line of the view that is shown: the latest one that opened it. */
  function mark() {
    const now = [...el.querySelectorAll<HTMLElement>(`[data-view="${here()}"]`)].at(-1);
    for (const node of el.querySelectorAll('.done')) {
      if (node === now) node.setAttribute('aria-current', 'true');
      else node.removeAttribute('aria-current');
    }
    // Every line, also one that led to a view before it was undone.
    for (const turn of el.querySelectorAll('.turn')) {
      turn.classList.toggle('leads', turn.querySelector('.done') !== null);
      turn.classList.toggle('now', now !== undefined && turn.contains(now));
    }
    now?.scrollIntoView({ block: 'nearest' });
  }

  function note(prompt: string, text: string, next: string[]) {
    reply(line(text));
    turns.push({ said: prompt, text });
    suggest(next);
  }

  function carryOut(reading: Reading, prompt: string, typed: boolean) {
    const before = state.map;
    const move = plan(reading, before, state.pan, films);
    if (!move) return note(prompt, say.stuck(reading.nudges), suggestions());
    finish(move, prompt, say.done(reading, move, before, films, typed));
    last = `"${prompt}" was read as: ${reading.kind === 'nudge' ? turns.at(-1)!.text : `${reading.kind} ${reading.label}${reading.kind === 'film' ? ` (${films.find((f) => f.id === reading.films[0])!.year})` : ''}`}`;
    // Films that share the title, or whose titles go on after it.
    suggest([...(reading.kind === 'film' ? known(reading).slice(1, 3).map(named) : []), ...suggestions()].slice(0, 4));
    // Directions are typed one after the other, so the cursor stays. After anything else the new middle is what matters.
    if (move.do === 'pan') focusField();
    else focusView();
  }

  /** Carries the move out and writes the done line with its Undo. */
  function finish(move: Move, prompt: string, text: string) {
    // Empty from here on: another view settles what is still open.
    answer!.replaceChildren();
    const was = here();
    const { map } = state;
    const undo = act(move);
    // A direction asked again takes the place of the step before: of all lines of a view that was replaced, or of the same move just before.
    const replaced = here() === was && state.map !== map;
    const before = [...turns];
    const gone = before.flatMap((t, i) => {
      const node = el.children[i];
      return t.at === was && here() === was && (replaced || (i === before.length - 1 && t.text === text && t.pan)) ? [{ t, node, next: node.nextSibling }] : [];
    });
    for (const { t, node } of gone) {
      turns.splice(turns.indexOf(t), 1);
      node.remove();
    }
    const button = h('button', { type: 'button', class: 'pill undo' }, icon('undo', 12), 'Undo');
    button.addEventListener('click', () => {
      settle();
      const over = `${text} Undone.`;
      turns.splice(0, turns.length, ...before, { said: prompt, text: over });
      for (const { node, next } of gone.reverse()) el.insertBefore(node, next);
      reply(line(over));
      last = '';
      undo();
      mark();
      suggest(suggestions());
      focusField();
    });
    const turn: Turn = { said: prompt, text, at: here(), ...(move.do === 'pan' && { pan: move.to }) };
    turns.push(turn);
    reply(doneLine(turn));
    foot.prepend(button);
    mark();
    el.scrollTop = el.scrollHeight;
  }

  /** A view that was opened without typing, from a card, an end tile or the tag, gets its line too. */
  function opened(move: Extract<Move, { do: 'map' }>) {
    begin('');
    finish(move, '', say.view(move.spec, films));
    last = '';
  }

  function confirm(reading: Reading, prompt: string) {
    pending = null;
    carryOut({ ...reading, sure: true }, prompt, true);
  }

  function wait(reading: Reading, prompt: string) {
    pending = reading;
    const button = (text: string, kind: string, chosen: Reading) => {
      const node = h('button', { type: 'button', class: `pill ${kind}` }, text);
      node.addEventListener('click', () => {
        turns.pop(); // the done line takes the place of the guess
        confirm(chosen, prompt);
      });
      return node;
    };
    const ids = reading.kind === 'film' ? known(reading) : [];
    const others = ids.slice(1, 2).map((id) => button(`Or ${say.quote(named(id))}`, 'other', { ...reading, label: named(id), films: [id, ...ids.filter((i) => i !== id)] }));
    const yes = button('Yes, that one', 'yes', reading);
    const text = say.guess(reading, films);
    turns.push({ said: prompt, text });
    last = `"${prompt}" was read as a guess: ${reading.kind} ${reading.label}`;
    replyOpen(
      h('div', { class: 'guess-block' }, line(text), h('div', { class: 'choices' }, yes, ...others), h('p', { class: 'aside' }, 'Or tell me what you meant.')),
    );
    suggest(suggestions().slice(0, 2));
    yes.focus({ preventScroll: true });
  }

  function take(reading: Reading, prompt: string, typed: boolean) {
    const r = { ...reading, label: reading.label || prompt.slice(0, 60), films: known(reading) };
    if (r.kind === 'none' || (r.kind !== 'nudge' && !r.films.length)) {
      last = `"${prompt}" was not understood`;
      // Only a title or a name can be missing here. A few words without a label are nonsense, more of them a description.
      const text = isNamed(reading.label, prompt) ? say.unknown(reading.label, films) : reading.label || prompt.split(/\s+/).length > 3 ? say.NOT_FOUND : say.UNREADABLE;
      return note(prompt, text, r.films.length ? r.films.map(named) : say.AFTER_NOTHING);
    }
    // Only a film or a name can be the wrong one. A kind, a mood or a direction shows what it is, and Undo is there.
    if (!r.sure && (r.kind === 'film' || r.kind === 'person')) return wait(r, prompt);
    carryOut(r, prompt, typed);
  }

  /** Answers that need no reading: yes and no to a guess, back, help. */
  function small(prompt: string): boolean {
    const plain = prompt.toLowerCase().replace(/[^a-z ]/g, '').trim();
    if (pending && /^(yes|yep|yeah|ok|okay|sure|right|yes that one|that one|thats it|go|ja)$/.test(plain)) {
      const reading = pending;
      begin(prompt);
      confirm(reading, prompt);
    } else if (pending && /^(no|nope|nein|no not that one|not that one)$/.test(plain)) {
      begin(prompt);
      note(prompt, say.TELL_ME, suggestions());
      focusField();
    } else if (/^(go back|back|undo)$/.test(plain)) {
      const undo = el.querySelector<HTMLButtonElement>('.undo');
      if (undo) undo.click();
      else {
        begin(prompt);
        if (back()) {
          note(prompt, `Back to ${say.about(state.map.spec, films)}.`, suggestions());
          focusView();
        } else note(prompt, say.AT_START, suggestions());
      }
    } else if (/^(help|what can i do( here)?|what now|how does this work|what is this)$/.test(plain)) {
      begin(prompt);
      note(prompt, say.HELP, say.AFTER_NOTHING);
    } else return false;
    return true;
  }

  async function submit(prompt: string) {
    if (small(prompt)) return;
    begin(prompt);
    const plain = plainSearch(prompt, films);
    const here = readDirections(prompt) ?? STORED[prompt.toLowerCase()] ?? (plain?.sure ? plain : null);
    if (here) return take(here, prompt, here === plain);
    const failed = (error: string) => {
      const text = say.failure(error);
      resting(error === 'day is used up');
      if (error === 'no reading') last = `"${prompt}" was not understood`;
      if (plain) take(plain, prompt, true);
      else note(prompt, text, say.WITHOUT_MODEL);
    };
    if (!RELAY) return failed('');

    const mine = (request = new AbortController());
    const words = h('span', {}, 'Working it out…');
    replyOpen(h('p', { class: 'waiting' }, h('span', { class: 'dots', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')), words));
    const slow = setTimeout(() => (words.textContent = 'Still working it out…'), STILL_MS);
    try {
      const middle = tileAt(state.map, state.pan)?.film.title ?? '';
      const response = await fetch(`${RELAY}/read`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // The model gets the film's title at Home too: "Home" would say nothing, or name a film.
        body: JSON.stringify({ prompt, anchor: stepLabel({ ...state.map.spec, home: undefined }, films), middle, last }),
        // Safari before 17.4 has no AbortSignal.any. There a request has no time limit, and a new prompt still ends it.
        signal: 'any' in AbortSignal ? AbortSignal.any([mine.signal, AbortSignal.timeout(TIMEOUT_MS)]) : mine.signal,
      });
      if (!response.ok) {
        const { error = '' } = (await response.json().catch(() => ({}))) as { error?: string };
        if (!mine.signal.aborted) failed(error);
        return;
      }
      const reading = toReading(await response.json());
      if (mine.signal.aborted) return;
      resting(false);
      // When the model finds nothing, a name or part of a title that was found in the prompt is still an answer.
      take(reading.kind === 'none' && !reading.films.length && plain ? plain : reading, prompt, false);
    } catch {
      if (!mine.signal.aborted) failed('');
    } finally {
      clearTimeout(slow);
    }
  }

  /** "Surprise me" is an exchange like any other. */
  function surprise(film: Film) {
    begin('Surprise me');
    carryOut({ kind: 'film', sure: true, label: film.title, films: [film.id], nudges: [] }, 'Surprise me', true);
  }

  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || document.querySelector('dialog[open]') || !(pending || request)) return;
    settle();
    focusField();
  });

  /** Writes the conversation anew from what was said earlier. */
  function load() {
    settle();
    last = '';
    el.replaceChildren(...turns.map((turn) => turnOf(turn.said, h('div', { class: 'answer' }, doneLine(turn)))), foot);
  }
  load();

  return {
    el,
    submit,
    surprise,
    settle,
    load,
    opened,
    mark,
    get busy() {
      return Boolean(pending || request);
    },
  };
}
