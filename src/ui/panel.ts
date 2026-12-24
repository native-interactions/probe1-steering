import type { Film } from '../core/types';
import { h } from './dom';
import { icon } from './icons';

// A half-remembered plot, a title, a mood.
const PRESETS = ['assistant to a terrifying fashion boss', 'Gladiator', 'a tired evening'];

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
    if (field.value.trim()) hooks.submit(field.value.trim());
  });
  const chip = (text: string, act: () => void) => {
    const button = h('button', { type: 'button', class: 'chip' }, text);
    button.addEventListener('click', act);
    return button;
  };
  const preset = (p: string) =>
    chip(p, () => {
      field.value = p;
      hooks.submit(p);
    });

  const list = h('ul', { class: 'saved-list', hidden: '' });
  const toggle = chip('', () => {
    list.hidden = !list.hidden;
    toggle.setAttribute('aria-expanded', String(!list.hidden));
  });
  toggle.setAttribute('aria-expanded', 'false');
  const saved = h('div', { class: 'saved', hidden: '' }, toggle, list);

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
    reading,
    h('div', { class: 'presets' }, ...PRESETS.map(preset), chip('Random', hooks.random)),
    saved,
  );

  /** One label per step; the first is Home. */
  function show(labels: string[]) {
    const last = labels.length - 1;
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
