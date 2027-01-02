# Puzzle Box

A personal puzzle app for Android (installable web app / PWA) with six games:

- **Word Guess** – guess the hidden 5-letter word in 6 tries, as a daily word or unlimited, with hard mode, stats and sharing.
- **Sudoku** – freshly generated puzzles with a guaranteed unique solution in four difficulties, with notes, undo, hints, mistake flagging and a daily puzzle.
- **Crossword** – generated American-style grids from 4×4 to 15×15 with clues, check / reveal, a timer and a daily puzzle (size set in Settings, default 5×5).
- **Keystone** – an original idle tower-defense game drawn with simple shapes and balanced for long-term play (`tools/keystone-year-sim.mjs` simulates a year of it), with new enemy types by tier, a workshop, a research lab, relics, abilities, offline earnings and no ads.
- **Deepdelve** – an idle game about a dwarf clan’s hold that you check on once a day, digging deeper, building up rooms and answering the events that come to its gate.
- **Starlane Barons** – an original space property-trading game where you claim planets, build citadels and try to beat one to three computer rivals.

Everything runs on the phone – no server, no account – and works offline after the first load.

## Install on Android

1. Open the GitHub Pages URL in **Chrome**.
2. Tap **⋮ → Add to Home screen → Install**.
3. Launch *Puzzle Box* from your home screen; it opens full screen like a normal app.

## Try it on a computer

```
python3 -m http.server 8000
# open http://localhost:8000
```

## Testing

```
node tools/check.mjs
```

It checks that every script in `js/` can be read and is listed for offline play, that the games and files this README names exist, and that Deepdelve still runs with sensible numbers.

Finished work is gathered on the branch `next`, while `main` is the live version.

## Project layout

| Path | What it is |
| --- | --- |
| `index.html`, `css/styles.css` | App shell and styling (light + dark themes) |
| `js/app.js` | Router, home screen, settings |
| `js/wordle.js` | Word Guess game |
| `js/sudoku.js`, `js/sudoku-gen.js` | Sudoku UI and generator |
| `js/crossword.js`, `js/crossword-gen.js`, `js/crossword-worker.js` | Crossword UI, grid builder/filler, background worker |
| `js/keystone.js`, `js/keystone-engine.js` | Keystone screens (canvas) and headless game engine |
| `js/delve.js`, `js/delve-engine.js`, `js/delve-feel.js`, `js/delve-honor.js`, `js/delve-tales.js`, `js/delve-tales-hand.js`, `js/delve-wounds.js` | Deepdelve screens and headless game engine, with its sounds and effects, deeds, events and wounds |
| `js/barons.js`, `js/barons-engine.js` | Starlane Barons screens and headless game engine |
| `js/data/` | Generated word lists and clue database |
| `tools/build_data.py` | Rebuilds `js/data/` from WordNet + word frequencies |
| `sw.js`, `manifest.webmanifest`, `icons/` | Offline support and install metadata |

When you change any app file, bump `VERSION` in `sw.js` so installed copies pick up the update.

## Rebuilding the word data

```
npm i wordnet-db          # WordNet 3.1 database files
pip install wordfreq
python3 tools/build_data.py node_modules/wordnet-db/dict js/data
```

Clues are derived from WordNet definitions (© Princeton University, WordNet license).
