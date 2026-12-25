# Probe 1 (a proof of concept from Native Interactions)

This repo is one probe from Felix Kalkuhl's research programme *Native Interactions*: when interactions are native to people, measured by **translation load** (the work a person does to turn intent into input, and output back into their own terms, including repair). The probe is a dark canvas of film tiles that a visitor pans like a map (right is funnier, up is more action), with a conversation panel: what is sure happens at once and can be undone, a guess is shown first and waits. It is served from GitHub Pages at `https://native-interactions.github.io/probe1-steering/`.

**Read first:** `docs/PLAN.md` (phases, tasks, who does what, the pointer). Then, in Felix's research folder, the concept spec `~/work/native-interactions/research-base/lab/e1a-probe1-concept-v0.1.md` and the designs in `lab/e1a-designs/` beside it. `probe1-home-frame-reference.png` is the visual reference for the canvas. On what the probe is, the concept spec wins. On how it is built, the plan wins.

## The principle
What the visitor touches is real. What only supports it is as simple as it can be. Nothing is presented as more than it is. When a build decision is unclear, apply these three sentences in that order, then ask Felix.

## Standing rules
- **A proof of concept, not a study.** Never write that the page proves, measures or shows anything about people, or that this way of searching is better or faster.
- **What is sure happens at once, with Undo. A guess waits.** Every view that opens gets a line in the conversation that says what happened, with Undo. When the page is only guessing which film or person was meant, it shows the guess and moves nothing before the visitor says yes.
- **The canvas works with no model.** Panning, the detail card, re-centring, rewind and plain search for titles and names never depend on the relay.
- **The anchor never moves while panning.** Only re-centring or a rebuild changes it.
- **Direction is truthful, roughly between rows.** Rows are strictly ordered by action: a higher row never has less action. Inside a row films are strictly ordered by comedy and lined up on the anchor: funnier films right of the middle, the others left. Between two rows "funnier" holds only roughly, and the page says "roughly". No free place inside a map, no related film dropped. Distance is only order.
- **The model can only answer with films in the catalogue.** Never let it invent a film.
- **No tracking.** No analytics, no cookies, no prompt log, in the page or in the relay.
- **Keys:** never in the repo, its history or the chat. Felix types them into the terminal himself. Never ask for a password, key or token in chat.
- **Pictures:** loaded from TMDB's image server, only after the visitor agreed, never copied into the repo. Every tile has the colour-tile fallback. TMDB's notice and logo go on the About page.
- **Scores are a model's estimates** and the About page says so.
- **Credit, don't coin.** Sherlock (Felix Kalkuhl and Paul Schwarz, FH Potsdam 2023; Felix words the line), Movie Tuner (Vig, Sen & Riedl 2012) and the essay N1 are credited on the About page. Nothing is described as new.
- **The mark** is the Native Interactions pixel "n" (`mark-white.svg`). No other brand's logo appears anywhere. The probe keeps its own look and takes nothing else from the programme's site.
- **No offer of services on the page.**
- The version stands at the end of about/index.html and in package.json. A change visitors notice raises the second number, a new concept the first. Small fixes only change the date. Set the date to the day of publishing.
- **Going public is Felix's step.** The lead never changes repo visibility, enables Pages or deploys without Felix's word in that session.
- **Log every iteration** in `docs/design-log.md`: what changed, why, what broke. Write it as it happens.
- **Felix decides.** Mark your own suggestions [proposal]. Never call a piece final or tick a roadmap item.
- Writing for Felix and for the page: plain English, short sentences, no em-dashes. Desktop and English only.

## Routing (who does what)
| Route | How | For |
|---|---|---|
| Lead (Opus) | this session, `/model opus` | briefs, behaviour as tests, the model instructions, wording, review of every worker result, design log |
| `implementer` (Sonnet) | subagent | one bounded build task from a written brief with acceptance checks |
| `checker` (Haiku) | subagent | mechanical checks and reports |
| Fable | only when Felix switches the model himself | the gate named in the plan |

One implementer and one checker at a time. One brief per task block. Read worker reports and diffs, not whole files. Nothing a worker wrote goes to Felix unread. One commit per task. If pushing is allowed, one pull request per phase with a plain summary and "how to look at it".

## Run mode
Felix wants this build to run through on its own. `docs/PLAN.md`, Part 0, is the rule. In short:
- After each task: check your own work (types, tests, build, screenshot against the reference), fix, then make one local commit with a clear message that names the task. After each phase: run the checker, log it, move the pointer, commit, start the next phase. Do not wait for a yes.
- Commits are local and yours to make. Push, and open pull requests, only if Felix said so in his prompt. At the start, make sure commits work; if not, stop and tell Felix the exact commands.
- Where the plan says Felix chooses or tries, take the plan's default or decide yourself, mark it [proposal], and add it to `docs/REVIEW.md` with how to change it.
- Build on stand-ins first, so that everything needing Felix's hands (TMDB key, Cloudflare login, later the launch) is asked for once and as late as possible. Before asking, check whether it is already there.
- Always stop for: repo visibility, Pages, deploys, anything that costs money, keys and tokens, deleting anything outside this folder.
- If something cannot be done and has no default, write it into `docs/REVIEW.md`, skip it and go on.

## Working with Felix
He is a designer, not a developer. He judges behaviour and look, not code. He wants his design matched, so measure the reference before building and compare after. When a step is his, say exactly what to click or run, in order, and collect all open steps in that one message. On "next step" or "go on": read the pointer in `docs/PLAN.md` and continue the run.

## Commands
`npm run dev` · `npm run check` (types and lint) · `npm test` · `npm run test:e2e` · `npm run build`

`npm run relay` (the relay on this Mac, needs `npx wrangler login`) · `npm run prompts` (the 41 test prompts, relay must run; uses about 3,500 of the 10,000 free Neurons a day; `npm run prompts sample` takes 25 readings: 15 plots and 10 of the 41) · `npm run catalogue` (rebuilds `films.json`, needs `TMDB_API_KEY` in `.env`) · `npm run sheets` (scale sheets)
