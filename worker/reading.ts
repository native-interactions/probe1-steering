import { filmsWith, isNamed, plainSearch } from '../src/core/search';
import { isScale, SCALES, type Film, type Nudge, type Reading } from '../src/core/types';
import type { ClearHint } from './hints';

const KINDS = ['film', 'person', 'category', 'mood', 'nudge', 'none'];

/**
 * The model can write only this. Left free, it named a film that is not in the list, noticed that,
 * and went on with comments and a second answer until nothing could be read.
 */
export const SHAPE = {
  type: 'object',
  properties: {
    kind: { type: 'string', enum: KINDS },
    sure: { type: 'boolean' },
    label: { type: 'string', maxLength: 60 },
    films: { type: 'array', maxItems: 10, items: { type: 'string', maxLength: 90 } },
    nudges: {
      type: 'array',
      maxItems: 3,
      items: { type: 'object', properties: { scale: { type: 'string', enum: SCALES }, dir: { type: 'integer', enum: [1, -1] } }, required: ['scale', 'dir'], additionalProperties: false },
    },
  },
  required: ['kind', 'sure', 'label', 'films', 'nudges'],
  additionalProperties: false,
};

const nothing = (label = ''): Reading => ({ kind: 'none', sure: false, label, films: [], nudges: [] });

/**
 * Checks the model's answer against the catalogue. Whatever does not exist there is dropped. Throws when it is not an answer at all.
 * A clear hint that the model missed becomes a guess, or the second film of its guess.
 */
export function toReading(answer: unknown, films: Film[], clear?: ClearHint): Reading {
  const raw = (typeof answer === 'string' ? JSON.parse(answer.slice(answer.indexOf('{'), answer.lastIndexOf('}') + 1)) : answer) as Record<string, unknown>;
  if (!raw || !KINDS.includes(raw.kind as string)) throw new Error('Not a reading');
  let kind = raw.kind as Reading['kind'];
  const label = String(raw.label ?? '').trim().slice(0, 60);

  const titles = Array.isArray(raw.films) ? raw.films.map(String) : [];
  const bare = (t: string) => t.replace(/ \(\d{4}\)$/, '');
  const ids = titles.flatMap((t) => {
    // The list gives every film with its year, and two films can share a title. So with the year first, then without.
    const hit = [t, bare(t)].map((s) => plainSearch(s, films)).find((r) => r?.kind === 'film' && r.sure);
    return hit ? hit.films.slice(0, 1) : [];
  });
  const known = [...new Set(ids)];
  const nudges = (Array.isArray(raw.nudges) ? raw.nudges : []).filter(
    (n, i, all): n is Nudge =>
      isScale(n?.scale) && (n.dir === 1 || n.dir === -1) && all.findIndex((o) => o?.scale === n.scale) === i,
  );

  if (kind === 'nudge') return nudges.length ? { kind, sure: true, label, films: [], nudges: nudges.slice(0, 3) } : nothing(label);
  if (kind === 'person') {
    const theirs = filmsWith(label, films).map((f) => f.id);
    return theirs.length ? { kind, sure: true, label, films: theirs, nudges: [] } : nothing(label);
  }
  // Nothing found, or only films that are not here, and no missing title was typed: the clear hint is the guess.
  if (clear && (kind === 'none' || (kind === 'film' && !known.length)) && !isNamed(label, clear.prompt)) {
    const isRefused = (id: string) => clear.refused !== undefined && films.some((f) => f.id === id && `${f.title} (${f.year})`.startsWith(clear.refused!));
    const others = known.filter((id) => id !== clear.film.id && !isRefused(id));
    return { kind: 'film', sure: false, label: clear.film.title, films: [clear.film.id, ...others].slice(0, 4), nudges: [] };
  }
  // A film was described, and only films that are not here came to mind: the label is no title that could be named as missing.
  if (kind === 'film' && !known.length && titles.length && !titles.some((t) => bare(t) === bare(label))) throw new Error('No film from here');
  if (!known.length) return nothing(label);
  // The page offers the second film of a guess as "Or …".
  if (clear && kind === 'film' && raw.sure !== true && !known.includes(clear.film.id)) known.splice(1, 0, clear.film.id);
  // "Nothing", but without a missing title and with films: those are its guess.
  if (kind === 'none' && !label) kind = 'film';
  const most = { film: 4, category: 10, mood: 8, none: 3 }[kind];
  return { kind, sure: raw.sure === true && raw.kind !== 'none', label: label || bare(titles[0]), films: known.slice(0, most), nudges: [] };
}
