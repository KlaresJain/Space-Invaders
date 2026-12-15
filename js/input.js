'use strict';
// Tastatur, Maus und Touch.
const Input = (() => {
  const down = new Set();
  const pressed = new Set();
  const pointer = { x: W / 2, y: H / 2, down: false, clicked: false, moved: false, used: false };
  let canvas = null;

  const BLOCK = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter']);

  function onKey(e, isDown) {
    const code = e.code || e.key;
    if (BLOCK.has(code)) e.preventDefault();
    if (isDown) {
      if (!down.has(code)) pressed.add(code);
      down.add(code);
      Audio8.ensure();
    } else {
      down.delete(code);
    }
  }

  function toGame(e) {
    const r = canvas.getBoundingClientRect();
    pointer.x = ((e.clientX - r.left) / r.width) * W;
    pointer.y = ((e.clientY - r.top) / r.height) * H;
  }

  function attach(c) {
    canvas = c;
    window.addEventListener('keydown', (e) => onKey(e, true));
    window.addEventListener('keyup', (e) => onKey(e, false));
    window.addEventListener('blur', () => {
      down.clear();
      pointer.down = false;
    });
    c.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      c.focus();
      toGame(e);
      pointer.down = true;
      pointer.moved = true;
      pointer.used = true;
      Audio8.ensure();
      try {
        c.setPointerCapture(e.pointerId);
      } catch (err) {
        /* ignorieren */
      }
    });
    c.addEventListener('pointermove', (e) => {
      toGame(e);
      pointer.moved = true;
    });
    const up = (e) => {
      if (pointer.down) {
        toGame(e);
        pointer.clicked = true;
      }
      pointer.down = false;
    };
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', () => {
      pointer.down = false;
    });
    c.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  return {
    pointer,
    attach,
    isDown: (...codes) => codes.some((c) => down.has(c)),
    wasPressed: (...codes) => codes.some((c) => pressed.has(c)),
    endFrame() {
      pressed.clear();
      pointer.clicked = false;
      pointer.moved = false;
    },
  };
})();
