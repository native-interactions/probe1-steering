# For your review, Felix: title bar and share picture

2026-12-26. Committed on this Mac, not pushed. [proposal]

**Look at:** `npm run dev`, the bar on the probe and on /about/, with the pointer on each link. The share picture shows only after publishing, when the link is pasted somewhere.

**Before you push:** a push publishes. If that is after 26 December, change the date in the last lines of `about/index.html`. The relay steps from round 11 below are still yours if you have not done them.

**What I chose**
1. The underline sits on a `span.label` inside each link of the bar, on all three pages.
2. Under 560 wide the mark has no name beside it, so the pointer over it shows nothing.
3. The underline skips the descenders (the browser's default), so under "Exploratory proof of concept" it has small gaps.
4. The share picture check reads the test build (`node_modules/.e2e-dist`), which is made the same way as `dist`. I also looked in `dist` once.
5. `mark.svg` carries content credentials (C2PA) in its metadata. I changed only the colour, so they no longer match the file.
6. CLAUDE.md still says the probe takes nothing else from the site's look. I did not add your exception there.
7. Version 2.5.0, because visitors notice the change.

---

# For your review, Felix: after round 11

2026-12-26. P1 of `e1a-probe1-workorder-round11.md` is built. It is committed on this Mac, not pushed and not deployed. Everything here is [proposal] until you have read it. You can answer by number. The earlier lists are in the git history.

## By hand, in this order

1. **Ask TMDB.** Post the question from the work order in the [TMDB forum](https://www.themoviedb.org/talk/category/5047958519c29526b50017d6). One sentence is missing there since this round. After "from its own knowledge" add: "It also wrote one or two sentences about each film's plot, again from its own knowledge and not from your descriptions."
2. **Look at it here:** `npm run dev`. Try "a tired evening", then make the window narrower than 1,100 and try it again. Hide and show the chat, and try the bin at the left end of the history, then "Bring the last chat back". Type "help" on a fresh page, and "Gladiator" then Undo: the bin should stay both times. Read the new email section on the privacy page. If you publish on a later day, change "Last updated" there, or tell me to.
3. **Test the model.** In one terminal: `npm run relay`. In another: `npm run prompts sample` (25 of the day's 115 readings). Before this round it was 18 of 25. Ocean's Eleven and M should now be found. Repulsion still counts as a miss, because the script looks only at the first film, but it should stand second. If one of the 10 old prompts fails, tell me before you deploy.
4. **Relay:** `npx wrangler deploy -c worker/wrangler.jsonc`. This is what changes the behaviour. Without it, a push changes only the version line.
5. **Page:** `git push`. A push to main publishes. If you publish on a later day than 26 December, change the date in the last lines of `about/index.html` first, or tell me to.
6. **On the live page:** type "batman" and then "no, the newer one". It should lead to The Batman (2022). Then "the movie where they plan to rob three casinos at once".
7. **Firefox and VoiceOver:** the two lists below, five minutes each.
8. **GitHub, repo page, About, gear:** description "An exploratory proof of concept from the research project Native Interactions: films that you steer by dragging and by typing." Website: `https://native-interactions.github.io/probe1-steering/`
9. **After 15 January 2027:** read Cloudflare's new privacy policy. The privacy page names that date, so that sentence has to go then.
10. **By 25 May 2027: renew the film data.** `npm run catalogue`, then commit, push, and deploy the relay again. From that day on a test fails and says so. TMDB's limit of 6 months ends on 25 June 2027.

### Firefox, five minutes

1. Open the page and answer the note with "Show the films". Do the pictures come?
2. Drag, and scroll with two fingers. Does it move smoothly, without jumps?
3. Type "Gladiator", then "darker", then press Undo. Does each step do what the line says?
4. Click a film. Does the card open and close, also with Escape?
5. Turn "Film pictures" off and on again. Off acts at once, on asks first.
6. Open "What is this?", then Privacy, then "Back to the films". Is everything as you left it?

### VoiceOver, five minutes (Safari, Cmd+F5 turns it on and off)

1. Reload the page. Is the first note read out, and can you answer it with Tab and Space?
2. Press Tab from the top. Do you hear every button with a name that makes sense?
3. Type "Tom Hanks" and press Return. Do you hear what happened? A marked film should end with "Tom Hanks".
4. On the films, press the arrow keys, then Return on a film. Is the title of the card read out?
5. Close the card with Escape. Are you back on the same film?

## Round 11: what changed

| | Now |
|---|---|
| P1 | When the model finds nothing for a described story, and the plot search has one clear film, the page asks about that film ("This could be ‘M’. It is a guess."). When the model guesses other films, the clear one is offered second ("Or ‘Repulsion’"). It stays a guess and moves nothing before a yes. |
| Version | 2.4.0, 26 December 2026. |

The instructions to the model are the same. In the page only the version line changed. Counted again without the model on the 80 test plots: 51 have a clear film, and it is the right one in 49, as in the work order.

## Round 11: what I chose

1. [proposal] The limit of 1.5 from the work order. To change it: `CLEAR` in `worker/hints.ts`.
2. [proposal] "Next film" means the next of the up to five hints. A film too weak to be a hint does not count.
3. [proposal] What a missing title is, the relay decides with the page's own rule (`isNamed`). So "Sharknado" is still named as missing. The other side: if the model answers with one or two words from the prompt as if they were a title ("creepy whistling"), that counts as a missing title too, and the hint is not used. The page would do the same today.
4. [proposal] It also counts as "nothing" when the model names only films that are not here, even when it is sure of them. Until now that ended in "I couldn’t work out which film you mean".
5. [proposal] After "no, …" the refused film is also taken out of the model's own films, where they follow a clear hint. Only the first film of a guess is known as refused. The one offered as "Or …" can come back.
6. [proposal] Version 2.4.0 and not 2.3.2, because visitors can notice it.

**Checked.** Types and lint, 52 unit tests, 106 browser tests in Chrome's engine and in Safari's, the build, and the relay packed as for a deploy without sending it. The new tests run the whole relay with the model's answer written in. Not tried: the real model. No readings were used.

## Round 10: what changed

| | Now |
|---|---|
| O1 | The history with its bin stays as long as there is something to clear: a message in the chat, or a view besides Home, also an undone one. It is hidden on a fresh page, after the bin and after "New chat". What Undo does is as before. |

## Round 10: what I chose

1. [proposal] The history also shows after a message that opened no view ("help", a reading that failed). Then it holds the bin, the line and Home.
2. A message that is still being read counts too. If you stop it with Escape on a fresh page, the history goes again.
3. One older test (`e2e/use.test.ts`, "an exact title needs no relay") expected the history to be hidden after "Gladiator" and Undo. It now expects the bin to be there.
4. The two screenshots are taken with film pictures off. At 1000 wide the chat hides by itself after "Gladiator", so I opened it again to press Undo.

**Checked.** Types and lint, 46 unit tests, 105 browser tests in Chrome's engine and in Safari's, the build. Screenshots at 1440 and 1000 wide. No model readings were used.

## Round 9: what changed

| | Now |
|---|---|
| N1 | The speech bubble is gone. Two arrows point inward while the chat is open, and outward while it is hidden. Place, size, tooltips and behaviour are as before. |
| N2 | A bin stands at the left end of the history, before Home, with a thin line after it. It does the same as "New chat", and "Bring the last chat back" returns everything. It stays in place when the views unfold or scroll. |

## Round 9: what I chose

1. The tooltip of the bin stands above the whole history, not only above the button. Otherwise it would cover the pictures of the views. In your picture it is below, the work order says above.
2. The history keeps its largest width, and the bin takes 57 of it. So one view fewer is shown in windows from 1,100 to 1,239 wide (4, before 5) and from 900 to 919 wide (2, before 3). All other widths show as many as before. To change it: `shown` in `src/ui/bar.ts`.
3. The bin has the same size and grey as ×, and the line is as faint as the other thin lines.

## Round 8: what changed

| | Now |
|---|---|
| M1 | TMDB's notice has the wording of the terms, on "What is this?" and in the README. The logo links to TMDB. |
| M2 | `data/tmdb-fetched.txt` holds the day of the last fetch, 25 December 2026. A test fails 5 months later. |
| M3 | Privacy page: GitHub's own responsibility, and the section on email. |
| M4 | 744 plots in my own words in `data/plots.json`. The relay adds up to five titles to a description as a hint. |
| M5 | A mood or a kind opens where few places are empty. |
| M6 | Below 1,100 the chat hides once a view has opened. It stays for a guess and while something is being typed. |
| M7 | Tab reaches every button and link in Safari's engine. The two tests that failed there pass now, and the order is right in both engines. |
| M8 | axe and the phone width are part of the browser tests now. axe found spoken names that differed from what is written, on marked films and in the trail. Both are fixed. |

## The numbers for the plots

Measured without the model: how often is the right film among the five hints?

| Prompts | Right film among the five | In first place |
|---|---|---|
| 40 ordinary ones, your three among them | **40 of 40** (aim: 32) | 40 |
| 40 hard ones | **24 of 40** | 20 |

- **The first number is too kind.** Another language model wrote those prompts. It remembers the same things about a film as I do, and most of the films are famous.
- **So I had a second set written:** lesser-known films, side scenes, other words, some details wrong. It is nearer to how people remember, but it was written by a model too. No person has tried this.
- Neither writer saw my sentences. I tuned the search with 80 other prompts and not with these.
- Where the film is missing among the hints, the model still knows what it knew before. How often it is right in the end is not measured yet, see step 3.
- **What a reading costs:** at most 84 Neurons instead of 82.5. This is calculated from the length of the text, not measured. 115 readings are at most 9,661 of 10,000 Neurons, so the limit and the number on "What is this?" stay.

## Round 8: what I chose

**M4**
1. The sentences are from my own knowledge. I had only titles, years and directors in front of me, no descriptions or keywords from TMDB. A script compared them with TMDB's descriptions afterwards. 14 shared six words or more in a row, so I wrote those anew. Some sentences will be wrong.
2. Hints need two shared words. One is enough only in a short prompt about "the one with …".
3. After "no, …" the words of the prompt before count half, and the film you just refused is left out.
4. A prompt with "films", "movies" or "ones" gets no hints, because it asks for several films.
5. "What is this?" does not mention the plots. It says that language models estimated the qualities and read what you type. Tell me if you want a sentence on them.

**M5**
6. A place counts when at least a quarter of it is in the window and neither the chat nor the trail covers it.
7. It opens on one of its own films if it can. Only when more than a quarter would be empty there does it open on a neighbouring film.
8. The model's answers could not be fetched today, so the test uses lists of films that I wrote for the moods and kinds in the test prompts.
9. For "a tired evening" the first view shows fewer of its own films in some windows than before, for the sake of fewer empty places. That is your two-thirds rule.

**M6**
10. The chat also hides when you go back to an earlier view from the trail or a message.
11. The panel was already 290 wide in these windows, so its width did not change.

**M8**
12. `axe-core` is a new tool for the tests. It is not part of the page.

## Still open

- **TMDB's terms:** until they answer, whether the language model is a problem is not settled.
- **Older film data stays in the git history,** also after a renewal. The list of titles in `data/film-list.txt` was drawn from TMDB too, and `npm run catalogue` does not renew it. Whether TMDB's 6 months cover these, I cannot say. You could add it to your question.
- **The TMDB line under "Countries outside the EU"** stays the least certain one on the privacy page.

## Checked, and not checked

- **Checked in round 11:** see there. The model itself was not asked.
- **Checked in round 9:** types and lint, 46 unit tests, the same 104 browser tests in Chrome's engine and in Safari's, the build. Screenshots at 1440 and 1000 wide, compared with the picture: the open chat, the hidden chat, the history with its tooltip. No model readings were used.
- **Checked in round 8, not again:** scrolling at 8.3 ms a frame on average, none over 20 ms.
- **Not checked:** the model with the clear hints, all 41 old test prompts, Firefox, VoiceOver, a real phone, the real Safari with its own settings, the published relay.
