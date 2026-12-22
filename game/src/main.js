// Floodlock entry: state machine, click/keyboard actions, screenshot staging.
// Every lock you open floods the next room — 1,440 seeded escapes:
// 24 rooms x 5 lock sets x 4 tides x 3 difficulties.

import { VIEW_W, VIEW_H, escapeSpec, escapeNumber, HINT_STALL_SECONDS } from './config.js';
import {
  newGame, currentRoom, tick, searchSpot, tryKeyLock, tryItemLock,
  submitKeypad, turnDialRing, submitDial, turnValve, advanceRoom,
} from './state.js';
import { nextHint, ITEMS } from './rooms.js';
import { drawGame, layoutHotspots, keypadRects, dialRingRects, DIAL_SUBMIT_RECT } from './render.js';
import { createInput, pointInRect } from './input.js';
import { ensureAudio, sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const statusEl = document.getElementById('status');
const input = createInput(canvas, VIEW_W, VIEW_H);
input.attach();

const params = new URLSearchParams(location.search);
let escapeN = Number(params.get('escape')) || 364;
let state = newGame(escapeSpec(escapeN));
state.mode = params.get('shot') ? 'playing' : 'menu';

function restart(n, mode) {
  escapeN = (((n - 1) % 1440) + 1440) % 1440 + 1;
  const muted = state.muted;
  state = newGame(escapeSpec(escapeN));
  state.mode = mode || 'playing';
  state.muted = muted;
  state.message = `Escape ${escapeN}/1,440 — every lock floods the next room. Read the clue first.`;
}

function sound(name) {
  if (!state.muted) {
    ensureAudio();
    sfx[name]();
  }
}

function activeLock() {
  const room = currentRoom(state);
  if (state.panel === 'final') return room.locks.find((l) => l.type === 'final');
  if (state.panel === 'keypad') return room.locks.find((l) => l.type === 'keypad');
  if (state.panel === 'dial') return room.locks.find((l) => l.type === 'dial');
  return null;
}

function useHint() {
  if (state.stallSeconds < HINT_STALL_SECONDS) {
    const wait = Math.ceil(HINT_STALL_SECONDS - state.stallSeconds);
    state.message = `No hint yet — hints come only once the room has stalled (${wait}s).`;
    return;
  }
  state.hintsUsed++;
  state.score = Math.max(0, state.score - 100);
  state.stallSeconds = 0;
  state.message = `💡 ${nextHint(state)}  (−100)`;
  sound('click');
}

function activateHotspot(id) {
  if (state.mode !== 'playing') return;
  const room = currentRoom(state);
  if (id === 'clue') {
    searchSpot(state, 'clue');
    state.panel = 'clue';
    sound('click');
    return;
  }
  if (id === 'hide-a' || id === 'hide-b') {
    const before = state.inventory.length;
    searchSpot(state, id);
    sound(state.inventory.length > before ? 'pickup' : 'click');
    return;
  }
  if (id === 'door') {
    if (advanceRoom(state)) sound('unlock');
    else sound('surge');
    return;
  }
  if (id === 'hint') {
    useHint();
    return;
  }
  if (id.startsWith('valve:')) {
    const lock = room.locks.find((l) => l.type === 'valve');
    if (lock && !lock.open) {
      const before = state.water;
      turnValve(state, lock, Number(id.slice(6)));
      sound(lock.open ? 'drain' : state.water > before ? 'surge' : 'dial');
    }
    return;
  }
  if (id.startsWith('lock:')) {
    const lock = room.locks[Number(id.slice(5))];
    if (!lock || lock.open) {
      state.message = 'That lock is open — and the next room is wetter for it.';
      return;
    }
    if (lock.type === 'keypad') { state.panel = 'keypad'; state.keypadEntry = ''; sound('keypad'); }
    else if (lock.type === 'final') { state.panel = 'final'; state.keypadEntry = ''; sound('keypad'); }
    else if (lock.type === 'dial') { state.panel = 'dial'; sound('dial'); }
    else if (lock.type === 'key') sound(tryKeyLock(state, lock) ? 'unlock' : 'click');
    else if (lock.type === 'item') sound(tryItemLock(state, lock) ? 'unlock' : 'click');
    else if (lock.type === 'valve') {
      state.message = 'Turn the three drain valves in the room, in the carved order.';
      sound('click');
    }
  }
}

function pressKeypadKey(key) {
  const lock = activeLock();
  if (!lock) return;
  const maxLen = lock.type === 'final' ? 3 : currentRoom(state).code.length;
  if (key === '⌫') {
    state.keypadEntry = state.keypadEntry.slice(0, -1);
  } else if (key === '⏎') {
    const before = state.wrongCodes;
    submitKeypad(state, lock);
    sound(state.wrongCodes > before ? 'surge' : 'unlock');
    if (state.mode === 'won') sound('win');
    return;
  } else if (state.keypadEntry.length < maxLen) {
    state.keypadEntry += key;
  }
  sound('keypad');
}

function submitDialNow() {
  const lock = activeLock();
  const before = state.wrongCodes;
  if (lock) submitDial(state, lock);
  sound(state.wrongCodes > before ? 'surge' : 'unlock');
}

function outsidePanel(p) {
  return p.x < 420 || p.x > 860 || p.y < 118 || p.y > 642;
}

function handleClick(p) {
  ensureAudio();
  if (state.mode === 'menu') { restart(escapeN); sound('unlock'); return; }
  if (state.mode === 'won' || state.mode === 'lost') { restart(escapeN); return; }
  if (state.panel === 'keypad' || state.panel === 'final') {
    for (const { key, rect } of keypadRects()) {
      if (pointInRect(p, rect)) { pressKeypadKey(key); return; }
    }
    if (outsidePanel(p)) state.panel = null;
    return;
  }
  if (state.panel === 'dial') {
    for (const { ring, rect } of dialRingRects()) {
      if (pointInRect(p, rect)) { turnDialRing(state, ring); sound('dial'); return; }
    }
    if (pointInRect(p, DIAL_SUBMIT_RECT)) { submitDialNow(); return; }
    if (outsidePanel(p)) state.panel = null;
    return;
  }
  if (state.panel === 'clue') { state.panel = null; return; }
  const spots = layoutHotspots(state);
  for (let i = spots.length - 1; i >= 0; i--) {
    if (pointInRect(p, spots[i].rect)) {
      state.focusIndex = i;
      activateHotspot(spots[i].id);
      return;
    }
  }
}

function handleKey(key) {
  if (key === 'm' || key === 'M') { state.muted = !state.muted; return; }
  if (state.mode === 'menu') {
    if (key === 'ArrowRight') restart(escapeN + 1, 'menu');
    else if (key === 'ArrowLeft') restart(escapeN - 1, 'menu');
    else if (key === 'ArrowUp') restart(escapeN + 60, 'menu');
    else if (key === 'ArrowDown') restart(escapeN - 60, 'menu');
    else if (['1', '2', '3'].includes(key)) {
      const s = state.spec;
      restart(escapeNumber(s.layout, s.lockSet, s.tide, Number(key) - 1), 'menu');
    } else if (key === 'Enter' || key === ' ') { restart(escapeN); sound('unlock'); }
    return;
  }
  if (state.mode === 'won' || state.mode === 'lost') {
    if (key === 'ArrowRight') restart(escapeN + 1, 'menu');
    else if (key === 'ArrowLeft') restart(escapeN - 1, 'menu');
    else if (key === 'Escape') restart(escapeN, 'menu');
    else if (key === 'Enter' || key === 'r' || key === 'R' || key === ' ') restart(escapeN);
    return;
  }
  if (key === 'p' || key === 'P') { state.paused = !state.paused; return; }
  if (key === 'r' || key === 'R') { restart(escapeN); return; }
  if (key === 'Escape') {
    if (state.panel) state.panel = null;
    else restart(escapeN, 'menu');
    return;
  }
  if (state.paused) return;
  if (state.panel === 'keypad' || state.panel === 'final') {
    if (/^[0-9]$/.test(key)) pressKeypadKey(key);
    else if (key === 'Backspace') pressKeypadKey('⌫');
    else if (key === 'Enter') pressKeypadKey('⏎');
    return;
  }
  if (state.panel === 'dial') {
    const rings = { q: 0, Q: 0, w: 1, W: 1, e: 2, E: 2 };
    if (key in rings) { turnDialRing(state, rings[key]); sound('dial'); }
    else if (key === 'Enter') submitDialNow();
    return;
  }
  if (state.panel === 'clue') { state.panel = null; return; }
  const spots = layoutHotspots(state);
  if (key === 'Tab' || key === 'ArrowRight' || key === 'ArrowDown') {
    state.focusIndex = (state.focusIndex + 1) % spots.length;
  } else if (key === 'ArrowLeft' || key === 'ArrowUp') {
    state.focusIndex = (state.focusIndex - 1 + spots.length) % spots.length;
  } else if (key === 'Enter' || key === ' ') {
    activateHotspot(spots[state.focusIndex % spots.length].id);
  } else if (key === 'h' || key === 'H') {
    useHint();
  }
}

// Deterministic screenshot staging: real renders of this exact code, posed
// mid-escape so the dossier shows locks, clue, inventory and water at once.
function stageShot(name) {
  if (name === 'cover') {
    restart(escapeNumber(0, 1, 1, 1)); // Flooded Vault, Slack tide, Rising
    const room = currentRoom(state);
    room.locks[2].open = true; // key lock opened: it flooded the next room
    state.locksOpened = 1;
    state.cluesFound = 1;
    state.water = state.waterShown = 38;
    state.secondsLeft = 342;
    state.elapsed = 138;
    state.score = 750;
    state.inventory = [ITEMS[1], ITEMS[3], ITEMS[4]];
    state.searchedSpots['0:clue'] = true;
    state.searchedSpots['0:hide-a'] = true;
    state.message = 'KEY LOCK OPEN — next room +7% water. Every lock floods.';
  } else if (name === 'library') {
    restart(escapeNumber(0, 0, 1, 1)); // room II is the Rotating Library
    state.escape.rooms[0].locks.forEach((l) => { l.open = true; });
    state.roomIndex = 1;
    const room = currentRoom(state);
    room.locks[2].open = true;
    state.locksOpened = 4;
    state.cluesFound = 2;
    state.water = state.waterShown = 52;
    state.secondsLeft = 265;
    state.elapsed = 215;
    state.score = 1650;
    state.inventory = [ITEMS[0], ITEMS[2]];
    state.searchedSpots['0:clue'] = true;
    state.searchedSpots['1:clue'] = true;
    state.dialRings = room.dialTarget.slice();
    state.panel = 'dial';
    state.message = 'Shelves rotate. Align the dial — it floods the greenhouse.';
  } else if (name === 'greenhouse') {
    restart(escapeNumber(1, 0, 2, 1)); // room II is the Drowned Greenhouse
    state.escape.rooms[0].locks.forEach((l) => { l.open = true; });
    state.roomIndex = 1;
    const room = currentRoom(state);
    room.locks[0].open = true;
    state.locksOpened = 4;
    state.cluesFound = 2;
    state.water = state.waterShown = 61;
    state.secondsLeft = 188;
    state.elapsed = 272;
    state.score = 1850;
    state.inventory = [ITEMS[2], ITEMS[5], ITEMS[0]];
    state.searchedSpots['0:clue'] = true;
    state.searchedSpots['1:clue'] = true;
    state.valveProgress = [room.valveOrder[0]];
    state.message = 'Valve 1/3. Drain −26%, then the lock floods it back.';
  } else if (name === 'end') {
    restart(escapeNumber(0, 0, 1, 1));
    state.escape.rooms.forEach((r) => r.locks.forEach((l) => { l.open = true; }));
    state.roomIndex = 2;
    state.locksOpened = 9;
    state.cluesFound = 3;
    state.water = state.waterShown = 38;
    state.secondsLeft = 214;
    state.elapsed = 266;
    state.score = 3150;
    state.wrongCodes = 0;
    state.inventory = [ITEMS[4]];
    state.mode = 'won';
    state.ending = 'You climb onto the dawn roof as the house sighs underwater.';
  }
  state.focusIndex = 0;
}

const shot = params.get('shot');
if (shot) stageShot(shot);

// Headless verification hook: tests read state and drive real actions.
window.__floodlock = {
  get state() { return state; },
  restart, activateHotspot, pressKeypadKey, handleKey, handleClick,
  hotspots: () => layoutHotspots(state),
};

let last = performance.now();
let lastStatus = '';
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  for (const p of input.drainClicks()) handleClick(p);
  for (const k of input.drainKeys()) handleKey(k);
  if (!shot) tick(state, dt);
  else state.waterShown = state.water;
  const spots = state.mode === 'playing' && !state.panel ? layoutHotspots(state) : [];
  const hover = spots.find((s) => pointInRect(input.mouse, s.rect));
  drawGame(ctx, state, now / 1000, hover ? hover.id : null);
  const status = `${state.mode} escape ${state.spec.n}/1440 room ${state.roomIndex + 1} water ${Math.round(state.water)}% locks ${state.locksOpened} score ${state.score}`;
  if (status !== lastStatus) {
    statusEl.textContent = status;
    lastStatus = status;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
