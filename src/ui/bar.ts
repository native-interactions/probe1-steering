import { h } from './dom';
import { icon } from './icons';

export function createBar(hooks: { back: () => void }) {
  const back = h('button', { type: 'button' }, icon('back'), 'One step back');
  back.addEventListener('click', hooks.back);
  const el = h('nav', { class: 'glass bar', 'aria-label': 'History' }, back);
  const setHome = (home: boolean) => {
    back.disabled = home;
  };
  return { el, setHome };
}
