import catalogue from '../public/data/films.json';
import type { Film } from '../src/core/types';
import { clearHint, hints } from './hints';
import { instructions, question } from './instructions';
import { SHAPE, toReading } from './reading';

interface Env {
  AI: { run(model: string, input: object): Promise<unknown> };
  VISITOR: { limit(options: { key: string }): Promise<{ success: boolean }> };
  COUNT: { get(key: string): Promise<string | null>; put(key: string, value: string, options: { expirationTtl: number }): Promise<void> };
  MODEL: string;
  ORIGINS: string;
  DAILY_LIMIT: string;
}

const films = catalogue as Film[];
const system = instructions(films);

/** Workers AI models answer in one of two shapes. */
function text(result: unknown): unknown {
  const r = result as { response?: unknown; choices?: { message?: { content?: unknown } }[] };
  return r?.response ?? r?.choices?.[0]?.message?.content;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get('Origin') ?? '';
    if (!env.ORIGINS.split(',').includes(origin)) return new Response('Only for the probe', { status: 403 });
    const headers = { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' };
    const say = (status: number, body: object) => Response.json(body, { status, headers });

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: { ...headers, 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type' } });
    }
    if (request.method !== 'POST' || new URL(request.url).pathname !== '/read') return say(404, { error: 'not found' });

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    const field = (name: string, max: number) => (typeof body?.[name] === 'string' ? (body[name] as string).trim().slice(0, max) : '');
    const prompt = field('prompt', 300);
    if (!prompt) return say(400, { error: 'no prompt' });

    const visitor = await env.VISITOR.limit({ key: request.headers.get('CF-Connecting-IP') ?? 'local' });
    if (!visitor.success) return say(429, { error: 'too many' });
    // shortcut: the count can lag by some seconds between places, use a Durable Object if a paid model needs an exact limit.
    const day = new Date().toISOString().slice(0, 10);
    const count = Number(await env.COUNT.get(day)) || 0;
    if (count >= Number(env.DAILY_LIMIT)) return say(429, { error: 'day is used up' });
    await env.COUNT.put(day, String(count + 1), { expirationTtl: 172800 });

    const last = field('last', 400);
    let result: unknown;
    try {
      result = await env.AI.run(env.MODEL, {
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: question(prompt, field('anchor', 80), field('middle', 80), last, hints(prompt, last, films)) },
        ],
        // Thinking first made answers take 10 to 30 seconds and run out of room.
        chat_template_kwargs: { enable_thinking: false },
        max_tokens: 600,
        temperature: 0,
        response_format: { type: 'json_schema', json_schema: { name: 'reading', schema: SHAPE, strict: true } },
      });
    } catch (error) {
      // Only the kind of failure and Cloudflare's error number, never the prompt.
      console.error(error instanceof Error ? `${error.name} ${/^\d{4}:/.exec(error.message)?.[0] ?? ''}` : 'failed');
      return say(503, { error: 'model not available' });
    }
    try {
      return say(200, toReading(text(result), films, clearHint(prompt, last, films)));
    } catch {
      return say(502, { error: 'no reading' });
    }
  },
};
