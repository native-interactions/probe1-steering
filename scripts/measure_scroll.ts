/**
 * How smoothly the built page scrolls and drags: the time between frames, 150 frames each, 1512 wide with 2x pixels.
 * Opens a real window, because a hidden browser does not draw at the screen's pace.
 * The row "nothing moves" shows how even the screen's pace is on this computer at that moment.
 * One case alone: node scripts/measure_scroll.ts "Bill Murray" open
 * Pictures come from TMDB, as on the page. The model is a stand-in whose guess waits, which keeps the conversation open.
 */
import { chromium, type Page } from '@playwright/test';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';

process.env.VITE_RELAY_URL = 'http://relay.test';
const outDir = 'node_modules/.measure-dist';
await build({ logLevel: 'error', build: { outDir } });
const server = await preview({ logLevel: 'error', build: { outDir }, preview: { port: 4174, strictPort: true } });
// A browser of its own. Below 20% battery Chrome holds every page at 30 pictures a second, so that is off in it.
const profile = mkdtempSync(join(tmpdir(), 'measure-'));
writeFileSync(join(profile, 'Local State'), JSON.stringify({ performance_tuning: { battery_saver_mode: { state: 0 } } }));
const browser = await chromium.launchPersistentContext(profile, {
  headless: false,
  viewport: { width: 1512, height: 797 },
  deviceScaleFactor: 2,
  // Another window in front must not slow it down.
  args: ['--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'],
});
setTimeout(() => {
  console.log('Stopped after 90 seconds: that is too slow for the screen’s own pace. Is it asleep or locked?');
  console.table(rows);
  process.exit(1);
}, 90_000).unref();

const rows: Record<string, unknown>[] = [];

/** 150 frames of a way there and back, so that tiles come and go on every side. */
const scroll = (page: Page, moves = true) =>
  page.evaluate(
    (moves) =>
      new Promise<{ times: number[]; empty: number }>((done) => {
        const times: number[] = [];
        let empty = 0;
        let last = 0;
        const step = (now: number) => {
          if (last) times.push(now - last);
          last = now;
          const i = times.length;
          if (i === 150) return done({ times, empty });
          const [deltaX, deltaY] = [[30, 0], [0, 20], [-30, 0], [0, -20], [30, -20], [-30, 20]][Math.floor(i / 25)];
          if (moves) document.querySelector('#canvas')!.dispatchEvent(new WheelEvent('wheel', { deltaX, deltaY, bubbles: true, cancelable: true }));
          // Asked every tenth frame only, because the question itself costs time.
          if (i % 10 === 5)
            empty += [...document.querySelectorAll('.tile .loading')].filter((n) => {
              const r = n.getBoundingClientRect();
              return r.right > 0 && r.left < innerWidth && r.bottom > 0 && r.top < innerHeight;
            }).length;
          requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }),
    moves,
  );

/** The same number of frames under a real mouse that drags in a circle. */
async function drag(page: Page) {
  await page.mouse.move(1000, 500);
  await page.mouse.down();
  const frames = page.evaluate(
    () =>
      new Promise<number[]>((done) => {
        const times: number[] = [];
        let last = 0;
        const step = (now: number) => {
          if (last) times.push(now - last);
          last = now;
          if (times.length === 150) done(times);
          else requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }),
  );
  let over = false;
  void frames.then(() => (over = true));
  for (let a = 0; !over; a += 0.05) await page.mouse.move(1000 + 350 * Math.sin(a), 500 + 200 * (Math.cos(a) - 1));
  await page.mouse.up();
  return { times: await frames, empty: 0 };
}

const note = async (page: Page, what: string, { times, empty }: { times: number[]; empty: number }) => {
  rows.push({
    what,
    'average ms': Number((times.reduce((a, b) => a + b) / times.length).toFixed(1)),
    'longest ms': Number(Math.max(...times).toFixed(1)),
    'over 20 ms': times.filter((t) => t > 20).length,
    'empty tiles met': empty,
    'tiles in the page': await page.locator('.tile').count(),
    chat: (await page.locator('.panel.active').count()) ? 'open' : 'closed',
  });
};

const [, , onlyView, onlyChat] = process.argv;
for (const view of ['Home', 'Bill Murray'].filter((v) => !onlyView || v === onlyView))
  for (const chat of ['closed', 'open'].filter((c) => !onlyChat || c === onlyChat)) {
    const page = await browser.newPage();
    await page.addInitScript(() => localStorage.setItem('probe1-note-seen', '1'));
    await page.route('http://relay.test/read', (route) =>
      route.fulfill({ json: { kind: 'film', sure: false, label: 'Jaws', films: ['jaws-1975'], nudges: [] }, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type' } }),
    );
    await page.goto('http://localhost:4174');
    const ask = async (text: string) => {
      await page.locator('#prompt').fill(text);
      await page.locator('#prompt').press('Enter');
    };
    await page.waitForTimeout(1000);
    if (view !== 'Home') await ask(view);
    if (chat === 'open') await ask('something with a fish');
    await page.waitForTimeout(1000);
    if (chat === 'closed' && view !== 'Home') await page.getByRole('button', { name: 'Make the conversation small' }).click();
    await note(page, `${view}, first scroll`, await scroll(page));
    // The pictures are there from here on.
    await page.waitForTimeout(1000);
    await note(page, `${view}, nothing moves`, await scroll(page, false));
    for (const n of [1, 2]) await note(page, `${view}, scroll ${n}`, await scroll(page));
    await note(page, `${view}, drag, first`, await drag(page));
    await page.waitForTimeout(1000);
    for (const n of [1, 2]) await note(page, `${view}, drag ${n}`, await drag(page));
    await page.close();
  }
console.table(rows);
await browser.close();
rmSync(profile, { recursive: true });
await server.close();
