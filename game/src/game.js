// game.js — WORDFALL's rules: rounds, scoring, streaks, levels, hints.
// A round lasts ROUND_SECONDS. Spell words of 3+ letters by tracing adjacent
// tiles; cleared tiles fall away and fresh letters drop in. Reach the level
// target before the clock runs out to level up: +30 seconds and a richer
// board. The round ends when the clock hits zero.

import { LETTER_VALUE, lengthMultiplier } from './words.js';
import { SIZE, clearPath, countWords, findWord, isNeighbour, makeRng, newGrid, pathIsWord } from './grid.js';

export const ROUND_SECONDS = 120;
export const LEVEL_BONUS_SECONDS = 30;
export const MIN_WORD = 3;
export const HINT_COST = 25;
export const HINT_COOLDOWN_MS = 3000;
export const INVALID_PENALTY = 5;

// Level targets: the score a round's level asks for before it levels up.
export function levelTarget(level) {
  return 150 + (level - 1) * 150;
}

// Streak multiplier: each valid word in a row adds 10%, capped at double.
export function streakMultiplier(streak) {
  return Math.min(2, 1 + 0.1 * streak);
}

// Score one finished word: letter values (golden tiles pay double) times
// the length bonus, times the streak multiplier, rounded down.
export function scoreWord(grid, path, word, streak) {
  let base = 0;
  for (const p of path) {
    const tile = grid[p.r][p.c];
    const value = tile.wild ? 5 : (LETTER_VALUE[tile.letter] ?? 1);
    base += tile.gold ? value * 2 : value;
  }
  return Math.floor(base * lengthMultiplier(word.length) * streakMultiplier(streak));
}

export function createGame(seed) {
  const rng = makeRng(seed ?? Math.floor(Math.random() * 2 ** 31));
  let grid = newGrid(rng);
  // Never start a player on a barren board: reshuffle until words exist.
  let guard = 0;
  while (countWords(grid, 3) < 3 && guard < 20) {
    grid = newGrid(rng);
    guard++;
  }
  return {
    screen: 'title', // title | playing | paused | over
    grid,
    rng,
    path: [], // selected cells, in trace order
    score: 0,
    level: 1,
    levelScore: 0, // points earned toward this level's target
    target: levelTarget(1),
    targetMet: false, // the level target was reached at least once
    streak: 0,
    bestStreak: 0,
    wordsFound: 0,
    bestWord: null, // { word, points }
    timeLeft: ROUND_SECONDS,
    hintCooldownUntil: 0,
    hintPath: null,
    message: '', // feedback line under the board
    messageKind: '', // '' | 'good' | 'bad' | 'info'
    muted: false,
    best: 0, // best score, loaded from localStorage by main.js
    lastGain: null, // { points, word } shown as a floating +N
    shakeAt: 0, // timestamp of the last invalid word, for the shake animation
    won: false,
  };
}

export function startRound(game) {
  game.screen = 'playing';
  game.score = 0;
  game.level = 1;
  game.levelScore = 0;
  game.target = levelTarget(1);
  game.targetMet = false;
  game.streak = 0;
  game.bestStreak = 0;
  game.wordsFound = 0;
  game.bestWord = null;
  game.timeLeft = ROUND_SECONDS;
  game.path = [];
  game.hintPath = null;
  game.message = 'Trace letters to spell a word — 3 letters or more!';
  game.messageKind = 'info';
  game.won = false;
  game.lastGain = null;
}

// Add a cell to the trace. Returns false when the cell cannot follow the
// path (not adjacent, or already used).
export function traceCell(game, r, c) {
  if (game.screen !== 'playing') return false;
  if (game.path.length === 0) {
    game.path = [{ r, c }];
    return true;
  }
  const last = game.path[game.path.length - 1];
  if (last.r === r && last.c === c) return true; // resting on the same tile
  // Tapping the second-to-last cell steps the trace back one.
  const prev = game.path[game.path.length - 2];
  if (prev && prev.r === r && prev.c === c) {
    game.path.pop();
    return true;
  }
  if (game.path.some((p) => p.r === r && p.c === c)) return false;
  if (!isNeighbour(last, { r, c })) return false;
  game.path.push({ r, c });
  return true;
}

export function clearTrace(game) {
  game.path = [];
}

// Submit the traced path as a word. Returns an outcome object the renderer
// and sound code read: { ok, word?, points?, reason? }.
export function submitWord(game) {
  if (game.screen !== 'playing') return { ok: false, reason: 'not-playing' };
  if (game.path.length < MIN_WORD) {
    game.message = `Too short — words need at least ${MIN_WORD} letters.`;
    game.messageKind = 'bad';
    game.streak = 0;
    game.shakeAt = Date.now();
    game.path = [];
    return { ok: false, reason: 'too-short' };
  }
  const word = pathIsWord(game.grid, game.path);
  if (!word) {
    game.score = Math.max(0, game.score - INVALID_PENALTY);
    game.message = `Not a word — −${INVALID_PENALTY} points, streak lost.`;
    game.messageKind = 'bad';
    game.streak = 0;
    game.shakeAt = Date.now();
    game.path = [];
    return { ok: false, reason: 'not-a-word' };
  }
  const points = scoreWord(game.grid, game.path, word, game.streak);
  const path = [...game.path];
  clearPath(game.grid, path, game.rng);
  game.score += points;
  game.levelScore += points;
  game.wordsFound++;
  game.streak++;
  game.bestStreak = Math.max(game.bestStreak, game.streak);
  if (!game.bestWord || points > game.bestWord.points) {
    game.bestWord = { word, points };
  }
  game.lastGain = { points, word };
  game.path = [];
  game.hintPath = null;

  const mult = streakMultiplier(game.streak - 1);
  game.message = `${word.toUpperCase()} — +${points} points${game.streak > 1 ? ` · streak ×${mult.toFixed(1)}` : ''}`;
  game.messageKind = 'good';

  // Level up: target met, bank the bonus time and raise the bar.
  if (game.levelScore >= game.target) {
    game.targetMet = true;
    game.won = true;
    game.level++;
    game.levelScore = 0;
    game.target = levelTarget(game.level);
    game.timeLeft += LEVEL_BONUS_SECONDS;
    game.message = `LEVEL ${game.level}! Target met — +${LEVEL_BONUS_SECONDS}s on the clock.`;
    game.messageKind = 'good';
  }
  return { ok: true, word, points, path };
}

// One second of clock. Returns true when the round just ended.
export function tick(game) {
  if (game.screen !== 'playing') return false;
  game.timeLeft--;
  if (game.timeLeft <= 0) {
    game.timeLeft = 0;
    game.screen = 'over';
    game.path = [];
    game.hintPath = null;
    return true;
  }
  return false;
}

// Spend points on a hint: highlight one word the board can spell.
// Returns the path, or null when on cooldown or too broke to afford it.
export function useHint(game) {
  if (game.screen !== 'playing') return null;
  const now = Date.now();
  if (now < game.hintCooldownUntil) return null;
  if (game.score < HINT_COST) {
    game.message = `A hint costs ${HINT_COST} points — keep spelling!`;
    game.messageKind = 'bad';
    return null;
  }
  const found = findWord(game.grid);
  if (!found.word) {
    game.message = 'No word on this board — reshuffling!';
    game.messageKind = 'info';
    reshuffle(game);
    return null;
  }
  game.score -= HINT_COST;
  game.hintCooldownUntil = now + HINT_COOLDOWN_MS;
  game.hintPath = found.path;
  game.message = `Hint: a ${found.word.length}-letter word is hiding — trace the glowing tiles!`;
  game.messageKind = 'info';
  return found.path;
}

// Fresh letters across the whole board, keeping the score and clock.
export function reshuffle(game) {
  let grid = newGrid(game.rng);
  let guard = 0;
  while (countWords(grid, 3) < 3 && guard < 20) {
    grid = newGrid(game.rng);
    guard++;
  }
  game.grid = grid;
  game.path = [];
  game.hintPath = null;
}

export function togglePause(game) {
  if (game.screen === 'playing') {
    game.screen = 'paused';
    game.path = [];
  } else if (game.screen === 'paused') {
    game.screen = 'playing';
  }
}

// The letters the current trace spells, with ★ shown as-is.
export function traceWord(game) {
  return game.path.map((p) => game.grid[p.r][p.c].letter).join('');
}
