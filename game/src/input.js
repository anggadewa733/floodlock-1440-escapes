// Keyboard + mouse snapshot: the frame loop drains clicks and keys, so
// input never mutates game state from inside an event handler.

export function createInput(canvas, viewW, viewH) {
  const input = {
    mouse: { x: -99, y: -99 },
    clicks: [],
    keys: [],
    attach() {
      const toView = (e) => {
        const rect = canvas.getBoundingClientRect();
        return {
          x: (e.clientX - rect.left) / rect.width * viewW,
          y: (e.clientY - rect.top) / rect.height * viewH,
        };
      };
      canvas.addEventListener('mousemove', (e) => { input.mouse = toView(e); });
      canvas.addEventListener('mousedown', (e) => { input.clicks.push(toView(e)); });
      window.addEventListener('keydown', (e) => {
        if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Tab', ' '].includes(e.key)) {
          e.preventDefault();
        }
        input.keys.push(e.key);
      });
    },
    drainClicks() { const c = input.clicks; input.clicks = []; return c; },
    drainKeys() { const k = input.keys; input.keys = []; return k; },
  };
  return input;
}

export function pointInRect(p, r) {
  return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
}
