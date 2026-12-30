import { nudgeWord, once, plan, readDirections, spent } from '../core/plan';
import { sameTitle } from '../core/search';
import type { Film, FilmMap, MapSpec, Move, Nudge, Pos, Reading } from '../core/types';

/** The words of the conversation. Felix's texts from the work order of round 2. */

export const titleOf = (film: Film, films: Film[]) => (sameTitle(film, films) ? `${film.title} (${film.year})` : film.title);
export const quote = (s: string) => `“${s}”`;
export const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** "darker", "darker and warmer", "darker, warmer and funnier". */
const and = (all: string[]) => (all.length > 1 ? `${all.slice(0, -1).join(', ')} and ${all.at(-1)}` : (all[0] ?? ''));
const words = (nudges: Nudge[]) => and(once(nudges).map(nudgeWord));
/** "funnier movies", "more action", "funnier movies with more action". Only these two directions move the view. */
function toward(nudges: Nudge[]) {
  const on = (scale: string) => and(once(nudges).filter((n) => n.scale === scale).map(nudgeWord));
  return [on('comedy') && `${on('comedy')} movies`, on('action')].filter(Boolean).join(' with ');
}
/** "but darker", "but with more action". */
export const but = (nudges: Nudge[]) => and(once(nudges).map((n) => (n.scale === 'action' ? `with ${nudgeWord(n)}` : nudgeWord(n))));

const farAs = (nudges: Nudge[]) => `That’s as far as ${quote(words(nudges))} goes`;

/** What a view holds, as a phrase: "movies like “Gladiator”", "heist movies". Home’s own film is not named. */
export function about({ anchor, nudges, home }: MapSpec, films: Film[]) {
  if (home) return nudges.length ? 'movies like those at Home' : 'Home';
  if (anchor.kind === 'film') return `movies like ${quote(titleOf(films.find((f) => f.id === anchor.id)!, films))}`;
  return anchor.of === 'person' ? `movies with ${anchor.label}` : anchor.of === 'mood' ? `movies for ${quote(anchor.label)}` : anchor.label;
}

/** The line for a view that was opened. */
export function view(spec: MapSpec, films: Film[]): string {
  const { anchor, nudges } = spec;
  if (nudges.length) return `${capital(about(spec, films))}, but ${but(nudges)}.`;
  if (anchor.kind === 'film') return `${capital(about(spec, films))}.`;
  const n = anchor.ids.length;
  if (anchor.of === 'person') return `${anchor.label}: ${n} ${n === 1 ? 'movie' : 'movies'}, highlighted.`;
  if (anchor.of === 'category') return `${capital(anchor.label)}: ${n} ${n === 1 ? 'example' : 'examples'} here, plus movies with a similar feel.`;
  return `For ${quote(anchor.label)}: ${n} ${n === 1 ? 'movie' : 'movies'} here.`;
}

/** The done line for something that was carried out. `typed` is true when the title itself was typed. */
export function done(reading: Reading, move: Move, map: FilmMap, films: Film[], typed: boolean): string {
  if (move.do === 'pan') {
    const over = spent(reading.nudges, map, films);
    return [`Moved toward ${toward(reading.nudges)}.`, over.length ? `${farAs(over)}.` : ''].filter(Boolean).join(' ');
  }
  if (reading.kind === 'nudge') {
    const added = move.spec.nudges.slice(map.spec.nudges.length);
    const line = `${about(move.spec, films)}, but ${but(move.spec.nudges)}`;
    const seen = reading.nudges.filter((x) => !added.includes(x) && (x.scale === 'comedy' || x.scale === 'action'));
    const over = spent(reading.nudges, map, films);
    const visible = added.some((x) => x.scale === 'comedy' || x.scale === 'action');
    return [
      visible ? `${farAs(added)} here, so I looked again: ${line}.` : `${capital(line)}.`,
      seen.length ? `Moved toward ${toward(seen)}.` : '',
      over.length ? `${farAs(over)}.` : '',
    ].filter(Boolean).join(' ');
  }
  if (reading.kind === 'film' && !typed) return `This sounds like ${quote(titleOf(films.find((f) => f.id === reading.films[0])!, films))}.`;
  return view(move.spec, films);
}

export const stuck = (nudges: Nudge[]) => `${farAs(nudges)} here.`;
export const guess = (reading: Reading, films: Film[]) =>
  `This could be ${quote(reading.kind === 'person' ? reading.label : titleOf(films.find((f) => f.id === reading.films[0])!, films))}. It is a guess.`;
export const unknown = (label: string, films: Film[]) => `I don’t know ${quote(label)}. It isn’t among the ${films.length} movies here.`;
export const UNREADABLE = 'I couldn’t make sense of that. Try a title, a person, a mood, or a direction like “darker”.';
/** Something was described, and no film came of it. */
export const NOT_FOUND = 'I couldn’t work out which movie you mean. Tell me one more thing about it.';
export const HELP = 'Drag to look around, click a movie to read about it, or type. You could try one of these.';
export const AT_START = 'This is where you started. There is nothing before it.';
export const TELL_ME = 'Then tell me what you meant.';

/** The relay's day ends at midnight UTC. The visitor reads their own time. */
const dayStarts = () => new Date(new Date().setUTCHours(24, 0, 0, 0)).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
export const failure = (error: string) =>
  error === 'too many'
    ? 'That was quick. Try again in a minute.'
    : error === 'day is used up'
      ? `The language model has reached its limit for today. Titles, names and words like “darker” still work. Moods and plots are back at ${dayStarts()}.`
      : error === 'no reading'
        ? NOT_FOUND
        : 'I couldn’t read that just now. Try again, or type a title or a name.';

/** What could be typed next, fitting what is shown. Directions already taken or used up and people with one film here are left out. */
export function suggestions({ map, pan }: { map: FilmMap; pan: Pos }, films: Film[]): string[] {
  const { anchor, nudges, home } = map.spec;
  const directions = ['funnier', 'darker', 'warmer', 'more romantic'].filter((word) => {
    const reading = readDirections(word)!;
    return !nudges.some((n) => n.scale === reading.nudges[0].scale) && plan(reading, map, pan, films);
  });
  // Someone from one of a person's or a mood's films would seem random, and from the film at Home too.
  const film = !home && anchor.kind === 'film' && films.find((f) => f.id === anchor.id);
  const person = film && film.cast.find((name) => films.some((f) => f !== film && f.cast.includes(name)));
  return [...directions.slice(0, 2), ...(person ? [person] : [])];
}
export const AFTER_NOTHING = ['Jaws', 'Bill Murray', 'a tired evening', 'darker'];
export const WITHOUT_MODEL = ['Jaws', 'Bill Murray', 'funnier'];
