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
- **Maps still hold 60 films from 317.** The larger catalogue is F9.
- **The four links to papers on the About page** refuse automatic checks. Please click each once.
- **Still yours before launch:** the Sherlock line and the imprint. The deploy refuses to run without the imprint.
