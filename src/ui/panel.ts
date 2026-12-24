import type { Film } from '../core/types';
import { h } from './dom';
import { icon } from './icons';

// A title, a half-remembered plot, a mood.
const EXAMPLES = ['Gladiator', 'assistant to a terrifying fashion boss', 'a tired evening'];

export interface PanelHooks {
  submit: (prompt: string) => void;
  random: () => void;
  /** Back to step i of the breadcrumb. */
  step: (i: number) => void;
  /** Back to the middle of the current map. */
  middle: () => void;
  /** Back to Home, with nothing left over. */
  clear: () => void;
  open: (film: Film) => void;
}

export function createPanel(hooks: PanelHooks, reading: HTMLElement) {
  const trail = h('div', { class: 'trail' });
  // Stays in place while the steps scroll.
  const home = h('button', { type: 'button', class: 'home', 'aria-label': 'Home', title: 'Home' }, icon('home'));
  home.addEventListener('click', () => hooks.step(0));
  const exit = h('button', { type: 'button', class: 'clear', 'aria-label': 'Clear and go back to Home' }, icon('close', 10));
  exit.addEventListener('click', () => hooks.clear());
  const field = h('input', { id: 'prompt', type: 'text', placeholder: 'I am looking for…', autocomplete: 'off', maxlength: '200' });
  const go = h('button', { type: 'submit', class: 'go' }, 'Search');
  const form = h('form', {}, h('label', { for: 'prompt', class: 'sr-only' }, 'I am looking for'), field, go);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!field.value.trim()) return;
    used = true;
    close();
    hooks.submit(field.value.trim());
  });
  const chip = (text: string, act: () => void) => {
    const button = h('button', { type: 'button', class: 'chip' }, text);
    button.addEventListener('click', act);
    return button;
  };
  const list = h('ul', { class: 'saved-list', hidden: '' });
  const toggle = chip('', () => {
    list.hidden = !list.hidden;
    toggle.setAttribute('aria-expanded', String(!list.hidden));
  });
  toggle.setAttribute('aria-expanded', 'false');
  const saved = h('div', { class: 'saved', hidden: '' }, toggle, list);

  // The examples: open with the empty field on Home, until the visit's first prompt.
  let used = false;
  let atHome = true;
  const example = (text: string, act: () => void) => {
    const button = h('button', { type: 'button' }, text);
    button.addEventListener('click', () => {
      used = true;
      close();
      field.focus();
      act();
    });
    return button;
  };
  const examples = h(
    'div',
    { class: 'examples', hidden: '' },
    ...EXAMPLES.map((text) =>
      example(text, () => {
        field.value = text;
        hooks.submit(text);
      }),
    ),
    example('Surprise me', hooks.random),
  );
  const open = () => {
    examples.hidden = used || !atHome || field.value !== '';
  };
  const close = () => {
    examples.hidden = true;
  };
  for (const type of ['focus', 'click', 'input']) field.addEventListener(type, open);

  const el = h(
    'header',
    { class: 'glass panel' },
    h(
      'div',
      { class: 'head' },
      h('span', { class: 'mark' }, h('img', { src: 'mark-white.svg', alt: 'Native Interactions' })),
      h('nav', { class: 'crumbs', 'aria-label': 'Breadcrumb' }, home, trail, exit),
    ),
    form,
    examples,
    reading,
    saved,
  );

  // Safari does not focus a button on click, so a blur to nowhere must not close the list before the click lands.
  el.addEventListener('focusout', (e) => {
    if (e.relatedTarget && !el.contains(e.relatedTarget as Node)) close();
  });
  addEventListener('pointerdown', (e) => !el.contains(e.target as Node) && close(), true);
  el.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || examples.hidden) return;
    e.stopPropagation();
    // In this order: focusing the field opens the list.
    field.focus();
    close();
  });

  /** One label per step; the first is Home. */
  function show(labels: string[]) {
    const last = labels.length - 1;
    atHome = !last;
    if (!atHome) close();
    go.textContent = last ? 'Refine' : 'Search';
    const crumb = (i: number, child: Node | string, label: string) => {
      const button = h('button', { type: 'button', title: i === last ? 'Back to the middle of this map' : label }, child);
      if (i === last) {
        button.className = 'here';
        button.setAttribute('aria-current', 'page');
      }
      button.addEventListener('click', () => (i === last ? hooks.middle() : hooks.step(i)));
      return button;
    };
    home.hidden = exit.hidden = !last;
    trail.replaceChildren(
      ...(last
        ? labels.slice(1).flatMap((label, i) => [h('span', { class: 'sep', 'aria-hidden': 'true' }, '›'), crumb(i + 1, label, label)])
        : [crumb(0, 'Home', 'Home')]),
    );
    trail.scrollLeft = trail.scrollWidth;
    trail.classList.toggle('faded', trail.scrollLeft > 0);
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

  const clear = () => {
    field.value = '';
  };
  const focus = () => field.focus();
  return { el, show, showSaved, clear, focus };
}
