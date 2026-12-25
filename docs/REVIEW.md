# For your review, Felix: after round 8

2026-12-25. M1 to M8 of `e1a-probe1-workorder-round8.md` are built. Everything is committed on this Mac. Nothing is pushed or deployed. Everything here is [proposal] until you have read it. You can answer by number. The earlier lists are in the git history.

## By hand, in this order

1. **Ask TMDB.** Post the question from the work order in the [TMDB forum](https://www.themoviedb.org/talk/category/5047958519c29526b50017d6). One sentence is missing there since this round. After "from its own knowledge" add: "It also wrote one or two sentences about each film's plot, again from its own knowledge and not from your descriptions."
2. **Look at it here:** `npm run dev`. Try "a tired evening", then make the window narrower than 1,100 and try it again. Read the new email section on the privacy page. If you publish on a later day, change "Last updated" there, or tell me to.
3. **Test the model, after 01:00 in Germany.** The readings of today are used up, so the model has not been tried with the new hints yet. In one terminal: `npm run relay`, if it is not running already. In another: `npm run prompts sample`. That is 15 plots and 10 of the old prompts, 25 of the day's 115 readings. All 41 old prompts: `npm run prompts`. All 80 plots: `npm run prompts plots`. Those two together are more than one day allows. If fewer old prompts work than before (39 of 41 in round 6), tell me before you deploy.
4. **Relay, before the page:** `npx wrangler deploy -c worker/wrangler.jsonc`. It brings the hints for plots and the fix for vague prompts from round 6.
5. **Page:** `git push`. A push to main publishes.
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

## What changed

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

## What I chose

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

- **Checked:** types and lint, 46 unit tests, 99 browser tests in Chrome's engine and the same 99 in Safari's, the build. Scrolling: 8.3 ms a frame on average, none over 20 ms, as before. The phone view, "What is this?" and the privacy page at 390 by 844: nothing cut off, nothing scrolls sideways.
- **Not checked:** the model with the new hints, the 41 test prompts, Firefox, VoiceOver, a real phone, the real Safari with its own settings, the published relay.
