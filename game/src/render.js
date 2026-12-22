// Rendering: one room in a single frame — clue, search props, door, drain
// valves and the climbing waterline inside it; locks, minimap, inventory
// and the full instrument HUD around it. Canvas 2D, every pixel in code.

import {
  TITLE, HOOK, QUANTITY_LINE, TIDES, DIFFICULTIES, DRAIN_RELIEF, HINT_STALL_SECONDS,
} from './config.js';
import { DIAL_SYMBOLS, VALVE_NAMES, lockGoal } from './rooms.js';
import { currentRoom, totalLocks, scoreBreakdown, gradeFor } from './state.js';

export const ROOM = { x: 24, y: 98, w: 880, h: 496 };
const SIDE = { x: 920, y: 98, w: 336, h: 496 };
const VALVE_COLORS = ['#ef4444', '#d97706', '#14b8a6'];

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function box(ctx, x, y, w, h, fill, stroke, r) {
  rr(ctx, x, y, w, h, r === undefined ? 10 : r);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); }
}
function serif(ctx, str, x, y, size, color, align) {
  ctx.fillStyle = color;
  ctx.font = `700 ${size}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
function sans(ctx, str, x, y, size, color, align, weight) {
  ctx.fillStyle = color;
  ctx.font = `${weight || '700'} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
function circle(ctx, x, y, r, fill, stroke, width) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width || 3; ctx.stroke(); }
}

// Clickable regions shared by mouse, keyboard focus ring and hover glow.
export function layoutHotspots(state) {
  const room = currentRoom(state);
  const spots = [
    { id: 'clue', label: `Inspect the ${room.theme.clueName}`, rect: { x: 56, y: 168, w: 204, h: 184 } },
    { id: 'hide-a', label: `Search the ${room.theme.hideA}`, rect: { x: 332, y: 438, w: 192, h: 128 } },
    { id: 'hide-b', label: `Search the ${room.theme.hideB}`, rect: { x: 548, y: 404, w: 176, h: 162 } },
    { id: 'door', label: 'Door to the next room', rect: { x: 752, y: 142, w: 128, h: 372 } },
  ];
  room.locks.forEach((lock, i) => {
    spots.push({
      id: `lock:${i}`,
      label: lock.open ? `${lock.label} — OPEN` : `Work the ${lock.label.toLowerCase()}`,
      rect: { x: SIDE.x + 16, y: 148 + i * 84, w: SIDE.w - 32, h: 74 },
    });
  });
  if (room.locks.some((l) => l.type === 'valve' && !l.open)) {
    for (let v = 0; v < 3; v++) {
      spots.push({
        id: `valve:${v}`,
        label: `Turn the ${VALVE_NAMES[v]} drain valve`,
        rect: { x: 66 + v * 92, y: 472, w: 82, h: 98 },
      });
    }
  }
  spots.push({
    id: 'hint',
    label: 'Hint (only once the room has stalled)',
    rect: { x: SIDE.x + 16, y: 488, w: SIDE.w - 32, h: 42 },
  });
  return spots;
}

export function drawGame(ctx, state, time, hoverId) {
  const theme = currentRoom(state).theme;
  ctx.fillStyle = '#05080c';
  ctx.fillRect(0, 0, 1280, 720);
  drawHud(ctx, state);
  drawRoom(ctx, state, time);
  drawSidePanel(ctx, state);
  drawBottomStrip(ctx, state);
  drawHotspotHighlights(ctx, state, hoverId);
  if (state.panel === 'keypad' || state.panel === 'final') drawKeypadPanel(ctx, state);
  if (state.panel === 'dial') drawDialPanel(ctx, state);
  if (state.panel === 'clue') drawCluePanel(ctx, state);
  if (state.mode === 'menu') drawMenu(ctx, state, time);
  if (state.mode === 'won' || state.mode === 'lost') drawEnd(ctx, state);
  if (state.paused && state.mode === 'playing') {
    box(ctx, 440, 296, 400, 116, 'rgba(4,10,14,0.94)', theme.trim, 16);
    serif(ctx, 'PAUSED — the water waits', 640, 338, 29, '#ffffff', 'center');
    sans(ctx, 'P resume · R restart · M mute · Esc menu', 640, 378, 16, '#cbd5e1', 'center');
  }
}

// ---- HUD: title, hook, every instrument, the fat water bar ----------------

function drawHud(ctx, state) {
  const room = currentRoom(state);
  const tide = TIDES[state.spec.tide];
  const diff = DIFFICULTIES[state.spec.difficulty];
  box(ctx, 12, 10, 1256, 78, '#0a131c', '#1d3a4a', 14);
  serif(ctx, TITLE, 32, 36, 34, '#7df9d4');
  sans(ctx, HOOK, 32, 68, 15, '#fbbf24');
  const mins = Math.floor(state.secondsLeft / 60);
  const secs = Math.floor(state.secondsLeft % 60);
  const readouts = [
    [`ESCAPE ${state.spec.n}/1,440`, '#7df9d4'],
    [`ROOM ${state.roomIndex + 1}/3 · ${room.theme.name}`, '#ffffff'],
    [`TIME ${mins}:${String(secs).padStart(2, '0')}`, state.secondsLeft < 60 ? '#f87171' : '#ffffff'],
    [`LOCKS ${state.locksOpened}/${totalLocks(state)}`, '#ffffff'],
    [`CLUES ${state.cluesFound}/3`, '#ffffff'],
    [`SCORE ${state.score}`, '#fbbf24'],
  ];
  let x = 402;
  for (const [label, color] of readouts) {
    sans(ctx, label, x, 32, 17, color);
    x += ctx.measureText(label).width + 18;
  }
  const pct = Math.round(state.waterShown);
  sans(ctx, `WATER ${pct}%`, 402, 66, 17, pct > 75 ? '#f87171' : '#38bdf8');
  box(ctx, 506, 57, 404, 18, '#0c2436', '#155e75', 9);
  const grad = ctx.createLinearGradient(506, 0, 910, 0);
  grad.addColorStop(0, '#0284c7');
  grad.addColorStop(1, pct > 75 ? '#ef4444' : '#2dd4bf');
  box(ctx, 508, 59, Math.max(10, 400 * state.waterShown / 100), 14, grad, null, 7);
  sans(ctx, `${tide.name} +${tide.floodPerLock}%/lock · wrong +${diff.wrongSurge}% · drain −${DRAIN_RELIEF}%`,
    924, 66, 14, '#94a3b8');
}

// ---- the room itself --------------------------------------------------------

function drawRoom(ctx, state, time) {
  const room = currentRoom(state);
  const t = room.theme;
  const { x, y, w, h } = ROOM;
  ctx.save();
  rr(ctx, x, y, w, h, 16);
  ctx.clip();
  const wall = ctx.createLinearGradient(0, y, 0, y + h);
  wall.addColorStop(0, t.wall);
  wall.addColorStop(1, t.wallDark);
  ctx.fillStyle = wall;
  ctx.fillRect(x, y, w, h);
  // Side walls and floor in one-point perspective.
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  ctx.beginPath();
  ctx.moveTo(x, y); ctx.lineTo(x + 118, y + 68); ctx.lineTo(x + 118, y + h - 92); ctx.lineTo(x, y + h);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + w, y); ctx.lineTo(x + w - 118, y + 68); ctx.lineTo(x + w - 118, y + h - 92); ctx.lineTo(x + w, y + h);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = t.floor;
  ctx.beginPath();
  ctx.moveTo(x, y + h); ctx.lineTo(x + 118, y + h - 92);
  ctx.lineTo(x + w - 118, y + h - 92); ctx.lineTo(x + w, y + h);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 7; i++) {
    ctx.beginPath();
    ctx.moveTo(x + 118 + i * 108, y + h - 92);
    ctx.lineTo(x + 40 + i * 132, y + h);
    ctx.stroke();
  }
  // Wallpaper stripes and the wainscot line the water will swallow.
  ctx.strokeStyle = 'rgba(255,255,255,0.055)';
  ctx.lineWidth = 11;
  for (let sx = x + 58; sx < x + w; sx += 70) {
    ctx.beginPath(); ctx.moveTo(sx, y); ctx.lineTo(sx, y + h - 92); ctx.stroke();
  }
  ctx.strokeStyle = t.trim;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x + 112, y + h - 92); ctx.lineTo(x + w - 112, y + h - 92); ctx.stroke();
  // Ceiling pipe, dripping.
  ctx.strokeStyle = '#5b6b7a'; ctx.lineWidth = 15;
  ctx.beginPath(); ctx.moveTo(x, y + 22); ctx.lineTo(x + w, y + 22); ctx.stroke();
  ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(x, y + 16); ctx.lineTo(x + w, y + 16); ctx.stroke();
  for (let i = 0; i < 5; i++) {
    const dx = x + 140 + i * 170;
    const fall = ((time * 90 + i * 67) % 150);
    circle(ctx, dx, y + 34 + fall, 3.5, 'rgba(125,211,252,0.85)');
  }
  drawThemeProps(ctx, state, time);
  drawClueProp(ctx, state);
  drawSearchProps(ctx, state, time);
  drawDoor(ctx, state);
  drawValves(ctx, state);
  drawWater(ctx, state, time);
  drawRoomLabels(ctx, state);
  // Room name plate.
  box(ctx, x + 18, y + 14, 356, 40, 'rgba(3,8,12,0.8)', t.trim, 10);
  serif(ctx, room.name, x + 34, y + 35, 22, '#ffffff');
  sans(ctx, TIDES[state.spec.tide].name, x + 360, y + 35, 13, t.glow, 'right', '600');
  ctx.restore();
  rr(ctx, x, y, w, h, 16);
  ctx.strokeStyle = t.trim;
  ctx.lineWidth = 3;
  ctx.stroke();
}

function drawThemeProps(ctx, state, time) {
  const id = currentRoom(state).theme.id;
  if (id === 'vault') drawVault(ctx, state, time);
  else if (id === 'library') drawLibrary(ctx, state, time);
  else if (id === 'greenhouse') drawGreenhouse(ctx, state, time);
  else if (id === 'attic') drawAttic(ctx, state, time);
  else drawObservatory(ctx, state, time);
}

// The clue, hidden in plain sight: the code digits ride on the prop itself,
// and the red tide digit burns in the corner for the final door.
function drawClueProp(ctx, state) {
  const room = currentRoom(state);
  const t = room.theme;
  box(ctx, 56, 168, 204, 184, '#0e1620', t.accent, 8);
  box(ctx, 68, 180, 180, 128, t.wallDark, null, 4);
  const digits = room.code.split('');
  digits.forEach((d, i) => {
    const px = digits.length === 1 ? 158 : 96 + i * (124 / (digits.length - 1));
    const py = 240 + Math.sin(i * 1.7) * 17;
    drawClueGlyph(ctx, t.id, d, px, py, 1, t.trim);
  });
  circle(ctx, 232, 198, 14, '#dc2626', '#fecaca', 2);
  sans(ctx, String(room.tideDigit), 232, 198, 16, '#ffffff', 'center');
  sans(ctx, `CLUE · ${t.clueName}`, 158, 330, 14, t.accent, 'center');
  sans(ctx, 'red digit = tide door', 158, 314, 11, '#fca5a5', 'center', '600');
}

// One digit, wearing the room's own clothes: brass fish, leaning spine,
// fountain tile, clock face or circled star.
function drawClueGlyph(ctx, themeId, digit, px, py, scale, color) {
  ctx.fillStyle = color;
  if (themeId === 'library') {
    box(ctx, px - 11 * scale, py - 26 * scale, 22 * scale, 52 * scale, color, '#2c190a', 3);
  } else if (themeId === 'greenhouse') {
    box(ctx, px - 17 * scale, py - 17 * scale, 34 * scale, 34 * scale, color, '#092b17', 5);
  } else if (themeId === 'attic') {
    circle(ctx, px, py, 19 * scale, color, '#221207', 3);
    ctx.strokeStyle = '#221207';
    ctx.lineWidth = 2.5 * scale;
    ctx.beginPath();
    ctx.moveTo(px, py); ctx.lineTo(px, py - 13 * scale);
    ctx.moveTo(px, py); ctx.lineTo(px + 9 * scale, py + 5 * scale);
    ctx.stroke();
  } else if (themeId === 'observatory') {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5;
      const r = (i % 2 ? 10 : 21) * scale;
      const sx = px + Math.cos(a) * r;
      const sy = py + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
    }
    ctx.closePath(); ctx.fill();
  } else {
    ctx.beginPath();
    ctx.ellipse(px, py, 16 * scale, 9.5 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(px + 14 * scale, py);
    ctx.lineTo(px + 26 * scale, py - 11 * scale);
    ctx.lineTo(px + 26 * scale, py + 11 * scale);
    ctx.closePath(); ctx.fill();
  }
  sans(ctx, digit, px, py + (themeId === 'attic' ? 12 * scale : 0), 16 * scale, '#06202a', 'center');
}

function drawSearchProps(ctx, state, time) {
  const room = currentRoom(state);
  const t = room.theme;
  const bob = Math.sin(time * 1.7) * 2.5;
  // hide-a: a sea crate / desk / bench / trunk, planks crossed.
  box(ctx, 332, 452 + bob * 0.3, 192, 106, '#5b3a1e', '#2e1a0b', 8);
  ctx.strokeStyle = '#2e1a0b'; ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(332, 452 + bob * 0.3); ctx.lineTo(524, 558 + bob * 0.3);
  ctx.moveTo(524, 452 + bob * 0.3); ctx.lineTo(332, 558 + bob * 0.3);
  ctx.stroke();
  ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(332, 505 + bob * 0.3); ctx.lineTo(524, 505 + bob * 0.3); ctx.stroke();
  // hide-b: a cabinet of drawers.
  box(ctx, 548, 404, 176, 162, t.wallDark, t.trim, 8);
  for (let i = 0; i < 3; i++) {
    box(ctx, 564, 418 + i * 48, 144, 38, 'rgba(255,255,255,0.08)', 'rgba(255,255,255,0.28)', 5);
    circle(ctx, 636, 437 + i * 48, 6, t.accent);
  }
}

function drawVault(ctx, state, time) {
  const t = currentRoom(state).theme;
  // Porthole: the sea pressing its face to the glass.
  circle(ctx, 470, 232, 74, '#0b2e3d', '#b45309', 14);
  ctx.fillStyle = 'rgba(56,189,248,0.5)';
  ctx.beginPath();
  ctx.arc(470, 232, 63, 0.12 * Math.PI, 0.88 * Math.PI);
  ctx.closePath(); ctx.fill();
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2;
    circle(ctx, 470 + Math.cos(a) * 74, 232 + Math.sin(a) * 74, 5, '#fbbf24');
  }
  for (let i = 0; i < 6; i++) {
    circle(ctx, 432 + i * 15, 262 - ((time * 22 + i * 31) % 70), 3, 'rgba(186,230,253,0.8)');
  }
  sans(ctx, 'THE SEA, OUTSIDE', 470, 326, 13, t.glow, 'center');
  // Safe with a slowly turning wheel.
  box(ctx, 596, 196, 128, 150, '#134e4a', '#2dd4bf', 10);
  circle(ctx, 660, 268, 33, null, '#99f6e4', 6);
  ctx.strokeStyle = '#99f6e4'; ctx.lineWidth = 5;
  for (let i = 0; i < 4; i++) {
    const a = time * 0.25 + i * Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(660, 268);
    ctx.lineTo(660 + Math.cos(a) * 33, 268 + Math.sin(a) * 33);
    ctx.stroke();
  }
  sans(ctx, 'SAFE', 660, 178, 14, t.glow, 'center');
  // Gold bars stacked, already wet.
  for (let i = 0; i < 3; i++) box(ctx, 306 + i * 6, 392 - i * 17, 62, 15, '#eab308', '#854d0e', 3);
  sans(ctx, 'gold, going under', 337, 422, 12, '#fde68a', 'center', '600');
}

function drawLibrary(ctx, state, time) {
  const t = currentRoom(state).theme;
  // Three rotating bookcase drums.
  const colors = ['#b91c1c', '#1d4ed8', '#15803d', '#a16207', '#7e22ce', '#0f766e'];
  for (let s = 0; s < 3; s++) {
    const bx = 292 + s * 148;
    box(ctx, bx, 158, 130, 222, '#2e1a0b', t.trim, 8);
    for (let shelf = 0; shelf < 4; shelf++) {
      for (let b = 0; b < 7; b++) {
        const shift = Math.sin(time * 0.55 + s * 1.3 + shelf) * 3;
        ctx.fillStyle = colors[(b + shelf * 2 + s) % colors.length];
        ctx.fillRect(bx + 10 + b * 16 + shift, 174 + shelf * 52, 12, 40);
      }
      ctx.fillStyle = '#5b3a1e';
      ctx.fillRect(bx + 6, 216 + shelf * 52, 118, 6);
    }
  }
  sans(ctx, 'THE SHELVES ROTATE', 500, 398, 14, t.accent, 'center');
  // Globe on its stand.
  circle(ctx, 700, 300, 36, '#1e40af', '#b45309', 4);
  ctx.fillStyle = '#22c55e';
  ctx.beginPath(); ctx.ellipse(688, 290, 16, 10, 0.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(714, 312, 12, 8, -0.4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#b45309'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(700, 336); ctx.lineTo(700, 372); ctx.stroke();
  // Reading lamp glow.
  const glow = ctx.createRadialGradient(330, 400, 6, 330, 400, 90);
  glow.addColorStop(0, 'rgba(252,211,77,0.4)');
  glow.addColorStop(1, 'rgba(252,211,77,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(240, 310, 180, 180);
}

function drawGreenhouse(ctx, state, time) {
  const t = currentRoom(state).theme;
  // Glass panes with rain running down the outside.
  ctx.strokeStyle = 'rgba(187,247,208,0.5)';
  ctx.lineWidth = 4;
  for (let i = 0; i < 5; i++) {
    box(ctx, 292 + i * 92, 150, 84, 190, 'rgba(125,211,252,0.10)', 'rgba(187,247,208,0.45)', 4);
    for (let r = 0; r < 3; r++) {
      const rx = 308 + i * 92 + r * 26;
      const ry = 160 + ((time * 130 + i * 47 + r * 61) % 170);
      ctx.strokeStyle = 'rgba(186,230,253,0.75)';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx, ry + 16); ctx.stroke();
    }
  }
  sans(ctx, 'RAIN ON THE GLASS', 510, 356, 13, t.glow, 'center');
  // Fountain with bubbling tiles.
  box(ctx, 400, 372, 220, 34, '#365314', t.trim, 8);
  for (let i = 0; i < 5; i++) {
    circle(ctx, 432 + i * 40, 366 - Math.abs(Math.sin(time * 2.4 + i)) * 14, 6, 'rgba(125,211,252,0.85)');
  }
  // Plants leaning out of their pots.
  for (let p = 0; p < 4; p++) {
    const px = 300 + p * 118;
    box(ctx, px, 520, 44, 36, '#9a3412', '#7c2d12', 4);
    ctx.strokeStyle = '#22c55e'; ctx.lineWidth = 4;
    for (let leaf = 0; leaf < 5; leaf++) {
      const a = -Math.PI / 2 + (leaf - 2) * 0.42 + Math.sin(time * 1.4 + p + leaf) * 0.06;
      ctx.beginPath();
      ctx.moveTo(px + 22, 522);
      ctx.quadraticCurveTo(px + 22 + Math.cos(a) * 26, 522 + Math.sin(a) * 30,
        px + 22 + Math.cos(a) * 44, 522 + Math.sin(a) * 52);
      ctx.stroke();
    }
    circle(ctx, px + 22, 470, 7, p % 2 ? '#facc15' : '#f472b6');
  }
}

function drawAttic(ctx, state, time) {
  const t = currentRoom(state).theme;
  // Roof beams.
  ctx.strokeStyle = '#241309'; ctx.lineWidth = 18;
  ctx.beginPath(); ctx.moveTo(270, 130); ctx.lineTo(520, 210); ctx.lineTo(770, 130); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(520, 210); ctx.lineTo(520, 300); ctx.stroke();
  // Turning gears.
  const gear = (cx, cy, r, speed, color) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(time * speed);
    ctx.fillStyle = color;
    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(r - 6, -7, 16, 14);
    }
    circle(ctx, 0, 0, r, color, '#1c0f06', 4);
    circle(ctx, 0, 0, r * 0.34, '#1c0f06');
    ctx.restore();
  };
  gear(420, 268, 58, 0.5, '#b45309');
  gear(538, 322, 42, -0.72, '#92400e');
  gear(640, 244, 34, 0.9, '#d97706');
  sans(ctx, 'THE CLOCKWORK STILL TURNS', 520, 396, 13, t.glow, 'center');
  // Round window, moon behind rain.
  circle(ctx, 700, 330, 44, '#172554', '#78350f', 9);
  circle(ctx, 714, 316, 15, '#fef9c3');
  circle(ctx, 706, 312, 13, '#172554');
  // Bell rope with its knots.
  ctx.strokeStyle = '#d6b48a'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(320, 140); ctx.lineTo(320, 360); ctx.stroke();
  for (let i = 0; i < 4; i++) circle(ctx, 320, 220 + i * 38, 8, '#a16207');
  sans(ctx, 'bell rope', 320, 384, 12, '#fde68a', 'center', '600');
}

function drawObservatory(ctx, state, time) {
  const t = currentRoom(state).theme;
  // Dome slit with stars.
  ctx.fillStyle = '#0b1026';
  ctx.beginPath();
  ctx.arc(520, 340, 196, Math.PI, 0);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = t.trim; ctx.lineWidth = 4; ctx.stroke();
  for (let i = 0; i < 42; i++) {
    const sx = 350 + ((i * 83) % 340);
    const sy = 168 + ((i * 47) % 150);
    const tw = 0.5 + 0.5 * Math.sin(time * 2 + i * 1.7);
    circle(ctx, sx, sy, 1.8 + tw * 1.6, `rgba(255,255,255,${0.45 + tw * 0.55})`);
  }
  circle(ctx, 624, 208, 21, '#fef9c3');
  circle(ctx, 614, 202, 18, '#0b1026');
  // Telescope aimed at the slit.
  ctx.save();
  ctx.translate(520, 400);
  ctx.rotate(-0.62);
  box(ctx, -16, -128, 32, 150, '#7c3aed', '#ddd6fe', 8);
  box(ctx, -21, -142, 42, 20, '#f0abfc', null, 6);
  ctx.restore();
  ctx.strokeStyle = '#a78bfa'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(520, 408); ctx.lineTo(472, 492); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(520, 408); ctx.lineTo(572, 492); ctx.stroke();
  sans(ctx, 'THE DOME LEAKS STARLIGHT', 520, 516, 13, t.glow, 'center');
  // Orrery: brass planets on rings.
  for (let ring = 0; ring < 3; ring++) {
    circle(ctx, 330, 300, 26 + ring * 20, null, 'rgba(240,171,252,0.5)', 2);
    const a = time * (0.7 - ring * 0.18) + ring * 2.1;
    circle(ctx, 330 + Math.cos(a) * (26 + ring * 20), 300 + Math.sin(a) * (26 + ring * 20),
      6 - ring, ['#facc15', '#38bdf8', '#f472b6'][ring]);
  }
  circle(ctx, 330, 300, 8, '#fde68a');
}

function drawDoor(ctx, state) {
  const room = currentRoom(state);
  const t = room.theme;
  const clear = room.locks.every((l) => l.open);
  const last = state.roomIndex === 2;
  box(ctx, 752, 142, 128, 372, clear ? '#14532d' : '#1f2937', clear ? '#4ade80' : t.trim, 10);
  box(ctx, 766, 158, 100, 160, 'rgba(255,255,255,0.06)', 'rgba(255,255,255,0.2)', 6);
  box(ctx, 766, 334, 100, 160, 'rgba(255,255,255,0.06)', 'rgba(255,255,255,0.2)', 6);
  // Three lock bolts across the door, one per lock in this room.
  room.locks.forEach((lock, i) => {
    const by = 210 + i * 104;
    box(ctx, 762, by, 108, 20, lock.open ? '#22c55e' : '#b91c1c', '#111827', 5);
    sans(ctx, lock.open ? 'OPEN' : 'LOCKED', 816, by + 10, 13, '#ffffff', 'center');
  });
  circle(ctx, 852, 330, 9, '#fbbf24', '#92400e', 3);
  void last;
  if (clear && !last) {
    sans(ctx, 'it is already flooding', 816, 168, 12, '#bae6fd', 'center', '600');
  }
}

// Drain valves live in the room, bottom left, big enough to turn by eye.
function drawValves(ctx, state) {
  const room = currentRoom(state);
  const valveLock = room.locks.find((l) => l.type === 'valve');
  if (!valveLock) return;
  for (let v = 0; v < 3; v++) {
    const cx = 107 + v * 92;
    const cy = 520;
    const turned = state.valveProgress.includes(v) || valveLock.open;
    ctx.strokeStyle = '#475569'; ctx.lineWidth = 12;
    ctx.beginPath(); ctx.moveTo(cx, cy + 44); ctx.lineTo(cx, cy + 10); ctx.stroke();
    circle(ctx, cx, cy, 30, turned ? VALVE_COLORS[v] : '#1e293b', VALVE_COLORS[v], 6);
    ctx.strokeStyle = turned ? '#ffffff' : VALVE_COLORS[v];
    ctx.lineWidth = 6;
    for (let s = 0; s < 3; s++) {
      const a = s * Math.PI * 2 / 3 + (turned ? 0.7 : 0);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * 26, cy + Math.sin(a) * 26);
      ctx.stroke();
    }
    circle(ctx, cx, cy, 7, '#e2e8f0');
    sans(ctx, VALVE_NAMES[v], cx, cy + 48, 13, VALVE_COLORS[v], 'center');
  }
}

// Water over everything low: translucent, wavy surface, floating debris.
function drawWater(ctx, state, time) {
  const { x, y, w, h } = ROOM;
  const level = y + h - (state.waterShown / 100) * (h - 40);
  const grad = ctx.createLinearGradient(0, level, 0, y + h);
  grad.addColorStop(0, 'rgba(14,116,233,0.42)');
  grad.addColorStop(1, 'rgba(2,44,84,0.78)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.lineTo(x, level);
  for (let sx = x; sx <= x + w; sx += 22) {
    ctx.lineTo(sx, level + Math.sin(time * 2.6 + sx * 0.045) * 4);
  }
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(186,230,253,0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let sx = x; sx <= x + w; sx += 22) {
    const wy = level + Math.sin(time * 2.6 + sx * 0.045) * 4;
    if (sx === x) ctx.moveTo(sx, wy); else ctx.lineTo(sx, wy);
  }
  ctx.stroke();
  // Crates and bottles riding the surface up.
  const bobA = Math.sin(time * 2.1) * 4;
  box(ctx, 392, level - 26 + bobA, 58, 30, '#92600f', '#5b3a1e', 4);
  ctx.strokeStyle = '#5b3a1e'; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(392, level - 26 + bobA); ctx.lineTo(450, level + 4 + bobA);
  ctx.moveTo(450, level - 26 + bobA); ctx.lineTo(392, level + 4 + bobA);
  ctx.stroke();
  const bobB = Math.cos(time * 1.8) * 4;
  ctx.save();
  ctx.translate(648, level - 8 + bobB);
  ctx.rotate(0.5 + Math.sin(time) * 0.12);
  box(ctx, -8, -26, 16, 34, '#166534', '#052e16', 5);
  box(ctx, -4, -36, 8, 12, '#166534', '#052e16', 3);
  ctx.restore();
  // Bubbles rising through the flood.
  for (let i = 0; i < 16; i++) {
    const bx = x + 60 + ((i * 137) % (w - 120));
    const span = Math.max(30, y + h - level - 16);
    const by = y + h - 10 - ((time * 34 + i * 53) % span);
    if (by > level + 8) circle(ctx, bx, by, 2.5 + (i % 3), 'rgba(186,230,253,0.55)');
  }
  if (state.waterShown > 72) {
    sans(ctx, '⚠ WATER AT YOUR CHIN — DRAIN OR FINISH', x + w / 2, level - 26, 17, '#fca5a5', 'center');
  }
}

// Labels redrawn above the waterline so search/valve/door prompts stay
// readable however deep the room has flooded.
function drawRoomLabels(ctx, state) {
  const room = currentRoom(state);
  const t = room.theme;
  const label = (str, cx, cy, color) => {
    ctx.font = '700 15px system-ui, sans-serif';
    const w = ctx.measureText(str).width + 20;
    box(ctx, cx - w / 2, cy - 14, w, 28, 'rgba(3,8,12,0.78)', null, 8);
    sans(ctx, str, cx, cy, 15, color, 'center');
  };
  const searchedA = state.searchedSpots[`${state.roomIndex}:hide-a`];
  const searchedB = state.searchedSpots[`${state.roomIndex}:hide-b`];
  label(searchedA ? `${t.hideA} · SEARCHED` : `SEARCH the ${t.hideA} ?`, 428, 434, '#fde68a');
  label(searchedB ? `${t.hideB} · SEARCHED` : `SEARCH the ${t.hideB} ?`, 636, 388, '#fde68a');
  const valveLock = room.locks.find((l) => l.type === 'valve');
  if (valveLock) {
    const str = valveLock.open ? 'DRAIN VALVES · DONE'
      : `DRAIN VALVES · carved: ${room.valveOrder.map((v) => VALVE_NAMES[v]).join(' → ')}`;
    ctx.font = '700 15px system-ui, sans-serif';
    const w = ctx.measureText(str).width + 20;
    box(ctx, 36, 446, w, 28, 'rgba(3,8,12,0.78)', null, 8);
    sans(ctx, str, 46, 460, 15, '#bae6fd');
    for (let v = 0; v < 3; v++) {
      sans(ctx, VALVE_NAMES[v], 107 + v * 92, 568, 13, VALVE_COLORS[v], 'center');
    }
  }
  const clear = room.locks.every((l) => l.open);
  label(state.roomIndex === 2 ? 'TIDE DOOR → OUT' : clear ? 'NEXT ROOM →' : 'DOOR · 3 LOCKS',
    816, 532, clear ? '#4ade80' : '#fca5a5');
}

// ---- side panel: the three locks, minimap, hint ----------------------------

function drawSidePanel(ctx, state) {
  const room = currentRoom(state);
  const t = room.theme;
  box(ctx, SIDE.x, SIDE.y, SIDE.w, SIDE.h, '#0a131c', '#1d3a4a', 14);
  serif(ctx, `ROOM ${state.roomIndex + 1} LOCKS`, SIDE.x + 18, SIDE.y + 26, 21, '#ffffff');
  sans(ctx, 'each floods the next →', SIDE.x + SIDE.w - 16, SIDE.y + 26, 12, '#fbbf24', 'right', '600');
  room.locks.forEach((lock, i) => {
    const ly = 148 + i * 84;
    box(ctx, SIDE.x + 16, ly, SIDE.w - 32, 74,
      lock.open ? 'rgba(20,83,45,0.85)' : 'rgba(30,41,59,0.9)',
      lock.open ? '#4ade80' : t.trim, 10);
    drawLockIcon(ctx, lock.type, SIDE.x + 48, ly + 37, lock.open);
    sans(ctx, lock.label, SIDE.x + 84, ly + 24, 18, lock.open ? '#86efac' : '#ffffff');
    sans(ctx, lock.open ? 'OPEN — the next room paid for it' : lockGoal(lock.type),
      SIDE.x + 84, ly + 50, 13, lock.open ? '#bbf7d0' : '#cbd5e1', 'left', '600');
    sans(ctx, lock.open ? '✓' : `${i + 1}`, SIDE.x + SIDE.w - 36, ly + 37, 22,
      lock.open ? '#4ade80' : '#64748b', 'center');
  });
  drawMinimap(ctx, state);
  const stalled = state.stallSeconds >= HINT_STALL_SECONDS;
  box(ctx, SIDE.x + 16, 488, SIDE.w - 32, 42, stalled ? '#713f12' : '#111c28',
    stalled ? '#fbbf24' : '#334155', 10);
  sans(ctx, stalled ? '💡 HINT READY — click or press H (−100)' : `Hint unlocks after ${HINT_STALL_SECONDS}s stalled · H`,
    SIDE.x + SIDE.w / 2, 509, 14, stalled ? '#fde68a' : '#94a3b8', 'center');
  sans(ctx, '24 rooms × 5 lock sets × 4 tides', SIDE.x + SIDE.w / 2, 546, 13, '#7dd3fc', 'center', '600');
  sans(ctx, '× 3 difficulties = 1,440 escapes', SIDE.x + SIDE.w / 2, 564, 13, '#7dd3fc', 'center', '600');
  sans(ctx, `${DIFFICULTIES[state.spec.difficulty].name} · ${TIDES[state.spec.tide].name} · layout ${state.spec.layout + 1}/24 · lock set ${state.spec.lockSet + 1}/5`,
    SIDE.x + SIDE.w / 2, 582, 11.5, '#94a3b8', 'center', '600');
}

function drawLockIcon(ctx, type, cx, cy, open) {
  const ink = open ? '#4ade80' : '#fbbf24';
  if (type === 'keypad' || type === 'final') {
    box(ctx, cx - 17, cy - 22, 34, 44, '#0f172a', ink, 5);
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) circle(ctx, cx - 9 + c * 9, cy - 8 + r * 11, 3, ink);
    }
    if (type === 'final') sans(ctx, '~', cx, cy - 30, 20, '#38bdf8', 'center');
  } else if (type === 'key') {
    circle(ctx, cx - 8, cy - 8, 10, null, ink, 5);
    ctx.strokeStyle = ink; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(cx - 1, cy - 1); ctx.lineTo(cx + 16, cy + 16); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 9, cy + 9); ctx.lineTo(cx + 16, cy + 3); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 14, cy + 14); ctx.lineTo(cx + 21, cy + 8); ctx.stroke();
  } else if (type === 'dial') {
    circle(ctx, cx, cy, 20, '#0f172a', ink, 4);
    circle(ctx, cx, cy, 12, null, ink, 3);
    ctx.strokeStyle = ink; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + 13, cy - 13); ctx.stroke();
  } else if (type === 'valve') {
    circle(ctx, cx, cy, 18, null, ink, 5);
    ctx.strokeStyle = ink; ctx.lineWidth = 5;
    for (let s = 0; s < 3; s++) {
      const a = s * Math.PI * 2 / 3;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * 17, cy + Math.sin(a) * 17);
      ctx.stroke();
    }
  } else {
    // mechanism: a gear waiting for its part
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = ink;
    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(13, -4, 9, 8);
    }
    circle(ctx, 0, 0, 15, ink);
    circle(ctx, 0, 0, 6, '#0f172a');
    ctx.restore();
  }
}

function drawMinimap(ctx, state) {
  const y0 = 408;
  sans(ctx, 'HOUSE MAP', SIDE.x + 18, y0, 13, '#94a3b8');
  sans(ctx, 'water follows you →', SIDE.x + SIDE.w - 16, y0, 12, '#38bdf8', 'right', '600');
  state.escape.rooms.forEach((room, i) => {
    const mx = SIDE.x + 16 + i * 104;
    const here = i === state.roomIndex;
    const clear = room.locks.every((l) => l.open);
    box(ctx, mx, y0 + 14, 96, 52, here ? 'rgba(14,116,233,0.35)' : 'rgba(15,23,42,0.9)',
      here ? '#38bdf8' : clear ? '#4ade80' : '#334155', 8);
    // mini waterline inside each room cell
    const fillH = 48 * Math.min(1, state.waterShown / 100);
    box(ctx, mx + 3, y0 + 14 + 49 - fillH, 90, fillH, 'rgba(14,116,233,0.5)', null, 5);
    sans(ctx, room.theme.name.split(' ').pop().toUpperCase(), mx + 48, y0 + 32, 12,
      here ? '#ffffff' : '#cbd5e1', 'center');
    sans(ctx, room.locks.map((l) => (l.open ? '✓' : '🔒')).join(' '), mx + 48, y0 + 52, 12, '#fbbf24', 'center');
    if (i < 2) sans(ctx, '→', mx + 100, y0 + 40, 16, '#64748b', 'center');
  });
}

// ---- bottom strip: inventory, message, controls ----------------------------

function drawBottomStrip(ctx, state) {
  box(ctx, 12, 606, 1256, 104, '#0a131c', '#1d3a4a', 14);
  sans(ctx, 'INVENTORY', 32, 628, 13, '#94a3b8');
  for (let i = 0; i < 6; i++) {
    const sx = 32 + i * 86;
    const item = state.inventory[i];
    box(ctx, sx, 642, 78, 56, item ? 'rgba(113,63,18,0.55)' : 'rgba(15,23,42,0.9)',
      item ? '#f59e0b' : '#1e293b', 8);
    if (item) {
      drawItemIcon(ctx, item.icon, sx + 39, 662);
      sans(ctx, item.name, sx + 39, 688, 10.5, '#fde68a', 'center', '600');
    } else {
      sans(ctx, '·', sx + 39, 670, 18, '#334155', 'center');
    }
  }
  // The message line: what just happened, what it cost.
  box(ctx, 566, 620, 452, 76, 'rgba(2,32,52,0.85)', '#155e75', 10);
  wrapText(ctx, state.message || HOOK, 586, 646, 412, 17, '#e0f2fe', 22);
  sans(ctx, 'click clue · search · locks', 1042, 632, 13, '#cbd5e1', 'left', '600');
  sans(ctx, 'Tab focus · Enter use · Q/W/E dial', 1042, 654, 13, '#cbd5e1', 'left', '600');
  sans(ctx, '0–9 keypad · H hint · P pause', 1042, 676, 13, '#cbd5e1', 'left', '600');
  sans(ctx, state.muted ? 'M unmute' : 'M mute · R restart · Esc menu', 1042, 698, 13, '#94a3b8', 'left', '600');
}

function drawItemIcon(ctx, icon, cx, cy) {
  ctx.strokeStyle = '#fbbf24';
  ctx.fillStyle = '#fbbf24';
  ctx.lineWidth = 4;
  if (icon === 'key') {
    circle(ctx, cx - 8, cy - 4, 8, null, '#fbbf24', 4);
    ctx.beginPath(); ctx.moveTo(cx - 2, cy + 2); ctx.lineTo(cx + 14, cy + 14); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 8, cy + 8); ctx.lineTo(cx + 14, cy + 3); ctx.stroke();
  } else if (icon === 'crank') {
    ctx.beginPath(); ctx.moveTo(cx - 14, cy + 10); ctx.lineTo(cx + 2, cy + 10);
    ctx.lineTo(cx + 2, cy - 8); ctx.lineTo(cx + 15, cy - 8); ctx.stroke();
    circle(ctx, cx + 15, cy - 8, 5, '#fbbf24');
  } else if (icon === 'wrench') {
    ctx.beginPath(); ctx.moveTo(cx - 12, cy + 12); ctx.lineTo(cx + 8, cy - 8); ctx.stroke();
    circle(ctx, cx + 11, cy - 11, 7, null, '#fbbf24', 4);
  } else if (icon === 'lens') {
    circle(ctx, cx - 3, cy - 3, 11, 'rgba(125,211,252,0.5)', '#fbbf24', 4);
    ctx.beginPath(); ctx.moveTo(cx + 5, cy + 5); ctx.lineTo(cx + 15, cy + 15); ctx.stroke();
  } else if (icon === 'rope') {
    circle(ctx, cx, cy, 13, null, '#d6b48a', 4);
    circle(ctx, cx, cy, 7, null, '#d6b48a', 3);
  } else {
    box(ctx, cx - 7, cy - 14, 14, 28, '#0ea5e9', '#fbbf24', 4);
    box(ctx, cx - 4, cy - 20, 8, 7, '#fbbf24', null, 2);
  }
}

function wrapText(ctx, str, x, y, maxW, size, color, lineH) {
  ctx.font = `700 ${size}px system-ui, sans-serif`;
  const words = str.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxW && line) {
      lines.push(line);
      line = word;
    } else {
      line = trial;
    }
  }
  if (line) lines.push(line);
  lines.slice(0, 3).forEach((l, i) => sans(ctx, l, x, y + i * lineH, size, color));
}

function drawHotspotHighlights(ctx, state, hoverId) {
  if (state.mode !== 'playing' || state.panel) return;
  const spots = layoutHotspots(state);
  spots.forEach((spot, i) => {
    const focused = i === state.focusIndex % spots.length;
    const hovered = spot.id === hoverId;
    if (!focused && !hovered) return;
    rr(ctx, spot.rect.x - 3, spot.rect.y - 3, spot.rect.w + 6, spot.rect.h + 6, 12);
    ctx.strokeStyle = hovered ? '#fbbf24' : 'rgba(125,249,212,0.85)';
    ctx.lineWidth = hovered ? 4 : 3;
    if (!hovered) ctx.setLineDash([8, 6]);
    ctx.stroke();
    ctx.setLineDash([]);
    if (hovered) {
      const label = spot.label;
      ctx.font = '700 14px system-ui, sans-serif';
      const w = ctx.measureText(label).width + 24;
      const lx = Math.min(1268 - w, Math.max(12, spot.rect.x));
      const ly = spot.rect.y > 150 ? spot.rect.y - 40 : spot.rect.y + spot.rect.h + 8;
      box(ctx, lx, ly, w, 32, 'rgba(3,8,12,0.92)', '#fbbf24', 8);
      sans(ctx, label, lx + 12, ly + 16, 14, '#ffffff');
    }
  });
}

// ---- panels: keypad, dial, clue --------------------------------------------

export const KEYPAD_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', '⏎'];
export function keypadRects() {
  return KEYPAD_KEYS.map((key, i) => ({
    key,
    rect: { x: 500 + (i % 3) * 96, y: 330 + Math.floor(i / 3) * 68, w: 84, h: 58 },
  }));
}
export function dialRingRects() {
  return [0, 1, 2].map((ring) => ({
    ring,
    rect: { x: 462 + ring * 132, y: 286, w: 116, h: 150 },
  }));
}
export const DIAL_SUBMIT_RECT = { x: 540, y: 486, w: 200, h: 56 };

function panelShell(ctx, state, title, subtitle) {
  const t = currentRoom(state).theme;
  ctx.fillStyle = 'rgba(2,6,10,0.72)';
  ctx.fillRect(0, 0, 1280, 720);
  box(ctx, 420, 118, 440, 524, '#0b1622', t.trim, 18);
  serif(ctx, title, 640, 162, 31, '#ffffff', 'center');
  sans(ctx, subtitle, 640, 196, 15, '#fbbf24', 'center', '600');
}

function drawKeypadPanel(ctx, state) {
  const room = currentRoom(state);
  const isFinal = state.panel === 'final';
  panelShell(ctx, state, isFinal ? 'TIDE DOOR' : 'KEYPAD LOCK',
    isFinal ? 'the three red tide digits, in room order' : `code hidden in the ${room.theme.clueName}`);
  const want = isFinal ? 3 : room.code.length;
  for (let i = 0; i < want; i++) {
    const dx = 640 - (want * 56) / 2 + i * 56 + 24;
    box(ctx, dx - 22, 228, 48, 62, '#020617', state.keypadEntry[i] ? '#2dd4bf' : '#334155', 8);
    sans(ctx, state.keypadEntry[i] || '·', dx, 260, 34, '#7df9d4', 'center');
  }
  if (isFinal) {
    sans(ctx, `red digits so far: ${state.escape.rooms.map((r, i) =>
      i <= state.roomIndex && state.searchedSpots[`${i}:clue`] ? r.tideDigit : '?').join(' · ')}`,
      640, 312, 14, '#fca5a5', 'center', '600');
  }
  for (const { key, rect } of keypadRects()) {
    box(ctx, rect.x, rect.y, rect.w, rect.h, key === '⏎' ? '#14532d' : '#16283a',
      key === '⏎' ? '#4ade80' : '#2dd4bf', 10);
    sans(ctx, key, rect.x + rect.w / 2, rect.y + rect.h / 2, 26, '#ffffff', 'center');
  }
  sans(ctx, `wrong code = surge +${DIFFICULTIES[state.spec.difficulty].wrongSurge}% · Esc close`,
    640, 618, 13, '#94a3b8', 'center', '600');
}

function drawDialPanel(ctx, state) {
  const room = currentRoom(state);
  panelShell(ctx, state, 'DIAL LOCK', 'click a ring or press Q / W / E — carving shows the order');
  sans(ctx, `carved order: ${room.dialTarget.map((d) => DIAL_SYMBOLS[d]).join('  ·  ')}`,
    640, 240, 17, '#fde68a', 'center');
  dialRingRects().forEach(({ ring, rect }) => {
    const sym = DIAL_SYMBOLS[state.dialRings[ring]];
    const right = state.dialRings[ring] === room.dialTarget[ring];
    box(ctx, rect.x, rect.y, rect.w, rect.h, '#0f1e2e', right ? '#4ade80' : '#f59e0b', 14);
    circle(ctx, rect.x + 58, rect.y + 52, 34, '#16283a', right ? '#4ade80' : '#f59e0b', 4);
    drawDialSymbol(ctx, sym, rect.x + 58, rect.y + 52);
    sans(ctx, sym, rect.x + 58, rect.y + 112, 17, '#ffffff', 'center');
    sans(ctx, ['Q', 'W', 'E'][ring], rect.x + 58, rect.y + 134, 13, '#94a3b8', 'center', '600');
  });
  box(ctx, DIAL_SUBMIT_RECT.x, DIAL_SUBMIT_RECT.y, DIAL_SUBMIT_RECT.w, DIAL_SUBMIT_RECT.h,
    '#14532d', '#4ade80', 12);
  sans(ctx, 'ALIGN ⏎', 640, DIAL_SUBMIT_RECT.y + 28, 21, '#ffffff', 'center');
  sans(ctx, 'opening it floods the next room · Esc close', 640, 586, 13, '#94a3b8', 'center', '600');
}

function drawDialSymbol(ctx, sym, cx, cy) {
  ctx.strokeStyle = '#7df9d4';
  ctx.fillStyle = '#7df9d4';
  ctx.lineWidth = 4;
  if (sym === 'WAVE') {
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) {
      const px = cx - 22 + i * 1.85;
      const py = cy + Math.sin(i * 0.55) * 9;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
  } else if (sym === 'KEY') {
    circle(ctx, cx - 9, cy - 9, 9, null, '#7df9d4', 4);
    ctx.beginPath(); ctx.moveTo(cx - 2, cy - 2); ctx.lineTo(cx + 16, cy + 16); ctx.stroke();
  } else if (sym === 'MOON') {
    circle(ctx, cx, cy, 16, '#fde68a');
    circle(ctx, cx + 8, cy - 5, 13, '#16283a');
  } else if (sym === 'BELL') {
    ctx.beginPath();
    ctx.moveTo(cx - 16, cy + 12);
    ctx.quadraticCurveTo(cx - 14, cy - 16, cx, cy - 18);
    ctx.quadraticCurveTo(cx + 14, cy - 16, cx + 16, cy + 12);
    ctx.closePath(); ctx.fill();
    circle(ctx, cx, cy + 18, 5, '#fbbf24');
  } else if (sym === 'FISH') {
    ctx.beginPath();
    ctx.ellipse(cx - 3, cy, 18, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx + 13, cy); ctx.lineTo(cx + 25, cy - 11); ctx.lineTo(cx + 25, cy + 11);
    ctx.closePath(); ctx.fill();
    circle(ctx, cx - 11, cy - 2, 3, '#0f1e2e');
  } else {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5;
      const r = i % 2 ? 8 : 19;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
  }
}

function drawCluePanel(ctx, state) {
  const room = currentRoom(state);
  panelShell(ctx, state, 'CLUE IN PLAIN SIGHT', room.theme.clueName);
  drawCluePropBig(ctx, state);
  wrapText(ctx, room.clueText, 470, 470, 340, 18, '#e0f2fe', 26);
  sans(ctx, `red tide digit: ${room.tideDigit} — the tide door remembers`,
    640, 566, 15, '#fca5a5', 'center');
  sans(ctx, 'click anywhere to close', 640, 606, 13, '#94a3b8', 'center', '600');
}

function drawCluePropBig(ctx, state) {
  const room = currentRoom(state);
  const t = room.theme;
  box(ctx, 480, 232, 320, 196, '#0e1620', t.accent, 10);
  box(ctx, 496, 248, 288, 140, t.wallDark, null, 6);
  const digits = room.code.split('');
  digits.forEach((d, i) => {
    const px = digits.length === 1 ? 640 : 548 + i * (184 / (digits.length - 1));
    const py = 318 + Math.sin(i * 1.7) * 24;
    drawClueGlyph(ctx, t.id, d, px, py, 1.45, t.trim);
  });
  circle(ctx, 752, 272, 19, '#dc2626', '#fecaca', 2);
  sans(ctx, String(room.tideDigit), 752, 272, 21, '#ffffff', 'center');
  sans(ctx, room.theme.clueName, 640, 410, 15, t.accent, 'center');
}

// ---- menu and graded debrief -------------------------------------------------

function drawMenu(ctx, state, time) {
  const tide = TIDES[state.spec.tide];
  const diff = DIFFICULTIES[state.spec.difficulty];
  ctx.fillStyle = 'rgba(2,6,10,0.66)';
  ctx.fillRect(0, 0, 1280, 720);
  box(ctx, 290, 92, 700, 536, 'rgba(6,17,26,0.96)', '#2dd4bf', 20);
  serif(ctx, TITLE, 640, 158, 64, '#7df9d4', 'center');
  sans(ctx, HOOK, 640, 206, 22, '#fbbf24', 'center');
  sans(ctx, QUANTITY_LINE, 640, 240, 17, '#7dd3fc', 'center');
  const rows = [
    `ESCAPE ${state.spec.n} / 1,440`,
    `layout ${state.spec.layout + 1}/24 · lock set ${state.spec.lockSet + 1}/5`,
    `${tide.name} (+${tide.floodPerLock}% water per lock) · ${diff.name}`,
    '3 rooms · 3 locks each · clue in plain sight · tide door last',
  ];
  rows.forEach((row, i) => sans(ctx, row, 640, 292 + i * 34, 19, i === 0 ? '#ffffff' : '#cbd5e1', 'center'));
  const pulse = 0.72 + 0.28 * Math.sin(time * 3.2);
  box(ctx, 490, 448, 300, 62, `rgba(20,83,45,${pulse})`, '#4ade80', 14);
  sans(ctx, '▶  ENTER — START ESCAPE', 640, 479, 21, '#ffffff', 'center');
  sans(ctx, '← → choose escape · ↑ ↓ jump 60 · 1–3 difficulty', 640, 548, 15, '#94a3b8', 'center', '600');
  sans(ctx, 'click clue, search furniture, work locks · Tab + Enter plays too', 640, 576, 15, '#94a3b8', 'center', '600');
}

function drawEnd(ctx, state) {
  const won = state.mode === 'won';
  const b = scoreBreakdown(state);
  const grade = gradeFor(state);
  ctx.fillStyle = 'rgba(2,6,10,0.7)';
  ctx.fillRect(0, 0, 1280, 720);
  box(ctx, 330, 84, 620, 552, 'rgba(6,17,26,0.97)', won ? '#4ade80' : '#ef4444', 20);
  serif(ctx, won ? 'ESCAPED!' : 'DROWNED', 640, 140, 52, won ? '#4ade80' : '#f87171', 'center');
  wrapText(ctx, state.ending || '', 430, 188, 420, 17, '#e0f2fe', 24);
  circle(ctx, 640, 292, 52, won ? '#14532d' : '#450a0a', won ? '#4ade80' : '#ef4444', 4);
  serif(ctx, grade, 640, 294, 58, '#ffffff', 'center');
  sans(ctx, `GRADE ${grade} · escape ${state.spec.n}/1,440`, 640, 362, 15, '#fbbf24', 'center');
  const mins = Math.floor(state.elapsed / 60);
  const secs = Math.floor(state.elapsed % 60);
  const lines = [
    ['locks opened', `${state.locksOpened}/9  ·  ${b.locks} pts`],
    ['clues + items', `${state.cluesFound}/3 clues  ·  ${b.cluesAndItems} pts`],
    ['time', `${mins}:${String(secs).padStart(2, '0')} used  ·  ${b.timeBonus} pts`],
    ['dryness', `${Math.round(state.water)}% water left  ·  ${b.dryBonus} pts`],
    ['clean run', state.wrongCodes === 0 ? `no wrong codes  ·  ${b.cleanBonus} pts` : `${state.wrongCodes} wrong codes`],
  ];
  lines.forEach(([label, value], i) => {
    sans(ctx, label, 452, 402 + i * 32, 16, '#94a3b8', 'left', '600');
    sans(ctx, value, 828, 402 + i * 32, 16, '#ffffff', 'right');
  });
  box(ctx, 452, 566, 376, 2, '#1d3a4a', null, 1);
  sans(ctx, 'TOTAL', 452, 592, 19, '#fbbf24');
  sans(ctx, String(b.total), 828, 592, 24, '#fbbf24', 'right');
  sans(ctx, 'Enter play again · ← → next escape · Esc menu', 640, 622, 14, '#94a3b8', 'center', '600');
}
