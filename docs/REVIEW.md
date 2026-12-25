# For your review, Felix: after round 7

2026-12-25. L1 to L10 of `e1a-probe1-workorder-round7.md` are built. Everything is committed on this Mac. Nothing is pushed or deployed. Everything here is [proposal] until you have read it. You can answer by number. The earlier lists are in the git history.

## By hand, in this order

1. **Look at it here first:** `npm run dev`, then open the address it prints, once each in Chrome, Safari and Firefox. Try the switch, "New chat", the speech bubble, "darker" at Home, and the privacy page and back. Plots and moods are read here again after midnight UTC (01:00 in Germany): the local relay has used its 115 readings of today, about 20 of them for my tests.
2. **Read two texts:** "What you can expect" on "What is this?", and the changed lines on the privacy page. If you push on a later day, change "Last updated" in `privacy/index.html`, or tell me to.
3. **Relay, before the page:** `npx wrangler deploy -c worker/wrangler.jsonc`. Nothing in the relay changed in this round, but the fix for vague prompts from round 6 is not online yet.
4. **Page:** `git push`. A push to main publishes.
5. **On the live page:** type "batman" and then "no, the newer one". It should lead to The Batman (2022).
6. **GitHub, repo page, About, gear:** description "An exploratory proof of concept from the research project Native Interactions: films that you steer by dragging and by typing." Website: `https://native-interactions.github.io/probe1-steering/`
7. **After 15 January 2027:** read Cloudflare's new privacy policy. The privacy page names that date, so that sentence has to go then.

## What changed

| | Now |
|---|---|
| L1 | Undo on the left and "New chat" on the right, under the latest message. The row under the head is gone. |
| L2 | A speech bubble at the right end of the head row hides and shows the chat. |
| L3 | "Film pictures" is a switch. Off acts at once. On asks first, every time. A new test uses everything else on the page and checks that the pictures stay on. |
| L4 | Privacy page: "Last updated: 25 December 2026.", and your two new wordings. |
| L5 | "I don't know '…'" comes only for a title or a name. A description gets "I couldn't work out which film you mean. Tell me one more thing about it." |
| L6 | "Back to the films" above the heading and at the end, on the privacy page and on "What is this?". The probe's links to the privacy page stay in the tab. |
| L7 | The dashed label opens "What is this?", which has the section "What you can expect". A test keeps 744 and 115 equal to the data and the relay. |
| L8 | "Drag to move" is gone. |
| L9 | Home opens in the middle, whichever way leads there. |
| L10 | Nothing is marked at Home. Baby Driver, asked for, is a view of its own. |

The line "After that, titles and names still work" is true. A test uses up the day and then asks for a title and a name.

## What I chose

**L1 to L3**
1. When the chat is hidden, the field says "Say more, or something new…", as in your picture. Before, it was only "Say more…".
2. A click on the free part of the head row still hides the chat.

**L5**
3. The page decides, not the relay. It looks at what the model calls the missing thing: a title comes in capitals, a description in lower case. It also checks whether that title was typed at all.
4. When the model names similar films for a description, they stand below as suggestions. For the three casinos that is Ocean's Eleven.
5. Four or more words that the model can make nothing of count as a description too. A missing title of three or more words, typed in small letters and repeated like that by the model, gets the sentence for descriptions.

**L6**
6. The chat comes back open if it was open. After a reload it is small, as before.
7. If you choose about the pictures on the privacy page before answering the first note, the note does not come again.

**L9**
8. A reload at Home after the first exchange keeps the position, as your text says "with no conversation yet". "Bring the last chat back" also keeps it.

**L10**
9. The line in the conversation for "darker" at Home is "Films like those at Home, but darker." The work order gave no text for it.
10. "Darker" at Home is still worked out from Baby Driver, also after dragging away from it, as before. Only the marks are gone.
11. The view "Darker" has no "Back to" pointer, because nothing in it is marked. Its name at the top leads to the middle.
12. The × on "Darker" leads back to Home and adds no new view.
13. At Home no actor from Baby Driver is suggested any more.
14. The model still gets "Baby Driver" as what the view is built around at Home. That is what its test prompts were tried with, and today's readings had run out.

**How I worked**
15. Built directly, not through the implementer or the checker. I ran the checks myself.

## Still open from before

- O2, TMDB's terms and the licence line. O5, the first paragraph of "What is this?" and the preview text: yours to word.
- "What is this?" says "Every view is built around one film, a person, a kind of film or a mood." At Home nothing shows that now. You may want to add half a sentence.
- The TMDB line under "Countries outside the EU" is the least certain one on the privacy page.
- Whether you need an agreement with GitHub, and whether mails by the Feedback link belong on the privacy page.

## Checked, and not checked

- **Checked:** types and lint, 39 unit tests, 90 browser tests in Chrome's engine, 88 of 90 in Safari's, the build. The chat and the switch match your picture. No keys and no film pictures are in the repo.
- **Not checked:** Firefox, a phone, a screen reader, the published relay, the 41 test prompts, the scrolling speed.

## Known weak points

- **Two plots the model misses:** "the movie where they plan to rob three casinos at once" and, often, "poor family slowly moves into a rich family's house". The first one now gets a fitting answer, but not the film.
- **In Safari the Tab key skips buttons** unless the visitor turned that on. Option+Tab reaches them. Two browser tests fail there for this reason.
- **A mood can still open near the edge,** because its films lie where their comedy and action put them.
- **Small windows:** at 900 wide the panel covers a good part of the films.
