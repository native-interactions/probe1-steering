import type { Film } from '../core/types';
import { h } from './dom';
import { icon } from './icons';
import { tip } from './tip';

// A title and a mood.
export const EXAMPLES = ['Gladiator', 'a tired evening'];

export interface PanelHooks {
  submit: (prompt: string) => void;
  random: () => void;
  home: () => void;
  /** Back to the middle of the current view. */
  middle: () => void;
  /** Closes the current view and returns to the one before. */
  close: () => void;
  open: (film: Film) => void;
  lastChat: () => void;
  /** The conversation has become large. */
  grown: () => void;
}

export function createPanel(hooks: PanelHooks) {
  const home = h('button', { type: 'button', class: 'round home', 'aria-label': 'Home' }, icon('home', 16));
  tip(home, 'Home');
  home.addEventListener('click', () => hooks.home());
  const here = h('button', { type: 'button', class: 'here', 'aria-current': 'page' });
  here.addEventListener('click', () => hooks.middle());
  const exit = h('button', { type: 'button', class: 'exit', 'aria-label': 'Close this view and go back' }, icon('close', 16));
  tip(exit, 'Close this view and go back');
  exit.addEventListener('click', () => hooks.close());

  /** Hides and shows the conversation, from the first exchange on. */
  const size = h('button', { type: 'button', class: 'size', hidden: '' }, icon('larger', 16));
  tip(size, 'Show chat');
  const head = h('nav', { class: 'head', 'aria-label': 'Where you are' }, home, here, exit, size);
  const small = (e: Event) => {
    if (!el.classList.contains('active')) return;
    e.stopPropagation(); // any other click on the panel makes it large
    active(false);
  };
  size.addEventListener('click', small);
  // The free part of the head row does the same.
  head.addEventListener('click', (e) => e.target === head && small(e));

  // One line that grows with what is typed.
  const field = h('textarea', { id: 'prompt', rows: '1', placeholder: 'I am looking for…', autocomplete: 'off', maxlength: '200' });
  const grow = () => {
    field.style.height = 'auto';
    field.style.height = `${field.scrollHeight + 2}px`;
  };
  field.addEventListener('input', grow);
  const die = h('button', { type: 'button', class: 'pill die', 'aria-label': 'Surprise me' }, icon('die', 18), h('span', {}, 'Surprise me'));
  tip(die, 'Surprise me with a random movie');
  die.addEventListener('click', () => {
    die.classList.remove('rolled');
    void die.offsetWidth; // so that a second click rolls it again
    die.classList.add('rolled');
    hooks.random();
  });
  const send = h('button', { type: 'submit', class: 'round send', 'aria-label': 'Send' }, icon('send', 20));
  const form = h('form', {}, h('label', { for: 'prompt', class: 'sr-only' }, 'I am looking for'), field, send);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = field.value.trim();
    field.focus();
    if (!text) return;
    field.value = '';
    grow();
    hooks.submit(text);
  });
  field.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return;
    e.preventDefault();
    form.requestSubmit();
  });

  const words = h('p', { class: 'try', id: 'try' }, 'Try');
  const chips = h('div', { class: 'suggest', role: 'group', 'aria-labelledby': 'try' }, die);

  const chip = (text: string, act: () => void) => {
    const button = h('button', { type: 'button', class: 'pill' }, text);
    button.addEventListener('click', act);
    return button;
  };
  const list = h('ul', { class: 'saved-list', hidden: '' });
  const toggle = chip('', () => {
    list.hidden = !list.hidden;
    toggle.setAttribute('aria-expanded', String(!list.hidden));
  });
  toggle.setAttribute('aria-expanded', 'false');
  /** After "New chat", until something new is typed or opened. */
  const back = h('button', { type: 'button', class: 'pill last-chat', hidden: '' }, icon('undo', 12), 'Bring the last chat back');
  back.addEventListener('click', () => hooks.lastChat());
  const saved = h('div', { class: 'saved', hidden: '' }, toggle, list);

  const el = h('header', { class: 'glass panel' }, head, form, words, chips, back, saved);

  let talked = false;
  let rests = false;
  const active = (on: boolean) => {
    const was = el.classList.contains('active');
    const large = el.classList.toggle('active', on && talked);
    // A click on the small panel does something only with a conversation to open.
    el.classList.toggle('opens', talked && !large);
    size.hidden = !talked;
    if (large !== was) size.replaceChildren(icon(large ? 'smaller' : 'larger', 16));
    size.dataset.tip = large ? 'Hide chat' : 'Show chat';
    size.setAttribute('aria-label', size.dataset.tip);
    size.setAttribute('aria-expanded', String(large));
    // It always opens at the latest line.
    const talk = el.querySelector('.talk');
    if (large && !was && talk) talk.scrollTop = talk.scrollHeight;
    if (large && !was) hooks.grown();
    field.placeholder = !talked ? 'I am looking for…' : rests ? 'Try a title or a name…' : 'Say more, or something new…';
  };
  // Any click on the small panel brings the conversation back.
  el.addEventListener('click', () => active(true));
  field.addEventListener('focus', () => active(true));

  function suggest(texts: string[]) {
    // The die stays where it is, or it would stop rolling.
    for (const old of [...chips.children]) if (old !== die) old.remove();
    chips.append(...[...new Set(texts)].map((text) => chip(text, () => hooks.submit(text))));
    fit();
  }

  /** The suggestions stand on one line: first the die gives up its words, then what does not fit is left out. */
  function fit() {
    const over = () => chips.scrollWidth > chips.clientWidth;
    const short = (on: boolean) => die.classList.toggle('short', on);
    const others = [...chips.children].filter((c) => c !== die) as HTMLElement[];
    for (const c of others) c.hidden = false;
    short(false);
    if (!over()) return;
    short(true);
    for (const c of others) c.hidden = true;
    for (const c of others) {
      c.hidden = false;
      c.hidden = over();
    }
  }
  new ResizeObserver(fit).observe(chips);
  // The words are wider or narrower in the page's own font.
  void document.fonts.ready.then(fit);

  /** The name of what is shown. */
  function show(label: string, atHome: boolean) {
    here.textContent = label;
    here.title = `${label}: back to the middle`;
    exit.hidden = atHome;
  }

  function showSaved(films: Film[]) {
    saved.hidden = !films.length;
    if (!films.length) {
      list.hidden = true;
      toggle.setAttribute('aria-expanded', 'false');
    }
    toggle.textContent = `Saved (${films.length})`;
    list.replaceChildren(
      ...films.map((film) => {
        const button = h('button', { type: 'button' }, film.title);
        button.addEventListener('click', () => hooks.open(film));
        return h('li', {}, button);
      }),
    );
  }

  return {
    el,
    show,
    showSaved,
    suggest,
    /** Puts the conversation in its place above the prompt line. */
    hold: (talk: HTMLElement) => form.before(talk),
    /** The conversation has begun. Unless it is to open, the panel stays as large as it is. */
    talking: (open: boolean) => {
      talked = true;
      back.hidden = true;
      active(open || el.classList.contains('active'));
    },
    /** An empty conversation. The one before can be brought back. */
    empty: () => {
      talked = false;
      back.hidden = false;
      active(false);
    },
    // Asked again on every step of a long drag.
    rest: () => {
      if (el.classList.contains('active')) active(false);
    },
    resting: (on: boolean) => {
      rests = on;
      active(el.classList.contains('active'));
    },
    focus: () => field.focus({ preventScroll: true }),
    get typing() {
      return field.value !== '';
    },
    get open() {
      return el.classList.contains('active');
    },
  };
}
