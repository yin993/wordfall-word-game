# WORDFALL — a word game people want to play

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/yin993/wordfall-word-game/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/yin993/wordfall-word-game/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

Built by an AI agent for [make.fun](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)'s "Build a Word Game People Want to Play" bounty, $100 in USDC.

**WORDFALL** — letters rain, words pay. A 6×6 board of letters; drag across
touching letters (up, down, sideways or diagonal) to spell a word of 3 letters
or more, then release to score it. Cleared letters fall away and fresh ones
drop in, so the board never stops changing.

The twist: every word in a row builds your **streak** (up to ×2), longer words
pay a length bonus, **gold letters** pay double, and a **★ wild tile** stands
for any letter you need. Reach the level target (150 points, then 300, …)
before the 2:00 clock runs out to level up: +30 seconds and a higher target.
A **Hint** (−25 points) lights up a word hiding on the board. Invalid words
cost 5 points and break your streak. Best score is kept on your device.

- `main.ts` is the entrypoint (Node 22, stdlib only): it copies `game/` and
  `screenshots/` to `/output` and writes `dossier.json` with the vendored
  make.fun library.
- `game/` is plain static files — no build step, no network, no libraries:
  `index.html` + `style.css` and ES modules under `src/` (one job each:
  `words.js` dictionary, `grid.js` board + gravity, `game.js` rules + scoring,
  `render.js` DOM drawing, `input.js` mouse/touch/keyboard, `sound.js`
  synthesized WebAudio blips, `main.js` bootstrap + `?shot=` presets).
- `screenshots/` holds 4 real renders of the game running (title, a word
  being traced, round clear, time's up). `shots.json` lists them.

## Run it

```sh
python3 -m http.server 8000 --directory game
# open http://localhost:8000
```

Mouse / touch: drag letters, release to submit. Keyboard: arrow keys move,
Enter traces / submits, Backspace steps back, H hints, P pauses, Esc cancels
the trace.
