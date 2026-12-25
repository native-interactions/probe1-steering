# For your review, Felix: after round 5

2026-12-25. J1 to J6 of `e1a-probe1-workorder-round5.md` are built. Everything is committed on this Mac. Nothing is pushed or deployed. Everything here is [proposal] until you have read it. You can answer by number. The earlier lists are in the git history.

## By hand, in this order

1. **Look at it here first:** `npm run dev`, then open the address it prints. Scroll and drag at Home and in "Bill Murray". Click an earlier message of yours. Drag three tiles one way and watch the label.
2. **Plug the Mac in when you judge the scrolling.** Below 20% battery Chrome holds every page at 30 pictures a second, whatever the page does.
3. **Privacy page:** open TMDB's privacy policy for P6 and P10. Have the legal bases checked (P1, P3, P5, P7, P9). Look in your Cloudflare account whether the data processing addendum is agreed. Then fill the gaps in `privacy/index.html`, or take those lines out. Search for "Gap:". Do this before you push: a push publishes the page as it is, gaps included.
4. **Relay:** `npx wrangler deploy -c worker/wrangler.jsonc`. Round 5 did not change it, but round 2 did, and that is not deployed yet. "No, the newer one" needs it.
5. **Page:** `git push`. A push to main publishes.
6. **GitHub, repo page, About, gear:** description "An exploratory proof of concept from the research project Native Interactions: films that you steer by dragging and by typing." Website: the address of the probe.
7. **Firefox and Safari:** open the page once in each and scroll. Firefox's test build does not start on this Mac, and in Safari only the behaviour was tested, not the speed.
8. **The model:** when the free readings are back (from 01:00 on 26 December), try the four cases in part F of your round 3 feedback file. The first one needs step 4.
9. **After 15 January 2027:** read Cloudflare's new privacy policy and check P4 and P11 again. The page names that date, so that sentence has to go then.

## Gaps in the privacy page

I am not a lawyer and this is not legal advice. P2, P4, P8 and P12 are filled, and P11 for GitHub and Cloudflare. They say what your table says. I checked that the four links open, not the content behind them.

| # | Still open | Where |
|---|---|---|
| P1 | Legal basis for GitHub serving the page and logging IP addresses | GitHub |
| P3 | Legal basis for the reading by the model, and for using the IP address as a limit | Cloudflare |
| P5 | Legal basis for loading pictures from TMDB as soon as the page opens | TMDB |
| P6 | How long TMDB keeps data | TMDB |
| P7 | Legal basis for the trailer, and whether pressing "Play trailer" is enough as consent | YouTube |
| P9 | Legal basis for keeping the visit and the note's mark in the browser, or why none is needed | Browser |
| P10 | Where TMDB and YouTube process the data | Outside the EU |
| P11 | On what basis data may go outside the EU, for TMDB and Google only | Outside the EU |

Not on the page, but to settle with it: whether you need a data processing agreement with GitHub too, and whether mails that reach you by the Feedback link belong on the page.

## What I chose in round 5

**J1, scrolling**
1. "About one tile" around the window is the width of one tile on every side, also above and below. That is 49 to 52 tiles in the page at your window size. A much larger window holds more.
2. The style sheet has no `:has()` any more, and tiles name their corner size themselves. Both cost time on every step. The look is the same.
3. `scripts/measure_scroll.ts` stays in the repo, so that the next round can measure the same way: `node scripts/measure_scroll.ts`. It opens a window for about a minute.

**J2, earlier messages**
4. The trail still leads to the name in the middle for a mood. The message leads to where the mood first opened, as you wrote. So the two differ for kinds and moods.
5. After Undo a message leads nowhere and is plain text.

**J3, the button**
6. It is larger than its row and reaches 4 px into the space around it, so the row keeps its height.

**J4, suggestions**
7. The gap between the pills is 5 px instead of 6, and 5 instead of 7 beside the die's icon. Without this "Surprise me" would lose its words at Home at 1512, by 3 px. At 1440 and narrower it does lose them there.
8. If a suggestion in the middle is too long for the line, that one is left out and a shorter one after it may stay.
9. The stored reading for the plot example is gone with it. Typed by hand, it now asks the model.

**J5, labels**
10. The steps are in `GROW` at the top of `src/ui/canvas.ts`, the second they keep their size in `KEEP_MS`.
11. A turn starts at 15 px, because a turn counts only from a quarter of a tile, and that is the first step.
12. A typed "funnier" makes its label grow too, because the view moves that way.
13. The left label also moves aside when the trail covers it, in a low window.

**How I worked**
14. Built directly, not through the implementer or the checker. I ran the checks myself.

## Still open from before

- O2, TMDB's terms and the licence line. O5, the first paragraph of "What is this?" and the preview text: yours to word.

## Known weak points

- **A single late frame can still happen,** about one in a few thousand. The recordings point to a busy Mac, but the longest ones were not caught. Details are in the design log.
- **The conversation closes again quickly.** After a screen of dragging it makes itself small. If you open it by a click and drag on, it closes at once, because the count goes on until something is typed. This is older than round 5 and I left it.
- **Nothing the model reads was tried in this round.** The tests use a stand-in for the relay.
- **In Safari the Tab key skips buttons** unless the visitor turned that on. Option+Tab reaches them. One browser test fails there for this reason.
- **A mood can still open near the edge,** because its films lie where their comedy and action put them. "A tired evening" opens on a film with little action, four rows down.
- **Small windows:** at 900 wide the panel covers a good part of the films. The minimise button makes it small.
