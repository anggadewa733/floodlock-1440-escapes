// Game state and rules: water rises with every lock, drains only by valve order.
// Pure logic (no canvas, no DOM) so tests can play a whole escape headless.

import { DIFFICULTIES, WATER_START, DRAIN_RELIEF, ROOMS_PER_ESCAPE } from './config.js';
import { generateEscape, ITEMS } from './rooms.js';

export function newGame(spec) {
  const diff = DIFFICULTIES[spec.difficulty];
  return {
    mode: 'menu', // menu | playing | won | lost
    spec,
    escape: generateEscape(spec),
    roomIndex: 0,
    water: WATER_START,
    waterShown: WATER_START,
    secondsLeft: diff.seconds,
    elapsed: 0,
    inventory: [],
    cluesFound: 0,
    locksOpened: 0,
    wrongCodes: 0,
    hintsUsed: 0,
    score: 0,
    message: '',
    messageAt: 0,
    stallSeconds: 0,
    panel: null, // null | keypad | dial | clue | final
    keypadEntry: '',
    dialRings: [0, 0, 0],
    valveProgress: [],
    searchedSpots: {},
    paused: false,
    muted: false,
    focusIndex: 0,
    ending: null,
  };
}

export function currentRoom(state) {
  return state.escape.rooms[state.roomIndex];
}

export function totalLocks(state) {
  return state.escape.rooms.reduce((sum, r) => sum + r.locks.length, 0);
}

function say(state, text) {
  state.message = text;
  state.messageAt = state.elapsed;
}

function addScore(state, points, why) {
  state.score += points;
  if (why) say(state, `${why}  +${points}`);
}

// THE HOOK, in one function: opening a lock floods the next room.
export function floodFromLock(state) {
  const diff = DIFFICULTIES[state.spec.difficulty];
  state.water = Math.min(100, state.water + diff.floodPerLock);
  return diff.floodPerLock;
}

export function openLock(state, lock) {
  if (lock.open) return false;
  lock.open = true;
  state.locksOpened++;
  state.stallSeconds = 0;
  const rise = floodFromLock(state);
  addScore(state, 300, `${lock.label} OPEN — water +${rise}% in the next room`);
  if (lock.type === 'final') {
    winGame(state);
  } else if (currentRoom(state).locks.every((l) => l.open)) {
    say(state, `Room clear! The next room is already flooding (+${rise}%). Go →`);
  }
  checkDrowned(state);
  return true;
}

export function wrongCode(state, what) {
  const diff = DIFFICULTIES[state.spec.difficulty];
  state.wrongCodes++;
  state.water = Math.min(100, state.water + diff.wrongSurge);
  state.score = Math.max(0, state.score - 50);
  say(state, `Wrong ${what}! Surge +${diff.wrongSurge}% water. −50`);
  checkDrowned(state);
}

export function checkDrowned(state) {
  if (state.water >= 100 && state.mode === 'playing') {
    state.mode = 'lost';
    state.ending = 'The water reached the ceiling. The locks keep their secrets.';
  }
}

export function searchSpot(state, spotId) {
  const room = currentRoom(state);
  if (state.searchedSpots[`${state.roomIndex}:${spotId}`]) {
    say(state, 'Nothing else here but wet dust.');
    return null;
  }
  state.searchedSpots[`${state.roomIndex}:${spotId}`] = true;
  state.stallSeconds = 0;
  // The key and the room's mechanism item hide in two searchable props.
  const keyLock = room.locks.find((l) => l.type === 'key' && !l.open);
  const itemLock = room.locks.find((l) => l.type === 'item' && !l.open);
  if (keyLock && spotId === 'hide-a' && !hasItem(state, 'brass-key')) {
    return gainItem(state, ITEMS[0], `Found the Brass Key ${room.keySpot}!`);
  }
  if (itemLock && spotId === 'hide-b' && !hasItem(state, room.item.id)) {
    return gainItem(state, room.item, `Found the ${room.item.name} ${room.itemSpot}!`);
  }
  if (spotId === 'clue') {
    state.cluesFound++;
    addScore(state, 100, 'Clue read');
    return 'clue';
  }
  say(state, 'Searched. Only damp and old paint.');
  return null;
}

export function hasItem(state, id) {
  return state.inventory.some((i) => i.id === id);
}

function gainItem(state, item, text) {
  state.inventory.push(item);
  addScore(state, 150, text);
  return item;
}

export function tryKeyLock(state, lock) {
  if (!hasItem(state, 'brass-key')) {
    say(state, 'Locked. It wants a brass key — search the room.');
    return false;
  }
  state.inventory = state.inventory.filter((i) => i.id !== 'brass-key');
  return openLock(state, lock);
}

export function tryItemLock(state, lock) {
  const room = currentRoom(state);
  if (!hasItem(state, room.item.id)) {
    say(state, `The mechanism is missing its ${room.item.name}.`);
    return false;
  }
  state.inventory = state.inventory.filter((i) => i.id !== room.item.id);
  return openLock(state, lock);
}

export function submitKeypad(state, lock) {
  const room = currentRoom(state);
  const expected = lock.type === 'final' ? state.escape.tideCode : room.code;
  const entered = state.keypadEntry;
  state.keypadEntry = '';
  if (entered === expected) {
    state.panel = null;
    return openLock(state, lock);
  }
  wrongCode(state, lock.type === 'final' ? 'tide code' : 'code');
  return false;
}

export function turnDialRing(state, ring) {
  state.dialRings[ring] = (state.dialRings[ring] + 1) % 6;
  state.stallSeconds = 0;
}

export function submitDial(state, lock) {
  const room = currentRoom(state);
  if (state.dialRings.every((v, i) => v === room.dialTarget[i])) {
    state.panel = null;
    return openLock(state, lock);
  }
  wrongCode(state, 'dial alignment');
  return false;
}

export function turnValve(state, lock, valveIndex) {
  const room = currentRoom(state);
  const expected = room.valveOrder[state.valveProgress.length];
  state.stallSeconds = 0;
  if (valveIndex !== expected) {
    state.valveProgress = [];
    wrongCode(state, 'valve order');
    return false;
  }
  state.valveProgress.push(valveIndex);
  if (state.valveProgress.length === 3) {
    state.valveProgress = [];
    state.water = Math.max(4, state.water - DRAIN_RELIEF);
    say(state, `Drained! Water −${DRAIN_RELIEF}% before the lock floods it back.`);
    return openLock(state, lock);
  }
  say(state, `Valve ${state.valveProgress.length}/3 turned. The pipes groan…`);
  return true;
}

export function advanceRoom(state) {
  if (!currentRoom(state).locks.every((l) => l.open)) {
    say(state, 'The door is still locked — open every lock in this room.');
    return false;
  }
  if (state.roomIndex >= ROOMS_PER_ESCAPE - 1) return false;
  state.roomIndex++;
  state.panel = null;
  state.dialRings = [0, 0, 0];
  state.valveProgress = [];
  addScore(state, 200, `Into the ${currentRoom(state).name} — water already at ${Math.round(state.water)}%`);
  return true;
}

export function tick(state, dt) {
  if (state.mode !== 'playing' || state.paused) return;
  state.elapsed += dt;
  state.secondsLeft = Math.max(0, state.secondsLeft - dt);
  state.stallSeconds += dt;
  // Water creeps even between locks: standing still is also a decision.
  state.water = Math.min(100, state.water + dt * 0.55);
  state.waterShown += (state.water - state.waterShown) * Math.min(1, dt * 2.2);
  if (state.secondsLeft <= 0) {
    state.mode = 'lost';
    state.ending = 'The tide clock ran out. The house keeps you.';
  }
  checkDrowned(state);
}

export function scoreBreakdown(state) {
  const timeBonus = state.mode === 'won' ? Math.round(state.secondsLeft) * 4 : 0;
  const dryBonus = state.mode === 'won' ? Math.round(100 - state.water) * 6 : 0;
  const cleanBonus = state.wrongCodes === 0 && state.mode === 'won' ? 500 : 0;
  return {
    locks: state.locksOpened * 300,
    cluesAndItems: state.score - state.locksOpened * 300,
    timeBonus, dryBonus, cleanBonus,
    total: state.score + timeBonus + dryBonus + cleanBonus,
  };
}

export function gradeFor(state) {
  const b = scoreBreakdown(state);
  if (state.mode !== 'won') return 'D';
  if (b.total >= 4200) return 'S';
  if (b.total >= 3400) return 'A';
  if (b.total >= 2600) return 'B';
  if (b.total >= 1800) return 'C';
  return 'D';
}

function winGame(state) {
  state.mode = 'won';
  const endings = [
    'You climb onto the dawn roof as the house sighs underwater.',
    'You slip through the sewer gate, key still warm in your fist.',
    'You ring the bell tower dry-shod while the rooms drown below.',
  ];
  state.ending = endings[state.spec.ending];
}
