# For your review, Felix

Everything here is [proposal]: Claude chose it so the build could go on. Nothing is settled until you have read it. Each line says how to change it. You can answer by number.

## Please look at these first

1. **What "truthful" means on the map.** Your rows sit half a tile apart, and a full map cannot be perfectly ordered in both directions at once without big holes. The rule built: a film in a higher row never has less action. A film one whole tile or more further right is never less funny, in any row. Between two tiles that overlap by half a tile, the order can be off by a little. Tests check this for every film and every person as anchor. A stricter rule is possible and leaves gaps in the map.
2. **Not exactly "the 60 closest films".** Each place is given, from the middle outward, to the closest film (on the seven hidden scales) that is truthful there. Films that are close but have no truthful place are left out, and the outer tiles can be less related. Most maps hold 55 to 60 films. The smallest have about 40.
3. **Some maps end early on one side.** Nothing is funnier than Airplane!, so there is almost nothing to its right. That is honest, and it can look empty. The message at the edge says that the map ends.
4. **The address.** The plan says `probe-1`. The folder you made is linked to `native-interactions/probe1-steering` on GitHub, so the page would be at `native-interactions.github.io/probe1-steering/`. The build works under either name. To get the shorter address, rename the repository on GitHub before launch.

## Choices

| # | Choice | Why | How to change it |
|---|---|---|---|
| 5 | Start film: Baby Driver | It is in your frames and sits well inside both axes, so the opening map is full on all sides | Tell me a title |
| 6 | Presets: "Gladiator", "a young assistant and her terrifying boss", "something light for a tired evening" | A title, a half-remembered plot, a mood, as the plan asks | Tell me the words |
| 7 | 317 films | About 300 were planned. English-language films lead, few before 1970 | Strike or add lines in `data/film-list.txt`; new films need nine scores |
| 8 | Seven hidden scales: dark, romantic, tense, strange, warm, fast, grand | The plan's working set. What 0, 50 and 99 mean is in `data/scales.md` | Read `docs/scale-sheets.md` and tell me what is plainly wrong |
| 9 | One nudge ("darker") shifts the anchor by 40 of 99 points | Smaller steps hardly changed the map | One number in `src/core/map.ts` |
| 10 | "Funnier" and "more action" move the view by two tiles, read from the middle of the window | Far enough to see that something happened | One number in `src/core/plan.ts` |
| 11 | The other choice in the reading block always exists: move here in place of a new map, or the reverse | You asked for a way to flip | Tell me |
| 12 | A mood moves on the current map when more than half of its films are already there. A person or a kind of film always gets a new map | Your rule: the current map is the default, narrowing is always new | Tell me |
| 13 | The sentence in the reading block is put together by the page, not written by the model | The model then cannot promise anything or invent a film | Tell me |
| 14 | The first version already shows all 317 real titles in place of 60 stand-ins | You see the real map sooner | Nothing to do |
| 15 | The relay counts readings per day as one number, for a daily limit. It holds nothing about prompts or visitors | Without a count there is no daily limit | `DAILY_LIMIT` in `worker/wrangler.jsonc` |

## Please try

## The prompt: what was measured (2026-12-24)

30 test prompts (`worker/prompts.json`), read by the free model Gemma 4 26B at Cloudflare. **29 of 30 as a person would expect**, against your rule of 24. So the probe stays on the free model and nothing was paid.

- The first run gave 22, because the model thought so long that it ran out of room. The instructions were then improved with these same 30 prompts, so new prompts will do somewhat worse. Your own prompts are the real test.
- The miss: "the movie where they plan to rob three casinos at once" is read as not in the probe, and Ocean's Eleven is offered as the closest film.
- An answer mostly takes 1 to 3 seconds. Sometimes 5 to 10, when many ask at once.
- One reading costs about 38 of Cloudflare's 10,000 free Neurons a day. That is about 260 readings a day. The relay stops at 250.
- This holds only while your Cloudflare account is on the free Workers plan. On a paid plan, use above the allowance would cost money.
