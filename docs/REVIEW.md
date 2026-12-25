# For your review, Felix: after round 3

2026-12-25. V1 to V6 of `e1a-probe1-workorder-round3.md` are built and committed on this Mac. Nothing is pushed or deployed. Everything here is [proposal] until you have read it. You can answer by number. The earlier lists are in the git history.

## By hand, in this order

1. **Look at it here first:** `npm run dev`, then open the address it prints. To see the first note again, open a private window.
2. **Privacy page:** word it and fill the gaps below, in `privacy/index.html`. Search for "Gap:". Do this before you push: a push publishes the page as it is, gaps included.
3. **Relay:** `npx wrangler deploy -c worker/wrangler.jsonc`. Round 3 did not change it, but round 2 did, and that is not deployed yet. "No, the newer one" needs it.
4. **Page:** `git push`. A push to main publishes.
5. **GitHub, repo page, About, gear:** description "An exploratory proof of concept from the research project Native Interactions: films that you steer by dragging and by typing." Website: the address of the probe.
6. **Firefox:** open the page once. Its test build does not start on this Mac.
7. **The model:** when the free readings are back, try the four cases in part F of your feedback file.

## Gaps in the privacy page

I am not a lawyer and this is not legal advice. Nothing was guessed.

| # | Gap | Where |
|---|---|---|
| P1 | Legal basis for GitHub serving the page and logging IP addresses | GitHub |
| P2 | How long GitHub keeps the logs. The page read gives no period | GitHub |
| P3 | Legal basis for the reading by the model, and for using the IP address as a limit | Cloudflare |
| P4 | How long Cloudflare keeps technical data. The page read gives no period | Cloudflare |
| P5 | Legal basis for loading pictures from TMDB as soon as the page opens | TMDB |
| P6 | How long TMDB keeps data | TMDB |
| P7 | Legal basis for the trailer, and whether pressing "Play trailer" is enough as consent | YouTube |
| P8 | How long Google keeps data | YouTube |
| P9 | Legal basis for keeping the visit and the note's mark in the browser, or why none is needed | Browser |
| P10 | Where TMDB and YouTube process the data | Outside the EU |
| P11 | On what basis data may go outside the EU, for each of the four | Outside the EU |
| P12 | Which supervisory authority is responsible for you | Rights |

Not on the page, but to settle with it: whether you need a data processing agreement with Cloudflare and GitHub, and whether mails that reach you by the Feedback link belong on the page.

Read on 2026-12-25: GitHub Pages and Cloudflare Workers AI, as linked in the work order. The linked copy of GDPR Article 13 did not open here, so I read it at gdpr-info.eu. The privacy policies of GitHub, Cloudflare, TMDB and Google are linked but I did not read them. P2, P4, P6, P8, P10 and P11 may be answered there.

## What I chose

**The centre**
1. A quality on the card of the film in the middle adds to the directions it already has: "Gladiator, darker" and then Tense gives "Gladiator, darker, more tense". On any other film it starts fresh.
2. With several directions the tag has one × for each. For a person, a kind or a mood it says "Films like these, but darker ×", and without a direction there is no tag, because the name tile says it.
3. × takes a direction away completely, also when it was asked twice.
4. "Back to …" also shows when the middle film lies under the panel or the trail, not only when it is out of the window. It goes to the nearest free place on the way to the film.
5. The little help text on a quality now says "show films like this, but more tense".

**The conversation**
6. The line of the current view has a green underline. When a view has several lines, the latest one that opened it is marked. Home has no line, so at Home none is marked.
7. A click on the line of the view you are in goes back to its middle.
8. Views opened without typing get their line and Undo, but the panel stays as small or large as it was. Taking a direction away with × gets a line too.
9. The button to make the panel small is called "Make the conversation small". The tooltip on the die is gone, since its name now stands beside it.
10. A done line names all directions of its view, not only the new one.
11. When the day's readings are used up and there is a guess, only the guess is shown. The field then says "Try a title or a name…".

**The canvas**
12. A lit direction goes out a quarter of a second after the last movement.
13. "First view" for a kind or a mood means the middle and about one and a half tiles to each side. This also holds after a direction such as "darker".
14. The end tile keeps clear of the trail too, not only of the panel.
15. On a name card with a direction the name keeps to one line and is cut with "…".

**First note and texts**
16. In the first note no button has the keyboard's ring at the start. If the window is made small while the note is open, the note goes and comes back when it grows.
17. "What leaves your browser" stays as a heading in "What is this?", with one sentence and the link. The two sentences about the record in the tab stand under it.
18. The privacy page also asks people not to type private things. That is my addition.

**How I worked**
19. Built directly, not through the implementer or the checker. I ran the checks myself.

## Likeness: keywords at 300 (V4)

Films that changed among the 90 of a view, and in its first view:

| Film | New of 90 | First view |
|---|---|---|
| Jaws | 5 | the same. Westerns and war films 9, now 11 |
| Gladiator | 4 | Fury and The Longest Day in, Hacksaw Ridge out |
| The Godfather | 4 | Let Him Go in, The King and Le Samouraï out |
| Toy Story | 1 | the same |
| Alien | 4 | the same |
| Notting Hill | 1 | Legally Blonde in, Gentlemen Prefer Blondes out |
| The Dark Knight | 7 | Doctor Strange 2 and Logan in, RoboCop and Inception out |
| Groundhog Day | 0 | the same |
| The Good, the Bad and the Ugly | 6 | Westworld in, Bullitt out |
| Spirited Away | 3 | the same |

The effect is small, as you expected from your test. Not every change is better: The Godfather lost Dog Day Afternoon. To go back, set `KEYWORDS` in `src/core/map.ts` to 200.

## Still open from before

- O2, TMDB's terms and the licence line. O5, the first paragraph of "What is this?" and the preview text: yours to word.
- R13, your old Cloudflare name in the public git history. You wrote "as suggested", and the suggestion was that you confirm it is settled. I leave it here until you say so.

## Known weak points

- **Nothing the model reads was tried in this round.** The tests use a stand-in for the relay.
- **In Safari the Tab key skips buttons** unless the visitor turned that on. Option+Tab reaches them. One browser test fails there for this reason.
- **A mood can open near the edge,** where many places are free. "A tired evening" does.
- **Small windows:** at 900 wide the panel covers a good part of the films. The new button makes it small.
