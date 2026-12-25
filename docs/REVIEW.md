# For your review, Felix: after round 4

2026-12-25. H1 to H4 of `e1a-probe1-feedback-round4.md` are fixed, keywords are back at 200, and five gaps in the privacy page are filled. Everything is committed on this Mac. Nothing is pushed or deployed. Everything here is [proposal] until you have read it. You can answer by number. The earlier lists are in the git history.

## By hand, in this order

1. **Look at it here first:** `npm run dev`, then open the address it prints. Try "a tired evening", then "Bill Murray" and "funnier" several times.
2. **Privacy page:** open TMDB's privacy policy for P6 and P10. Have the legal bases checked (P1, P3, P5, P7, P9). Look in your Cloudflare account whether the data processing addendum is agreed. Then fill the gaps in `privacy/index.html`, or take those lines out. Search for "Gap:". Do this before you push: a push publishes the page as it is, gaps included.
3. **Relay:** `npx wrangler deploy -c worker/wrangler.jsonc`. Rounds 3 and 4 did not change it, but round 2 did, and that is not deployed yet. "No, the newer one" needs it.
4. **Page:** `git push`. A push to main publishes.
5. **GitHub, repo page, About, gear:** description "An exploratory proof of concept from the research project Native Interactions: films that you steer by dragging and by typing." Website: the address of the probe.
6. **Firefox:** open the page once. Its test build does not start on this Mac.
7. **The model:** when the free readings are back (from 01:00 on 26 December), try the four cases in part F of your round 3 feedback file. The first one needs step 3.
8. **After 15 January 2027:** read Cloudflare's new privacy policy and check P4 and P11 again. The page names that date, so that sentence has to go then.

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

## What I chose in round 4

**H1, where a mood opens**
1. The same rule holds for a kind, such as "heist films". A person still opens on the name, because that tile leads to each film.
2. A film counts only when no part of it is under the chat or the trail, and when it is in the first view as before: about one and a half tiles to each side, one row up and down. Of two equal places the one nearer to the name wins.

**H2, one white line**
3. Taken as written: every other line is grey, also the newest one when it opened no view. That is "Moved toward funnier.", an answer such as "I don't know …", and a guess that waits. Buttons in the conversation stay white, so that they do not look switched off. At Home no line is white.

**H3, a repeated direction**
4. "The same" means the same name: the same middle and the same directions, however often each was asked. It also holds for a quality on a card.
5. The browser's Back skips the replaced step too. Only Undo brings it back, with its lines, and only while Undo is shown.
6. When a view is replaced, its "Moved toward …" lines go with it. They would lead to places on a map that is gone.
7. "Moved toward funnier." twice in a row is one line as well. "Nothing is left toward funnier here." can still stand there twice: it answers what was typed and leads nowhere.

**H4, quotes**
8. Only moods get quotes. A kind stays without, like films and people. The quotes are the curly ones used in the conversation.

**Privacy page**
9. Cloudflare's date, 15 January 2027, is on the page, because it is in your table. "Check it again then" is in the list above instead.

**How I worked**
10. Built directly, not through the implementer or the checker. I ran the checks myself.

## Still open from before

- O2, TMDB's terms and the licence line. O5, the first paragraph of "What is this?" and the preview text: yours to word.

## Known weak points

- **Nothing the model reads was tried in this round.** The tests use a stand-in for the relay.
- **In Safari the Tab key skips buttons** unless the visitor turned that on. Option+Tab reaches them. One browser test fails there for this reason.
- **A mood can still open near the edge,** because its films lie where their comedy and action put them. "A tired evening" opens on a film with little action, four rows down.
- **Small windows:** at 900 wide the panel covers a good part of the films. The minimise button makes it small.
