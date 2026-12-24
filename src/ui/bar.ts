import { h } from './dom';
import { icon } from './icons';

export interface BarHooks {
  exit: () => void;
  back: () => void;
  /** The link to the current place. */
  link: () => string;
}

export function createBar(hooks: BarHooks) {
  const button = (cls: string, label: string, act: () => void, child: Node | string) => {
    const node = h('button', { type: 'button', class: cls, 'aria-label': label }, child);
    node.addEventListener('click', act);
    return node;
  };
  const note = h('div', { class: 'share-note', role: 'status' });
  let timer = 0;

  async function share() {
    const url = hooks.link();
    clearTimeout(timer);
    try {
      await navigator.clipboard.writeText(url);
      note.replaceChildren(h('span', {}, 'Link copied'));
      timer = window.setTimeout(() => note.replaceChildren(), 2000);
    } catch {
      const field = h('input', { type: 'text', readonly: '', 'aria-label': 'Share', value: url });
      field.addEventListener('blur', () => field.remove());
      field.addEventListener('keydown', (e) => e.key === 'Escape' && field.blur());
      note.replaceChildren(field);
      field.select();
      field.focus();
    }
  }

  const back = button('icon', 'One step back', hooks.back, icon('back'));
  const el = h(
    'nav',
    { class: 'glass bar', 'aria-label': 'History' },
    button('exit', 'Exit', hooks.exit, 'Exit'),
    back,
    button('icon share', 'Share', share, icon('share')),
    h('a', { class: 'about', href: 'about/' }, 'About'),
    note,
  );
  const setHome = (home: boolean) => {
    back.disabled = home;
  };
  return { el, setHome };
}
