// Static markup of our own, never data.
const PATHS = {
  home: '<path d="M4 11 12 4l8 7M6 9.5V20h12V9.5M10 20v-5h4v5"/>',
  play: '<path d="M7 4.5 19.5 12 7 19.5z" fill="currentColor"/>',
  bookmark: '<path d="M7 4h10v16l-5-4-5 4z"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  smaller: '<path d="M13.5 4.5v6h6M13.5 10.5 20 4M10.5 19.5v-6h-6M10.5 13.5 4 20"/>',
  larger: '<path d="M14 4h6v6M20 4l-6.5 6.5M10 20H4v-6M4 20l6.5-6.5"/>',
  bin: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.8 12.5h9.4L17.5 7M10.3 11v5M13.7 11v5"/>',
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
