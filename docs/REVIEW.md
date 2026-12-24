# For your review, Felix

Everything here is [proposal]: Claude chose it so the build could go on. Nothing is settled until you have read it. Each line says how to change it. You can answer by number.

## Please look at these first

1. **What "truthful" means on the map.** Your rows sit half a tile apart, and a full map cannot be perfectly ordered in both directions at once without big holes. The rule built: a film in a higher row never has less action. A film one whole tile or more further right is never less funny, in any row. Between two tiles that overlap by half a tile, the order can be off by a little. Tests check this for every film and every person as anchor. A stricter rule is possible and leaves gaps in the map.
2. **Not exactly "the 60 closest films".** Each place is given, from the middle outward, to the closest film (on the seven hidden scales) that is truthful there. Films that are close but have no truthful place are left out, and the outer tiles can be less related. Most maps hold close to 60 films.
3. **Some maps end early on one side.** Nothing is funnier than Airplane!, so there is almost nothing to its right. That is honest, and it can look empty. The message at the edge says that the map ends.
4. **The address.** The plan says `probe-1`. The folder you made is linked to `native-interactions/probe1-steering` on GitHub, so the page would be at `native-interactions.github.io/probe1-steering/`. The build works under either name. To get the shorter address, rename the repository on GitHub before launch.
5. **The relay's public address holds your account name.** The relay is live at `probe-1-relay.colorlight4.workers.dev` (deployed on your yes, 2026-12-24). Anyone who looks into the page's code can read that name. To change it: Cloudflare dashboard, Workers, the `workers.dev` subdomain. Tell me the new name before launch, it stands in `.github/workflows/deploy.yml`.

## Choices

| # | Choice | Why | How to change it |
|---|---|---|---|
| 6 | Start film: Baby Driver | It is in your frames and sits well inside both axes, so the opening map is full on all sides | Tell me a title |
| 7 | Presets: "Gladiator", "assistant to a terrifying fashion boss", "a tired evening" | A title, a half-remembered plot, a mood, as the plan asks. Short, so that they fit your panel | Tell me the words |
| 8 | 317 films | About 300 were planned. Mostly American and British films, few from before 1970 | Strike or add lines in `data/film-list.txt`; new films need nine scores |
| 9 | Seven hidden scales: dark, romantic, tense, strange, warm, fast, grand | The plan's working set. What 0, 50 and 99 mean is in `data/scales.md` | Read `docs/scale-sheets.md` and tell me what is plainly wrong |
| 10 | One nudge ("darker") shifts the anchor by 40 of 99 points | Smaller steps hardly changed the map | One number in `src/core/map.ts` |
| 11 | "Funnier" and "more action" move the view by two tiles, read from the middle of the window | Far enough to see that something happened | One number in `src/core/plan.ts` |
| 12 | The other choice in the reading block is there whenever it would change something, and a sentence says where it leads: move here in place of a new map, or the reverse | You asked for a way to flip | Tell me |
| 13 | A mood moves on the current map when more than half of its films are already there. A person or a kind of film always gets a new map | Your rule: the current map is the default, narrowing is always new | Tell me |
| 14 | The sentence in the reading block is put together by the page, not written by the model | The model then cannot promise anything or invent a film | Tell me |
| 15 | The first version already shows all 317 real titles in place of 60 stand-ins | You see the real map sooner | Nothing to do |
| 16 | The relay counts readings per day as one number, for a daily limit. It holds nothing about prompts or visitors | Without a count there is no daily limit | `DAILY_LIMIT` in `worker/wrangler.jsonc` |

## After the Fable critique (task 6.2)

One fault blocked the launch and seven should have been fixed. All eight are fixed. What changed that you can see [proposal]:

- **The first preset** now reads "assistant to a terrifying fashion boss". The live model could not read the shorter text.
- **A person's, a kind's or a wish's own films carry a dark tag** with its name. Without it, Baby Driver looked like a Mel Gibson film. To remove it: the class `own` in `src/ui/canvas.ts`.
- **The reading block has a third sentence** that says where the second button leads.
- **The page says when a nudge cannot go further**, and names what it did not find.
- **"One step back" first undoes the last move on the same map.** Pressing the map's name in the breadcrumb goes back to its middle.
- **A quality chip on a card** builds the map around that card's film.
- **The About page** says more exactly what leaves the browser, and credits Bellotti and Edwards, Kay and Kummerfeld, and Mankoff and colleagues, as your essay does.

Yours to decide:

- **Runner-ups are not shown when the best guess is already on the map.** The view only moves there. The third sentence now says that a new map would show them.
- **"Why it sits here"** shows the film's strongest qualities, not a reason for its place. "Strongest qualities" would be exact, but the heading is from your frame.
- **A shared link can carry any text of up to 60 characters** as the name of a map. It cannot run code. Somebody could still make your page show a rude word.
- **Left as they are:** "Exit" does nothing on Home. A shared link to Home shows Baby Driver twice in a row in the breadcrumb. After "funnier but slower" the "slower" chip is out of view, but still in the breadcrumb.

## Please try

Ten minutes, with films you know. This is what the plan calls the most important review. Each line names what I was unsure about.

1. **Pan around.** Does the size change feel right, and the speed? Do the rows feel like rows while they move?
2. **Go right on purpose, then up.** Does right feel funnier? The concept spec names this as the open risk.
3. **Type "Gladiator", press Enter, press Go.** The middle has a lot on its right and little on its left, because hardly any film is more serious. Does that read as honest or as broken?
4. **Type "only Heath Ledger movies".** His films sit beside the middle, among films that are near their average. Would you expect only his films, and nothing else?
5. **Type "darker" on any map.** The chip sits on the middle tile. Take it off again.
6. **Open a film and use the chips.** Chips act at once, without the reading block, because they are commands and not guesses. "Why it sits here" shows a film's strongest qualities, which is not quite the same as a reason for its place.
7. **Type a plot you half remember, badly.** Does the reading block surprise you? Is it noticed before the map moves?
8. **The edge labels** lie over the tiles. Too much, or too little?
9. **Runner-ups** carry a white tag "Or this?". The model often names only one film, so you will see them rarely.

## Known weak points

- **The free model is sometimes slow.** One of the roughly 100 calls I made took over 30 seconds. After 20 seconds the page says that the model is not available.
- **Only tested in Chromium.** Not in Safari and not in Firefox. In browsers without the newer corner shape, the corners are plain round ones.
- **The pictures carry the film's own title lettering**, as in your frames. Some are loud, and some have a white ground.
- **The original names on TMDB differ for four films** (for example "Anchorman: The Legend of Ron Burgundy"). Your list's shorter names are shown.
- **The essay on the About page has no link yet.** I found no address for it in the research folder.
- **Nobody has checked the 317 rows of scores** except me, the model that wrote them.

## The prompt: what was measured (2026-12-24)

30 test prompts (`worker/prompts.json`), read by the free model Gemma 4 26B at Cloudflare. **29 of 30 as a person would expect**, against your rule of 24. So the probe stays on the free model and nothing was paid.

- The first run gave 22, because the model thought so long that it ran out of room. The instructions were then improved with these same 30 prompts, so new prompts will do somewhat worse. Your own prompts are the real test.
- The miss: "the movie where they plan to rob three casinos at once" is read as not in the probe, and Ocean's Eleven is offered as the closest film.
- An answer mostly takes 1 to 3 seconds. Sometimes 5 to 10, when many ask at once.
- One reading costs about 38 of Cloudflare's 10,000 free Neurons a day. That is about 260 readings a day. The relay stops at 250.
- This holds only while your Cloudflare account is on the free Workers plan. On a paid plan, use above the allowance would cost money.
