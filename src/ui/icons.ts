// Static markup of our own, never data.
const PATHS = {
  home: '<path d="M4 11 12 4l8 7M6 9.5V20h12V9.5M10 20v-5h4v5"/>',
  play: '<path d="M7 4.5 19.5 12 7 19.5z" fill="currentColor"/>',
  bookmark: '<path d="M7 4h10v16l-5-4-5 4z"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  chat: '<path d="M6.5 4.5h11a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3H12l-4.5 4v-4h-1a3 3 0 0 1-3-3v-6a3 3 0 0 1 3-3z"/>',
  picture: '<rect x="3.5" y="5" width="17" height="14" rx="2.5"/><circle cx="8.8" cy="10" r="1.4"/><path d="m4.5 17 4.5-3.5 3 2 4-4 4 4"/>',
  noPicture: '<path d="M8 5h10a2.5 2.5 0 0 1 2.5 2.5V16M17 19H6a2.5 2.5 0 0 1-2.5-2.5V6.5M4.5 17 9 13.5l3 2 1.5-1.5M3.5 3.5l17 17"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  send: '<path d="M12 19V5M5.5 11.5 12 5l6.5 6.5"/>',
  undo: '<path d="M8 5 4 9l4 4M4 9h10a5.5 5.5 0 0 1 0 11h-3"/>',
  die: '<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><g fill="currentColor" stroke="none"><circle cx="8.2" cy="8.2" r="1.5"/><circle cx="15.8" cy="8.2" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="8.2" cy="15.8" r="1.5"/><circle cx="15.8" cy="15.8" r="1.5"/></g>',
};

export function icon(name: keyof typeof PATHS, size = 18) {
  const box = document.createElement('template');
  box.innerHTML = `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[name]}</svg>`;
  return box.content.firstChild as SVGElement;
}
