# For your review, Felix: after round 6

2026-12-25. K1 to K8 of `e1a-probe1-workorder-round6.md` are built. Everything is committed on this Mac. Nothing is pushed or deployed. Everything here is [proposal] until you have read it. You can answer by number. The earlier lists are in the git history.

## By hand, in this order

1. **Look at it here first:** `npm run dev`, then open the address it prints. You will be asked about the film pictures once, also if you closed the old note. Try "Hide film pictures", "New chat" and "Bring the last chat back".
2. **Privacy page:** read the new texts. Best shown once to someone who knows data protection law, first of all the line on TMDB under "Countries outside the EU". Then say when the word "Draft" goes. A push publishes the page as it is.
3. **Relay, before the page:** `npx wrangler deploy -c worker/wrangler.jsonc`. K1 is in the relay, so without this step vague prompts still fail online.
4. **Page:** `git push`. A push to main publishes.
5. **GitHub, repo page, About, gear:** description "An exploratory proof of concept from the research project Native Interactions: films that you steer by dragging and by typing." Website: the address of the probe.
6. **Firefox and Safari:** open the page once in each and scroll.
7. **After 15 January 2027:** read Cloudflare's new privacy policy. The page names that date, so that sentence has to go then.

## What K1 was

Partly what the work order suspected. The film people mean by "stuck somewhere alone" or "the island" is often *Cast Away*, and that is not among the 744. The model named it all the same, noticed that it may not, and went on with comments and a second and third answer. The relay could not read two answers in one. In one of five tries the comments also ran into the limit of 600 tokens. "Try again" could not help, because the model does nearly the same each time.

The model can now write only one answer in one fixed form. There is no second request. Two runs of the five vague prompts, on the final version:

| Typed | Run 1 | Run 2 |
|---|---|---|
| that one where a guy is stuck somewhere alone | The Martian, or The Terminal | The Martian, or The Truman Show |
| no, the one with the island (after Inception) | Jurassic Park, or Lost in Translation | the same |
| the one with the dog, I cried at the end | Grave of the Fireflies, or Up | the same |
| some old black and white one on a train | The Lady Vanishes, or The 39 Steps | the same |
| it had that actor and they were in the desert, everything was orange | Mad Max: Fury Road, or No Country for Old Men | Mad Max: Fury Road, or Dune: Part Two |

All are guesses that wait for a yes, in 1 to 2 seconds. They can be read now. That does not make them right: "the island" does not find Shutter Island, and "the dog" leads to a film without one.

## What I chose in round 6

**K1**
1. The new sentence is yours, word for word. It also comes when only films that are not here came to the model's mind.
2. When the model says "nothing found" but names films, and no title is missing, the page shows them as a guess.
3. `npm run prompts vague` runs only the five vague ones.

**K4 and K5**
4. "New chat" also stands there when the conversation is small.
5. A click on the free part of the head row still makes the conversation small, as in J3.
6. "Bring the last chat back" stands on a line of its own under the examples. Beside them there is no room.
7. The chat comes back with its views, lines and trail, but without the Undo button on its last line. It cannot be brought back after a reload.

**K6**
8. The × is now also read out as "Close this view and go back". The name of the view and the pictures in the trail still have the browser's own tooltip, because you named three buttons.

**K7 and K8**
9. The note on YouTube stands right under "Play trailer", because beside it there is no room next to a long title.
10. The date on the privacy page stays: it is today's. "Draft" stays until you say so.
11. A choice made on the privacy page holds at once in a probe that is open in another tab.
12. The old mark "note was read" is deleted when a visitor chooses, so that the privacy page names everything that is stored.

**How I worked**
13. Built directly, not through the implementer or the checker. I ran the checks myself.

## Still open from before

- O2, TMDB's terms and the licence line. O5, the first paragraph of "What is this?" and the preview text: yours to word.
- Whether you need an agreement with GitHub, and whether mails by the Feedback link belong on the privacy page.

## Known weak points

- **Two plots the model misses:** "the movie where they plan to rob three casinos at once" and "poor family slowly moves into a rich family's house". It also misses them without the fixed form. It often says "nothing found" although the film is here.
- **In Safari the Tab key skips buttons** unless the visitor turned that on. Option+Tab reaches them. Two browser tests fail there for this reason.
- **A single late frame can still happen,** though none did in this round's measurement.
- **A mood can still open near the edge,** because its films lie where their comedy and action put them.
- **Small windows:** at 900 wide the panel covers a good part of the films.
