# For your review, Felix: after feedback round 1

2026-12-24. Only what is new. Everything here is [proposal] until you have read it. You can answer by number. Your earlier answers are in `e1a-probe1-feedback-round1.md`; the old list is in the git history.

## Please look at these first

1. **A person's films can lie far from the middle.** That follows from the new rule: every film sits where its comedy and action put it. After "only Heath Ledger movies" none of his films was in the window. So the view now opens at the nearest of them ("The Dark Knight"), and the reading says so before Go. The middle tile with the name is then out of view. The alternative is to put a person's films beside the middle again and give up the order for them.
2. **"With this much action, nothing around Baby Driver is funnier than The Incredibles."** Your shorter sentence stands wherever it is true. Where another row holds a funnier film, these four words come first.
3. **Some maps are lopsided, and more visibly than before.** Gladiator has almost nothing on its left, Airplane! almost nothing on its right. The empty tiles now show that as the end of the map. Does it read as honest?

## Choices

| # | Choice | Why | How to change it |
|---|---|---|---|
| 4 | The dashed tile appears only when you come near the end, one at a time | Otherwise it would stand in many places at once | `END_NEAR` in `src/ui/canvas.ts` |
| 5 | On the middle film itself the dashed tile has no button | A new map from there would be the same map | Tell me |
| 6 | A runner-up chip in the reading block does not build a map. It changes the reading to that film, and you still press Go | Your rule: a guess is shown before it acts | Tell me |
| 7 | "Surprise me" counts as the first prompt, so the examples do not come back after it | It builds a map like a prompt does | Tell me |
| 8 | The trail keeps every map. A map built after going back is added at the end | You asked for the maps in the order they were built | Tell me |
| 9 | With only Home the trail is not shown | One picture alone is no trail | Tell me |
| 10 | A nudged map is named by its nudge in the trail ("darker"), as on your board. The full name is in the breadcrumb | Your board | `src/ui/bar.ts` |
| 11 | With "One step back" gone, a move on the same map ("funnier") has no undo of its own. The current picture in the trail, or the name in the breadcrumb, leads back to the middle | Your board has only the maps | Tell me |
| 12 | The "×" goes to Home as you left it, and the trail stays | Nothing is lost by clearing | Tell me |
| 13 | The title bar is on the probe and not on the About page | The kit speaks of the bar inside a probe | Tell me |
| 14 | Old shared links open Home, because reading them is out too | Otherwise somebody could still write text into your page through a link | Tell me |

## Please try

1. **"Gladiator", Go.** Can you follow what happens to the map? About one second: too fast, too slow?
2. **Go right until it ends.** Is it clear that this is the end, and not a fault?
3. **Open a card and close it.** On the way there is a short moment with an empty white area under the picture.
4. **Build four or five maps, then go back in the trail.** Do trail and breadcrumb together help, or is it one too many?
5. **Safari and Firefox.** You said you would test them. I ran only Chromium.

## Known weak points

- **Seven films have new names from TMDB,** not four: also "The School of Rock", "The Legend of Drunken Master" and "Birdman or (The Unexpected Virtue of Ignorance)". Short names are still found.
- **The live relay still knows only the 317 films** until it is deployed again. See "The larger catalogue" below.
- **The four links to papers on the About page** refuse automatic checks. Please click each once.
- **Still yours before launch:** the Sherlock line and the imprint. The deploy refuses to run without the imprint.

## The larger catalogue (F9, done with Fable)

The lists to look at are in `docs/scale-sheets.md`: how the runs agreed, the 27 films whose scores do not fit TMDB's genres, and the ten highest and lowest films of every scale.

15. **744 films, maps of 90.** The 317 are kept. 433 came from TMDB: the most voted films of every decade from the 1930s on and every genre, taken in turns, none with fewer than 800 votes, no documentaries. You have not struck or added anything yet. To change: edit `data/film-list.txt`, then the film needs scores (see `data/scales.md`).
16. **Six films struck**, because a scoring run said it does not know them well enough: Return (1985), After We Collided (2020), Eddington (2025), The Gorge (2025), Michael (2026), Obsession (2026). I would rather have no film than a guessed one.
17. **All films are scored anew, the 317 too.** Two Fable runs that saw only the names and the scales, in different order. Of 6,696 scores, 101 were more than 15 points apart, 55 of them on "grand". Those sit in 91 films, which a third run scored. On average the two runs are 3 to 6 points apart. Where they agree, the stored score is the middle of the two. Where not, the middle of the three.
18. **The genre short list has 27 films, and I think 26 are fine.** They are funny or full of action without TMDB using the genre word (Aladdin, Saving Private Ryan, Dune: Part Two). The one to look at: Harakiri, action 25, which TMDB calls Action. I left all scores as the runs gave them.
19. **One reading now costs 82.5 Neurons, before 40.7.** Measured with the same prompt on both lists. The free allowance of 10,000 a day covers 121 readings. **The daily limit is set to 115** (`DAILY_LIMIT` in `worker/wrangler.jsonc`), before 250. Above that the page says the search is resting and plain search goes on.
20. **The 30 test prompts on the 744 films: 29 of 32 as expected**, as before. Missed: Parasite from its description (no film found), Ocean's Eleven found but not marked sure, and one answer failed with the model not available.
21. **The new films pull the Home map.** Around Baby Driver are now also Die Hard, Raiders of the Lost Ark and Police Story. Please look whether Home still looks like your reference.

**Your step:** the live relay still has the 317 films baked in. Until it is deployed again, prompts on the live page cannot find the new films. Say the word and I deploy it (`npx wrangler deploy -c worker/wrangler.jsonc`).
