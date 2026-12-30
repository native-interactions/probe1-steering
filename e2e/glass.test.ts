import { ask, canvas, expect, home, test, type Page } from './stubs';

// Drawn by the processor the glass is slow. A quarter of the pixels shows the same places and colours.
test.use({ deviceScaleFactor: 1 });

/** The test browser draws without a graphics chip and would get the plain panel. These tests take the glass all the same. */
const withGlass = (page: Page) =>
  page.addInitScript(() => {
    const context = HTMLCanvasElement.prototype.getContext as (this: HTMLCanvasElement, kind: string, options?: object) => RenderingContext | null;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, options?: object) {
      return context.call(this, kind, kind === 'webgl2' ? { ...options, failIfMajorPerformanceCaveat: false } : options);
    } as typeof HTMLCanvasElement.prototype.getContext;
    const { getParameter } = WebGL2RenderingContext.prototype;
    WebGL2RenderingContext.prototype.getParameter = function (name) {
      return name === this.RENDERER ? 'a graphics chip' : getParameter.call(this, name);
    };
  });
const body = (page: Page) => page.locator('body');
/** What the view is about says so. The sign of the view before may still be fading. */
const signOf = (page: Page) => page.locator('.over-middle:not([inert]) .sign');
const TMDB = 'https://image.tmdb.org/**';
const svg = (body = '') => ({ contentType: 'image/svg+xml', body: `<svg xmlns="http://www.w3.org/2000/svg" width="780" height="439">${body}</svg>` });

/** "Gladiator, darker", with its middle a little to the left, so that everything that can be glass is there. */
async function everything(page: Page) {
  await ask(page, 'Gladiator');
  await ask(page, 'darker');
  await expect(signOf(page)).toContainText('but darker');
  await page.mouse.move(900, 330);
  await page.mouse.wheel(700, 0);
  await expect(page.locator('.pointer')).toBeVisible();
}

/** What the controls stand on, and the greys that differ on glass. */
const look = (page: Page) =>
  page.evaluate(() => {
    const of = (q: string, pseudo?: string) => getComputedStyle(document.querySelector(q)!, pseudo);
    const sheet = (q: string) => [of(q).backgroundColor, of(q).borderTopColor, of(q).boxShadow, of(q).backdropFilter, of(q).textShadow].join(' | ');
    return [...['.panel', '.bar', '.switch', '.edge.left', '.pointer', 'textarea'].map(sheet), of('.turn:not(.now, .open)').color, of('textarea', '::placeholder').color];
  });
/** Read from the build of 2.7.0. */
const PLAIN = [
  'rgba(32, 32, 32, 0.94) | rgba(255, 255, 255, 0.18) | rgba(0, 0, 0, 0.3) 0px 8px 24px 0px | blur(24px) saturate(1.4) | none',
  'rgba(32, 32, 32, 0.94) | rgba(255, 255, 255, 0.18) | rgba(0, 0, 0, 0.3) 0px 8px 24px 0px | blur(24px) saturate(1.4) | none',
  'rgb(32, 32, 32) | rgba(255, 255, 255, 0.18) | none | none | none',
  'rgb(32, 32, 32) | rgba(255, 255, 255, 0.18) | none | none | none',
  'rgba(32, 32, 32, 0.94) | rgb(127, 174, 143) | none | none | none',
  'rgba(255, 255, 255, 0.08) | rgba(255, 255, 255, 0.42) | none | none | none',
  'rgb(196, 196, 196)',
  'rgb(196, 196, 196)',
];

test('drawn by the processor alone, the panel is as it was', async ({ page }) => {
  await home(page);
  await everything(page);
  await expect(body(page)).not.toHaveClass(/on-glass/);
  expect(await look(page)).toEqual(PLAIN);
});

test('without WebGL the panel is as it was, and everything else works', async ({ page }) => {
  await page.addInitScript(() => {
    const context = HTMLCanvasElement.prototype.getContext as (this: HTMLCanvasElement, kind: string) => RenderingContext | null;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string) {
      return kind.startsWith('webgl') ? null : context.call(this, kind);
    } as typeof HTMLCanvasElement.prototype.getContext;
  });
  await home(page);
  await everything(page);
  await expect(body(page)).not.toHaveClass(/on-glass/);
  expect(await look(page)).toEqual(PLAIN);
});

test('with a lost context the panel is as it was, for the rest of the visit', async ({ page }) => {
  await withGlass(page);
  await home(page);
  await everything(page);
  await expect(body(page)).toHaveClass(/on-glass/);
  expect(await look(page)).not.toEqual(PLAIN);
  await page.locator('.glass-layer').evaluate((c: HTMLCanvasElement) => c.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext());
  await expect(body(page)).not.toHaveClass(/on-glass/);
  expect(await look(page)).toEqual(PLAIN);
  await page.mouse.wheel(-300, 0);
  await page.waitForTimeout(200);
  await expect(body(page)).not.toHaveClass(/on-glass/);
});

for (const [name, value] of [['prefers-reduced-transparency', 'reduce'], ['prefers-contrast', 'more'], ['forced-colors', 'active']])
  test(`with ${name}: ${value} the panel is as it was, from the start and when it is switched on later`, async ({ page }) => {
    const cdp = await page.context().newCDPSession(page);
    const calm = { name: 'prefers-reduced-motion', value: 'reduce' };
    const set = (on: boolean) => cdp.send('Emulation.setEmulatedMedia', { features: on ? [calm, { name, value }] : [calm] });
    await withGlass(page);
    await set(true);
    await page.goto('/');
    await expect(canvas(page)).toHaveAttribute('data-anchor', 'baby-driver-2017');
    await everything(page);
    await expect(body(page)).not.toHaveClass(/on-glass/);
    const plain = await look(page);
    // With forced colours the system's own take the place of these.
    if (name !== 'forced-colors') expect(plain).toEqual(PLAIN);
    await set(false);
    await expect(body(page)).toHaveClass(/on-glass/);
    await set(true);
    await expect(body(page)).not.toHaveClass(/on-glass/);
    expect(await look(page)).toEqual(plain);
    // Nothing of the glass is left over the movies.
    expect(await page.locator('.glass-layer').evaluate((c: HTMLCanvasElement) => new Promise((done) => requestAnimationFrame(() => {
      const x = new OffscreenCanvas(c.width, c.height).getContext('2d')!;
      x.drawImage(c, 0, 0);
      done(x.getImageData(0, 0, c.width, c.height).data.some(Boolean));
    })))).toBe(false);
  });

test('the panel gives up its background only once there is glass under it', async ({ page }) => {
  await withGlass(page);
  await page.addInitScript(() => {
    // Asked in the same moment in which the class is set, before anything is shown.
    new MutationObserver(() => {
      if (!document.body?.classList.contains('on-glass') || 'under' in window) return;
      const c = document.querySelector<HTMLCanvasElement>('.glass-layer')!;
      const r = document.querySelector('.panel')!.getBoundingClientRect();
      const x = new OffscreenCanvas(c.width, c.height).getContext('2d')!;
      x.drawImage(c, 0, 0);
      const k = c.width / innerWidth;
      // Clear of the round corners.
      const { data } = x.getImageData((r.x + 8) * k, (r.y - 43 + 8) * k, (r.width - 16) * k, (r.height - 16) * k);
      Object.assign(window, { under: data.filter((_, i) => i % 4 === 3).every((a) => a === 255) });
    }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
  });
  await home(page);
  await expect(body(page)).toHaveClass(/on-glass/);
  expect(await page.evaluate(() => (window as unknown as { under: boolean }).under)).toBe(true);
});

/** A part of the window as pixels. */
async function pixels(page: Page, clip: { x: number; y: number; width: number; height: number }) {
  const shot = (await page.screenshot({ clip, scale: 'css' })).toString('base64');
  return page.evaluate(async (shot) => {
    const bits = await createImageBitmap(await (await fetch(`data:image/png;base64,${shot}`)).blob());
    const x = new OffscreenCanvas(bits.width, bits.height).getContext('2d')!;
    x.drawImage(bits, 0, 0);
    const { data } = x.getImageData(0, 0, bits.width, bits.height);
    return Array.from({ length: data.length / 4 }, (_, i) => [...data.subarray(i * 4, i * 4 + 3)]);
  }, shot);
}
const SIGN = [127, 174, 143];
const signs = (all: number[][]) => all.filter((p) => p.every((v, i) => Math.abs(v - SIGN[i]) < 4)).length;

for (const glass of [true, false])
  test(`the green sign never stands above the panel, the history or a label ${glass ? 'on glass' : 'without glass'}`, async ({ page }) => {
    test.setTimeout(25_000);
    if (glass) await withGlass(page);
    await home(page);
    await ask(page, 'Gladiator');
    await ask(page, 'darker');
    const sign = signOf(page);
    await expect(sign).toContainText('but darker');
    if (glass) await expect(body(page)).toHaveClass(/on-glass/);
    await page.mouse.move(900, 330);
    for (const [q, down] of [['.panel', 0.3], ['.bar', 0.5], ['.edge.bottom', 0.5]] as const) {
      const over = (await page.locator(q).boundingBox())!;
      const to = { x: over.x + over.width / 2, y: over.y + over.height * down };
      const box = async () => (await sign.boundingBox())!;
      for (let i = 0; i < 12; i++) {
        const s = await box();
        const [dx, dy] = [s.x + s.width / 2 - to.x, s.y + s.height / 2 - to.y];
        if (Math.abs(dx) < 3 && Math.abs(dy) < 3) break;
        await page.mouse.wheel(dx, dy);
        await page.waitForTimeout(40);
      }
      const s = await box();
      expect(Math.abs(s.y + s.height / 2 - to.y), q).toBeLessThan(6);
      // Back at rest, so that the label has its size.
      await expect(page.locator('.edge.grown')).toHaveCount(0);
      const [x, y] = [Math.max(s.x, over.x + 3), Math.max(s.y, over.y + 3)];
      const clip = { x, y, width: Math.min(s.x + s.width, over.x + over.width - 3) - x, height: Math.min(s.y + s.height, over.y + over.height - 3) - y };
      const seen = await pixels(page, clip);
      // The history and the chat have marks of the same green. Without the sign there must be as many.
      const style = await page.addStyleTag({ content: '.over-middle { visibility: hidden }' });
      const without = await pixels(page, clip);
      await style.evaluate((s) => (s as HTMLElement).remove());
      expect(Math.abs(signs(seen) - signs(without)), q).toBeLessThan(5);
      // It shows through the glass.
      if (glass && q === '.panel') {
        const [r, g, b] = seen[Math.floor(clip.width) * Math.floor(clip.height / 2) + Math.floor(clip.width / 2)];
        expect(g).toBeGreaterThan(r + 8);
        expect(g).toBeGreaterThan(b);
      }
    }
  });

/** Every text on glass, where it stands and in which colour. */
const onGlass = (page: Page) =>
  page.evaluate(() => {
    const out = [];
    for (const root of document.querySelectorAll('.panel, .bar, .switch, .edge, .pointer')) {
      const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let n = walk.nextNode() as Text; n; n = walk.nextNode() as Text) {
        const e = n.parentElement!;
        // What stands on the small pictures is not on glass.
        if (!n.data.trim() || !e.checkVisibility({ opacityProperty: true }) || e.closest('.sr-only, .thumb')) continue;
        const range = document.createRange();
        range.selectNodeContents(n);
        for (const r of range.getClientRects()) if (r.width > 2) out.push({ text: n.data, colour: getComputedStyle(e).color, x: r.x, y: r.y + 3, w: r.width, h: r.height - 6 });
      }
    }
    const field = document.querySelector('textarea')!;
    const r = field.getBoundingClientRect();
    out.push({ text: field.placeholder, colour: getComputedStyle(field, '::placeholder').color, x: r.x + 15, y: r.y + 14, w: r.width - 63, h: 14 });
    return out;
  });

/** The lowest contrast of each text on glass, in what is shown now. */
async function contrasts(page: Page): Promise<{ text: string; least: number }[]> {
  const texts = await onGlass(page);
  const style = await page.addStyleTag({ content: '*, *::placeholder { color: transparent !important; text-shadow: none !important; text-decoration-color: transparent !important }' });
  const shot = (await page.screenshot({ scale: 'css' })).toString('base64');
  await style.evaluate((s) => (s as HTMLElement).remove());
  // A label went back to its size meanwhile.
  if (JSON.stringify(await onGlass(page)) !== JSON.stringify(texts)) return contrasts(page);
  return page.evaluate(
    async ([shot, texts]) => {
      const bits = await createImageBitmap(await (await fetch(`data:image/png;base64,${shot}`)).blob());
      const x = new OffscreenCanvas(bits.width, bits.height).getContext('2d')!;
      x.drawImage(bits, 0, 0);
      const light = (rgb: number[]) => rgb.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0.05);
      return texts.map((t) => {
        const own = light(t.colour.match(/[\d.]+/g)!.slice(0, 3).map(Number));
        const { data } = x.getImageData(t.x, t.y, t.w, t.h);
        let least = 21;
        for (let i = 0; i < data.length; i += 4) {
          const under = light([...data.subarray(i, i + 3)]);
          least = Math.min(least, Math.max(own, under) / Math.min(own, under));
        }
        return { text: t.text, least };
      });
    },
    [shot, texts] as const,
  );
}

for (const [name, colour] of [['white', '#fff'], ['yellow', '#ff0'], ['cyan', '#0ff'], ['red', '#f00']])
  test(`all text on glass has a contrast of 4.5 to 1 over plain ${name}`, async ({ page }) => {
    test.setTimeout(25_000);
    await withGlass(page);
    await page.route(TMDB, (route) => route.fulfill(svg(`<rect width="780" height="439" fill="${colour}"/>`)));
    await home(page);
    await expect(body(page)).toHaveClass(/on-glass/);
    const met = new Set<string>();
    const check = async () => {
      await page.waitForTimeout(100);
      // A label at the end of the map fades.
      await expect.poll(() => page.locator('.edge').evaluateAll((all) => all.every((l) => ['0', '1'].includes(getComputedStyle(l).opacity)))).toBe(true);
      await page.waitForTimeout(100);
      for (const { text, least } of await contrasts(page)) {
        met.add(text);
        expect(least, text).toBeGreaterThanOrEqual(4.5);
      }
    };
    await check();
    await ask(page, 'Gladiator');
    await ask(page, 'darker');
    await expect(page.locator('.done')).toHaveCount(2);
    await page.mouse.move(900, 330);
    for (const [x, y] of [[0, 0], [180, 0], [380, 90], [0, 110], [260, -260]]) {
      await page.mouse.wheel(x, y);
      await check();
    }
    for (const text of ['Try', 'I am looking for…', 'Say more, or something new…', 'Movies like “Gladiator”.', 'Back to Gladiator', '← More serious', 'Movie images', 'Home']) expect([...met]).toContain(text);
  });

test('the glass is drawn once a frame with the movies where they are, and not at all while the page stands still', async ({ page }) => {
  await withGlass(page);
  await page.addInitScript(() => {
    const drawn: (string | undefined)[] = [];
    const errors: string[] = [];
    Object.assign(window, { drawn, errors });
    addEventListener('error', (e) => errors.push(e.message));
    const { clear, getParameter } = WebGL2RenderingContext.prototype;
    WebGL2RenderingContext.prototype.clear = function (mask) {
      // Once per drawing: of what is shown, not of what lies behind the glass.
      if (!getParameter.call(this, this.FRAMEBUFFER_BINDING)) drawn.push(document.querySelector<HTMLElement>('#canvas')!.dataset.x);
      clear.call(this, mask);
    };
  });
  await home(page);
  await expect(body(page)).toHaveClass(/on-glass/);
  await expect.poll(async () => {
    await page.evaluate(() => void ((window as unknown as { drawn: string[] }).drawn.length = 0));
    await page.waitForTimeout(400);
    return page.evaluate(() => (window as unknown as { drawn: string[] }).drawn.length);
  }).toBe(0);
  const { still, frames } = await page.evaluate(async () => {
    const { drawn } = window as unknown as { drawn: string[] };
    const root = document.querySelector<HTMLElement>('#canvas')!;
    drawn.length = 0;
    await new Promise((done) => setTimeout(done, 600));
    const still = drawn.length;
    const frames = [];
    for (let i = 0; i < 12; i++) {
      // Two events in a frame are one drawing.
      for (let k = 0; k < 2; k++) root.dispatchEvent(new WheelEvent('wheel', { deltaX: 20, bubbles: true, cancelable: true }));
      drawn.length = 0;
      await new Promise(requestAnimationFrame);
      const at = root.dataset.x;
      // After this frame is done.
      await new Promise((done) => setTimeout(done));
      frames.push([at, ...drawn]);
    }
    return { still, frames };
  });
  expect(still).toBe(0);
  for (const [at, ...drawn] of frames) expect(drawn).toEqual([at]);
  expect(await page.evaluate(() => (window as unknown as { errors: string[] }).errors)).toEqual([]);
});

test('the glass takes the images the page has loaded, one a frame, asks for none itself, and lets go of what is gone', async ({ page }) => {
  await withGlass(page);
  const asked: string[] = [];
  await page.route(TMDB, (route) => {
    asked.push(route.request().url());
    return route.fulfill(svg());
  });
  await page.addInitScript(() => {
    const count = { textures: 0, images: 0, most: 0 };
    Object.assign(window, { count });
    const { createTexture, deleteTexture, texImage2D, clear } = WebGL2RenderingContext.prototype;
    let inFrame = 0;
    WebGL2RenderingContext.prototype.texImage2D = function (this: WebGL2RenderingContext, ...all: unknown[]) {
      if (all.at(-1) instanceof HTMLImageElement) {
        count.images++;
        count.most = Math.max(count.most, ++inFrame);
      }
      (texImage2D as (...all: unknown[]) => void).apply(this, all);
    };
    // Every drawing begins with it.
    WebGL2RenderingContext.prototype.clear = function (mask) {
      inFrame = 0;
      clear.call(this, mask);
    };
    WebGL2RenderingContext.prototype.createTexture = function () {
      count.textures++;
      return createTexture.call(this);
    };
    WebGL2RenderingContext.prototype.deleteTexture = function (t) {
      if (t) count.textures--;
      deleteTexture.call(this, t);
    };
  });
  await home(page);
  await ask(page, 'Tom Hanks');
  await expect(canvas(page)).toHaveAttribute('data-anchor', 'Tom Hanks');
  await page.mouse.move(900, 330);
  for (const [x, y] of [[900, 0], [-1800, 300], [900, -600]]) {
    await page.mouse.wheel(x, y);
    await page.waitForTimeout(200);
  }
  const large = asked.filter((url) => url.includes('/w780/'));
  expect(large.length).toBeGreaterThan(20);
  expect(new Set(large).size).toBe(large.length);
  // At most the image and the names of each tile that is in the page, the light and what is behind the glass.
  const { textures, images, most, tiles } = await page.evaluate(() => ({ ...(window as unknown as { count: { textures: number; images: number; most: number } }).count, tiles: document.querySelectorAll('.tile').length }));
  expect(images).toBeGreaterThan(5);
  expect(most).toBe(1);
  expect(textures).toBeGreaterThan(4);
  expect(textures).toBeLessThanOrEqual(2 * tiles + 2);
});

test('an image kept by the browser from an earlier version is asked for anew, once, and is shown', async ({ page }) => {
  const asked: string[] = [];
  await page.route(TMDB, (route) => {
    const url = route.request().url();
    asked.push(url);
    // The kept copy does not say that it may be used on a canvas.
    const again = asked.filter((a) => a === url).length > 1;
    return route.fulfill({ ...svg(), headers: { 'Access-Control-Allow-Origin': again ? '*' : 'https://elsewhere.test' } });
  });
  await home(page);
  await expect(page.locator('.tile .art.loading')).toHaveCount(0);
  await expect(page.locator('.tile .art.plain')).toHaveCount(0);
  const large = asked.filter((url) => url.includes('/w780/'));
  expect(large.length).toBe(2 * new Set(large).size);
});

test('no image is asked for anew after the visitor has turned them off', async ({ page }) => {
  let asked = 0;
  let fail = () => {};
  const off = new Promise<void>((done) => (fail = done));
  await page.route(TMDB, async (route) => {
    asked++;
    await off;
    await route.abort();
  });
  await home(page);
  await expect.poll(() => asked).toBeGreaterThan(5);
  await page.getByRole('switch', { name: 'Movie images' }).click();
  await page.waitForTimeout(100);
  const before = asked;
  fail();
  await page.waitForTimeout(400);
  expect(asked).toBe(before);
});

test('an image that cannot be had becomes a colour tile', async ({ page }) => {
  await page.route(TMDB, (route) => route.abort());
  await home(page);
  await expect(page.locator('[data-film="baby-driver-2017"] .art')).toHaveClass(/plain/);
  await expect(page.locator('.tile .art.loading')).toHaveCount(0);
});

test('the movie in the middle lights the room, a person in green, and with reduced motion at once', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('probe1-pictures', 'off'));
  await home(page);
  /** The colour of the light in the middle, as a share of its brightest part. */
  const light = () => page.locator('.room canvas').evaluate((c: HTMLCanvasElement) => {
    const p = [...c.getContext('2d')!.getImageData(160, 104, 1, 1).data.subarray(0, 3)];
    return p.map((v) => Math.round((v / Math.max(...p)) * 10));
  });
  const tile = () => page.evaluate(() => {
    const near = [...document.querySelectorAll('.tile .art')].map((a) => ({ a, r: a.getBoundingClientRect() })).sort((p, q) => Math.hypot(p.r.x + p.r.width / 2 - 640, p.r.y + p.r.height / 2 - 399) - Math.hypot(q.r.x + q.r.width / 2 - 640, q.r.y + q.r.height / 2 - 399))[0].a;
    const p = getComputedStyle(near).backgroundColor.match(/\d+/g)!.map(Number);
    return p.map((v) => Math.round((v / Math.max(...p)) * 10));
  });
  const close = (a: number[], b: number[]) => a.every((v, i) => Math.abs(v - b[i]) <= 1);
  expect(close(await light(), await tile())).toBe(true);
  const first = await light();
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press('ArrowRight');
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    expect(close(await light(), await tile())).toBe(true);
  }
  expect(await light()).not.toEqual(first);
  await ask(page, 'Tom Hanks');
  // #2f4a3b
  await expect.poll(light).toEqual([6, 10, 8]);
});
