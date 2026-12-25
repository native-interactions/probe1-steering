# For your review, Felix: after round 2

2026-12-25. W1 to W11 of `e1a-probe1-workorder-round2.md` are built and committed on this Mac. Nothing is pushed or deployed. Everything here is [proposal] until you have read it. You can answer by number. The earlier list is in the git history.

## By hand, in this order

1. **Look at it here first:** `npm run dev`, then open the address it prints.
2. **Relay:** `npx wrangler deploy -c worker/wrangler.jsonc`. The new page also works with the old relay, but corrections ("no, the newer one") and films that are not here need the new one.
3. **Page:** `git push`. A push to main publishes.
4. **GitHub, repo page, About, gear:** description "An exploratory proof of concept from the research project Native Interactions: films that you steer by dragging and by typing." Website: the address of the probe.
5. **Firefox:** open the page once. Its test build does not start on this Mac.

## Open with you

| # | What | Built for now |
|---|---|---|
| O1 | Feedback link | A plain mail link to felix@kalkuhl.net in the title bar. That puts the address in the open page. It is already public in the imprint |
| O2 | TMDB's terms, and the exact licence line. Not legal advice | Their notice stands word for word, nothing added. The README says "The concept is public to read and not licensed for reuse." |
| O3 | Imprint and privacy notice (R14) | The site's imprint is live and names the probes, so the page links to it. Whether a privacy notice is needed is still open |
| O4 | End tile words for up and down | "Nothing here has more action than …" and "Nothing here has less action than …" |
| O5 | The first paragraph of "What is this?" and the description for link previews | My drafts. Please word them |
| O6 | Your old Cloudflare name in the public git history (R13) | Left alone |
| O7 | `CLAUDE.md` still has the old rules | Not touched. "Nothing moves before the visitor says Go" is now "what is sure happens at once with Undo, a guess waits". The test prompts are 37, not 30 |

## What I chose

**Which films stand around a film**
1. Likeness is the distance in mood, minus shared genres (up to 100 points) and shared keywords (up to 200, rare ones count more). Numbers in `src/core/map.ts`. Tuned by eye on ten films: Jaws, Gladiator, The Godfather, Toy Story, Alien, Notting Hill, The Dark Knight, Groundhog Day, The Good, the Bad and the Ugly, Spirited Away. Jaws still has 9 westerns or war films among its 90, two of them in the first view (True Grit, The Great Escape).
2. A direction you ask for counts double, or "darker" would be drowned by genres.
3. A lopsided view opens on a neighbour when fewer than 9 of the 12 places around the middle hold films.

**The conversation**
4. Kinds and moods always act at once. Only a film or a person waits as a guess.
5. A guess shows up to three other films as "Or ‘…’".
6. For a film that is not here, the model's nearest films are offered as suggestions.
7. When "funnier" has nothing left, I look again with funnier films: "Nothing is left toward funnier here, so I looked again: …". "Moved toward funnier." is my wording too.
8. "Surprise me" acts at once and has Undo.
9. After a direction that only moves, the cursor stays in the field, so that you can type the next one.
10. The panel is at most 60% of the window high.

**Views and trail**
11. A person's view opens on the name, with a button to each film. Kinds and moods open at the nearest marked film when none is in the first view.
12. Undone views leave the trail. The browser's Forward brings them back.
13. "×" goes to the view this one was built from.
14. The trail shows five pictures, three in a narrow window, then "+3".
15. Views and conversation are kept in the browser tab until it is closed. After a reload there is no Undo.

**Look**
16. A green ring marks the film a view is built around. "Drag to move" stands beside "More action" until the first drag.
17. Chips that act say so: "Tense +". What cannot act is plain text.
18. Bookmarks are switched off, not removed: `BOOKMARKS` in `src/ui/card.ts`.
19. Above and below, the end tile names the film with the most or least action of the last row, not the nearest one. Only then is the sentence true.
20. In windows under 1000 wide the tag "Exploratory proof of concept" is hidden, because it does not fit.

**How I worked**
21. I built this directly and not through the implementer. W2 with W4, W6 with W7 and W8 to W10 share commits, because they change the same files.

## Please try

1. "Gladiator", then "darker", then Undo.
2. "batman", then "no, the newer one" (after the relay is deployed).
3. Drag to the end in all four directions.
4. "What is this?" from the first note and from the bar.
5. The same in Firefox and Safari, and once on a phone.

## Known weak points

- **The free Neurons can run out.** On 2026-12-25 they did, before 9 in the morning UTC. My test runs used about 3,100 by my estimate; the rest I cannot explain. Until midnight UTC the model answers nothing, on the live page too. Titles, names and directions go on working.
- **"Sharknado" is tried only against a stand-in,** not the real model, for the same reason.
- **The 37 test prompts:** the last full run had 36, and 32 came back as expected. Missed: "three casinos" (no film), the Parasite plot, "holiday in Italy" (service refused), and Tenet, which was my wrong case and is now Sharknado.
- **In Safari the Tab key skips buttons** unless the visitor turned that on. Option+Tab reaches them. One of 52 browser tests fails there for this reason, the others pass.
- **One long film description:** This Is Spinal Tap, 421 characters. It is one sentence, and I do not cut sentences.
