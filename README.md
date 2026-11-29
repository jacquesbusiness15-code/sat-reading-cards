# SAT Reading Cards

An Android flashcard app for very hard academic reading. Read original, SAT-style passages, tap any word to see its meaning, synonyms, German translation and pronunciation, and save it as a flashcard. A Practice tab has original SAT Reading & Writing questions as cards: question on the front, solution and why each wrong choice is a trap on the back.

- Passages and practice questions written for the app
- Tap-to-save word cards with spaced-repetition review
- Deck filters, stats and a mock test

## Try it

Download the APK from the [latest release](https://github.com/jacquesbusiness15-code/sat-reading-cards/releases/latest) and install it on an Android phone (allow "install unknown apps" for your browser or file manager).

## Build from source

```bash
cd app
npm install
npm run content      # checks the content and writes the bundled data
npm run web          # run in the browser
npx expo run:android # or build/run on a connected Android device
```

Built with Expo / React Native. Everything works offline. The content is bundled in the app.

## License

Code: [MIT](LICENSE).

SAT is a trademark of the College Board, which is not affiliated with this project.
