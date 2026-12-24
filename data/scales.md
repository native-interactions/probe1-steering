# The nine scales

Every film has nine whole numbers from 0 to 99. They are one model's estimates (Claude Fable 5.2, 2026-12-24, from what the model knows about each film: two runs that did not see each other, and a third where they were more than 15 points apart; the runs are in `data/runs/`, `scripts/merge_scores.ts` takes the middle). Nobody measured them. The About page says so.

Two scales are visible and lay out the map. Seven are hidden and decide which films belong to a map.

| Scale | 0 | 50 | 99 |
|---|---|---|---|
| comedy (visible, right) | No joke in it, and none wanted (Schindler's List) | Real laughs beside a serious story (Knives Out) | Every scene is built to get a laugh (Airplane!) |
| action (visible, up) | People talk, sit, walk (Lost in Translation) | Some set pieces, not the point (Ocean's Eleven) | Fights and chases nearly without a break (Mad Max: Fury Road) |
| dark | Sunny, nothing bad stays (Paddington 2) | Real losses, some light (Titanic) | Bleak to the end (Requiem for a Dream) |
| romantic | No love story | A love story beside the main one (Casino Royale) | The love story is the film (Before Sunrise) |
| tense | You could fall asleep in peace (My Neighbor Totoro) | Suspense in places (Jurassic Park is above, Barbie below) | Hardly a moment to breathe (Uncut Gems) |
| strange | The world as we know it, told straight (Spotlight) | One big odd idea (Groundhog Day) | You are not sure what you just saw (Eraserhead) |
| warm | Cold to its people (There Will Be Blood) | Some tenderness | A hug (It's a Wonderful Life) |
| fast | Long, quiet takes (2001) | Ordinary film pace | It never stops (Baby Driver, Run Lola Run) |
| grand | One room, a few people (12 Angry Men) | A city, a big story | Whole worlds, thousands of people (The Lord of the Rings) |

**To change a score:** edit the number in `data/scores.tsv`, then run `npm run catalogue`.
**To add a film:** add a line to `data/film-list.txt` and a line with its nine scores to `data/scores.tsv`, then run `npm run catalogue`.
**To strike a film:** delete its line in `data/film-list.txt`.
