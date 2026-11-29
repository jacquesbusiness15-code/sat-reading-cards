# SAT Reading

Android app (Expo, React Native) for reading very hard academic passages and saving words as flashcards by tapping them. Everything is offline: passages and word meanings are bundled in the app.

## Passages are added only on request

The app never generates text. Add or replace passages only when the user asks for new texts in Claude Code.

To add a passage:

1. Write `app/content/texts/NN-slug.json` with `id`, `title`, `subject`, `paragraphs[]` and `glossary`. Use an existing file as the model.
   - Original prose, 320 to 430 words, at the top of SAT Reading difficulty and above.
   - The glossary needs an entry for every word in the passage except those in `app/content/stopwords.json`.
   - A glossary key is the word as written in the passage, lowercased, without a possessive `'s`. Each entry has `lemma` (dictionary form, shown on the card), `pos` and `definition` (short, plain English, the meaning in this passage). It also needs `synonyms` (2 to 4 English synonyms in that sense; `[]` only for a proper noun) and `de` (the German translation, nouns with article).
2. Record the new words: `cd app && ~/dev/voice-studio/backend/venv/bin/python scripts/make-audio.py`. It uses the Kokoro voice `af_bella` from the voice-studio project, records only words that have no clip yet, and writes `content/audio/` and `src/lib/audioClips.ts`, which embeds the clips in the app code (Expo allows at most 1000 files per in-app update, so they cannot be separate files).
3. Run `cd app && npm run content`. It checks every passage and writes `app/assets/texts.json`, which the app bundles. It fails and lists the words if a glossary is incomplete.
4. Run `./update.sh "Added passage: <title>"`. The installed app downloads it by itself and shows "A new version is ready".

Keep the `id` of an existing passage unchanged: saved flashcards point to it.

## Practice questions are added only on request

The Practice tab shows original SAT Reading and Writing questions (four choices, one answer) as flashcards: question and choices on the front, solution and why each wrong choice is a trap on the back. Every word on the front can be tapped and saved like a passage word.

To add a batch:

1. Follow `app/content/QUESTION-GUIDE.md`. It holds the skill list, the rules for hard items (taken from the GitHub project ashrit725-beep/SAT-question-generator), the file format, and the blind-solve check (from ashrit725-beep/sat-generator-blind-test) that every new item must pass before it goes in.
2. Write `app/content/questions/NNN-slug.json` (three digits). Items written to the guide's "Hard items" bar get `"hard": true` (Hard tag and Difficulty filter in the app; Your stats compares Hard with Standard). The `glossary` follows the passage rules above and covers every non-stopword in `blocks`, `question` and `choices`. Spread the correct letters evenly over A–D.
3. Then steps 2 to 4 of adding a passage: `make-audio.py`, `npm run content` (it also checks answers and that every wrong choice has a `why`), `./update.sh`.

Keep the `id` of an existing question unchanged: progress and saved words point to it.

`app/content/families.json` groups related dictionary forms ("enclosure", "enclosed"); once one is saved, the others are underlined too. Add the families of a new passage's words there; `npm run content` rejects a form that is in no passage.

`app/content/basic.json` holds the German for every word in `stopwords.json`; a word added to one must be added to the other.

## Updates inside the app

The app uses Expo's update service (expo-updates, project `@hangaozu/sat-reading`, channel `production`), the same way the instantly app does.

- `./update.sh "what changed"` sends the current code and passages to the installed app. Use it for new passages and for any change under `app/src`.
- A change to `app/app.json`, the icons or the installed packages cannot be sent this way. Raise `version` in `app/app.json`, run `./publish.sh`, and the user reinstalls from the download link. After that, updates must be published again for the new version.
- The app checks when it opens and when it comes back to the front; You > "Check for updates" checks at once.

## Build and download link

- `./publish.sh` builds the release APK and copies it to `dist/` (older APKs there are deleted). It builds in a copy at `~/.cache/sat-reading-build` because this folder's name contains spaces.
- `serve/server.mjs` serves the newest APK in `dist/`. It runs as the systemd user service `sat-reading` on port 8788.
- Download link (home Wi-Fi only): `http://192.168.178.191:8788/app.apk`
- The APK is signed with the Expo debug keystore, so a new build installs over the old one and keeps the saved words.

## Code map

- `app/src/app/text/[id].tsx`: the reader. `tappableWords` (`src/components/Words.tsx`) makes each word tappable; `tapWord` (`src/lib/vocab.ts`) creates the card from the glossary.
- `app/src/lib/srs.ts`: Leitner boxes (0, 1, 2, 4, 7, 15, 30, 60, 120 days).
- `app/src/components/FlashCard.tsx` and `app/src/app/(tabs)/review.tsx`: the flashcard and the review deck.
- `app/src/components/QuestionCard.tsx` and `app/src/app/(tabs)/practice.tsx`: the practice question card and deck. `app/src/lib/practice.ts` keeps each question's box and due date (same Leitner boxes as words). `lookup` in `src/lib/texts.ts` covers passages and questions, so `tapWord` works for both.
- `app/src/lib/practice.ts` also holds the four question types (`DOMAINS`, with tag colours), the Practice filter (type, difficulty and Wrong/Right/Not studied, stored as `practiceFilter`; `LEVELS`: a question with `"hard": true` is Hard, the rest Standard, and gets a Hard tag), the answer log (`practiceLog`: every checked answer with its time), and the mock module (`MOCK_BLUEPRINT`: 27 questions in the test's skill order, 32 minutes; results in `mocks`).
- Question rush (`app/src/app/rush.tsx`, the ⚡ button in Practice): `TimedModule kind="rush"` in `mock.tsx`, 10 questions from its own filter (`rushFilter`, starts on Hard), `RUSH_MINUTES` = 12, score 0–100 (`rushScore`), results in `rushes`, answers logged with mode `rush`.
- `app/src/app/questions.tsx` (Your questions: wrong/right/not studied by type), `app/src/app/mock.tsx` (mock module), `app/src/app/stats.tsx` (accuracy and time per type and skill, by week). `app/src/components/Chart.tsx` draws the bar and line graphs of data questions (`chart` in a question file) and the stats, with plain views (no native chart library).
- `app/src/theme.tsx`: colours, fonts and type scale, shared with the olympiad-flash app.

Test in the browser with `cd app && npx expo start --web`.
