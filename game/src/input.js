// Keyboard + mouse. Tracks held keys, edge presses, and the mouse
// position in screen and world space. One instance per game.
export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set(); // edge: consumed by the game each frame
  const mouse = { x: 0, y: 0, down: false, clicked: false, worldX: 0, worldY: 0 };

  const keyName = (e) => {
    const k = e.key;
    if (k === ' ') return 'Space';
    if (k.length === 1) return k.toLowerCase();
    return k; // ArrowUp, Shift, Escape, Enter, ...
  };

  const onKeyDown = (e) => {
    const k = keyName(e);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(k)) e.preventDefault();
    if (!keys.has(k)) pressed.add(k);
    keys.add(k);
  };
  const onKeyUp = (e) => keys.delete(keyName(e));
  const onMouseMove = (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top;
  };
  const onMouseDown = (e) => {
    if (e.button !== 0) return;
    mouse.down = true; mouse.clicked = true;
    onMouseMove(e);
  };
  const onMouseUp = () => { mouse.down = false; };
  const onBlur = () => { keys.clear(); mouse.down = false; };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  return {
    keys, mouse,
    held(k) { return keys.has(k); },
    // True once, on the frame the key went down — and consumed on read,
    // so a frame that runs two fixed steps never toggles twice.
    wasPressed(k) {
      if (!pressed.has(k)) return false;
      pressed.delete(k);
      return true;
    },
    // Same consume-on-read for the mouse button.
    wasClicked() {
      if (!mouse.clicked) return false;
      mouse.clicked = false;
      return true;
    },
    moveVector() {
      let x = 0, y = 0;
      if (keys.has('a') || keys.has('ArrowLeft')) x -= 1;
      if (keys.has('d') || keys.has('ArrowRight')) x += 1;
      if (keys.has('w') || keys.has('ArrowUp')) y -= 1;
      if (keys.has('s') || keys.has('ArrowDown')) y += 1;
      if (x !== 0 && y !== 0) { x *= 0.7071; y *= 0.7071; }
      return { x, y };
    },
    endFrame() { pressed.clear(); mouse.clicked = false; },
  };
}
