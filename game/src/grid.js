// grid.js — the letter board: tiles, gravity, paths and word checks.
// The board is SIZE x SIZE. A tile holds a letter, or the wild star ★ which
// counts as any letter the player needs. Golden tiles pay double.

import { LETTER_FREQ, PREFIX_SET, WORD_SET } from './words.js';

export const SIZE = 6;
export const GOLD_CHANCE = 0.06; // a new tile is golden this often
export const WILD_CHANCE = 0.02; // a new tile is a wild star this often

// Small deterministic RNG (mulberry32) so screenshot presets and tests can
// replay the exact same board. A live game seeds it from Math.random.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FREQ_BAG = [];
for (const [letter, weight] of Object.entries(LETTER_FREQ)) {
  for (let i = 0; i < weight; i++) FREQ_BAG.push(letter);
}

export function randomLetter(rng) {
  return FREQ_BAG[Math.floor(rng() * FREQ_BAG.length)];
}

// A tile: { letter, gold, wild, id }. id is stable across falls so the
// renderer can animate a tile instead of redrawing the whole board.
let nextTileId = 1;
export function makeTile(rng) {
  const roll = rng();
  if (roll < WILD_CHANCE) return { letter: '★', gold: false, wild: true, id: nextTileId++ };
  const gold = rng() < GOLD_CHANCE;
  return { letter: randomLetter(rng), gold, wild: false, id: nextTileId++ };
}

export function newGrid(rng) {
  const grid = [];
  for (let r = 0; r < SIZE; r++) {
    const row = [];
    for (let c = 0; c < SIZE; c++) row.push(makeTile(rng));
    grid.push(row);
  }
  return grid;
}

// Two cells are neighbours when they touch, diagonals included, and are not
// the same cell. A path may never reuse a cell.
export function isNeighbour(a, b) {
  const dr = Math.abs(a.r - b.r);
  const dc = Math.abs(a.c - b.c);
  return dr <= 1 && dc <= 1 && (dr + dc) > 0;
}

export function pathKey(path) {
  return path.map((p) => `${p.r},${p.c}`).join('|');
}

// The letters a path spells. Wild stars are left as ★ for the caller to fill.
export function pathLetters(grid, path) {
  return path.map((p) => grid[p.r][p.c].letter).join('');
}

// Does this path spell a dictionary word? A wild star may stand for any
// letter, so a path with wilds is tried against every completion: a word
// matches when every non-wild letter lines up and the wilds fill the rest.
export function pathIsWord(grid, path) {
  if (path.length < 3) return null;
  const letters = path.map((p) => grid[p.r][p.c]);
  const wilds = letters.filter((t) => t.wild).length;
  if (wilds === 0) {
    const word = letters.map((t) => t.letter).join('').toLowerCase();
    return WORD_SET.has(word) ? word : null;
  }
  // With wilds, brute-force the completions: few wilds, short words, cheap.
  const slots = letters.map((t) => (t.wild ? null : t.letter.toLowerCase()));
  const alphabet = 'abcdefghijklmnopqrstuvwxyz';
  const tryFill = (i, built) => {
    if (i === slots.length) return WORD_SET.has(built) ? built : null;
    if (slots[i] !== null) return tryFill(i + 1, built + slots[i]);
    for (const ch of alphabet) {
      const hit = tryFill(i + 1, built + ch);
      if (hit) return hit;
    }
    return null;
  };
  return tryFill(0, '');
}

// Remove the path's tiles, let the tiles above fall, and drop fresh tiles in
// at the top. Returns the list of tiles that fell, for the renderer.
export function clearPath(grid, path, rng) {
  const removed = new Set(path.map((p) => `${p.r},${p.c}`));
  const moved = [];
  for (let c = 0; c < SIZE; c++) {
    let write = SIZE - 1;
    for (let r = SIZE - 1; r >= 0; r--) {
      if (!removed.has(`${r},${c}`)) {
        if (write !== r) {
          grid[write][c] = grid[r][c];
          moved.push({ tile: grid[write][c], fromR: r, toR: write, col: c });
        }
        write--;
      }
    }
    for (let r = write; r >= 0; r--) {
      const tile = makeTile(rng);
      grid[r][c] = tile;
      moved.push({ tile, fromR: -1 - (write - r), toR: r, col: c });
    }
  }
  return moved;
}

// Find one word the board can spell right now, for the Hint button.
// Depth-first search over paths, pruning any prefix no dictionary word has.
export function findWord(grid) {
  const best = { word: null, path: null };
  const visited = Array.from({ length: SIZE }, () => Array(SIZE).fill(false));

  const dfs = (r, c, path, built) => {
    if (best.word && best.word.length >= 6) return; // longest is good enough
    const tile = grid[r][c];
    const letter = tile.wild ? null : tile.letter.toLowerCase();
    visited[r][c] = true;
    path.push({ r, c });
    if (letter === null) {
      // A wild tile: any continuation is possible, so keep searching below
      // without pruning, but only while the path is still short.
      if (path.length < 6) {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            const nr = r + dr, nc = c + dc;
            if (nr < 0 || nr >= SIZE || nc < 0 || nc >= SIZE || visited[nr][nc]) continue;
            dfs(nr, nc, path, built + '?');
          }
        }
      }
    } else {
      const next = built + letter;
      if (WORD_SET.has(next) && next.length >= 3) {
        if (!best.word || next.length > best.word.length) {
          best.word = next;
          best.path = [...path];
        }
      }
      if (PREFIX_SET.has(next) && path.length < 6) {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            const nr = r + dr, nc = c + dc;
            if (nr < 0 || nr >= SIZE || nc < 0 || nc >= SIZE || visited[nr][nc]) continue;
            dfs(nr, nc, path, next);
          }
        }
      }
    }
    path.pop();
    visited[r][c] = false;
  };

  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      dfs(r, c, [], '');
      if (best.word && best.word.length >= 6) return best;
    }
  }
  return best;
}

// Count how many words of 3+ letters the board holds (used by tests and by
// the reshuffle guard so a fresh board is never barren).
export function countWords(grid, limit = 5) {
  let found = 0;
  const visited = Array.from({ length: SIZE }, () => Array(SIZE).fill(false));
  const dfs = (r, c, built) => {
    if (found >= limit) return;
    const tile = grid[r][c];
    if (tile.wild) return; // wilds complicate counting; plain letters suffice
    const next = built + tile.letter.toLowerCase();
    if (WORD_SET.has(next) && next.length >= 3) found++;
    if (!PREFIX_SET.has(next)) return;
    visited[r][c] = true;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr, nc = c + dc;
        if (nr < 0 || nr >= SIZE || nc < 0 || nc >= SIZE || visited[nr][nc]) continue;
        dfs(nr, nc, next);
        if (found >= limit) return;
      }
    }
    visited[r][c] = false;
  };
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      dfs(r, c, '');
      if (found >= limit) return found;
    }
  }
  return found;
}
