// main.js — WORDFALL bootstrap: wires the game, the clock and the screens.
// ?shot=title|play|win|over presets a state for screenshots (a fixed seed
// makes the board the same every time); a plain load opens the title screen.

import { createGame, startRound, tick } from './game.js';
import { findWord } from './grid.js';
import * as render from './render.js';
import { wireInput } from './input.js';
import { createSound } from './sound.js';

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') ?? '') || 20261203;

const game = createGame(shot ? seed : undefined);
try {
  game.best = Number(localStorage.getItem('wordfall-best') ?? 0) || 0;
} catch {
  game.best = 0;
}

const sound = createSound(game);
render.bindElements(document);

let lastLevel = game.level;
wireInput(game, render, sound, (result) => {
  if (game.level > lastLevel) {
    sound.levelUp();
    lastLevel = game.level;
  }
});

// The clock: one tick a second while a round is playing.
setInterval(() => {
  if (game.screen !== 'playing') return;
  if (tick(game)) {
    sound.over();
    const best = Math.max(game.best, game.score);
    game.best = best;
    try {
      localStorage.setItem('wordfall-best', String(best));
    } catch {
      // Private mode or no storage: the score still shows this round.
    }
    render.showOverlay(game);
  }
  render.updateHud(game);
}, 1000);

function applyShot() {
  if (shot === 'title') {
    game.screen = 'title';
  } else if (shot === 'play') {
    startRound(game);
    game.score = 86;
    game.levelScore = 86;
    game.level = 1;
    game.streak = 3;
    game.bestStreak = 3;
    game.wordsFound = 4;
    game.timeLeft = 84;
    game.bestWord = { word: 'garden', points: 42 };
    game.message = 'GARDEN — +42 points · streak ×1.2';
    game.messageKind = 'good';
    // Trace a real word on this seeded board so the screenshot shows a
    // live selection with its letters lit.
    const found = findWord(game.grid);
    if (found.path) game.path = found.path;
  } else if (shot === 'win') {
    startRound(game);
    game.score = 214;
    game.level = 2;
    game.wordsFound = 9;
    game.bestStreak = 5;
    game.streak = 5;
    game.bestWord = { word: 'puzzle', points: 68 };
    game.won = true;
    game.targetMet = true;
    game.timeLeft = 0;
    game.screen = 'over';
  } else if (shot === 'over') {
    startRound(game);
    game.score = 97;
    game.level = 1;
    game.wordsFound = 5;
    game.bestStreak = 2;
    game.bestWord = { word: 'brave', points: 30 };
    game.won = false;
    game.timeLeft = 0;
    game.screen = 'over';
  }
  render.showOverlay(game);
  render.updateHud(game);
  render.paintTiles(game);
}

applyShot();
