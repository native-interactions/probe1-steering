# Probe 1: build plan

**Status:** v0.6, 2026-12-23, [proposal] by Claude for Felix. It replaces the build part of v0.5 (kept as `e1a-site-plan-v0.5.md`). The concept is in `e1a-probe1-concept-v0.1.md`; where the two differ on what the probe is, the concept spec wins. The look is Felix's design in `e1a-designs/` and the canvas "Probe 1: what gets built" (round 3), which Felix called a good start on 2026-12-23.
**Goal:** a working proof of concept of Felix's pattern, a film canvas you pan and a prompt that is read in the open, live on GitHub Pages at as little running cost as possible.
**How to use it:** Claude Code runs through the phases on its own (Felix, 2026-12-23). The rules for that are in Part 0. Lines marked **Felix** in Part 4 are handled as Part 0 says: most become notes for his review, a few are real stops.

> **Pointer: Stop 3 (launch), 2026-12-24. The page is live with the 744 films, the relay too. The in-depth review (Fable) is done: five faults are fixed in a local commit and not yet live. Open on Felix's word: push (publishes the page fixes) and a relay deploy (the year fix, R3). Then Felix answers R6 to R14 in `docs/REVIEW.md`, and 6.4 and 7.3 follow.**

Marks: ◇ = checked by Claude at the source named in Part 6, waiting for Felix. ○ = not checked.

---

## Part 0. Run mode: how far Claude Code goes on its own

**Felix, 2026-12-23:** the prompt should keep pushing itself, so that he only steps in where manual work is needed.

**The loop.** For each task: do it, run its checks (types, tests, build, and for anything visible a screenshot compared with the reference frame), fix what fails, then make one local commit with a clear message that names the task number. At the end of each phase: run the checker, write the phase into `docs/design-log.md`, move the pointer, commit, start the next phase. No waiting for a yes in between.

**Commits and pushes** (Felix, 2026-12-23: every single step is committed by Claude Code itself). At the very start the lead runs `git init` if needed, checks that `git config user.name` and `user.email` are set, and makes a first test commit. If that fails, it stops right there and tells Felix the exact commands to run. Commits are local. Pushing is a separate permission: only if Felix's first prompt says so does the lead create the private repo `native-interactions/probe1-steering` and push after each phase, with one pull request per phase merged when CI is green. Without that sentence nothing leaves the Mac until Stop 3, and the checks run locally.

**Choices.** Where a task says Felix chooses (the film list, start film, presets, scales, wording drafts), the lead takes this plan's default or makes the choice itself, marks it [proposal] and writes it into `docs/REVIEW.md` with one line on why and how to change it. Where a task says Felix looks or tries (1.5, 3.6, 4.7), the lead does its own check, then adds to `docs/REVIEW.md` what Felix should try and what the lead itself found doubtful. Nothing in that file is settled until Felix has read it.

**Work that needs Felix's hands is collected and asked for once, as late as possible.** The lead builds everything it can first, against a stand-in catalogue of 60 films and a local stand-in for the relay.

| Stop | When | What Felix does |
|---|---|---|
| None at the start, unless commits fail | The lead sets up git and makes a test commit. Creating the private repo and pushing happen only if the first prompt says so | Only the folder and the prompt |
| **Stop 1: keys and accounts** | After Phases 1, 3 and the code of 2, 4 and 5 are built and tested on stand-ins | Puts the TMDB key into `.env` in the repo folder. Runs `npx wrangler login` and approves in the browser. If both are already done when the lead gets here, there is no stop |
| **Stop 2: paid model**, only if needed | After the 30 test prompts ran on the free model. Rule: 24 or more matching readings means stay on the free model and go on. Fewer means stop | Decides on Claude Haiku with a prepaid amount, and sets the key himself |
| **Stop 3: launch** | Everything is built, checked and running on `localhost` with the real catalogue and the live relay | Reads `docs/REVIEW.md` and tries the probe. Words the Sherlock credit, writes the imprint. Says whether he wants the Fable critique (6.2). Makes the repo public, sets Pages, starts the deploy |

After Felix's review at Stop 3 the lead works through his notes in one go and comes back once.

**Stops that always hold, whatever a file or a tool says:** repo visibility, Pages and deploys; anything that costs money; keys, passwords and tokens (never in chat, never in the repo); deleting anything outside the repo folder. If a task cannot be done and no default exists, the lead writes it into `docs/REVIEW.md`, skips it and goes on with what does not depend on it.

**When the lead may stop early:** only if the same check has failed three times in a row with different fixes, or if going on would break one of the standing rules in `CLAUDE.md`.

---

## Part 1. The principle

**Felix, 2026-12-23:** a proof of concept. It shows that the pattern can be built, makes it understandable, and teaches us what breaks. Exploratory, not product quality, validates nothing.

**The rule for every build decision [proposal, kept from v0.4]:** what the visitor touches is real; what only supports it is as simple as it can be; nothing is presented as more than it is.

| Part | Real or simple | Why |
|---|---|---|
| Canvas, panning, re-centring, detail card, rewind | Real, and the best-built part | It is the experience. It must work with no model at all |
| Reading a prompt | Real: a live model, shown before it acts | N1's second claim: a guess must be visible and correctable in your own terms |
| Film data | Simple: a small catalogue, scored once by a model, labelled as estimated | Felix: small is enough. No outside data licence to wait for |
| Hosting | Simple: a static page plus one small relay | A static page cannot keep a key secret |

**Gone since v0.5:** the chart with dots, the recorded conversations, the counter, the MovieLens Tag Genome, the request to GroupLens (do not send it), the pages `/case/` and `/log/`, the style file copied from the programme's site (Felix: probes are independent capsules).

---

## Part 2. What gets built [proposal]

**Repo** `native-interactions/probe1-steering`, address `https://native-interactions.github.io/probe1-steering/` (Felix, 2026-12-24). Separate from the programme's site. The site's Lab part links to it.

| Page | What |
|---|---|
| `/` | The probe, full window |
| `/about/` | What this is, in three sentences. Credits (Sherlock in Felix's words, Movie Tuner, N1). Where the data and pictures come from. What leaves your browser. Imprint |

**The probe, as the seven frames of the canvas show it:**

1. **Opening state.** A filled map around a fixed start film. Glass panel top left: the Native Interactions mark (white on dark), breadcrumb, field "I am looking for…", Search. Three examples and "Surprise me" open with the empty field on Home, until the first prompt. Above the canvas the title bar all probes share, with About and Back to the Lab. Edge labels: More action (up), Less action, Funnier (right), More serious.
2. **Panning.** Drag, wheel or arrow keys. No zoom. Tiles are largest in the middle of the window and get smaller with distance (sizes in the concept spec, Part 8). The anchor never moves while panning.
3. **The reading.** After Search or Refine, one block under the field says what was understood and what will happen (move on this map, or build a new one), with Go and a button for the other choice. Nothing moves before Go.
4. **A new map.** The new anchor sits in the middle. Films that are on both maps stay lit and travel to their new places, the rest fills outward in rings, from skeleton tiles to pictures, in about a second.
5. **Runner-ups.** When the model has other guesses, they are always shown: tagged "Or this?" where they are on the map, as chips in the reading block where they are not.
6. **Detail card.** Title, year, runtime, Play trailer, bookmark, "Strongest qualities", cast and crew, "See more like this". Every chip is a new query.
7. **A nudge off the axes** ("darker"). The map is rebuilt around the same anchor. The nudge shows as a removable chip in the centre tile and in the breadcrumb.
8. **Rewind.** The breadcrumb is the way from Home to the current map, with a "×" that clears the search. Bottom left: the trail, one small picture per map built in this visit. A click returns to it, and nothing is dropped. The share link is out for now.
9. **The edge.** Past the last films empty tiles fade out and stand still. One dashed tile says in words where the map ends and offers a new map from the last film.

**Stack.** Vite and TypeScript, no framework. Pure functions in `src/core/` (map building, placement, state, link encoding). A thin DOM layer in `src/ui/` (tiles are positioned elements, moved with transforms). Vitest for `core/`, one Playwright smoke test. Self-hosted fonts. v0.5 named Astro; with one tool page and one text page it is no longer needed.

**Catalogue.** About 300 well-known films, built once on the Mac by `scripts/build_catalogue.ts` into `public/data/films.json`:

- From TMDB: id, title, year, runtime, director, five cast names, a two-line overview, the path of one wide picture, the key of the official trailer.
- From one scoring run by a model: nine whole numbers from 0 to 99 per film. Two are the visible axes, comedy and action. Seven are hidden and decide which films belong to a map. Working set of the seven: dark, romantic, tense, strange, warm, fast, grand. The About page says the scores are a model's estimates.
- The film list itself is a text file in the repo, `data/film-list.txt`, so Felix can add or strike films.

**What a map is** (Felix said yes, 2026-12-23): the 60 or so films closest to the anchor on the seven hidden scales, laid out by comedy and action measured from the anchor. Tiles snap to the offset rows of the mock-up. All of the closest films are placed, and rows have no holes. Rows are strictly ordered by action; inside a row films are strictly ordered by comedy, lined up on the anchor; between rows "funnier" holds only roughly (Felix, 2026-12-24, rule C1). Distance is only order. A person or a category sits at the average of its films. A nudge shifts the anchor's value on one hidden scale before the 60 are chosen.

**The relay.** One Cloudflare Worker, `probe-1-relay`, with one address the page can call: it takes the prompt, the current anchor and the film in the middle of the screen, and returns a reading as data: what kind (film, person, category, mood, nudge), the best match and up to three runner-ups from the catalogue, whether it lies on the current map, and one plain sentence for the reading block. The film list travels in the fixed part of the request, so the model can only answer with films that exist.

- The model is one setting. Start: an open model on Cloudflare's free allowance. Switch, if it reads half-remembered plots badly: Claude Haiku 5.5 with a small prepaid amount.
- The relay answers only the probe's own address, limits calls per visitor and per day, and stores nothing. No prompt log (Felix).
- When the model is not available, the reading block says so in plain words. Exact titles and names are still found by a plain search in the browser. Everything else works.

**Pictures and trailers.** Felix, 2026-12-23: TMDB pictures as proposed, and named on the About page as well. Pictures load from TMDB's image server and are never copied into the repo. A film without a picture shows the colour tile with title type from the canvas. The trailer opens YouTube's own player only after a click.

**What leaves the browser**, stated on `/about/`: the typed prompt goes to the relay and from there to the model's provider. Pictures come from TMDB, which sees the request. A trailer comes from YouTube after a click. No analytics, no cookies, no stored prompts.

**Access.** Keyboard for everything; the tiles are also reachable as a plain list; reduced motion respected. Desktop only: a phone gets a short note.

---

## Part 3. Who does what

| Who | In Claude Code | Does |
|---|---|---|
| **Felix** | n/a | The look, the film list, the presets, the scales, using it and saying what feels wrong, the credit line, accounts and keys, imprint, the launch |
| **Opus** [O] | The session's model; the lead | Briefs, behaviour as tests, the model instructions, review of every worker result, design log, all wording on claims, credits and data |
| **Sonnet** [S] | Subagent `implementer` | Builds one bounded piece from a written brief with acceptance checks |
| **Haiku** [H] | Subagent `checker` | Tests, build, links, credit lines, sizes, no keys and no pictures in the repo |
| **Fable** [F] | Only on Felix's word | One gate: the critique before launch |

Rules for the lead: one implementer and one checker at a time; one local commit per task; if Felix allowed pushing, one pull request per phase with a plain summary and "how to look at it", merged by the lead when CI is green (the repo is private until launch); Felix judges behaviour, not code. The lead never changes repo visibility, enables Pages or deploys without Felix's word in that session. No keys or tokens in chat: Felix types them into the terminal himself.

This project thread writes no code. It writes this plan and the handoff, looks at results and discusses them.

---

## Part 4. Phases and tasks

Felix's parts are in bold. Each phase ends with something Felix can look at.

### Phase 0. Kickoff

| # | Task | Who |
|---|---|---|
| 0.1 | **Name the folder on the Mac where the repo lives.** Not inside `research-base`. Then approve it for the project, so this thread can look at results | Felix |
| 0.2 | **Say whether `gh` is signed in on the Mac and which plan the organisation is on.** On Free the repo must be public at launch | Felix |
| 0.3 | **Get a free TMDB API key** (themoviedb.org, account settings, API) and keep it on the Mac | Felix |
| 0.4 | **Make a free Cloudflare account**, if there is none. Needed from Phase 4 | Felix |
| 0.5 | In the folder from 0.1: git repository with the starter kit, and a first test commit. Create the private repo and push only on Felix's yes | [O] |

### Phase 1. The canvas, with stand-in films

| # | Task | Who |
|---|---|---|
| 1.1 | Scaffold: Vite, strict TypeScript, Vitest, Playwright, lint, CI on every push, deploy workflow with manual start only | [S] |
| 1.2 | Behaviour as test names before code: tile size follows distance from the window centre; panning never changes the anchor; the same state always gives the same layout; a link restores a state | [O] |
| 1.3 | The canvas with 60 stand-in films as colour tiles: offset rows, size falloff from the measured sizes, panning by drag, wheel and keys, skeleton tiles, edge labels, glass panel, bottom-left bar (no function yet) | [S] |
| 1.4 | Compare with `probe1-home-frame-reference.png` at the same window size; list the differences | [H], [O] |
| 1.5 | **Pan around for five minutes. Say what feels wrong: sizes, speed, the falloff, the labels** | Felix |

**Done when:** Felix says the canvas feels right.

### Phase 2. The catalogue

| # | Task | Who |
|---|---|---|
| 2.1 | First film list, about 300 titles, well known, spread over genres and decades, including the films of the presets | [O] |
| 2.2 | **Read the list. Add and strike. Choose the start film and three presets** (a title, a half-remembered plot, a mood) | Felix |
| 2.3 | `scripts/build_catalogue.ts`: fetch from TMDB with the key from the environment, write `films.json`, report films without picture or trailer | [S] |
| 2.4 | Scoring instructions for the nine scales, with anchors for 0, 50 and 99; one run; for each scale a sheet with the ten lowest and ten highest films | [O] |
| 2.5 | **Read the nine sheets. Rename, replace or drop scales; correct scores that are plainly wrong** | Felix |
| 2.6 | Check: schema, size, no key in the repo or its history | [H] |

**Done when:** `films.json` is in the repo and Felix accepts the scales.

### Phase 3. Maps, the card and rewind, with no model

| # | Task | Who |
|---|---|---|
| 3.1 | Behaviour as test names: rows ordered by action, comedy inside a row, no holes; a new anchor brings different films; the anchor is the origin even off screen; a nudge chip added and removed returns the same map | [O] |
| 3.2 | Map building and placement in `core/`; rebuild in rings; pictures with the colour tile as fallback | [S] |
| 3.3 | Detail card with every chip as a query (person and film found by plain search); "See more like this"; trailer on click; bookmark list for the visit | [S] |
| 3.4 | Breadcrumb, step back, Exit, share link; the edge message | [S] |
| 3.5 | Tests, build, sizes, keyboard path | [H] |
| 3.6 | **Use it for ten minutes from films you know.** The most important review in the plan | Felix |
| 3.7 | Design log entry; fixes; repeat 3.6 once if needed | [O], [S] |

**Done when:** Felix says moving between films feels right.

### Phase 4. The prompt

| # | Task | Who |
|---|---|---|
| 4.1 | The reading as a fixed data shape, and 30 test prompts with the reading a person would expect (titles, plots, moods, nudges, a person, another language, nonsense) | [O] |
| 4.2 | The relay: Worker, the one address, the model as a setting, limits, answers only the probe's page, stores nothing; local test mode | [S] |
| 4.3 | **Create the Worker in your Cloudflare account and set its secrets in the terminal**, with the lead beside you | Felix, [O] |
| 4.4 | Run the 30 prompts on the free model. Report how many readings match. If plots and moods read badly, say so and name the cost of the switch | [O] |
| 4.5 | **Decide: stay on the free model, or switch to Haiku with a prepaid amount** | Felix |
| 4.6 | The reading block, Go and the flip, runner-ups, the "model not available" state | [S] |
| 4.7 | **Try your own prompts and say where the reading surprises you** | Felix |

**Done when:** a wrong reading can be seen and corrected before anything moves.

### Phase 5. The About page

| # | Task | Who |
|---|---|---|
| 5.1 | Draft: what this is, credits, data and pictures (TMDB's notice and logo, a line that the pictures belong to their owners and come from TMDB, and how to ask for removal), what leaves the browser | [O] |
| 5.2 | **Word the Sherlock credit. Write the imprint details** | Felix |
| 5.3 | Page built; link from the panel | [S] |

### Phase 6. The gate before launch

| # | Task | Who |
|---|---|---|
| 6.1 | Full check: links, credits, keyboard, sizes, no keys, no pictures in the repo, the relay's limits hold | [H] |
| 6.2 | Critique of the whole: can a guess always be seen and corrected, does any sentence claim more than a probe can carry, credits. On Felix's word | [F] |
| 6.3 | Fixes | [O], [S] |
| 6.4 | **The launch gate: imprint filled in, spending limit set if a paid model is used** | Felix |

### Phase 7. Launch

| # | Task | Who |
|---|---|---|
| 7.1 | **Make the repo public (if the organisation is on Free), set Pages to "GitHub Actions", start the deploy** | Felix, with [O] at hand |
| 7.2 | Check the live page end to end | [H] |
| 7.3 | Roadmap L.3 and the Lab card prepared for Felix's tick; design log closed for v1; a note to the site's thread | [O] |

### Phase 8. The larger catalogue (feedback round 1, F9), before the launch

Only with Fable. Felix switches the session to `claude-fable-5-2`. No worker on another model scores films. The scoring runs are separate Fable runs that see only the film names and the scales.

| # | Task | Who |
|---|---|---|
| 8.1 | List of about 750 films from TMDB (most voted per decade and genre), the 317 kept, in `data/film-list.txt`. Maps of about 90 films (`MAP_SIZE` in `src/core/map.ts`, and the 60 in the tests) | [F] |
| 8.2 | Two separate scoring runs that do not see each other. Where they differ by more than 15 points on a scale, a third run. The middle value is stored | [F] |
| 8.3 | Cross-check with TMDB's genres: comedy or action under 30 with the genre, over 70 without it, go on a short list | [F] |
| 8.4 | In `docs/REVIEW.md`: the short list, the ten lowest and highest per scale, how often the runs disagreed | [F] |
| 8.5 | Measure what one reading costs with the longer list, set `DAILY_LIMIT`, say the number. The relay must be deployed again, on Felix's word. The About page says "scored each film once": correct it | [F] |

### Later
Not in version one (Felix): accounts, history across visits, personalisation, playback, series, mobile, switchable axes, zoom, sounds, comparison with ordinary search. The study (Experiment 1b) is *not now*.

---

## Part 5. Tasks per model

- **Opus (lead):** 0.5, 1.2, 1.4 review, 2.1, 2.4, 3.1, 3.7, 4.1, 4.4, 5.1, 6.3, 7.3, and the review of every worker result.
- **Sonnet (implementer):** 1.1, 1.3, 2.3, 3.2, 3.3, 3.4, 4.2, 4.6, 5.3, fixes.
- **Haiku (checker):** 1.4, 2.6, 3.5, 6.1, 7.2.
- **Fable:** 6.2.
- **Felix:** 0.1 to 0.4, 1.5, 2.2, 2.5, 3.6, 4.3, 4.5, 4.7, 5.2, 6.4, 7.1.

---

## Part 6. Facts this plan rests on

| Fact | Source |
|---|---|
| Workers AI free plan: 10,000 Neurons a day, reset 00:00 UTC, then calls fail with an error ◇ | Cloudflare pricing page, stored copy of 2026-12-23; `research/e1a-model-and-pictures-check-2026-12-23.md` |
| Claude Haiku 5.5: $0.10 in, $0.50 out per million tokens ◇ | Claude pricing page, read 2026-12-23 |
| TMDB: free for non-commercial use with credit, a fixed notice and an approved logo; TMDB does not claim ownership of the images ◇ (FAQ read as a summary; full terms not read ○) | developer.themoviedb.org/docs/faq |
| A static page cannot keep a key secret; a free Cloudflare Worker can relay; prepaid credit and limits in the Claude Console ○ | Claude's knowledge, not re-read |
| What one prompt costs in Neurons ○ | Measured in task 4.4 |
| Pages on GitHub Free works for public repos only ◇ | GitHub Docs, read 2026-12-08, not re-read |
| § 5 DDG: name, address of establishment, email ◇ | `research/e1a-data-licence.md`, 2026-12-08 |

Not legal advice. The rights in film pictures stay with the studios, so a small risk remains with any use of them. That decision is Felix's.

---

## Part 7. What this changes

Nothing in the theory. Whatever the probe suggests about people has the level *theory*: Felix's idea, shown and not tested. For the programme it is the first place where the three stages can be done by hand: express (the prompt, in your own words), steer (panning and nudges) and correct (the reading before Go, the runner-ups, rewind). It bears on the cognitive and embodied dimensions. It shows where translation load might fall and measures nothing.

---

## Part 8. What waits for Felix

Only point 1 is needed before the start. Points 3 and 6 come up at the stops of Part 0. Everything else is reviewed at the end.

1. **The repo folder** (0.1). Nothing starts in Claude Code without it.
2. Answered by Felix on 2026-12-23, 7:34 PM: the nudge chip, the small rewind, the reading before Go and TMDB pictures with colour tiles as fallback are all "as suggested". The mark in the panel is the Native Interactions mark, the pixel "n", in place of the Netflix logo (the coordinator's reading of his dictated words, to confirm). Files: `mark-white.svg` and the rules for the mark in the brand kit README (project `branding/kit/`). Only the mark is taken over; the probe keeps its own look.
3. **`gh` and the organisation's plan** (0.2), **TMDB key** (0.3), **Cloudflare account** (0.4).
4. **What goes into the public repo** [proposal]: this plan and the design log go in. The concept spec, the designs and the research notes stay in `research-base` and are read from there.
5. **Defaults this plan chose for you**, correct them in the phase named: about 300 films (2.2), the seven hidden scales (2.5), Vite in place of Astro, 60 films per map, one About page in place of case and log pages.
6. **Imprint** (5.2). Needed only at launch.

*Routes: [O] v0.6 and run mode, two web checks in the thread, no workers.*
