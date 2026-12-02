// input.js — mouse, touch and keyboard play.
// Pointer drag traces a word: press a tile to start, drag over neighbours,
// release to submit. Keyboard: arrows move a focus cell, Enter traces it,
// Backspace steps back, Escape cancels.

import { SIZE } from './grid.js';
import { clearTrace, submitWord, traceCell, useHint } from './game.js';

export function wireInput(game, render, sound, onSubmit) {
  let dragging = false;
  let focus = { r: 2, c: 2 };

  const refresh = () => {
    render.paintTiles(game);
    render.updateHud(game);
  };

  const onTileDown = (e, r, c) => {
    if (game.screen !== 'playing') return;
    e.preventDefault();
    dragging = true;
    traceCell(game, r, c);
    focus = { r, c };
    sound.tick();
    refresh();
  };

  const onTileEnter = (e, r, c) => {
    if (!dragging || game.screen !== 'playing') return;
    if (traceCell(game, r, c)) {
      focus = { r, c };
      sound.tick();
      refresh();
    }
  };

  const onTileUp = () => {
    if (!dragging) return;
    dragging = false;
    if (game.path.length > 0) {
      const result = submitWord(game);
      if (result.ok) {
        sound.good();
        render.logWord(game, result);
        onSubmit(result);
      } else {
        sound.bad();
      }
      refresh();
    }
  };

  render.buildBoard(game, onTileDown, onTileEnter, onTileUp);

  const board = render.getElements().board;
  board.addEventListener('pointerleave', () => {
    if (dragging) onTileUp();
  });
  // A click without a drag still submits: pointerup fires on the tile.
  board.addEventListener('contextmenu', (e) => e.preventDefault());

  document.addEventListener('keydown', (e) => {
    if (game.screen === 'title' || game.screen === 'over') {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        document.getElementById('overlay-btn').click();
      }
      return;
    }
    if (e.key === 'p' || e.key === 'P') {
      document.getElementById('pause-btn').click();
      return;
    }
    if (game.screen !== 'playing') return;
    if (e.key === 'h' || e.key === 'H') {
      useHint(game);
      refresh();
      return;
    }
    if (e.key === 'Escape') {
      clearTrace(game);
      refresh();
      return;
    }
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (game.path.length > 0) {
        const result = submitWord(game);
        if (result.ok) {
          sound.good();
          render.logWord(game, result);
          onSubmit(result);
        } else {
          sound.bad();
        }
      } else {
        traceCell(game, focus.r, focus.c);
      }
      refresh();
      return;
    }
    if (e.key === 'Backspace') {
      e.preventDefault();
      game.path.pop();
      refresh();
      return;
    }
    const moves = {
      ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1],
    };
    const move = moves[e.key];
    if (move) {
      e.preventDefault();
      focus = {
        r: Math.max(0, Math.min(SIZE - 1, focus.r + move[0])),
        c: Math.max(0, Math.min(SIZE - 1, focus.c + move[1])),
      };
      const btn = board.children[focus.r * SIZE + focus.c];
      btn.focus();
    }
  });

  // Buttons.
  render.getElements().hintBtn.addEventListener('click', () => {
    if (useHint(game)) sound.good();
    refresh();
  });
  render.getElements().pauseBtn.addEventListener('click', () => {
    import('./game.js').then(({ togglePause }) => {
      togglePause(game);
      render.showOverlay(game);
      render.updateHud(game);
    });
  });
  render.getElements().soundBtn.addEventListener('click', () => {
    game.muted = !game.muted;
    render.updateHud(game);
  });
  render.getElements().newBtn.addEventListener('click', () => {
    import('./game.js').then(({ startRound, reshuffle }) => {
      reshuffle(game);
      startRound(game);
      render.clearLog();
      render.buildBoard(game, onTileDown, onTileEnter, onTileUp);
      render.showOverlay(game);
      refresh();
    });
  });
  render.getElements().overlayBtn.addEventListener('click', () => {
    if (game.screen === 'title' || game.screen === 'over') {
      import('./game.js').then(({ startRound, reshuffle }) => {
        if (game.screen === 'over') reshuffle(game);
        startRound(game);
        render.clearLog();
        render.buildBoard(game, onTileDown, onTileEnter, onTileUp);
        render.showOverlay(game);
        refresh();
      });
    } else if (game.screen === 'paused') {
      import('./game.js').then(({ togglePause }) => {
        togglePause(game);
        render.showOverlay(game);
        refresh();
      });
    }
  });
}
