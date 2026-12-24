// Static markup of our own, never data.
const PATHS = {
  back: '<path d="M6 5v14M18 5.5 9 12l9 6.5z"/>',
  share: '<path d="M12 15V3.5M8 7l4-4 4 4M8 10H6v10h12V10h-2"/>',
  home: '<path d="M4 11 12 4l8 7M6 9.5V20h12V9.5M10 20v-5h4v5"/>',
  play: '<path d="M7 4.5 19.5 12 7 19.5z" fill="currentColor"/>',
  bookmark: '<path d="M7 4h10v16l-5-4-5 4z"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
};

export function icon(name: keyof typeof PATHS, size = 18) {
  const box = document.createElement('template');
  box.innerHTML = `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[name]}</svg>`;
  return box.content.firstChild as SVGElement;
}
