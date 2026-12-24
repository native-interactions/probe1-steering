import { h } from './dom';

export interface BarHooks {
  exit: () => void;
  back: () => void;
  share: () => void;
}

// Static markup of our own, never data.
const BACK = '<path d="M6 5v14M18 5.5 9 12l9 6.5z"/>';
const SHARE = '<path d="M12 15V3.5M8 7l4-4 4 4M8 10H6v10h12V10h-2"/>';

export function createBar(hooks: BarHooks) {
  const button = (cls: string, label: string, act: () => void, icon?: string) => {
    const node = h('button', { type: 'button', class: cls, 'aria-label': label });
    if (icon)
      node.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icon}</svg>`;
    else node.textContent = label;
    node.addEventListener('click', act);
    return node;
  };
  return h(
    'nav',
    { class: 'glass bar', 'aria-label': 'History' },
    button('exit', 'Exit', hooks.exit),
    button('icon', 'One step back', hooks.back, BACK),
    button('icon share', 'Share', hooks.share, SHARE),
  );
}
