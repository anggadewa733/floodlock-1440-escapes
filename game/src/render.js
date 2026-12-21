// Rendering: one room in a single frame, locks/clue/keypad/inventory all visible,
// waterline climbing the walls, full instrument HUD. Canvas 2D, all art in code.

import { TITLE, HOOK, TOTAL_ESCAPES, THEMES, DIFFICULTIES, ENDINGS, HINT_STALL_SECONDS } from './config.js';
import { DIAL_SYMBOLS, VALVE_NAMES, lockLabel } from './rooms.js';
import { currentRoom, totalLocks, scoreBreakdown, gradeFor } from './state.js';

export const ROOM = { x: 36, y: 92, w: 908, h: 492 };
const SIDE = { x: 964, y: 92, w: 280, h: 492 };

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function box(ctx, x, y, w, h, fill, stroke, r = 10) {
  rr(ctx, x, y, w, h, r);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); }
}
function text(ctx, str, x, y, size, color, align = 'left', weight = '700') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
function sans(ctx, str, x, y, size, color, align = 'left', weight = '700') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

// Clickable regions, shared by mouse, keyboard focus and the highlight ring.
export function layoutHotspots(state) {
  const room = currentRoom(state);
  const spots = [
    { id: 'clue', label: `Inspect ${room.theme.clueName} (clue in plain sight)`, rect: { x: 84, y: 150, w: 210, h: 176 } },
    { id: 'hide-a', label: 'Search here', rect: { x: 340, y: 392, w: 190, h: 150 } },
    { id: 'hide-b', label: 'Search here too', rect: { x: 566, y: 372, w: 180, h: 170 } },
    { id: 'door', label: 'Door to the next room →', rect: { x: 776, y: 132, w: 140, h: 352 } },
  ];
  room.locks.forEach((lock, i) => {
    spots.push({
      id: `lock:${i}`, label: lock.open ? `${lock.label} — OPEN` : `Open the ${lock.label.toLowerCase()}`,
      rect: { x: SIDE.x + 14, y: 150 + i * 86, w: SIDE.w - 28, h: 76 },
    });
  });
  const valveLock = room.locks.findIndex((l) => l.type === 'valve' && !l.open);
  if (valveLock >= 0) {
    for (let v = 0; v < 3; v++) {
      spots.push({
        id: `valve:${v}`, label: `Turn ${VALVE_NAMES[v]} valve`,
        rect: { x: 96 + v * 92, y: 452, w: 80, h: 92 },
      });
    }
  }
  spots.push({ id: 'hint', label: 'Hint (only once stalled)', rect: { x: SIDE.x + 14, y: 492, w: SIDE.w - 28, h: 40 } });
  return spots;
}

export function drawGame(ctx, state, time, hoverId) {
  const room = currentRoom(state);
  const theme = room.theme;
  ctx.fillStyle = '#06090d';
  ctx.fillRect(0, 0, 1280, 720);
  drawHud(ctx, state);
  drawRoom(ctx, state, time);
  drawSidePanel(ctx, state);
  drawInventory(ctx, state);
  drawHotspotHighlights(ctx, state, hoverId);
  if (state.panel === 'keypad' || state.panel === 'final') drawKeypadPanel(ctx, state);
  if (state.panel === 'dial') drawDialPanel(ctx, state);
  if (state.panel === 'clue') drawCluePanel(ctx, state);
  if (state.mode === 'menu') drawMenu(ctx, state, time);
  if (state.mode === 'won' || state.mode === 'lost') drawEnd(ctx, state);
  if (state.paused && state.mode === 'playing') {
    box(ctx, 440, 300, 400, 110, 'rgba(4,10,14,0.92)', theme.trim, 16);
    text(ctx, 'PAUSED — the water waits', 640, 340, 30, '#fff', 'center');
    sans(ctx, 'P resume · R restart · M mute · Esc menu', 640, 380, 17, '#cbd5e1', 'center');
  }
}

function drawHud(ctx, state) {
  const room = currentRoom(state);
  const diff = DIFFICULTIES[state.spec.difficulty];
  box(ctx, 16, 12, 1248, 68, '#0b141c', '#1e3a4a', 14);
  text(ctx, TITLE, 36, 38, 34, '#7df9d4');
  sans(ctx, HOOK, 36, 64, 15, '#fbbf24');
  const mins = Math.floor(state.secondsLeft / 60);
  const secs = Math.floor(state.secondsLeft % 60);
  const timerColor = state.secondsLeft < 60 ? '#f87171' : '#fff';
  const items = [
    [`ESCAPE ${state.spec.n}/1,440`, '#7df9d4'],
    [`ROOM ${state.roomIndex + 1}/3 ${room.theme.name}`, '#fff'],
    [`⏱ ${mins}:${String(secs).padStart(2, '0')}`, timerColor],
    [`LOCKS ${state.locksOpened}/${totalLocks(state)}`, '#fff'],
    [`CLUES ${state.cluesFound}`, '#fff'],
    [`SCORE ${state.score}`, '#fbbf24'],
  ];
  let x = 408;
  for (const [label, color] of items) {
    sans(ctx, label, x, 34, 18, color);
    x += ctx.measureText(label).width + 20;
  }
  void TOTAL_ESCAPES;
  // The hook instrument: a fat water bar under the readouts.
  const pct = Math.round(state.waterShown);
  sans(ctx, `WATER ${pct}%`, 430, 64, 17, pct > 75 ? '#f87171' : '#38bdf8');
  box(ctx, 530, 55, 430, 17, '#0c2436', '#155e75', 8);
  const grad = ctx.createLinearGradient(530, 0, 960, 0);
  grad.addColorStop(0, '#0ea5e9'); grad.addColorStop(1, pct > 75 ? '#ef4444' : '#2dd4bf');
  box(ctx, 532, 57, Math.max(8, 426 * state.waterShown / 100), 13, grad, null, 6);
  sans(ctx, `+${diff.floodPerLock}%/lock · wrong +${diff.wrongSurge}% · drain −20%`, 972, 64, 14, '#94a3b8');
}

function drawRoom(ctx, state, time) {
  const room = currentRoom(state);
  const t = room.theme;
  const { x, y, w, h } = ROOM;
  ctx.save();
  rr(ctx, x, y, w, h, 16);
  ctx.clip();
  // Back wall + side walls + floor: one room, single frame.
  const wallGrad = ctx.createLinearGradient(0, y, 0, y + h);
  wallGrad.addColorStop(0, t.wall); wallGrad.addColorStop(1, t.wallDark);
  ctx.fillStyle = wallGrad;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 120, y + 70); ctx.lineTo(x + 120, y + h - 90); ctx.lineTo(x, y + h); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x + w, y); ctx.lineTo(x + w - 120, y + 70); ctx.lineTo(x + w - 120, y + h - 90); ctx.lineTo(x + w, y + h); ctx.closePath(); ctx.fill();
  ctx.fillStyle = t.floor;
  ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x + 120, y + h - 90); ctx.lineTo(x + w - 120, y + h - 90); ctx.lineTo(x + w, y + h); ctx.closePath(); ctx.fill();
  // Wallpaper stripes + wainscot line, tinted per theme.
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 10;
  for (let sx = x + 60; sx < x + w; sx += 72) { ctx.beginPath(); ctx.moveTo(sx, y); ctx.lineTo(sx, y + h - 90); ctx.stroke(); }
  ctx.strokeStyle = t.trim; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x + 110, y + h - 90); ctx.lineTo(x + w - 110, y + h - 90); ctx.stroke();

  drawThemeProps(ctx, state, time);
  drawDoor(ctx, state);
  drawValves(ctx, state);
  drawWater(ctx, state, time);
  // Room name plate.
  box(ctx, x + 18, y + 14, 340, 40, 'rgba(3,8,12,0.78)', t.trim, 10);
  text(ctx, room.name, x + 34, y + 35, 22, '#fff');
  ctx.restore();
  rr(ctx, x, y, w, h, 16);
  ctx.strokeStyle = t.trim; ctx.lineWidth = 3; ctx.stroke();
}

// ---- theme props: five rooms that look nothing alike -----------------------

function drawThemeProps(ctx, state, time) {
  const room = currentRoom(state);
  const t = room.theme;
  if (t.id === 'vault') drawVault(ctx, state, time);
  else if (t.id === 'library') drawLibrary(ctx, state, time);
  else if (t.id === 'attic') drawAttic(ctx, state, time);
  else if (t.id === 'greenhouse') drawGreenhouse(ctx, state, time);
  else drawObservatory(ctx, state, time);
  drawClueProp(ctx, state);
  drawSearchProps(ctx, state, time);
}

function drawClueProp(ctx, state) {
  // The clue, hidden in plain sight, framed and labelled by its own digits.
  const room = currentRoom(state);
  const t = room.theme;
  box(ctx, 84, 150, 210, 176, '#101820', t.accent, 8);
  box(ctx, 96, 162, 186, 128, t.wallDark, null, 4);
  const digits = room.code.split('');
  digits.forEach((d, i) => {
    const cx = 126 + i * (156 / Math.max(1, digits.length - 1 || 1)) * (digits.length > 1 ? 1 : 0);
    const px = digits.length === 1 ? 189 : 120 + i * (138 / (digits.length - 1));
    void cx;
    ctx.fillStyle = t.trim;
    ctx.beginPath(); ctx.ellipse(px, 218 + Math.sin(i * 1.7) * 16, 17, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(px + 15, 218 + Math.sin(i * 1.7) * 16);
    ctx.lineTo(px + 27, 206 + Math.sin(i * 1.7) * 16); ctx.lineTo(px + 27, 230 + Math.sin(i * 1.7) * 16); ctx.closePath(); ctx.fill();
    sans(ctx, d, px, 218 + Math.sin(i * 1.7) * 16, 17, '#06202a', 'center');
  });
  ctx.fillStyle = '#ef4444';
  ctx.beginPath(); ctx.arc(258, 182, 13, 0, Math.PI * 2); ctx.fill();
  sans(ctx, String(room.tideDigit), 258, 182, 16, '#fff', 'center');
  sans(ctx, `CLUE · ${t.clueName}`, 189, 308, 15, t.accent, 'center');
}

function drawSearchProps(ctx, state, time) {
  const room = currentRoom(state);
  const t = room.theme;
  const bob = Math.sin(time * 1.6) * 3;
  // hide-a: crate / desk / trunk / pot / chart table
  box(ctx, 340, 430 + bob * 0.3, 190, 112, '#5b3a1e', '#2e1a0b', 8);
  ctx.strokeStyle = '#2e1a0b'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(340, 430 + bob * 0.3); ctx.lineTo(530, 542 + bob * 0.3);
  ctx.moveTo(530, 430 + bob * 0.3); ctx.lineTo(340, 542 + bob * 0.3); ctx.stroke();
  sans(ctx, state.searchedSpots[`${state.roomIndex}:hide-a`] ? 'SEARCHED' : 'SEARCH ?', 435, 412, 16, '#fde68a', 'center');
  // hide-b: cabinet with drawers
  box(ctx, 566, 372, 180, 170, t.wallDark, t.trim, 8);
  for (let i = 0; i < 3; i++) {
    box(ctx, 582, 388 + i * 50, 148, 40, 'rgba(255,255,255,0.08)', 'rgba(255,255,255,0.25)', 5);
    ctx.fillStyle = t.accent;
    ctx.beginPath(); ctx.arc(656, 408 + i * 50, 6, 0, Math.PI * 2); ctx.fill();
  }
  sans(ctx, state.searchedSpots[`${state.roomIndex}:hide-b`] ? 'SEARCHED' : 'SEARCH ?', 656, 354, 16, '#fde68a', 'center');
}

function drawVault(ctx, state, time) {
  const t = currentRoom(state).theme;
  // Porthole with sea pressing in.
  ctx.fillStyle = '#0b2e3d'; ctx.beginPath(); ctx.arc(560, 215, 72, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#b45309'; ctx.lineWidth = 14; ctx.stroke();
  ctx.fillStyle = 'rgba(56,189,248,0.55)';
  ctx.beginPath(); ctx.arc(560, 215, 62, 0.15 * Math.PI, 0.85 * Math.PI); ctx.fill();
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2;
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath(); ctx.arc(560 + Math.cos(a) * 72, 215 + Math.sin(a) * 72, 5, 0, Math.PI * 2); ctx.fill();
  }
  sans(ctx, 'SEA OUTSIDE', 560, 302, 14, t.glow, 'center');
  // Safe.
  box(ctx, 330, 190, 130, 150, '#134e4a', '#2dd4bf', 10);
  ctx.strokeStyle = '#99f6e4'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(395, 262, 34, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const a = time * 0.2 + i * Math.PI / 2;
    ctx.beginPath(); ctx.moveTo(395, 262); ctx.lineTo(395 + Math.cos(a) * 34, 262 + Math.sin(a) * 34); ctx.stroke();
  }
  sans(ctx, 'SAFE', 395, 172, 15, t.glow, 'center');
  // Pipes along the ceiling, dripping.
  ctx.strokeStyle = '#64748b'; ctx.lineWidth = 16;
  ctx.beginPath(); ctx.moveTo(60, 118); ctx.lineTo(920, 118); ctx.stroke();
  ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(60, 112); ctx.lineTo(920, 112); ctx.stroke();
}

function drawLibrary(ctx, state, time) {
  const t = currentRoom(state).theme;
  // Rotating shelves: three bookcase drums, slowly turning (offset by time).
  for (let s = 0; s < 3; s++) {
    const bx = 330 + s * 150;
    box(ctx, bx, 150, 132, 230, '#2e1a0b', t.trim, 8);
    for (let shelf = 0; shelf < 4; shelf++) {
      for (let b = 0; b < 7; b++) {
        const shift = Math.sin(time * 0.5 + s + shelf) * 3;
        const colors = ['#b91c1c', '#1d4ed8', '#15803d', '#a16207', '#7e22ce', '#0f766e'];
        ctx.fillStyle = colors[(b + shelf * 2 + s) % colors.length];
        ctx.fillRect(bx + 10 + b * 16 + shift, 166 + shelf * 54, 12, 42);
      }
      ctx.fillStyle = '#5b3a1e'; ctx.fillRect(bx + 6, 210 + shelf * 54, 120, 6);
    }
  }
  sans(ctx, 'THE SHELVES ROTATE', 555, 398, 15, t.accent, 'center');
  // Globe.
  ctx.fillStyle = '#1e40af'; ctx.beginPath(); ctx.arc(720, 330, 34, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#22c55e';
  ctx.beginPath(); ctx.ellipse(708, 320, 16, 10, 0.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(734, 342, 12, 8, -0.4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#b45309'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(720, 364); ctx.lineTo(720, 396); ctx.stroke();
}

function drawAttic(ctx, state, time) {
  const t = currentRoom(state).theme;
  // Roof beams.
  ctx.strokeStyle = '#241309'; ctx.lineWidth = 22;
  ctx.beginPath(); ctx.moveTo(60, 190); ctx.lineTo(490, 96); ctx.lineTo(920, 190); ctx.stroke();
  ctx.lineWidth = 14;
  ctx.beginPath(); ctx.moveTo(250, 140); ctx.lineTo(250, 300); ctx.moveTo(730, 140); ctx.lineTo(730, 300); ctx.stroke();
  // Gears, turning.
  const gear = (cx, cy, r, speed, color) => {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(time * speed);
    ctx.fillStyle = color;
    for (let i = 0; i < 9; i++) { ctx.rotate(Math.PI * 2 / 9); ctx.fillRect(r - 8, -7, 18, 14); }
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#241309'; ctx.beginPath(); ctx.arc(0, 0, r * 0.38, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  };
  gear(420, 240, 58, 0.5, '#b45309');
  gear(540, 205, 40, -0.72, '#d97706');
  gear(520, 320, 46, 0.62, '#92400e');
  gear(660, 275, 34, -0.85, '#f59e0b');
  sans(ctx, 'CLOCKWORK', 540, 392, 15, t.accent, 'center');
  // Round window with rain.
  ctx.fillStyle = '#1e293b'; ctx.beginPath(); ctx.arc(700, 180, 46, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#b45309'; ctx.lineWidth = 9; ctx.stroke();
  ctx.strokeStyle = 'rgba(125,211,252,0.8)'; ctx.lineWidth = 2;
  for (let i = 0; i < 7; i++) {
    const rx = 668 + i * 11, ry = 150 + ((time * 90 + i * 37) % 56);
    ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 4, ry + 12); ctx.stroke();
  }
}

function drawGreenhouse(ctx, state, time) {
  const t = currentRoom(state).theme;
  // Glass panes with rain and moonlight.
  for (let p = 0; p < 4; p++) {
    box(ctx, 320 + p * 112, 130, 100, 190, 'rgba(186,230,253,0.16)', 'rgba(187,247,208,0.7)', 4);
    ctx.strokeStyle = 'rgba(125,211,252,0.75)'; ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const rx = 336 + p * 112 + i * 24, ry = 140 + ((time * 110 + i * 53 + p * 31) % 160);
      ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 5, ry + 15); ctx.stroke();
    }
  }
  ctx.fillStyle = '#fef9c3'; ctx.beginPath(); ctx.arc(726, 172, 24, 0, Math.PI * 2); ctx.fill();
  // Plants: monstera leaves and hanging vines.
  const leaf = (cx, cy, r, a, color) => {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(a);
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.ellipse(0, -r, r * 0.55, r, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  };
  for (let i = 0; i < 7; i++) leaf(400 + i * 42, 430, 44 + (i % 3) * 14, -0.7 + i * 0.22, i % 2 ? '#16a34a' : '#22c55e');
  ctx.strokeStyle = '#15803d'; ctx.lineWidth = 4;
  for (let v = 0; v < 5; v++) {
    ctx.beginPath(); ctx.moveTo(360 + v * 90, 120);
    ctx.quadraticCurveTo(380 + v * 90, 210, 352 + v * 90 + Math.sin(time + v) * 8, 280); ctx.stroke();
  }
  sans(ctx, 'RAIN ON GLASS', 540, 340, 15, t.accent, 'center');
}

function drawObservatory(ctx, state, time) {
  const t = currentRoom(state).theme;
  // Dome slit with stars.
  ctx.fillStyle = '#0b1026';
  ctx.beginPath(); ctx.arc(560, 300, 185, Math.PI, 0); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = t.trim; ctx.lineWidth = 5; ctx.stroke();
  for (let i = 0; i < 46; i++) {
    const sx = 400 + ((i * 137) % 320), sy = 140 + ((i * 89) % 140);
    ctx.fillStyle = i % 5 ? '#e0e7ff' : '#f0abfc';
    ctx.beginPath(); ctx.arc(sx, sy, i % 4 ? 1.8 : 3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#fef9c3'; ctx.beginPath(); ctx.arc(660, 175, 20, 0, Math.PI * 2); ctx.fill();
  // Telescope.
  ctx.save(); ctx.translate(560, 380); ctx.rotate(-0.62);
  box(ctx, -16, -150, 34, 160, '#7c3aed', '#ddd6fe', 8);
  box(ctx, -22, -168, 46, 26, '#f0abfc', null, 6);
  ctx.restore();
  ctx.strokeStyle = '#a78bfa'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(560, 390); ctx.lineTo(516, 470); ctx.moveTo(560, 390); ctx.lineTo(606, 470); ctx.stroke();
  sans(ctx, 'THE DOME LEAKS STARLIGHT', 560, 500, 15, t.accent, 'center');
  void time;
}

// ---- door, valves, water ----------------------------------------------------

function drawDoor(ctx, state) {
  const room = currentRoom(state);
  const t = room.theme;
  const allOpen = room.locks.every((l) => l.open);
  box(ctx, 776, 132, 140, 352, allOpen ? '#14532d' : '#1f2937', allOpen ? '#4ade80' : t.accent, 10);
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 3;
  box(ctx, 792, 152, 108, 130, null, 'rgba(255,255,255,0.25)', 6);
  box(ctx, 792, 310, 108, 140, null, 'rgba(255,255,255,0.25)', 6);
  // Three lock medallions on the door itself.
  room.locks.forEach((lock, i) => {
    const cy = 196 + i * 92;
    ctx.fillStyle = lock.open ? '#22c55e' : '#7f1d1d';
    ctx.beginPath(); ctx.arc(846, cy, 27, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = lock.open ? '#bbf7d0' : '#fca5a5'; ctx.lineWidth = 3; ctx.stroke();
    sans(ctx, lock.open ? '✓' : '🔒'.length ? '✕' : '✕', 846, cy + 1, 24, '#fff', 'center');
    sans(ctx, lock.type.toUpperCase(), 846, cy + 40, 13, lock.open ? '#bbf7d0' : '#fecaca', 'center');
  });
  sans(ctx, allOpen ? 'DOOR OPEN →' : 'LOCKED DOOR', 846, 112, 17, allOpen ? '#4ade80' : '#fbbf24', 'center');
}

function drawValves(ctx, state) {
  const room = currentRoom(state);
  const valveLock = room.locks.find((l) => l.type === 'valve');
  if (!valveLock) return;
  const colors = ['#ef4444', '#d97706', '#14b8a6'];
  sans(ctx, valveLock.open ? 'VALVES DRAINED ✓' : 'DRAIN VALVES — order is in the clue', 218, 440, 15, '#bae6fd', 'center');
  for (let v = 0; v < 3; v++) {
    const cx = 136 + v * 92, cy = 498;
    ctx.strokeStyle = colors[v]; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.arc(cx, cy, 30, 0, Math.PI * 2); ctx.stroke();
    for (let s = 0; s < 3; s++) {
      const a = s * Math.PI * 2 / 3 + (state.valveProgress.includes(v) ? 0.9 : 0);
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * 30, cy + Math.sin(a) * 30); ctx.stroke();
    }
    ctx.fillStyle = '#e2e8f0'; ctx.beginPath(); ctx.arc(cx, cy, 8, 0, Math.PI * 2); ctx.fill();
    sans(ctx, VALVE_NAMES[v], cx, cy + 48, 14, colors[v], 'center');
  }
}

function drawWater(ctx, state, time) {
  const { x, y, w, h } = ROOM;
  const depth = (state.waterShown / 100) * h * 0.78;
  const surfaceY = y + h - depth;
  const grad = ctx.createLinearGradient(0, surfaceY, 0, y + h);
  grad.addColorStop(0, 'rgba(14,165,233,0.52)');
  grad.addColorStop(1, 'rgba(2,60,110,0.78)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  for (let px = x; px <= x + w; px += 24) {
    ctx.lineTo(px, surfaceY + Math.sin(time * 2.4 + px * 0.035) * 5);
  }
  ctx.lineTo(x + w, y + h);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(186,230,253,0.95)'; ctx.lineWidth = 3;
  ctx.beginPath();
  for (let px = x; px <= x + w; px += 24) {
    const py = surfaceY + Math.sin(time * 2.4 + px * 0.035) * 5;
    if (px === x) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.stroke();
  // Floating props ride the surface: the flood is physical, not a number.
  const bob = Math.sin(time * 2.1) * 4;
  box(ctx, 452, surfaceY - 26 + bob, 74, 30, '#8a5a2b', '#3f2410', 5);
  sans(ctx, 'crate', 489, surfaceY - 11 + bob, 13, '#fde68a', 'center');
  ctx.fillStyle = '#a7f3d0';
  ctx.beginPath(); ctx.ellipse(660, surfaceY - 8 - bob, 26, 10, 0.2, 0, Math.PI * 2); ctx.fill();
  sans(ctx, 'bottle', 660, surfaceY - 24 - bob, 12, '#d1fae5', 'center');
  // Bubbles.
  ctx.fillStyle = 'rgba(224,242,254,0.75)';
  for (let i = 0; i < 22; i++) {
    const bx = x + 40 + ((i * 173) % (w - 80));
    const by = y + h - ((time * (18 + i * 3) + i * 61) % Math.max(30, depth));
    ctx.beginPath(); ctx.arc(bx, by, 2 + (i % 3), 0, Math.PI * 2); ctx.fill();
  }
  // Waterline label on the wall.
  box(ctx, x + w - 196, surfaceY - 44, 178, 32, 'rgba(3,20,36,0.85)', '#38bdf8', 8);
  sans(ctx, `🌊 WATER ${Math.round(state.waterShown)}%`, x + w - 107, surfaceY - 28, 17, '#bae6fd', 'center');
}

// ---- side panel, inventory, highlights -------------------------------------

function drawSidePanel(ctx, state) {
  const room = currentRoom(state);
  const t = room.theme;
  box(ctx, SIDE.x, SIDE.y, SIDE.w, SIDE.h, '#0b141c', '#1e3a4a', 16);
  text(ctx, 'LOCKS', SIDE.x + 16, SIDE.y + 30, 24, '#fff');
  sans(ctx, `${room.locks.filter((l) => l.open).length}/3 open in this room`, SIDE.x + 110, SIDE.y + 31, 15, '#94a3b8');
  const icons = { keypad: '⌨', key: '🗝', dial: '◎', valve: '✳', item: '⚙', final: '🌊' };
  room.locks.forEach((lock, i) => {
    const ly = 150 + i * 86;
    box(ctx, SIDE.x + 14, ly, SIDE.w - 28, 76,
      lock.open ? 'rgba(21,83,45,0.85)' : 'rgba(69,10,10,0.72)',
      lock.open ? '#4ade80' : '#f87171', 12);
    sans(ctx, icons[lock.type] || '🔒', SIDE.x + 42, ly + 38, 30, '#fff', 'center');
    sans(ctx, lockLabel(lock.type), SIDE.x + 72, ly + 26, 19, '#fff');
    sans(ctx, lock.open ? 'OPEN ✓ — flooded next' : lockHintLine(state, lock),
      SIDE.x + 72, ly + 52, 14, lock.open ? '#bbf7d0' : '#fecaca');
  });
  // Door-direction indicator + minimap of the three rooms.
  sans(ctx, 'ROOMS', SIDE.x + 16, 424, 16, '#94a3b8');
  for (let i = 0; i < 3; i++) {
    const mx = SIDE.x + 16 + i * 84;
    const done = state.escape.rooms[i].locks.every((l) => l.open);
    box(ctx, mx, 440, 72, 38, i === state.roomIndex ? t.wall : '#111c26',
      done ? '#4ade80' : i === state.roomIndex ? t.trim : '#334155', 8);
    sans(ctx, `${i + 1} ${done ? '✓' : i === state.roomIndex ? '●' : '🔒'}`, mx + 36, 459, 17, '#fff', 'center');
  }
  sans(ctx, 'EXIT →', SIDE.x + SIDE.w - 14, 424, 16, '#4ade80', 'right');
  const stalled = state.stallSeconds >= HINT_STALL_SECONDS;
  box(ctx, SIDE.x + 14, 492, SIDE.w - 28, 40, stalled ? '#713f12' : '#111c26', stalled ? '#facc15' : '#334155', 10);
  sans(ctx, stalled ? '💡 HINT READY — press H (−100)' : `Hint unlocks after ${HINT_STALL_SECONDS}s stalled`,
    SIDE.x + SIDE.w / 2, 512, 15, stalled ? '#fef08a' : '#64748b', 'center');
  sans(ctx, `Ending: ${ENDINGS[state.spec.ending]}`, SIDE.x + 16, 556, 15, '#c4b5fd');
}

function lockHintLine(state, lock) {
  const room = currentRoom(state);
  if (lock.type === 'keypad') return 'click → clue code';
  if (lock.type === 'key') return state.inventory.some((i) => i.id === 'brass-key') ? 'click → use Brass Key' : 'needs brass key';
  if (lock.type === 'dial') return 'click → align 3 rings';
  if (lock.type === 'valve') return 'valves in clue order';
  if (lock.type === 'item') return `needs ${room.item.name}`;
  return '3 red tide digits';
}

const ITEM_ICONS = { key: '🗝', crank: '⟳', wrench: '🔧', lens: '🔍', rope: '🪢', oil: '🫙' };

function drawInventory(ctx, state) {
  box(ctx, 16, 598, 1248, 108, '#0b141c', '#1e3a4a', 14);
  sans(ctx, 'INVENTORY', 36, 624, 17, '#94a3b8');
  for (let i = 0; i < 6; i++) {
    const ix = 36 + i * 118;
    const item = state.inventory[i];
    box(ctx, ix, 640, 106, 54, item ? 'rgba(113,63,18,0.8)' : 'rgba(255,255,255,0.04)',
      item ? '#facc15' : '#334155', 10);
    if (item) {
      sans(ctx, ITEM_ICONS[item.icon] || '◆', ix + 20, 667, 24, '#fff', 'center');
      const words = item.name.split(' ');
      sans(ctx, words[0], ix + 40, words[1] ? 656 : 667, 13, '#fef08a');
      if (words[1]) sans(ctx, words.slice(1).join(' '), ix + 40, 678, 13, '#fef08a');
    } else {
      sans(ctx, 'empty', ix + 53, 667, 14, '#475569', 'center');
    }
  }
  // Message + controls.
  const msg = state.message || 'Click the clue, search, open 3 locks — each floods the next room.';
  sans(ctx, msg.length > 47 ? msg.slice(0, 46) + '…' : msg, 760, 626, 17, '#e2e8f0');
  sans(ctx, 'Click · Tab · Enter · digits · Q/W/E · H hint · P · R',
    760, 660, 14, '#64748b');
  sans(ctx, `wrong codes ${state.wrongCodes} · hints ${state.hintsUsed}`, 760, 688, 14, '#94a3b8');
}

function drawHotspotHighlights(ctx, state, hoverId) {
  if (state.mode !== 'playing' || state.panel) return;
  const spots = layoutHotspots(state);
  spots.forEach((spot, i) => {
    const focused = i === state.focusIndex;
    const hovered = spot.id === hoverId;
    if (!focused && !hovered) return;
    rr(ctx, spot.rect.x - 3, spot.rect.y - 3, spot.rect.w + 6, spot.rect.h + 6, 12);
    ctx.strokeStyle = hovered ? '#facc15' : 'rgba(125,249,212,0.85)';
    ctx.lineWidth = hovered ? 4 : 3;
    ctx.setLineDash(focused && !hovered ? [8, 6] : []);
    ctx.stroke();
    ctx.setLineDash([]);
    if (hovered) {
      const label = spot.label;
      ctx.font = "700 16px system-ui, sans-serif";
      const w = ctx.measureText(label).width + 24;
      const lx = Math.min(1264 - w, Math.max(16, spot.rect.x));
      box(ctx, lx, Math.max(88, spot.rect.y - 40), w, 32, 'rgba(3,8,12,0.94)', '#facc15', 8);
      sans(ctx, label, lx + 12, Math.max(88, spot.rect.y - 40) + 16, 16, '#fef08a');
    }
  });
}

// ---- panels: keypad, dial, clue ---------------------------------------------

export const KEYPAD_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', '⏎'];
export function keypadRects() {
  return KEYPAD_KEYS.map((key, i) => ({
    key, rect: { x: 492 + (i % 3) * 104, y: 330 + Math.floor(i / 3) * 76, w: 92, h: 64 },
  }));
}

function panelShell(ctx, title, subtitle, accent) {
  ctx.fillStyle = 'rgba(2,6,10,0.72)';
  ctx.fillRect(0, 0, 1280, 720);
  box(ctx, 420, 120, 440, 520, '#0b141c', accent, 20);
  text(ctx, title, 640, 162, 34, '#fff', 'center');
  sans(ctx, subtitle, 640, 196, 16, '#94a3b8', 'center');
}

function drawKeypadPanel(ctx, state) {
  const room = currentRoom(state);
  const isFinal = state.panel === 'final';
  panelShell(ctx, isFinal ? '🌊 TIDE DOOR KEYPAD' : '⌨ KEYPAD LOCK',
    isFinal ? 'Three red tide digits — one from each room, in order.'
      : `The code hides in the ${room.theme.clueName}. Wrong code = surge.`,
    isFinal ? '#38bdf8' : '#fbbf24');
  const len = isFinal ? 3 : room.code.length;
  for (let i = 0; i < len; i++) {
    box(ctx, 640 - len * 34 + i * 68, 224, 56, 68, '#111c26', '#38bdf8', 10);
    sans(ctx, state.keypadEntry[i] || '·', 640 - len * 34 + i * 68 + 28, 258, 38, '#7df9d4', 'center');
  }
  for (const { key, rect } of keypadRects()) {
    box(ctx, rect.x, rect.y, rect.w, rect.h, key === '⏎' ? '#14532d' : '#16222e',
      key === '⏎' ? '#4ade80' : '#334155', 12);
    sans(ctx, key, rect.x + rect.w / 2, rect.y + rect.h / 2, 28, '#fff', 'center');
  }
  sans(ctx, 'Type digits · Enter submits · Esc closes', 640, 616, 15, '#64748b', 'center');
}

export function dialRingRects() {
  return [0, 1, 2].map((ring) => ({ ring, rect: { x: 470 + ring * 130, y: 300, w: 110, h: 150 } }));
}

function drawDialPanel(ctx, state) {
  const room = currentRoom(state);
  panelShell(ctx, '◎ DIAL LOCK', 'Click a ring (or Q / W / E) to turn it. Align all three symbols.', '#f0abfc');
  sans(ctx, `Carving shows: ${room.dialTarget.map((d) => DIAL_SYMBOLS[d]).join(' · ')}`,
    640, 238, 20, '#f0abfc', 'center');
  const glyphs = { WAVE: '🌊', KEY: '🗝', MOON: '🌙', BELL: '🔔', FISH: '🐟', STAR: '★' };
  for (const { ring, rect } of dialRingRects()) {
    const value = state.dialRings[ring];
    const aligned = value === room.dialTarget[ring];
    box(ctx, rect.x, rect.y, rect.w, rect.h, aligned ? 'rgba(21,83,45,0.9)' : '#16222e',
      aligned ? '#4ade80' : '#a78bfa', 16);
    sans(ctx, glyphs[DIAL_SYMBOLS[value]], rect.x + 55, rect.y + 52, 44, '#fff', 'center');
    sans(ctx, DIAL_SYMBOLS[value], rect.x + 55, rect.y + 102, 19, aligned ? '#bbf7d0' : '#e2e8f0', 'center');
    sans(ctx, '▲ turn', rect.x + 55, rect.y + 130, 14, '#94a3b8', 'center');
  }
  box(ctx, 540, 486, 200, 56, '#14532d', '#4ade80', 12);
  sans(ctx, '⏎ TRY DIAL', 640, 514, 22, '#fff', 'center');
  sans(ctx, 'Wrong alignment = surge · Esc closes', 640, 580, 15, '#64748b', 'center');
}

function drawCluePanel(ctx, state) {
  const room = currentRoom(state);
  panelShell(ctx, '🔍 CLUE IN PLAIN SIGHT', room.theme.clueName, room.theme.accent);
  // Wrap the clue sentence.
  const words = room.clueText.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    if ((line + ' ' + word).length > 38) { lines.push(line); line = word; }
    else line = line ? line + ' ' + word : word;
  }
  if (line) lines.push(line);
  lines.forEach((l, i) => text(ctx, l, 640, 270 + i * 38, 24, '#fde68a', 'center'));
  sans(ctx, `Red tide digit for this room: ${room.tideDigit}`, 640, 270 + lines.length * 38 + 26, 20, '#f87171', 'center');
  sans(ctx, `Valve order carved below: ${room.valveOrder.map((v) => ['RED', 'BRASS', 'TEAL'][v]).join(' → ')}`,
    640, 270 + lines.length * 38 + 62, 18, '#bae6fd', 'center');
  sans(ctx, `Dial carving: ${room.dialTarget.map((d) => DIAL_SYMBOLS[d]).join(' · ')}`,
    640, 270 + lines.length * 38 + 96, 18, '#f0abfc', 'center');
  sans(ctx, 'Esc / click to close', 640, 616, 15, '#64748b', 'center');
}

// ---- menu and end screens -----------------------------------------------------

function drawMenu(ctx, state, time) {
  const spec = state.spec;
  ctx.fillStyle = 'rgba(2,8,14,0.66)';
  ctx.fillRect(0, 0, 1280, 720);
  box(ctx, 190, 66, 900, 588, 'rgba(6,16,24,0.96)', '#2dd4bf', 24);
  text(ctx, '🌊 FLOODLOCK 🌊', 640, 128, 58, '#7df9d4', 'center');
  text(ctx, 'Every lock you open floods the next room.', 640, 178, 30, '#fbbf24', 'center');
  sans(ctx, '1,440 ESCAPES = 24 chambers × 5 themes × 4 difficulties × 3 endings',
    640, 218, 21, '#e2e8f0', 'center');
  sans(ctx, 'Flooded Vault · Rotating Library · Clockwork Attic · Drowned Greenhouse · Sunken Observatory',
    640, 250, 16, '#94a3b8', 'center');
  const theme = THEMES[spec.theme];
  const diff = DIFFICULTIES[spec.difficulty];
  box(ctx, 330, 282, 620, 128, '#0d1b28', theme.trim, 16);
  sans(ctx, `ESCAPE ${spec.n} / 1,440`, 640, 314, 30, '#7df9d4', 'center');
  sans(ctx, `Chamber ${spec.chamber + 1}/24 · starts in ${theme.name} · ${diff.name} · ending: ${ENDINGS[spec.ending]}`,
    640, 350, 18, '#fff', 'center');
  sans(ctx, `${Math.floor(diff.seconds / 60)} min · +${diff.floodPerLock}% water per lock · wrong code +${diff.wrongSurge}% · ${diff.codeLen}-digit codes`,
    640, 382, 16, '#fbbf24', 'center');
  sans(ctx, '← → choose escape · ↑ ↓ jump 60 · 1-4 difficulty · Enter / click to play',
    640, 448, 19, '#e2e8f0', 'center');
  sans(ctx, '3 rooms · 3 locks each: keypad · key hunt · dial · drain valves · mechanism item · tide door',
    640, 486, 16, '#94a3b8', 'center');
  sans(ctx, 'Read the clue in plain sight. Search for keys. Drain before you drown.',
    640, 518, 16, '#94a3b8', 'center');
  const pulse = 0.75 + Math.sin(time * 3) * 0.25;
  ctx.globalAlpha = pulse;
  box(ctx, 490, 548, 300, 62, '#14532d', '#4ade80', 14);
  sans(ctx, '▶  START ESCAPE', 640, 579, 26, '#fff', 'center');
  ctx.globalAlpha = 1;
}

function drawEnd(ctx, state) {
  const won = state.mode === 'won';
  const b = scoreBreakdown(state);
  const grade = gradeFor(state);
  ctx.fillStyle = won ? 'rgba(4,20,12,0.72)' : 'rgba(20,4,8,0.76)';
  ctx.fillRect(0, 0, 1280, 720);
  box(ctx, 300, 52, 680, 616, 'rgba(6,16,24,0.97)', won ? '#4ade80' : '#f87171', 24);
  text(ctx, won ? '🏆 YOU ESCAPED!' : '🌊 THE HOUSE WINS', 640, 104, 44, won ? '#4ade80' : '#f87171', 'center');
  sans(ctx, `Escape ${state.spec.n}/1,440 · ${ENDINGS[state.spec.ending]} · ${DIFFICULTIES[state.spec.difficulty].name}`,
    640, 142, 18, '#e2e8f0', 'center');
  // Grade medallion.
  ctx.fillStyle = grade === 'S' ? '#facc15' : grade === 'A' ? '#4ade80' : '#38bdf8';
  ctx.beginPath(); ctx.arc(640, 208, 44, 0, Math.PI * 2); ctx.fill();
  text(ctx, grade, 640, 210, 50, '#06202a', 'center');
  sans(ctx, 'RANK', 640, 266, 15, '#94a3b8', 'center');
  const mins = Math.floor(state.elapsed / 60);
  const secs = Math.floor(state.elapsed % 60);
  const rows = [
    ['Time', `${mins}:${String(secs).padStart(2, '0')}`],
    ['Rooms cleared', `${state.roomIndex + (won ? 1 : 0)}/3`],
    ['Locks opened', `${state.locksOpened}/${totalLocks(state)}  (${b.locks} pts)`],
    ['Clues + items', `${b.cluesAndItems} pts`],
    ['Wrong codes', `${state.wrongCodes}`],
    ['Water at the end', `${Math.round(state.water)}%`],
    ['Time bonus', `${b.timeBonus} pts`],
    ['Dry bonus', `${b.dryBonus} pts`],
    ['Clean run bonus', `${b.cleanBonus} pts`],
  ];
  rows.forEach(([label, value], i) => {
    const ry = 296 + i * 25;
    sans(ctx, label, 420, ry, 17, '#94a3b8');
    sans(ctx, value, 860, ry, 17, '#fff', 'right');
  });
  const after = 296 + rows.length * 25;
  sans(ctx, `TOTAL ${b.total} pts`, 640, after + 10, 26, '#fbbf24', 'center');
  sans(ctx, state.ending || '', 640, after + 44, 15, '#cbd5e1', 'center');
  sans(ctx, 'Enter / R — play again · ← → next escape · Esc menu', 640, after + 76, 16, '#7df9d4', 'center');
}
