import { h } from './dom';

/** Room light: the image nearest to the middle lights the room behind the movies. */
const W = 320;
const H = 200;
const FADE_MS = 700;
/** The light changes slowly, so that it needs no more steps than these. */
const STEP_MS = 33;
/** For a person, a kind or a mood, which have no image. */
const NAMED = '#2f4a3b';

function sheet(width: number, height: number) {
  const el = h('canvas', { width: String(width), height: String(height) });
  const x = el.getContext('2d')!;
  x.imageSmoothingQuality = 'high';
  return { el, x };
}

/** An image or a colour, very small and scaled up in steps. That blurs it once, and nothing is left to do while the view moves. */
function glow(img: HTMLImageElement | null | undefined, colour: string) {
  let last = sheet(8, 5);
  if (img) {
    const half = sheet(64, 36);
    half.x.drawImage(img, 0, 0, 64, 36);
    last.x.drawImage(half.el, 0, 0, 8, 5);
  } else {
    last.x.fillStyle = colour;
    last.x.fillRect(0, 0, 8, 5);
  }
  for (const [w, h] of [[20, 12], [60, 38], [W, H]]) {
    const next = sheet(w, h);
    next.x.drawImage(last.el, -w * 0.06, -h * 0.06, w * 1.12, h * 1.12);
    last = next;
  }
  // A soft oval around the middle.
  const { el, x } = last;
  x.globalCompositeOperation = 'destination-in';
  x.setTransform(1, 0, 0, 0.72, 0, 29);
  const oval = x.createRadialGradient(160, 104, 10, 160, 104, 138);
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    oval.addColorStop(t, `rgb(0 0 0 / ${0.72 * (1 - t) ** 2 * (1 + 2 * t)})`);
  }
  x.fillStyle = oval;
  x.fillRect(0, -60, W, 340);
  return el;
}

/** Film grain: one small tile of noise, made here. */
function grain() {
  const { el, x } = sheet(220, 220);
  const noise = x.createImageData(220, 220);
  for (let i = 0; i < noise.data.length; i += 4) {
    noise.data.fill(Math.random() * 255, i, i + 3);
    noise.data[i + 3] = 255;
  }
  x.putImageData(noise, 0, 0);
  const node = h('div', { class: 'grain' });
  node.style.backgroundImage = `url(${el.toDataURL()})`;
  return node;
}

/** `painted` hears of every change of the light. */
export function createLight(painted: () => void, still: () => boolean) {
  const { el: room, x } = sheet(W, H);
  let shown = '';
  let run = 0;

  function change(next: HTMLCanvasElement) {
    const me = ++run;
    const from = sheet(W, H).el;
    from.getContext('2d')!.drawImage(room, 0, 0);
    const start = performance.now();
    let before = 0;
    const step = (now: number) => {
      if (me !== run) return;
      const t = still() ? 1 : Math.min(1, Math.max(0, (now - start) / FADE_MS));
      if (t < 1) requestAnimationFrame(step);
      if (t < 1 && now - before < STEP_MS) return;
      before = now;
      const e = t * t * (3 - 2 * t);
      x.clearRect(0, 0, W, H);
      x.globalCompositeOperation = 'lighter';
      x.globalAlpha = 1 - e;
      x.drawImage(from, 0, 0);
      x.globalAlpha = e;
      x.drawImage(next, 0, 0);
      painted();
    };
    step(start);
  }

  return {
    room,
    /** Behind the movies, and over them the far corners, which fall into the dark. */
    behind: [h('div', { class: 'room' }, room), grain()],
    dusk: h('div', { class: 'dusk' }),
    /** The tile nearest to the middle. Until its image is there the light stays as it is. */
    from(tile: HTMLElement) {
      const art = tile.querySelector<HTMLElement>('.art');
      const img = art?.querySelector('img');
      if (img && !(img.complete && img.naturalWidth)) return;
      const key = img?.src ?? (art?.style.backgroundColor || NAMED);
      if (key === shown) return;
      shown = key;
      change(glow(img, key));
    },
  };
}
