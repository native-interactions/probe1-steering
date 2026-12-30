# Experiment 1a: design log

One entry per iteration: what changed, why, what broke. Written as it happens, not afterwards.

## v0.1, 2026-12-08 (Claude [O], before real data)

**Built:** one page (`e1a-page/index.html`), two modes.
- *Steer:* a map whose two axes are two qualities chosen from a short list (default light ↔ dark, slow ↔ fast-paced). The anchor film is a red ring at its own scores. The focal point (the "light") is dragged or moved with arrow keys. The page builds a target profile: the anchor's full profile, with the two axis qualities replaced by the focal point's position. It shows the 60 nearest films at their real positions, with the 7 nearest lit and named, and lists them with their three strongest qualities. Clicking a film re-centres on it. A "half remember" box asks Claude for three guesses, centres on the first, and shows the others as one-click corrections.
- *Ask:* chat. Claude turns the conversation into weights on the same qualities, plus up to three "like" films; the page scores the same catalogue and lists six. "Try again" asks for a different reading.
- *Meter* under each mode: moves, re-centres, axis changes, descriptions / requests, retries, elapsed time. "I'd watch this" ends a run with a one-line summary.

**Design decisions and why**
- *Films sit at their real scores,* not in a layout optimised to look tidy. That makes the map legible (P4): what you see is where the film is on the two qualities. The cost is clustering and overlap; only the nearest seven are labelled.
- *Only the two axis qualities follow the light; all others stay the anchor's.* So "like this, but darker" keeps everything else about the film. This is the anchor-relative steering that separates the probe from a plain scatter plot.
- *A fair chat,* drawing on the same data and the same scoring, so the comparison is between two ways of expressing intent, not two catalogues.
- *The guess is shown,* with the alternatives one click away: C2's "see the guess and correct it" applied to the probe's own text box.
- *The meter counts events, not effort.* A move and a rephrase are not the same amount of work. The meter makes the translating visible; it does not weigh it. Said on the page as a question, not a score.

**Known weaknesses before first use**
- Dragging counts as one move per drag, however long. Steering may look cheaper than it is.
- Ask mode's six results depend on Claude's weights; when weights are off, the chat looks worse than a good chat would be.
- No posters: films are harder to recognise than on a real service.
- The default anchor film is a placeholder until the data is in.

**Waiting for:** the Tag Genome download (Felix), then the data script, quality vocabulary, first run.

## Plan review, 2026-12-08 evening (Claude [F], no code changed)

**Changed:** the target is now a website on GitHub Pages, built in Claude Code (`e1a-site-plan.md`). Page v0.1 becomes the reference for a port, not the thing that ships.

**Why:** Felix wants the case as a hostable portfolio site.

**What the review found in v0.1's design:** it leaned on the claude.ai artifact runtime for both Claude features, so neither works on a static host; the data step needed hands; nothing was tested; there was no path for people who can't or won't drag on a map; fonts came from Google at runtime.

**Decisions proposed:** scoring as tested pure functions; a slider-and-list path equal to the map; Claude behind one small module with live, recorded and off modes; a proxy that only knows two questions; the data built by an Action from the official source; the director shown as a recognition aid in place of posters.

**Honesty note for the case:** without a live chat the comparison is a strawman, so recorded-only is a private milestone and not a launch state.

## Reframing as a demo, 2026-12-08 night (Claude [F], no code changed)

**Changed:** Felix: this is a demo that makes the idea experienceable, resting on a hypothesis; research comes later. Plan v0.4 follows one rule: what the visitor touches is real, what supports it is simple, nothing is presented as more than it is.

**Decisions proposed:** steering stays fully real on the Tag Genome data. The live chat, its server and the fuzzy text box are dropped for v1. Ask becomes three real conversations in the ordinary Claude app, recorded by Felix, replayed unedited. A guided opening leads into free play. The meter becomes two plain counters with a caption.

**Correction of the earlier honesty note.** The evening entry said recorded-only would be a strawman and not a launch state. That held for a page that claims a comparison. This page no longer does. A real conversation with a strong chat model is a fairer picture of chat than a live call to a weak free model. What must hold instead: the conversations are unedited, model and date are named, and one of the three is a wish where words work well.

**Known weaknesses going in:** Felix records the conversations himself and knows the hypothesis, so they are an illustration and the page says who recorded them. Three wishes are a choice, not a sample. The visitor cannot yet type a wish of their own.


## Plan update, 2026-12-22 (Claude [O], no code changed)

**Changed:** plan v0.5. No build decision changed. N1 is out since 2026-12-20, so the demo no longer launches with it. The programme now has its own site at the organisation's root address, and the demo sits beside it at `/probe-1/`. Four files on the Mac were still at v0.3 and were replaced.

**Still true:** nothing has been built or run with real data. Page v0.1 remains the only code.

## Concept turn, 2026-12-23

Felix pitched his own concept by voice and showed his designs: a dark canvas of film tiles to pan, two fixed axes, a prompt whose reading is shown first. The chart with dots, the recorded chat and the counter are gone. Concept spec v0.1, three rounds on a design canvas (the third built from sizes measured on his Home frame), plan v0.6. What broke on the way: two design rounds that reinterpreted his frames and did not match them.

## Build of v1, 2026-12-24 (Claude [O] lead, [S] builds, [H] checks)

**Phase 1, the canvas.** Tile sizes and places were measured on the Home frame and turned into a curve, so that tiles grow and shrink while the map moves. Every tile sits within 9 px of the drawing at 1280 px, and tiles stay at least 14 px apart at any point of a pan. What broke: the first curve matched the frame at rest, but tiles touched halfway through a pan. The curve was then fitted for both.

**Phase 2, the catalogue.** 317 films, nine scores each from one model run, data and pictures from TMDB. What broke: a search by title and year found wrong films ("300", "The Raid", "Birdman"). The script now accepts a year of difference, checks the director and says when something looks wrong.

**Phase 3, maps, card, rewind.** The first rule, the 60 closest films sorted into rows, gave either holes or untrue directions. The rule now fills places from the middle outward with the closest film that is truthful there. What broke: a person's own films ended far outside, so "only Heath Ledger movies" showed none of them at first sight. They now come first, beside the middle.

**Phase 4, the prompt.** The relay runs on a free open model at Cloudflare. First run: 22 of 30 test prompts, 10 to 30 seconds each, because the model thought at length and ran out of room. With thinking off and clearer instructions: 29 of 30, mostly 1 to 3 seconds. The instructions were improved with the same 30 prompts, so the number flatters the model.

**Phase 5, About.** Draft with credits, data, pictures and what leaves the browser. The Sherlock line and the imprint are Felix's. The deploy refuses to run while the imprint is missing.

**What the build already says about the idea [Claude's observation, not a finding]:** direction can be kept truthful, but only by letting some close films go. Anchors at the end of a scale make lopsided maps. Whether that helps a visitor or confuses them is open.

**Critique, 2026-12-24 (Fable, on Felix's word).** It used the probe like a visitor and compared every sentence with the code. Nothing moved before Go on any of 15 paths, and the direction rule held on 677 maps. What broke: the first preset failed on the live model, because the tested prompt was a longer one and the page test used a stand-in answer. The presets are now part of the prompt test. The second button acted without saying where it led, three sentences announced moves that did not happen, and a move on the same map could not be undone. All eight faults are fixed. The open points are in the review list.

Choices and doubts: `docs/REVIEW.md`.

## Feedback round 1, 2026-12-24 (Claude [O] lead, [S] builds, [H] checks)

Felix tried v1: "this feels amazing". His notes, picks and the work order are in `e1a-probe1-feedback-round1.md` in the research folder. Built: F1 to F8.

**F1, the relay's address.** Changed in the deploy build and checked with a real prompt. What broke: a relay that was already running on the Mac kept answering "model not available" after the rename. Started again, it works.

**F2, small changes.** The shared title bar, About in it, "×" in the panel, "Strongest qualities", TMDB's names, the essay link, runner-ups always shown, the share link out. TMDB's names differ for seven films, not four. The search still finds the short names.

**F3, placement without gaps.** The closest 60 films are all placed, in rows ordered by action, by comedy inside a row. This replaces the strict rule. What broke: a person's films no longer lie beside the middle. For 100 of the 333 people with two or more films, none was in the first view, "only Heath Ledger movies" among them. The view now opens at the nearest of their films, and the reading says so before Go. A nudge like "funnier" could also have ended in the empty, because rows differ in length. It now ends on a film, tested for every map.

**F4, the edge.** Empty tiles that fade, one dashed tile that says where the map ends. What broke: "Nothing around X is funnier than Y" was untrue where another row holds a funnier film. There the sentence now starts with "With this much action". A test checks the sentence on every film's map.

**F5, building a map.** Shared films travel, the rest comes ring by ring. What broke: films whose picture had not loaded travelled as grey boxes. They now appear with their ring. Three maps started within 350 ms leave nothing behind.

**F6, the card** grows out of its tile and goes back into it. **F7, the examples** open with the empty field. **F8, the trail** replaces "One step back". Going back drops no map any more, so the breadcrumb and the trail say different things: the breadcrumb is the way here, the trail is the whole visit.

**One slip on the way:** a commit of F2 went in with a failing test and an incomplete file. The next commits repaired both.

Not done: F9, the larger catalogue. It waits for Fable.

**F9, the larger catalogue (Fable).** 750 films drawn from TMDB, six struck that a run did not know, 744 left. Two separate scoring runs and a third for 91 films, the middle value stored. Maps of 90. What broke: two tests about every person's map became too slow with four times as many people and are now one; five e2e tests leaned on "faster" for Baby Driver, which now scores 99 on fast, so they use "more tense". A reading costs 82.5 Neurons instead of 40.7, the daily limit is 115. Not done: the relay is not deployed again, that is Felix's step.

**Deploy on push.** Felix asked for it: every push to main now publishes the page. The run can still be started by hand. The imprint check stays, so nothing is published while the About page says IMPRINT MISSING. Since a push now publishes, a push stays Felix's word.

**The imprint is in.** Felix gave the text. The removal note for pictures links to it.

**The in-depth review (Fable, on Felix's word).** Read all of the code, measured all 744 maps, used the live page in Chrome's and Safari's engines, sent 15 fresh prompts to the real model. Five faults fixed, each with a test. One: a full name inside a longer prompt was read as certain and the model was never asked, so a plot with an actor's name in it became that actor's films; now the name is certain only with nothing but asking words around it. Two: six pairs of films share a title; the reading now names the year and offers the other film. Three: the relay cut the year off the model's answer and took the first film of that name; it now uses the year. Four: Safari before 17.4 lacks `checkVisibility` and `AbortSignal.any`, so wheel, arrow keys and the model did not work there; both are no longer needed. Five: a nudge near the end of a scale promised a new map and brought back the same 90 films; it now counts as spent. Also: "M" is found by its title. What broke on the way: nothing in the old tests. One browser test fails in Safari's engine only because Safari's Tab key skips buttons by default. Not done: Firefox, whose test build does not start on this Mac. Not live: the page fixes need a push, the relay fix a deploy, both Felix's word. What is left for Felix is R6 to R14 in `docs/REVIEW.md`.

**The review's fixes are live.** On Felix's word: relay deployed, commit pushed, CI and the deploy green. Tried on the live page in Chrome's and Safari's engines: the year is named for "Batman" and "Beauty and the Beast", "the animated Beauty and the Beast" is the 1991 film, "Batman with Michael Keaton" the 1989 one, "M" is found, the wheel pans. One live prompt came back once with "the model is not available" and fell back to the name found in it; asked again three times it was read as "The Terminal". The free model fails now and then, as noted before.

## Round 2, 2026-12-25 (Claude [O] builds, [H] checks)

Work order: `e1a-probe1-workorder-round2.md`, W1 to W11, in one sweep. Local commits only.

**What changed.** Genres and keywords from TMDB now count in the likeness. What is sure acts at once with Undo, and only a guess waits. The reading block became a conversation panel. The relay gets the last reading, so that a correction can be understood. The outlines at the end speak only in the middle. The anchor has a ring and a pointer back. The trail folds. The card starts with the picture. "What is this?" opens as a layer from the same text as its page. Small screens get a drawn still. Title bar, first note, favicon and README are new.

**What broke on the way.** Genres made "darker" weak, so an asked direction counts double. One free place alone crashed the limits of the canvas. The name tile of a person lost its name under the pointer, because it took the hover rule of film tiles. The end tile above and below named the nearest film, which was often not the one with the most action, so the sentence was false; it now names the right one, and a test holds that for all views. A unit test failed once under load (likely the 5 second limit); the limit is now 20 seconds, and three runs at the same time pass.

**Checked.** Types and lint, 35 unit tests, 52 browser tests in Chrome's engine, 51 of 52 in Safari's (its Tab rule). Firefox does not start here. The checker found no keys, no film pictures, no dead credits. The day's free Neurons ran out before the last case could be tried on the real model.

## Round 3, 2026-12-25 (Claude [O] builds and checks)

Work order: `e1a-probe1-workorder-round3.md`, V1 to V6, in one sweep. Local commits only.

**What changed.** Every quality on a card builds a view around its film. That film has a green ring and a tag at all times, and a button with its picture leads back to it. The panel has one width, a button to make it small, and lines that lead back to their views. The direction in use lights up. Free places are easier to see, and the ends say only what is true. Keywords weigh 300. The first note is a dialog that waits. Privacy has its own page, as a draft with 12 gaps.

**What broke on the way.** The end tile could stay silent on a new view until the next movement, because the last drawing could fall just before the view was ready. That fault was older and is fixed. "A tired evening, darker" opened away from its marked films, so the rule for the first view now sits where every view opens. After a click on a line of the conversation the arrow keys did nothing, in Safari also after the first fix, because Safari does not focus a clicked button. The way back covered "Drag to move". Links in the "What is this?" layer would have pointed to the wrong address.

**Checked.** Types and lint, 36 unit tests, 64 browser tests in Chrome's engine, 63 of 64 in Safari's (its Tab rule). Not tried: the real model, Firefox, a phone, a screen reader.

## Round 4, 2026-12-25 (Claude [O] builds and checks)

Work order: `e1a-probe1-feedback-round4.md`, H1 to H4. Local commits only.

**What changed.** A kind or a mood opens on one of its films, where the most of them are clear of the chat and the trail. Only the line of the view that is shown is white. A direction asked again takes the place of the step before, in the trail and in the conversation, and Undo goes back one step. The way back to a mood names it in quotes. Keywords weigh 200 again, because 300 gained little. Five gaps in the privacy page are filled from Felix's table, for P11 only GitHub and Cloudflare. R13 is settled.

**What broke on the way.** Nothing in the old tests. Where a mood opens now depends on the size of the trail, so the trail has to grow before the place is chosen.

**Checked.** Types and lint, 36 unit tests, 68 browser tests in Chrome's engine, 67 of 68 in Safari's (its Tab rule). "A tired evening" at 1440, 1280 and 1100 wide: a marked film in the middle and three marked films clear. Not tried: the real model, Firefox, a phone, a screen reader.

## Round 5, 2026-12-25 (Claude [O] builds and checks)

Work order: `e1a-probe1-workorder-round5.md`, J1 to J6. Local commits only.

**J1, smooth scrolling again.** Only tiles in the window, and those within about one tile of it, are in the page. Their pictures load when they are put in. Wheel and drag only note the position, and the view is drawn once per frame. Sizes are measured when they change, not while drawing.

That alone brought the average down, but single frames of 25 ms stayed. A recording of what the browser does showed a second cause, which the review had not named: four rules in the style sheet used `:has()`, one of them on the whole page, so every tile that came or went made the browser style all text on the page again. `inherit` for the corners did the same inside each tile that moved. Both are written differently now and look the same. The longest piece of work in a recording of four scrolls went from 35 ms to 4 ms.

Measured with `node scripts/measure_scroll.ts` on the built page, in a real window of Chromium on Felix's Mac, 1512 by 797 with 2x pixels, 150 frames each. The screen draws every 8.3 ms. "Later" is after the pictures are there: two or three scrolls and two drags.

| View, conversation | Before: average, longest, frames over 20 ms | After: average, longest, frames over 20 ms |
|---|---|---|
| Home, closed, first scroll | 13.8 ms, 183 ms, 6 | 8.4 ms, 16.7 ms, 0 |
| Home, closed, later | 8.4 to 11.0 ms, 67 ms, 11 of 750 | 8.3 to 8.4 ms, 16.7 ms, 0 of 600 |
| Home, open, first scroll | 10.4 ms, 100 ms, 1 | 8.4 ms, 16.8 ms, 0 |
| Home, open, later | 8.9 to 12.3 ms, 232 ms, 14 of 750 | 8.3 ms, 9.4 ms, 0 of 600 |
| Bill Murray, closed, first scroll | 12.9 ms, 183 ms, 5 | 8.3 ms, 9.3 ms, 0 |
| Bill Murray, closed, later | 9.3 to 11.6 ms, 33 ms, 15 of 750 | 8.3 ms, 9.4 ms, 0 of 600 |
| Bill Murray, open, first scroll | 11.2 ms, 24 ms, 1 | 8.3 ms, 9.4 ms, 0 |
| Bill Murray, open, later | 9.4 to 11.4 ms, 50 ms, 27 of 750 | 8.3 ms, 9.4 ms, 0 of 600 |

Tiles in the page: 258 to 265 before, 49 to 52 after. Empty tiles met on the first scroll: 12 to 18 before, 0 after. The numbers before are better than those of the review (81 ms on the first scroll), which was measured in Felix's own Chrome. The fault is the same, the scale differs.

**For the keyboard.** Tab now reaches only the films in or near the window. The arrow keys still reach all of them. A tile with the focus stays in the page, however far the view moves.

**A trap when measuring.** Below 20% battery Chrome holds every page at 30 pictures a second, whatever the page does. One run showed 33.3 ms for that reason, also with nothing moving. The script turns this off in its own browser only.

**J2, an earlier message brings its film back.** The message and the answer both lead back, with the film in the middle. A person opens on the name, a kind or a mood where it first opened. Back and Forward still return to where a view was left.

**J3, a larger button.** 40 px with a press area of 44, the × 32 px. The free part of the head row makes the conversation small too.

**J4, suggestions on one line.** What broke: at 1512 the three at Home missed the line by 3 px, so "Surprise me" lost its words on the first view. The gaps are 1 to 2 px smaller now and it fits. The plot example is gone, and its stored reading with it.

**J5, labels that grow.** The light green is gone. The label grows by `scale`, so the text layout stays as it is. The button that leads back keeps clear of the largest size, so it does not move when a label grows.

**J6, one white line.** After Undo the old line turns grey.

**Measured again at the end,** same script, all four cases: 8.3 ms on average in 27 of 28 runs, the longest frame there 9.4 ms, none over 20. In the 28th, a drag in the "Bill Murray" view, one single frame took 225 ms. J2 to J6 made nothing slower: the other runs are as fast as after J1 or faster.

That one frame was followed up. The case repeated four times: 27 of 28 runs clean, one frame of 50 ms. Twenty scrolls against twenty rounds with nothing moving: two frames over 20 ms while scrolling (25 and 126 ms), none at rest. In a recording of 65 scrolls, the two slow moments were tasks of 16 to 20 ms on the clock with 4 to 12 ms of computing in them, so the page was waiting for a busy Mac. None of the frames over 100 ms fell into a recording, so their cause is not known. About one frame in a few thousand is still late.

**Checked.** Types and lint, 36 unit tests, 75 browser tests in Chrome's engine, 74 of 75 in Safari's (its Tab rule), the build. Not tried: the real model, Firefox, a phone, a screen reader, scrolling speed in Safari.

## Round 6, 2026-12-25 (Claude [O] builds and checks)

Work order: `e1a-probe1-workorder-round6.md`, K1 to K8, and `e1a-probe1-privacy-gaps.md`. Local commits only.

**K1, vague prompts can be read.** The cause was found in the model's raw answers, with the two prompts from the review. It named a film that is not here (Cast Away), corrected itself in prose and wrote a second and third JSON object, so nothing could be read. One of five answers also ran into the 600 tokens. The request now carries a JSON schema, so the model can write one answer and nothing else. No second request was needed. A model that was reached but gave nothing usable is a failure of its own now, with its own sentence. Five vague prompts, five runs: 25 of 25 readable. All 41 test prompts, one run: 39 as expected. The two misses are plots that the model also misses without the schema.

**K2 to K6.** Opening the conversation starts the count of dragging anew. The trail and the messages share one way back. "Hide chat", "Show chat" and "New chat" are words in a row under the head. "New chat" also goes back to the browser's first step of the visit, so Back does not lead into a view that is gone. If the browser's Forward still finds an old step, the page returns to the first one. Three buttons have tooltips of our own.

**K7, K8.** Every gap on the privacy page has its text. Film pictures load only after a yes. All addresses of pictures are made in one function in `src/ui/pictures.ts`, which gives none without that yes. A test scrolls, opens views, uses the trail and opens a card, and counts the requests to TMDB: none before the choice, after "Continue without pictures", and after hiding.

**What broke on the way.** A second relay beside one that was already running locked the local database. The switch at the lower right would have pushed the label on the left aside in a low window, so only what covers the left half counts for it now.

**Measured again,** same script: 8.3 to 8.4 ms on average in all 28 runs, the longest frame 16.7 ms, none over 20 ms, 49 to 51 tiles in the page.

**Checked.** Types and lint, 37 unit tests, 80 browser tests in Chrome's engine, 78 of 80 in Safari's (its Tab rule), the build. Compared with the four pictures of round 8 at 1512 by 740. Not tried: Firefox, a phone, a screen reader, the deployed relay.

## Round 7, 2026-12-25 (Claude [O] builds and checks)

Work order: `e1a-probe1-workorder-round7.md`, L1 to L10. Local commits only.

**L1 to L3, chat and switch.** "New chat" stands beside Undo under the latest message. A speech bubble in the head row hides and shows the chat. "Film pictures" is a real switch with one fixed label. Compared with the picture of round 9 at 1512 by 740: the sizes are the same. One difference was found and removed: with the chat hidden the field said only "Say more…".

**L4 to L7, texts and pages.** The privacy page says "Last updated". A description is no longer called a missing title. Tried on the relay: for a missing film the model gives a title in capitals, for a description some of its words in lower case ("rob three casinos"). The page tells them apart by that, and by whether the title was typed at all. "Back to the films" stands on both text pages, and the dashed label opens "What is this?".

**L8 to L10, Home.** "Drag to move" is gone. Home opens in the middle. Home has a mark of its own (`home` in the spec of a view), so Baby Driver is not marked there, and asked for it gets a real view.

**What broke on the way.** A browser can hold the probe as it was while the privacy page is open. A choice made there would then have been missed on the way back, so it is read again. Where the browser loads the probe anew instead, the chat came back hidden. It now comes back as it was. "About" uses no `:has()`, because its style sheet is also loaded in the probe. Taking "darker" away at Home would have added a second Home to the trail. It leads back to the first one.

**The day's readings ran out on the local relay** during this round, partly through about 20 test prompts of the build. So the model still gets "Baby Driver" as the middle at Home, as it did in the 41 test prompts. "Nothing yet" could not be tried enough.

**Checked.** Types and lint, 39 unit tests, 90 browser tests in Chrome's engine, 88 of 90 in Safari's (its Tab rule), the build. Not tried: Firefox, a phone, a screen reader, the deployed relay, the 41 test prompts, the scrolling speed. Nothing was added to what is drawn while scrolling.

## Round 8, 2026-12-25 (Claude [O] builds and checks)

Work order: `e1a-probe1-workorder-round8.md`, M1 to M8. Local commits only.

**M1 to M3, TMDB and privacy.** TMDB's notice in the wording of the terms. The day of the last fetch is kept in `data/tmdb-fetched.txt`, and a test asks for a renewal after 5 months. The privacy page says what GitHub decides itself, and has a section on email.

**M4, plots.** 744 sentences written by Claude from its own knowledge, in `data/plots.json`. The relay finds shared words and gives the model up to five titles. Two other agents wrote the test prompts without seeing the sentences. The first 40 were found in all 40 cases, which was too good to say much: a model remembers what a model writes. So a harder set followed, and there it is 24 of 40. Changing the search moved that by two at most. What is missing there is not in the sentences. Not measured with the model: the day's readings were used up. A script found 14 sentences with six or more words in a row like in TMDB's descriptions, by chance or from memory. They were written anew.

**M5 and M6, where a view opens.** What broke: the first version counted three rows, but a tall window shows five, so an empty row at the top went unseen. The second version chose the place while the chat still covered the left side. Then the chat hid, and the empty places behind it came out. Now the chat makes room first, and the places are counted as the window shows them.

**M7, Safari's Tab key.** `tabindex="0"` on every button and link. All tests pass in both engines, for the first time.

**M8.** axe found one serious kind of fault: names that are read out differed from what is written, on marked films and in the trail. The mark of a film is read out now. The phone view and the two text pages fit at 390 wide.

**Measured again,** same script: 8.3 to 8.4 ms on average in all 28 runs, the longest frame 16.1 ms, none over 20 ms, 49 or 50 tiles in the page.

**Checked.** Types and lint, 46 unit tests, 99 browser tests in Chrome's engine and in Safari's, the build. Not tried: the model with the hints, the 41 test prompts, Firefox, VoiceOver, a real phone, the deployed relay.

## Round 9, 2026-12-25 (Claude [O] builds and checks)

Work order: `e1a-probe1-workorder-round9.md`, N1 and N2. Local commits only.

**N1, the chat button.** Arrows inward while the chat is open, outward while it is hidden, in place of the speech bubble. The button now shows what a click does.

**N2, the bin.** It stands before Home, outside the list of views, so it does not scroll with them. It calls the same code as "New chat". Its tooltip stands above the whole history, because right above the button it would cover the pictures. The bin takes 57 of the history's width, so some smaller windows show one view fewer.

**What broke on the way.** Nothing in the page.

**Checked.** Types and lint, 46 unit tests, the same 104 browser tests in Chrome's engine and in Safari's, the build. Compared with the picture of round 10 at 1440 and 1000 wide. Not tried: the model, Firefox, VoiceOver, a real phone, the deployed relay, the scrolling speed.

## Round 10, 2026-12-25 (Claude [O] builds and checks)

Work order: `e1a-probe1-workorder-round10.md`, O1. Local commit only.

**Why.** Felix: "the clear history is not always shown". The history was hidden with fewer than two views, so after Undo the bin went with it although the chat still had its message. It now stays while there is a message or a view besides Home, also an undone one.

**What broke on the way.** One older test expected the history to be hidden after Undo. Changed.

**Checked.** Types and lint, 46 unit tests, 105 browser tests in Chrome's engine and in Safari's, the build, screenshots at 1440 and 1000 wide. No model readings.

## Version line, 2026-12-25 (Claude)

**What.** "Version 2.3.1, 25 December 2026." above the Imprint link in "What is this?". The same number is in package.json and package-lock.json. CLAUDE.md says when to raise it. A browser test compares the page and the layer with package.json.

**Why.** Felix asked for it. The date is changed by hand on the day of publishing.

## Round 11, 2026-12-26 (Claude [O] builds and checks)

Work order: `e1a-probe1-workorder-round11.md`, P1. Local commit only.

**Why.** In Felix's model test the plot search had the right film in three of seven misses, and the model did not use it.

**P1, the clear hint.** A hint is clear when it is the only one, or has 1.5 times the score of the next. When the model finds nothing, the clear hint becomes the guess. When the model guesses other films, it becomes the second one. This happens in the relay after the answer was read, so it costs no reading and the instructions stay as they are. Sure readings, people, kinds, moods, directions and missing titles are not touched.

**What broke on the way.** Nothing. The place mattered: only `toReading` still knows whether the model said "none", so the hint goes in there and not after it.

**Checked.** Types and lint, 52 unit tests, 106 browser tests in Chrome's engine and in Safari's, the build, and the relay packed as for a deploy without sending it. The new tests run the whole relay with the model's answer written in. Not tried: the real model. No readings were used.

## Title bar in two colours and a share picture, 2026-12-26 (Claude)

**Why.** The Native Interactions site gets a new look in ink #12201B and mint #F0F5EF. The bar is the same window as on the site, so it follows. Felix's one exception to the rule that the probe takes nothing from the site's look.

**What.** The bar and `mark.svg` use the two colours. Stripes are 2px ink and 4px mint. A pointer over a link underlines its label instead of filling the chip grey. On /about/ "What is this?" is inverted. The three pages name `share-1200x630.png`. Version 2.5.0. Nothing below the bar changed.

**What broke on the way.** Only the new test: the stripes are two background layers, so the computed value ends in ", none". Link labels needed a `span`, or the arrow after "The Lab" would be underlined too.

**Checked.** Types and lint, 52 unit tests, 107 browser tests in Chrome's engine and in Safari's, the build. Screenshots at 1440 and 390 of the probe and /about/, and with the pointer on the links. No model readings.

## Round 12, 2026-12-27 (Claude [O] builds and checks)

Work order: round 12, copy only, words approved by Felix. Local commit only.

**What.** "Movie" instead of "film" wherever a visitor reads or hears it. On "What is this?" the probe is "the probe" or "it", and "I" is only Felix. New tagline, first window, "What you can expect" and chat lines. American spelling and dates. The share picture has the new tagline, and nothing else in it changed. The relay's instructions ask for "movies" in the label of a kind. Version 2.6.0.

**Decided on the way [proposal].** Several directions at once stand in one pair of quotes: "That’s as far as ‘funnier, more action’ goes here." The tile of a kind or a mood says "highlighted" too, because it is the same tile as a person's. "Data and pictures" and other places that say only "pictures" stay as they were.

**What broke on the way.** Two browser tests still quoted the old TMDB sentence and the old order of the date. Both now ask for the new words.

**Checked.** Types and lint, 52 unit tests, 107 browser tests in Chrome's engine, the build. No "film" is left in the three built pages. Screenshots at 1440 and 1000 wide of the first window, the chat, the switch and "What is this?", and the narrow text at 390. The share picture compared pixel by pixel. The prompt sample on the relay on this Mac: 20 of 25, as last time, and no label with "films". The only kind in the sample was typed as "heist movies". Not tried: "heist films" with the real model, Safari's engine, the deployed relay.

## Round 13, 2026-12-27 (Claude [O] builds and checks)

Work order: round 13, visual polish, twelve points approved by Felix. Local commit only. Wording, behavior, data and the relay did not change.

**What.** A message that is being read, or whose guess waits, is white. Older lines are a lighter grey. Direction labels are white on solid grey, 13px at rest. A person's list of movies fades while there is more below. Green marks the view that is shown, also in the history and on the name labels. Quieter colors without images. Clearer outlines. Panel, history and switch share one surface and stand 16px from the edges. Secondary text is 13px or more. The card's close button is 32px. The field's focus ring lies on its edge. "What is this?" starts 24px below the title bar. Version 2.7.0.

**Decided on the way [proposal].**
- The white focus ring around the current picture in the history stands 5px out instead of 3px, or it would touch the green frame.
- The history may be 4px wider (`50vw - 76px`). The new room for the green frame cut 3px off it at 920 and 1240 wide.
- With all its views unfolded the history is narrower (`50vw - 124px`) and scrolls sooner. Before, the fully grown "Less action" ran 33px under it at 1000 and 1440 wide. It did so in 2.6.0 too.

**What broke on the way.** The test of the growing label also expected twice the width (24 by 12). It is now 1.8 times (24 by 13).

**Still open.** At some widths between those in the work order (seen at 920, 1100 and 1240) the folded history also reaches under "Less action" when that is fully grown, by 26 to 36px. In 2.6.0 it was 22 to 32px. The cure is to show one view fewer there, which is behavior, so it waits for Felix.

**Checked.** Types and lint, 52 unit tests, 110 browser tests in Chrome's engine and in Safari's, the build. Screenshots at 1440 by 900, 1000 by 755 and 1920 by 1080 of all views in the work order, the card with a stand-in for the trailer, and the switch on the privacy page, also in forced colors. The largest labels measured against the panel, the history and the switch at each width. No model readings.

## Round 14, 2026-12-27 (Claude [O] builds and checks)

Work order: `e1a-probe1-workorder-round14.md`, light and glass. The prototype beside it is the reference for the look. Local commit only. Wording, data, the search and the relay did not change.

**Checked first.** TMDB lets other sites use its images (`access-control-allow-origin: *`), so the glass is built.

**What.** The movie nearest to the middle lights the room behind the tiles. The panel, the history, the switch, the direction labels and "Back to …" are glass, and everything on the canvas shows through it. Fine grain on the dark background. Direction labels grow and shrink without steps. One rule for the cursor. The green sign no longer rises above the panel. The panel of 2.7.0 stays wherever glass cannot run or is not wanted. New files `src/ui/glass.ts` and `src/ui/light.ts`. Version 2.8.0.

**Decided on the way [proposal].**
- The glass has a limit for brightness, one step more in the shader. With the prototype's numbers, text over plain red or cyan had a contrast of 2.0 to 3.95. Now it is at least 4.5. On the real images no difference was visible side by side.
- At most one image a frame goes to the graphics chip. One takes about 3 ms, and two or more could cost a frame.
- Chrome ignores `failIfMajorPerformanceCaveat` when it draws in software. So the page also looks at the name of the graphics chip.
- After a lost context the plain panel stays for the rest of the visit.

**What broke on the way.**
- Returning visitors would have seen no images at all. TMDB leaves out its permission when a page does not ask for it, and the browser keeps that answer from the older version. In Chrome 40 of 40 images were refused. Such an image is now asked for once more. The visit after that takes everything from the browser's memory.
- Faults of the prototype that are not taken over: title and name were both painted under the pointer, the switch and "Back to …" lost their shade under the pointer, and the dark behind names was missing in the glass.
- My class name `probe` was already taken in the title bar. Renamed.

**Differs from the prototype.** Only the limit for brightness and the faults above. As in the prototype, the dark corners do not show in the glass, and with the card open the glass is blurred together with the movies.

**Fixed after the round.** The free part of the small panel opened it when clicked but showed an arrow. It now shows a hand, only when there is a conversation to open. On Home without one, a click does nothing there and the arrow stays. A class `opens`, set in `src/ui/panel.ts`, no `:has()`. The version stays 2.8.0.

**Time per frame.** Chrome window on an Apple M4 with 120 frames a second, five seconds of dragging, both versions in turn. The middle value is 8.3 ms everywhere.

| | 95 of 100 frames under | Missed frames | Work of the page per frame |
|---|---|---|---|
| 2.7.0, 1440 by 900, 3 runs | 8.9 to 9.2 ms | 2 of 1,805 | 1.9 to 2.1 ms |
| 2.8.0, 1440 by 900, 3 runs | 8.9 to 9.0 ms | 1 of 1,805 | 2.2 to 2.5 ms |
| 2.7.0, full screen, 2 runs | 8.5 to 9.3 ms | 2 of 1,203 | 1.8 to 1.9 ms |
| 2.8.0, full screen, 2 runs | 9.1 ms | 0 of 1,203 | 2.5 to 2.6 ms |

Earlier runs of 2.8.0 missed up to 5 frames, once with a stop of 92 ms and once, already with the limit of one image a frame, with one of 50 ms. 2.7.0 had one of 175 ms. The cause of these single stops was not found.

**Checked.** Types and lint, 52 unit tests, 135 browser tests in Chrome's engine, the build. In Safari's engine 127 of the 135 pass. Three of the other eight need a tool only Chrome's engine has, two expect the plain panel where Safari's engine shows glass, and three read the cursor of links and the text field, which that engine reports as "auto". Contrast also measured in a real Chrome window over seven plain colors, the lowest is 4.52. Screenshots at 1440 by 900, 1000 by 800 and 1920 by 1080 of all views in the work order, compared with the three pictures of the prototype, and three views in Safari's engine. No model readings. Not tried: the Safari app itself, and Firefox, which does not start here. The hidden tab was not tested on its own.

## Glass test on a slow computer, 2026-12-27 (Claude)

**Changed.** `e2e/glass.test.ts` waited a fixed 1200 ms before counting drawings at rest. On a slow computer the page is not at rest by then. It now waits until 400 ms pass without a drawing. The check over 600 ms stays strict. The page is unchanged.

**Checked.** Types and lint, 136 browser tests. Not tried on a slowed computer.

## A note that the two directions are fixed, 2026-12-29 (Claude)

**Changed.** "What is this?" has one new paragraph under "How the movies are placed": funnier and more action are fixed only because this is a proof of concept. Words given by Felix. Version 2.8.1.

**Checked.** Types and lint, 52 unit tests, the build. Looked at the About page and the layer in the built preview. Browser tests not run. Nothing broke.

## Large letters "Proof of concept", 2026-12-30 (Claude)

**Changed.** The probe shows "Proof of concept" in large red letters in the upper right of the canvas, so that nobody takes it for a product. Clicks and drags pass through to the movies. The dashed label in the title bar is gone from the probe, About and Privacy, with its styles and click handler. Size and place given by Felix. Version 2.9.0.

## Proofreading, 2026-12-30 (Claude)

**Changed.** Words given by Felix, in the chat, the first window, the bin, the screen reader label of the canvas, About and Privacy. Chat quotes are “ ”. Several directions are joined with “and”. “Moved toward” has a noun. The bin is called “New chat”, so tests now say which of the two buttons they mean. New unit tests for the sentences. Version 2.9.1.

**To know.** “Moved toward” now names only funnier, more serious, more action and less action, the directions that move the view. Before, a direction that was already used up (say “darker” typed with “funnier”) could be named there too. Now the line says instead: “That’s as far as “darker” goes.”
