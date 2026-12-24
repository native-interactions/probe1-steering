import { filmsWith, plainSearch } from '../src/core/search';
import { isScale, type Film, type Nudge, type Reading } from '../src/core/types';

const KINDS = ['film', 'person', 'category', 'mood', 'nudge', 'none'];
const nothing = (label = ''): Reading => ({ kind: 'none', sure: false, label, films: [], nudges: [] });

/** Checks the model's answer against the catalogue. Whatever does not exist there is dropped. Throws when it is not an answer at all. */
export function toReading(answer: unknown, films: Film[]): Reading {
  const raw = (typeof answer === 'string' ? JSON.parse(answer.slice(answer.indexOf('{'), answer.lastIndexOf('}') + 1)) : answer) as Record<string, unknown>;
  if (!raw || !KINDS.includes(raw.kind as string)) throw new Error('Not a reading');
  const kind = raw.kind as Reading['kind'];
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
  if (!known.length) return nothing(label);
  const most = { film: 4, category: 10, mood: 8, none: 3 }[kind];
  return { kind, sure: raw.sure === true, label: label || bare(titles[0]), films: known.slice(0, most), nudges: [] };
}
