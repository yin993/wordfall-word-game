// render.js — draws WORDFALL's board and screens into the DOM.
// Tiles are plain buttons so the game plays with mouse, touch and keyboard;
// the board is rebuilt only when the grid itself changes, and classes carry
// the selection, hint and gold states between rebuilds.

import { SIZE } from './grid.js';
import { levelTarget, traceWord } from './game.js';

let tileEls = [];
let els = {};
let lastGainShown = null; // the last +N already animated, so the clock tick
// (which re-runs updateHud every second) does not replay it.

export function bindElements(document) {
  els = {
    score: document.getElementById('score'),
    best: document.getElementById('best'),
    level: document.getElementById('level'),
    targetFill: document.getElementById('target-fill'),
    targetText: document.getElementById('target-text'),
    timer: document.getElementById('timer'),
    streak: document.getElementById('streak'),
    word: document.getElementById('current-word'),
    wordHint: document.getElementById('word-hint'),
    message: document.getElementById('message'),
    board: document.getElementById('board'),
    log: document.getElementById('found-log'),
    overlay: document.getElementById('overlay'),
    overlayTitle: document.getElementById('overlay-title'),
    overlayBody: document.getElementById('overlay-body'),
    overlayBtn: document.getElementById('overlay-btn'),
    gain: document.getElementById('gain'),
    hintBtn: document.getElementById('hint-btn'),
    pauseBtn: document.getElementById('pause-btn'),
    soundBtn: document.getElementById('sound-btn'),
    newBtn: document.getElementById('new-btn'),
  };
  return els;
}

export function getElements() {
  return els;
}

// Build the 36 tile buttons once per board; handlers come from input.js.
export function buildBoard(game, onTileDown, onTileEnter, onTileUp) {
  els.board.innerHTML = '';
  tileEls = [];
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const tile = game.grid[r][c];
      const btn = document.createElement('button');
      btn.className = 'tile';
      btn.type = 'button';
      btn.dataset.r = String(r);
      btn.dataset.c = String(c);
      btn.setAttribute('aria-label', `Row ${r + 1} column ${c + 1}`);
      btn.addEventListener('pointerdown', (e) => onTileDown(e, r, c));
      btn.addEventListener('pointerenter', (e) => onTileEnter(e, r, c));
      btn.addEventListener('pointerup', (e) => onTileUp(e, r, c));
      els.board.appendChild(btn);
      tileEls.push(btn);
    }
  }
  paintTiles(game);
}

// Paint letters and classes onto the existing buttons.
export function paintTiles(game) {
  const hintSet = new Set((game.hintPath ?? []).map((p) => `${p.r},${p.c}`));
  const pathSet = new Set(game.path.map((p) => `${p.r},${p.c}`));
  const pathOrder = new Map(game.path.map((p, i) => [`${p.r},${p.c}`, i + 1]));
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const tile = game.grid[r][c];
      const btn = tileEls[r * SIZE + c];
      const key = `${r},${c}`;
      btn.textContent = tile.letter;
      btn.classList.toggle('gold', tile.gold && !tile.wild);
      btn.classList.toggle('wild', tile.wild);
      btn.classList.toggle('selected', pathSet.has(key));
      btn.classList.toggle('hint', hintSet.has(key) && !pathSet.has(key));
      const order = pathOrder.get(key);
      btn.style.setProperty('--order', order ? String(order) : '0');
      if (order) btn.setAttribute('data-order', String(order));
      else btn.removeAttribute('data-order');
    }
  }
}

function fmtTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function updateHud(game) {
  els.score.textContent = String(game.score);
  els.best.textContent = String(Math.max(game.best, game.score));
  els.level.textContent = String(game.level);
  const pct = Math.min(100, (game.levelScore / game.target) * 100);
  els.targetFill.style.width = `${pct}%`;
  els.targetText.textContent = `${game.levelScore} / ${game.target} to level ${game.level + 1}`;
  els.timer.textContent = fmtTime(game.timeLeft);
  els.timer.classList.toggle('low', game.timeLeft <= 15 && game.screen === 'playing');
  els.streak.textContent = game.streak > 1 ? `🔥 ×${game.streak}` : '';
  const word = traceWord(game);
  els.word.textContent = word || '—';
  els.wordHint.textContent = word.length >= 3 ? 'Enter / release to submit' : `${word.length}/3 letters min`;
  els.message.textContent = game.message;
  els.message.className = `message ${game.messageKind}`;
  els.hintBtn.disabled = game.screen !== 'playing' || game.score < 25;
  els.pauseBtn.textContent = game.screen === 'paused' ? '▶ Resume' : '⏸ Pause';
  els.soundBtn.textContent = game.muted ? '🔇 Sound off' : '🔊 Sound on';
  if (game.lastGain && game.lastGain !== lastGainShown) {
    lastGainShown = game.lastGain;
    els.gain.textContent = `+${game.lastGain.points} ${game.lastGain.word.toUpperCase()}`;
    els.gain.classList.remove('pop');
    void els.gain.offsetWidth; // restart the animation
    els.gain.classList.add('pop');
  }
  const shake = Date.now() - game.shakeAt < 400;
  els.board.classList.toggle('shake', shake);
}

export function logWord(game, entry) {
  const li = document.createElement('li');
  li.textContent = `${entry.word.toUpperCase()}  +${entry.points}`;
  els.log.prepend(li);
  while (els.log.children.length > 6) els.log.removeChild(els.log.lastChild);
}

export function clearLog() {
  els.log.innerHTML = '';
}

// Overlay screens: title (how to play), paused, and round over.
export function showOverlay(game) {
  const o = els.overlay;
  if (game.screen === 'playing') {
    o.classList.add('hidden');
    return;
  }
  o.classList.remove('hidden');
  if (game.screen === 'title') {
    els.overlayTitle.textContent = 'WORDFALL';
    els.overlayBody.innerHTML = `
      <p class="tagline">Letters rain. Words pay. Beat the clock.</p>
      <p><b>How to play:</b> drag across touching letters — up, down, sideways or
      diagonal — to spell a word of <b>3 letters or more</b>, then release to score it.
      Cleared letters fall away and fresh ones drop in.</p>
      <p><b>The twist:</b> every word in a row builds your <b>streak</b> (up to ×2),
      longer words pay a length bonus, <span class="gold-text">gold letters</span> pay
      double, and a <b>★ wild tile</b> stands for any letter you need.</p>
      <p><b>Level up:</b> reach <b>${levelTarget(1)} points</b> before the 2:00 clock runs
      out for +30 seconds and a higher target. <b>Hint</b> costs 25 points and lights
      up a word hiding on the board.</p>
      <p class="controls">Mouse / touch: drag letters &nbsp;·&nbsp; Keyboard: arrows + Enter &nbsp;·&nbsp;
      H: hint &nbsp;·&nbsp; P: pause &nbsp;·&nbsp; Esc: cancel trace</p>`;
    els.overlayBtn.textContent = '▶ Start playing';
  } else if (game.screen === 'paused') {
    els.overlayTitle.textContent = 'PAUSED';
    els.overlayBody.innerHTML = '<p>Take a breath. The clock is stopped.</p>';
    els.overlayBtn.textContent = '▶ Resume';
  } else {
    const won = game.won;
    els.overlayTitle.textContent = won ? '🏆 ROUND CLEAR!' : "⏱ TIME'S UP";
    els.overlayBody.innerHTML = `
      <p class="big-score">${game.score} <span>points</span></p>
      <p>${won ? 'You beat the level target — the board bows to you.' : 'The clock ran out before the target fell. So close.'}</p>
      <p>Level reached: <b>${game.level}</b> &nbsp;·&nbsp; Words found: <b>${game.wordsFound}</b><br>
      Best streak: <b>×${game.bestStreak}</b> &nbsp;·&nbsp; Best word: <b>${game.bestWord ? `${game.bestWord.word.toUpperCase()} (+${game.bestWord.points})` : '—'}</b></p>
      <p>Best score: <b>${Math.max(game.best, game.score)}</b></p>`;
    els.overlayBtn.textContent = '↻ Play again';
  }
}
