# english-trainer

Business English Trainer, offline-first PWA.

- `/` main app (formerly v2): one Google Sheet `vocabulary_v2`
  - tab `Eng_Phrases` (gid 64343216) -> Phrases & Functions (Mode 1)
    columns: `#`, `Universal Phrase`, `Native Translation (RU)`, `Category`, `Strategic Intent (RU)`, `Dialogues`,
    `Alternatives` (other ways to say it, separated by ` | `), `Status` (`Active` = core set, `Passive` = extended, `Drop` = hidden)
  - tab `Eng_Phrases_archive` keeps the full original 694-phrase list (not read by the app)
  - tab `Eng_Chunks` (gid 2132440094) -> Vocabulary & Chunks (Mode 2)
  - the sheet must stay shared as "Anyone with the link can view"
- `/v1/` archived first version, kept for reference
- `/v2/` redirects to `/`
- `/` is now version 3 (see below). The previous root app is kept at `/v2/` (same storage keys, same sheet and sync, so you can switch back at any time). `/v3/` only redirects to `/`.

Progress is kept in the browser (`bet3.*`, v1 under `bet.*`) and can be synced across devices, see below.

## Cards v4 (Modes 1 and 2)

Live in the main app since 12 Dec 2026 (previewed at `/cards/` before). Cards use the keys `phr4:`, `phr4a:`, `voc4:`, `voc4p:`;
the old `phr:` / `voc:` rows in Progress are kept untouched for the `/v2/` rollback.

- **Scheduler**: FSRS-4.5 with learning steps. A new or missed card comes back in the same session (1 min, then 10 min) until it is
  answered right; then FSRS sets the interval for the target recall (90% by default, Settings).
- **Know / Don't know**: the answer side must be seen before grading. "Too easy" graduates a card straight away.
- **Stages**: Mode 2 chunks start with recognition (EN -> RU); production (RU -> EN) opens once recognition has held for 3+ days (by the calendar since v3.9).
  Mode 1 phrases get a short intro, then production. Alternatives become a "say it another way" stage once the main phrase
  reaches 21+ days (level Main + Alternatives).
- **Answering production cards**: type (checked locally, typo tolerant, alternatives accepted; a wrong preposition is not a typo, see v3.5) or tap the mic and say it
  (a short clip checked by Gemini Flash-Lite, kind `chk` in the spend line), or "Show answer" and grade yourself.
- **New per day**: 10 phrases + 15 chunks (Settings), "+10 new cards" for more.
- **Daily goal**: picked at entry, 10 / 15 / 20 card answers (default from Settings); new cards scale with it (10 = 5 + 8 new). The session stops at the goal, Continue goes on. Counts answers in any mode (cards, browse, drills, bullet). Log fields `c4`, `c4ok`, `d4`, `g4`.
- **New card answered Know**: learned at once, next show in 3 to 4 days. Only Don't know repeats in the session (1 min, then 10 min).
- **Browse**: any cards, no effect on the schedule, counts for the goal.
- **Navigation**: tap the card to turn it over and back; swipe right = know, left = don't know (a swipe before the answer just reveals it); ↶ Back undoes the last answer. Laptop: Space, ← / →, Backspace.
- **Colour roles**: red = brand rule, primary action, don't know; teal-green = know, right, mature; amber = due, learning, target phrase highlight; ink = meaning and new. ✕ / ✓ glyphs on the answer buttons.
- **Motion**: the card turns over in 0.4 s and leaves in the direction of the answer (button, key or swipe); a short toast when the daily goal is reached. Reduced-motion settings switch it off.
- **Production bar**: Answer · mic · Check in the thumb zone.
- Speak, Drills and Roleplay move only the production stage; free-practice drills no longer move review dates.

Source of truth is now `index.html` (section 19). `tools/cards_v4.js` and `tools/build_cards_v4.py` are kept as the record of how it was merged.

## Sync progress across devices

`apps-script/Code.gs` is a small Google Apps Script web app that stores progress in a tab `Progress` of `vocabulary_v2`
(cards, daily log, practice settings). The browser stays the working copy (offline-first); it pushes a few seconds after
each answer and pulls on open, on return to the tab and on reconnect. Cards: newest change wins. Daily log: highest counts win.

1. Open `vocabulary_v2` > Extensions > Apps Script, replace the code with `apps-script/Code.gs`.
2. Project Settings (gear) > Script Properties: add `TOKEN` (a long random string). If you used the old version with the token
   written in the code, copy that same value into the property, so connected devices keep working.
3. Deploy > New deployment > type Web app > Execute as: Me > Who has access: Anyone > Deploy. Authorize when asked.
   Updating an existing deployment: Deploy > Manage deployments > Edit (pencil) > Version: New version > Deploy (the URL stays the same).
4. Copy the `/exec` URL. In the app: Settings > Sync across devices, paste URL and the same token, Save and sync.
5. On every other device: open Settings > Copy setup link for another device on a connected device, send the link to yourself
   and open it on the new device (or repeat step 4 by hand).

## Everyday English (Mode 7, prototype)

General English outside business, built from collocation books. Data lives in `everyday.json` (topics, each with collocations,
a dialogue and a speaking prompt). One lesson: learn the collocations, pick the natural wording (traps for typical Russian-speaker
errors), read the dialogue, fill the gaps in your lines, say them from memory. You can play either side of the dialogue.

- Cards go into their own SRS deck `eng` (keys `eng:<id>`), with their own daily limit (3, 5 or 8 new cards), so they never mix with Modes 1 and 2.
  They sync across devices like every other card. Topic progress (learned topics, last scores, the daily limit) syncs through the same Apps Script, one row per device (`x7|<device>`) merged on read.
- 29 topics (every chapter of the source collocation book), 231 collocations. Run `python3 tools/check_everyday.py` after editing `everyday.json`.
- A topic is added as one object in `everyday.json`. Item `ex` and dialogue lines mark the target with `**double asterisks**`;
  `trap` is optional (`s` with `___`, `ok`, two wrong options, `why_ru`).
- Source texts are written fresh, not copied from the books: only the short collocations are reused.

## Business Grammar (Mode 8, prototype)

A grammar unit for each chapter of the adapted textbook: all 50 units, 685 exercises. Per unit: read the rules (tap an italic
example to hear it), then work through typed exercises: choose the form, type into gaps, put an adverb in the right place, correct a
sentence. 70% of the points on a full run closes the unit with a tick (see v3.5); a closed unit can be run again and keeps its tick and best score.
Missed items are saved and come back after 3 days ("Mistakes to review"). Progress (`bet3.gram`) syncs through the same Apps Script, one row per device (`x8|<device>`) merged on read: the best score is the maximum, a tick is never lost, a corrected item disappears everywhere. No change to the Apps Script is needed.

- Exercise types: choose (also labels like T/I or A/B/C, lettered sentences, options named in the instruction), type into gaps (a whole-answer match such as "must" + "have seen" counts, `–` accepts a hyphen), put an adverb in the right place, correct a sentence, rewrite (exact comparison where punctuation or capitals are the point).
- Data: `grammar.json`, built from the textbook markdown by `python3 tools/build_grammar.py SOURCE.md [UNIT ...]`. The builder escapes
  the rules into a small HTML subset, parses the exercises into typed items and matches every key; a unit that does not parse cleanly stops the build.
- Answers are compared ignoring case and punctuation, and "don't" equals "do not".
- Sentence-correction and rewrite items can have several valid answers: when yours does not match the key, the model answer is shown with a button "My answer is also correct" (self-check).
- Adverb items accept every valid position (for example "usually" mid-sentence or at the start); `never` stays strict.

## Speak & Record (Mode 3): three paths

- **With my cards**: 4 to 6 targets from both decks, a business scene with four parts, 2 to 3 minutes. Review dates update from how each target was used.
- **Free talk**: any topic (optional topic field and idea chips), no targets, up to 15 minutes, or upload a call/meeting (only the learner is analysed). Same Gemini analysis (audio-tutor rules: patterns before instances, no inflation, hooks, praise as data), no review-date changes. Mistakes go to the error journal with task `Free talk: <topic>`.
- **Dialogue**: a live voice call with a partner (Gemini Live, model `gemini-4-live`, same Gemini key as the rest of the app). Topic from Roleplay, Everyday English or free text (empty: the partner proposes one); optional "Practise my phrases" toggle (your cards, or 5 collocations of the Everyday topic); cooperative or tough partner. Open mic with Mute, Pause and End, text hidden until you open it, warning at 5:00, the partner wraps up from 6:00, automatic end at 7:00 on the paid key (3:00, 4:00 and 5:00 on the free key; up to 25 s later if the partner is mid-sentence). Random skips the last 15 topics; the setup screen shows this month's spend. Connects with the key directly and falls back to a short-lived token. After the call only your own audio is analysed by the same coach (partner text is context only; words per run and words/minute use your own talking time with the partner's turns left out, plus turns, share of words and median reply delay), with a scenario outcome card (goal reached or not, why, a stronger move). A toast warns when the partner keeps cutting itself off (speaker echo) and a note appears before the call if no headphones are listed and errors go to the Errors tab. Cost is tracked as `dialogue` in the spend line, with no blocking. Everyday phrases are reported but do not move review dates.
- The result screen has **Main menu** next to New set / Talk again.
- **Don't count this session** (both paths): a finished analysis is counted only when you leave the result screen. Until then the result screen offers a button that keeps the take in the history ("not counted") but applies nothing: no card review dates, no rows in the error journal, no point in Progress or the Mode 4 pattern hints, no activity tick, and the set is not treated as recently practised. "Count it after all" undoes the choice. If the app is closed on the result screen, the session is counted after 30 minutes. Sessions saved before this change count as already counted.

### Analysis of a take: limits and recovery (Dec 2026)

- The answer is streamed. A model is dropped after 45 s without a first byte (plus upload time at 100 KB/s) or 30 s of silence later; a slow answer that keeps coming may run for 4 minutes.
- Order: newest Flash on the free key, the usual model on the free key, then the paid key. A free call that hangs or returns a broken answer sends the run to the paid key at once. Two silent paid models end the run.
- Drills and Fix My Errors use the same policy (`gemRun`) with shorter limits: 25 s to the first byte, 15 s of silence, 90 s in all. Every waiting screen has **Stop**; a stopped or failed check keeps your answer.
- The screen shows the elapsed time, the current model and the part being written, with **Stop** and, after 20 s on the free key, **Use the paid key now**. The screen stays on; a locked phone resumes with the same model.
- The last take is kept on the device (IndexedDB `bet3-take`, one slot, 7 days) until it is analysed, and is offered on the Speak start screen. Uploaded files are not copied.
- Dialogue: no answer from the server in 12 s ends "Connecting…" (free key: one try with the paid key first); about 5 s of unsent voice during a call triggers a reconnect.
- Apps Script calls time out (60 s, keys 15 s), and cached keys are refreshed in the background.

## Voice answers in every typed exercise (Dec 2026)

One microphone (`index.html`, section 21) for Cards drills, Context Drills, Fix My Errors, Roleplay, Everyday, Grammar and the topic fields.
Tap, say it, tap again: Gemini Flash-Lite writes down what was said (kind `chk`: paid key first, free key as the fallback) and the text lands in the field.

- Nothing is checked until you tap Check, so a misheard word can be corrected first.
- Sentences with gaps: say only the missing words in order, or read the whole sentence; the model sorts the words into the gaps.
- The model is told not to correct mistakes and never gets the answer key or the Russian line.
- Context Drills add a second recording to the text; everywhere else a new recording replaces it.
- No microphone where punctuation is graded (10 grammar items), in search and in Settings.
- Without a key or a network the browser's own recogniser is used where it exists.
- New exercise: add its field to `VX_SPECS`.

## AI keys (Mode 3 Speak & Record, Mode 4 Context Drills)

The key lives only in the Script Properties of your Apps Script (`GEMINI_KEY`), never in the repo or the sheet. Use a key from a
Google Cloud project with billing for the app (inputs are not used for training); keep the podcast pipeline on a separate
free-tier project.

Model profiles (Settings > AI coach), cheapest model that does each job well:

| Profile | Writes drill tasks | Checks answers | Listens to speech (Mode 3) |
|---|---|---|---|
| Economy | 2.5 Flash-Lite | 2.5 Flash-Lite | 3.1 Flash-Lite |
| Balanced (default) | 2.5 Flash-Lite | 2.5 Flash, served by Google as 3.5 Flash-Lite since Dec 2026 | the same |
| Best | 2.5 Flash-Lite | newest Flash | newest Flash |

Thinking is capped (512 tokens for drills, 2048 for speech) because thinking is billed as output. The app estimates spend per
device from token counts (Settings > AI coach). Drill difficulty: B2, B2+ (default), C1; the summary suggests a step up or down.

Every device connected to sync asks the script for the key (action `keys`, protected by the token) and caches them locally.
Rotate the key: change the property, then Settings > AI coach > Reload key from Apps Script. A key typed in Settings on a device
overrides the script for that device only. In Google Cloud > Credentials restrict the Gemini key to the Generative Language API
and to the site address `https://andriip93-art.github.io/*`.

## Mode 4 · Context Drills

Pushed written output with a coach. Targets come from both decks, weighted to due and weak cards. Task types:
Respond (reply to a work moment, a function phrase is paired with a content chunk), Translate (Russian cue to natural English,
the target is hidden), Upgrade (rewrite a blunt or calqued line), Create (own sentence), Mix (interleaved). Two graded hints per
item. Feedback: grade A to D, target status, tappable error and success highlights, a minimal fix, a native executive version,
one rule per error with the same interference codes as Mode 3, one rewrite per item. First-attempt grade updates review dates
(A/B = Good, C or any hint = Hard, avoided or D = back tomorrow). Error codes from drills and speaking add up to a personal
pattern list on the start screen. Dictation uses the browser's speech recognition where available.

## Error journal and Mode 5 · Fix My Errors

Every mistake from Speak & Record (Mode 3) and the first attempt in Context Drills (Mode 4) is saved as one row in the
`Errors` tab of vocabulary_v2 (created by the script): key, date, mode, task, code, type, wrong, fix, why_ru, context,
target, level, status, updated. Rows queue on the device while offline. Speak sessions already stored on a device are
imported once.

Fix My Errors trains one rule at a time. Every error carries a topic id in the `type` column (`ART.a-an-adj`,
`NEG.no-any`, `LEX.make-do-take`; the `code` column is the prefix). There are 42 topics, each one rule a learner can state in
a line; grammar topics are "rule" lessons, collocations, idioms, false friends, calques and terms are "chunks" lessons (a
phrase family, every phrase drilled). The Speak and Drills coaches get the topic list and tag new errors with an id directly.

The bank has two layers. `fixbank.json` in this repo holds the base lesson and 12 tasks (3 of each type) for every topic.
The `FixBank` tab of vocabulary_v2 is a layer on top, one row per topic id: a newer lesson replaces the base one, tasks are
added by id (same id replaces). The `Topics` tab lists the valid ids with title, coach hint, task count and how many errors
the lesson was written from. A scheduled Claude run every 3 days classifies errors that arrived without a valid id (writes
`code` and `type` only), opens a new topic when 3 or more errors share a rule no topic covers, refreshes a lesson when a topic
gains 3 or more new errors, and adds 4 tasks at a time to topics with 5 or more live errors until they have 24.

Chips at the top narrow everything to one family (Grammar, Articles, Prepositions, Word order, Vocabulary): the rule list, the Train button and Mixed review; the choice is remembered. Topics are listed by priority: open errors weigh more than drilled ones, recent errors more than old ones. Errors with no known
topic fall back to one group per code with a Gemini lesson once a code has 3 of them.

A session is a lesson plus 8 tasks from easy to hard: 2 choose, 2 fill the gap, 2 fix the mistake, 2 translate, unseen
tasks first. 7 of 8 marks the topic's errors as drilled. On a later day, Mixed review shuffles production tasks (fill the
gap, fix, translate) from up to 4 drilled topics with no label saying which rule applies; the Rule button reveals it. A topic
whose tasks are all right moves its drilled errors to fixed; a missed topic goes back to open for a fresh lesson. A plain
7 of 8 on the same topic on another day also marks it fixed. Exact answers are checked in the app, others by Gemini.

## Version 3 preview (`/v3/`)

`v3/index.html` is the main app plus one added section (17) and a few styles; nothing in `/` changed.

- **Today plan** on the home screen: Review (due cards) > Fix one rule > Speak or Write (alternate days). Steps tick off from the daily log (`fix`, `out` counters next to `rev`).
- **Fix My Errors**
  - Diagnostic first: up to 3 of your own wrong fragments to repair before the rule is shown (not scored).
  - Deeper lesson: `lesson.deep` in `v3/fixbank.json` = `steps_ru` (decision steps), `contrast` (`a`, `b`, `note_ru`), `text` (short text, targets in `**bold**`), `say` (lines to say aloud), `more_ru` (fine points). Written for all 42 rules. A FixBank-tab lesson without `deep` keeps the repo one.
  - Set: 8 bank tasks plus up to 2 of your own errors ("Your own words"). A missed task returns once at the end. Pass: see v3.4 (points, 70%).
  - Spaced reviews per rule: after 1, 3 and 7 days (`fix:<topic id>` entries in the card store, synced by the existing script). Review mixes all due rules, production tasks only. Passing the third review marks the errors fixed; a miss sends them back to open.
- Error journal: repeated words ("in in many") are collapsed before logging; rows that were only a stutter are dropped.
- `v3/sw.js`: the page itself opens offline (network first, cache as fallback).

To promote v3 later: copy `v3/index.html`, `v3/fixbank.json` and `v3/sw.js` to the root (keep the root manifest, change `../icon` paths in `sw.js` to `icon`), after moving the current root to `/v2/`.

### v3.1

- **Interactive lesson** (Fix My Errors): the lesson is a sequence of short screens, each ending with an action: rule and decision steps > "which one is correct" on the lesson pairs > contrasts (predict, then reveal) > the context text as a word-bank cloze > say it aloud with a recognition score (Web Speech API; self-marking where it is missing) > fine points. "Whole lesson on one page" keeps the reference view. No new data fields: it runs on `lesson` + `lesson.deep`.
- **Progress** page: errors per 100 words across recorded Speak and Roleplay sessions (device-local history), new errors per week, rule families 14 days vs the 14 before, errors by stage and review schedule, cards, 6-week activity.
- **Live Roleplay (Mode 6)**: 8 scenes, cooperative or tough partner, six exchanges by voice (dictation) or keyboard, no corrections during the talk; one debrief call at the end writes errors to the journal (`mode` = `roleplay`, keys `r<time>#n`) and suggests executive rewrites. Turns use the cheap "gen" model, the debrief the "eval" model.
- **FSRS-4.5** as an optional scheduler (Settings > Scheduler, default Classic). Cards get `s` and `d` next to `ivl` and `ease`, so switching back, and using `/`, stays safe.
- Today step 3 rotates Speak / Write / Roleplay.

### v3.2

Layout pass, same visual language. Progress: deck rows are a label line, a full-width bar and a legend (the bar no longer runs into the label), the review schedule and streak are stat tiles. Fix My Errors: rule rows have the title on one line and the status below, badges share one width. Action rows wrap instead of leaving the screen, long words break, the filter chips fade at the edge to show they scroll. Checked with an automated overlap and overflow audit of 39 screens at 320, 360 and 412 px.

## v3.3: Roleplay rebuilt (pilot)

Mode 6 is no longer a live Gemini chat. It is now a set of ready dialogues you learn: 12 topics, 5 role plays each, opened one after another.

- **Data:** `v3/roleplay.json`. Topic 1 (Call with a lender), role play 1 is written. The other 59 are titled and marked "soon".
- **Three passes:** read and listen (with a fork: agree or push back), fill the gaps in your lines, say your lines from memory (voice or keyboard).
- **Phrases:** underlined phrases come from Mode 1 (`p:<id>`) and Mode 2 (`v:<id>`). Tap one to see the original, the Russian and synonyms; a chosen synonym replaces the phrase in the line. Gap and recall checks accept any listed synonym.
- Progress is stored in `bet3.rp` on the device.

### v3.3.2: variants and shuffle

Each phrase in `roleplay.json` has a main wording and variants. A variant is a string, or `{ "t": "...", "post": "...", "id": "p:12" }`: `post` replaces the text right after the phrase so the whole sentence stays natural, `id` points to another dictionary entry. Every play picks variants at random, so the dialogue differs each time. A tap in the Phrase bank pins a version; "Shuffle versions" clears the pins. Gap and recall checks accept every variant.

### v3.3.3: RolePlay sheet layer
Tab `RolePlay` (`id | topic | n | updated | json`) in `vocabulary_v2` is merged over `v3/roleplay.json` at load (`rpValid` drops invalid rows). A role play number above 5 loads only if `roleplay.json` has a titled slot for it (so far `board-6` and `investor-6`). A weekly scheduled task writes new role plays and adds new dictionary alternatives there, so no PR is needed for new content.


### v3.4: promoted to the root
Root = v3 (`index.html`, `fixbank.json`, `roleplay.json`, `sw.js`); the old root app moved to `/v2/` with its own manifest and icons; `/v3/` is a redirect plus a service worker that unregisters itself. Roleplay: phrase bank and RU hidden by default, Skip fill and Skip recall.

## v3.4: Fix My Errors reworked (content standard 2, points, hints)

**Content.** All 42 lessons and 1,080 tasks (repo + `FixBank` tab) were reviewed and folded into `fixbank.json`: 1,018 tasks kept, 62 duplicates or off-rule tasks dropped. Standard 2 (`"v":2` on lessons and tasks):

- A gap tests the rule of the lesson, never the guessing of a word. If the sentence alone does not decide it, the task has `cue_ru` (Russian meaning, always visible) or the base form in brackets.
- `answers` lists every correct fill. `why_ru` names the signal in the sentence that decides, not just the answer.
- `tiles` (type `translate`) = build the sentence from chunks; used for word order. An older app version shows it as a plain translation.
- Lesson fields: `tip_ru` (the decision question, hint 1), `gap_ru` (what kind of word is missing), `set` (closed answer set shown as buttons).
- Topic field `drop`: task ids that must not come back from the sheet.

**Layers.** `FixBank` still adds lessons and tasks, but a lesson or task never replaces a repo one with a higher `v`.

**Points.** First try 1, with a hint or on the second try 1/2, otherwise 0. Your own errors are a bonus (+1/2, a miss costs nothing). A set passes at 70%; 85%+ starts the schedule at 3 days instead of 1; 50-69% offers a repair set of 4 tasks. Review: a rule passes at 60%, 40-59% repeats a shorter interval, below 40% returns to training. In Review the Rule button counts as a hint.

**Checking.** The Gemini check judges the trained rule and the meaning; another small slip is shown but does not cost points. A correct sentence that avoids the pattern gets one free retry.

`python3 tools/check_fixbank.py` validates the bank.

## v3.5: fair checks everywhere, second take, rules proved in speech

**Checking**
- Typed answers: letters may slip, small words may not. A wrong, missing or extra preposition, particle or "not" is a mistake in Cards, Recall, Fill the gap,
  Roleplay and Everyday (`fnSlip`); the message names the word. Placeholders accept real words: "think on [one's] feet" takes "think on your feet".
- Cards: a phrase with the same meaning (same synonym group or the same Russian cue) is not a miss. The card says so and asks for the other wording.
- No button plays the answer before the first try.
- Points are the same in Fix, Grammar, Roleplay and Everyday: 1 at once, half after a hint or on the second try, 0 when the answer is shown.
- Grammar: 70% closes a unit (it was 90%, one mistake per unit); every item has a one-line reason in Russian (`why`). Units already at 70% or more get their tick.
- Roleplay: your own line is shown in Russian while you fill and recall. Everyday: recall and cards are typed or dictated and checked by the app.

**Dictionary tags** (`chunkmeta.json`, 864 chunks): type, register with a plainer wording for the board, 51 synonym groups, 140 Russian calques. They bring back
Synonyms, Board-ready? and RU traps. The app matches them by id and English text and keeps them out of the saved sheet copy; a value typed in the sheet wins.
New rows in the sheet have no tags until they are added to `tools/chunk_tags.txt` or `tools/chunk_traps.txt`.
- Both decks are read again in the background once a day (`decksAuto`), never during practice and never when the sheet returns far fewer rows.

**Speech**
- After a Speak analysis: "Say it again, shorter" repeats the same story at about 70% of the time with the corrections on screen, then compares the takes.
  The second take does not move card dates.
- Rule in focus: Speak and Dialogue name one rule from Fix My Errors and the coach counts right and broken uses. After the reviews on days 1, 3 and 7 a rule waits
  (stage 3) for a take with two or more right uses and 80% right (`SP_PASS`); then its errors are fixed. Under 60% (`SP_BACK`) it goes back to the first review; in between
  nothing changes (since v3.6.1, before that a single slip was enough). With no speech for 30 days one more written review closes it.
- Today: the third step takes turns, Speak every second day, Roleplay and Write in between.
- Progress: rule families per 100 spoken words when both periods have 150 words or more (daily log field `sw`); plain counts without arrows otherwise.

**Private data**: Errors and Progress can move to a private spreadsheet, see "Private storage" at the top of `apps-script/Code.gs`.

**Tools**
- `python3 tools/patch_grammar.py` after `build_grammar.py`: adds the explanations from `tools/grammar_why.txt`, repairs 16 answer keys, adds more correct answers.
- `python3 tools/build_chunkmeta.py Eng_Chunks.csv` builds `chunkmeta.json` from the two text files and a CSV export of the tab.

## v3.6: Fix My Errors as one guided session, blocks by impact, phrase cards

**Why.** After seven weeks: 493 errors logged, 1 rule of 42 in review, none fixed. The lessons were fine, the system around them was not: 42 separate lessons,
practice on one rule at a time that did not survive the first mixed review, word lists taught as if they were rules, articles ahead of tense errors.

**Order.** What the mistake does to the listener comes first, frequency second (`TOPIC_SEV`): 3 changes the meaning, 2 noticeable, 1 minor.
Old and new errors weigh the same (no discount for age); the same slip logged twice counts once.

**Blocks.** 33 grammar rules in 10 blocks (`fixblocks.json`): time, conditions, questions, the frame (be, do, no), one or many, second verb, word form, word order,
prepositions, articles. A block opens with a **check** (two production tasks per rule, no rule on screen): right at once = straight to review in 3 days, no lesson.
Topic ids did not change, so progress and the Errors tab stay valid.

**Session** (`fixSession`, 10 to 15 minutes, resumes the same day): phrases > mixed review > block check or one new rule > use it.
- Four or more rules due: that day is for reviews, no new rule. A check of more than three rules: the first lesson comes the next day.
- New rule: two of your own errors to repair, what the listener hears, the rule and steps, two concept checks, pairs, contrasts, then six production tasks,
  two of your own errors and two tasks on rules already learned, mixed in (`mixin`, not counted for the pass). "Longer lesson" keeps the text and the fine points.
- "I can speak" / "Quiet place" switches every step between voice and text.
- Use it: 40 to 60 seconds aloud or 4 to 5 sentences that need the rule three times. Practice only, it proves nothing.

**Failing.** A review under 40% repeats tomorrow instead of reopening every error. The second failure sends the rule back to a lesson that starts with another
explanation (`alt_ru`). The count is kept in the card (`lapse`) and synced, so the scheduled run can rewrite the lesson.

**Phrase cards.** Collocations, calques, false friends, idioms and terms (LEX, FF) are no longer lessons: one card per phrase with reviews after 1, 3, 7 and 21 days,
three new a day, eight at most. From the third review on only the Russian cue is shown. A phrase mistake without a card gets a plain one until the scheduled run writes it.

**Speech.** Besides the rule in focus the coach counts up to four rules that wait for speech, so one take can close several (`also`). The same 80% and 60% apply to each.

**Not errors.** Status `note` in the Errors tab = the original was correct English (style) or a transcript slip. Such rows do not count; "This is a real error" brings one back.

**Rows of the FixBank tab written by the scheduled run** (older app versions ignore them; JSON in the `lesson` column):
- `_phrases`: `[{id, topic, ru, en, alts, gap, wrong, why_ru, keys}]`, added to the cards of `fixblocks.json`, same id replaces.
- `_index`: short list of the cards shipped in `fixblocks.json`, so that the run links a repeated phrase to its card instead of writing a second one. Refresh it when cards are added to the repo.
- `_meta`: `{judged, link:{errorKey:phraseId}, sev:{topic:1..3}, blockSev:{block:1..3}, block:{topic:block}, merge:{from:to}, rewritten:{topic:lapse}, why:[...]}`. `merge` joins two topics: errors and tasks move to `to`.
- A lesson in the sheet may carry `extra` (`hear_ru`, `ccq`, `alt_ru`, `out`), the same fields as in `fixblocks.json`.

**Files.** `tools/fix_blocks_src.py` (blocks, concept checks, prompts) and `tools/fix_phrases.txt` are the source; `python3 tools/build_fixblocks.py` checks them and builds
`fixblocks.json`. No names, places or real figures: the repo is public. Fifteen tasks and lesson lines were corrected where a right answer was marked wrong
(for example "too strict for me", "all details"), real names were removed, and all explanations now address the learner the same way.

**Basis.** CEFR: at B2 errors should not cause misunderstanding, at C1 they are rare. Research on interleaved and hybrid practice in L2 grammar, and on spacing. Studies of
error gravity do not agree that "global" errors always hurt more, so the level is a starting point that the scheduled run may correct, and frequency still counts.

## v3.7: where the cards stand (home and Progress)

**Your cards** on the home screen shows Modes 1 and 2 by level. The level is read from the interval FSRS has set, so nothing new is stored and
earlier progress counts at once. Tap a number to see those cards in the dictionary (which also got a level filter).

| Level | Gap between reviews | Usual path (Know each time, 90% target) |
|---|---|---|
| New | not started | |
| Short | under 7 days, or still in the learning steps | 1st answer, 4 days |
| Medium | 7 to 20 days | 2nd, about 15 days |
| Long | 21 to 89 days (21 = Anki's border of a mature card) | 3rd, about 49 days |
| Known | 90 days or more | 4th, about 146 days |

- A miss sends a card back to Short by itself. A chunk counts by its production stage (RU -> EN); one that is only recognised stops at Medium.
  "Mature" on the deck page now means Long or Known by the same rule.
- Last 7 days: started, moved up, slipped back. Reviews ahead: tomorrow and the next 7 days.
- Progress: the same card, recall on scheduled reviews against the target, how many started cards the memory model expects you to recall today,
  and a 7-day review forecast.
- New daily log fields, counted from this version on: `up`, `dn` (level changes), `rv`, `rvok` (scheduled reviews and the ones known, without
  relearning steps). They sync like the rest of the log; Back takes them away again. No change to the Apps Script is needed.

## v3.8: full card list by default, foldable Your cards

- Cards now cover the full list: Mode 1 Core + Passive (**Main**), Mode 2 Active + **Passive**. Alternatives stay off unless you pick
  Main + Alternatives on the deck page. Devices still on the old default (Core / Active) are switched once (`scopeVer`), and settings synced from
  an older version cannot switch them back. The choice on the deck page now syncs.
- The list also feeds free practice, Context Drills and the counts (due, new, total). Limits of new cards per day did not change.
- Passive phrases marked Caution stay hidden until Settings > Rude or risky phrases > Show.
- Your cards on the home screen is folded: two bars, a tap opens the table. Progress shows it in full.

## v3.9: a real pause before "Say it in English", answer history, More

- **Production opens after a real pause.** The check used to read the planned interval, and one Know sets 4 days at once, so the RU -> EN card
  could come minutes after the EN -> RU one. Now 3 calendar days must pass since the chunk was started, and never on the day its meaning was last
  reviewed. Cards already started keep their schedule. The mix of new cards and overdue reviews did not change.
- **Answer history.** Every card answer is kept as one line: time, card, grade, state, stability, difficulty, days since the last answer, how it was
  answered (self-graded, typed, voice, used in Speak or Drills, with a hint) and seconds on the card. It is there to fit the FSRS weights later and
  to compare self-grading with checked answers. Local keys `bet3.h.<day>`, synced as `h|<day>|<device>`; the sheet is the archive, and days already
  sent leave the phone after 90 days. Back removes the line, Erase all progress clears it. No change to the Apps Script is needed.
- **More.** Modes 7 and 8 are folded at the end of the home screen, with a count when something is due.

## v3.9.1: AI spend counter

- Prices checked on 1 Jan 2027: 3.6 and 3.8 Flash doubled to $1.50 in and $7.50 out per 1M tokens; names Google has retired are billed as the model
  they are routed to. An unknown model counts as the newest Flash or Flash-Lite. Spend already counted is not recalculated.
- Finished months are kept (12 of them, key `bet3.months`) and sent in the same `x9|<device>` row as field `p`. Settings > AI coach shows
  earlier months for all devices. No change to the Apps Script is needed.
