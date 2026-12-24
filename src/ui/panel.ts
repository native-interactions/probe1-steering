import { h } from './dom';

// A half-remembered plot, a title, a mood.
const PRESETS = ['assistant with a terrifying boss', 'Gladiator', 'a tired evening'];

export interface PanelHooks {
  submit: (prompt: string) => void;
  random: () => void;
}

export function createPanel(hooks: PanelHooks) {
  const crumb = h('p', { class: 'crumb' });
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
  const el = h(
    'header',
    { class: 'glass panel' },
    h('div', { class: 'head' }, h('span', { class: 'mark' }, h('img', { src: 'mark-white.svg', alt: 'Native Interactions' })), crumb),
    form,
    h('div', { class: 'presets' }, ...PRESETS.map((p) => chip(p, () => hooks.submit(p))), chip('Random', hooks.random)),
  );

  /** `trail` is empty on the opening state. */
  const show = (trail: string) => {
    crumb.textContent = trail ? `Home › ${trail}` : 'Home';
    crumb.title = crumb.textContent;
    go.textContent = trail ? 'Refine' : 'Search';
  };
  return { el, show };
}
