// Game rules, pure logic with no canvas and no DOM, so the test suite can
// play a whole escape headless. The hook lives in floodFromLock: every
// lock you open floods the next room, and only drain valves push back.

import {
  DIFFICULTIES, TIDES, DRAIN_RELIEF, CREEP_PER_SECOND, ROOMS_PER_ESCAPE,
} from './config.js';
import { generateEscape, ITEMS } from './rooms.js';

export function newGame(spec) {
  const diff = DIFFICULTIES[spec.difficulty];
  const tide = TIDES[spec.tide];
  return {
    mode: 'menu', // menu | playing | won | lost
    spec,
    escape: generateEscape(spec),
    roomIndex: 0,
    water: tide.waterStart,
    waterShown: tide.waterStart,
    secondsLeft: diff.seconds,
    elapsed: 0,
    inventory: [],
    cluesFound: 0,
    locksOpened: 0,
    wrongCodes: 0,
    hintsUsed: 0,
    score: 0,
    message: '',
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
}

function addScore(state, points, why) {
  state.score += points;
  if (why) say(state, `${why}  +${points}`);
}

// THE HOOK: opening any lock pumps the tide's flood into the next room.
export function floodFromLock(state) {
  const rise = TIDES[state.spec.tide].floodPerLock;
  state.water = Math.min(100, state.water + rise);
  return rise;
}

export function openLock(state, lock) {
  if (lock.open) return false;
  lock.open = true;
  state.locksOpened++;
  state.stallSeconds = 0;
  const rise = floodFromLock(state);
  addScore(state, 300, `${lock.label} OPEN — next room +${rise}% water`);
  if (lock.type === 'final') {
    winGame(state);
  } else if (currentRoom(state).locks.every((l) => l.open)) {
    say(state, `Room clear! The next room is already flooding (+${rise}%). Go →`);
  }
  checkDrowned(state);
  return true;
}

export function wrongCode(state, what) {
  const surge = DIFFICULTIES[state.spec.difficulty].wrongSurge;
  state.wrongCodes++;
  state.water = Math.min(100, state.water + surge);
  state.score = Math.max(0, state.score - 50);
  say(state, `Wrong ${what}! Surge +${surge}% water. −50`);
  checkDrowned(state);
}

export function checkDrowned(state) {
  if (state.water >= 100 && state.mode === 'playing') {
    state.mode = 'lost';
    state.ending = 'The water reached the ceiling. The locks keep their secrets.';
  }
}

export function hasItem(state, id) {
  return state.inventory.some((i) => i.id === id);
}

function gainItem(state, item, text) {
  state.inventory.push(item);
  addScore(state, 150, text);
  return item;
}

// Searchable furniture: the brass key and the mechanism part hide in the
// two search props; the clue prop pays out the code and the red digit.
export function searchSpot(state, spotId) {
  const room = currentRoom(state);
  const key = `${state.roomIndex}:${spotId}`;
  if (state.searchedSpots[key]) {
    say(state, spotId === 'clue' ? room.clueText : 'Nothing else here but wet dust.');
    return null;
  }
  state.searchedSpots[key] = true;
  state.stallSeconds = 0;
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
    addScore(state, 100, `Clue read — red tide digit ${room.tideDigit}`);
    return 'clue';
  }
  say(state, 'Searched. Only damp, old paint and a floating bottle cap.');
  return null;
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
    say(state, `The mechanism is missing its ${room.item.name}. Search the room.`);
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

// Valves drain first, then the opened lock floods some of it back: the
// net relief is the reward for turning them in the carved order.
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
    say(state, `Drained −${DRAIN_RELIEF}%! Then the lock floods the next room…`);
    return openLock(state, lock);
  }
  say(state, `Valve ${state.valveProgress.length}/3 turned. The pipes groan…`);
  return true;
}

export function advanceRoom(state) {
  if (!currentRoom(state).locks.every((l) => l.open)) {
    say(state, 'The door is still locked — open every lock in this room first.');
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
  // The tide creeps even between locks: standing still is also a decision.
  state.water = Math.min(100, state.water + dt * CREEP_PER_SECOND);
  state.waterShown += (state.water - state.waterShown) * Math.min(1, dt * 2.4);
  if (state.secondsLeft <= 0) {
    state.mode = 'lost';
    state.ending = 'The tide clock ran out. The house keeps you.';
  }
  checkDrowned(state);
}

export function scoreBreakdown(state) {
  const won = state.mode === 'won';
  const timeBonus = won ? Math.round(state.secondsLeft) * 4 : 0;
  const dryBonus = won ? Math.round(100 - state.water) * 6 : 0;
  const cleanBonus = won && state.wrongCodes === 0 ? 500 : 0;
  return {
    locks: state.locksOpened * 300,
    cluesAndItems: state.score - state.locksOpened * 300,
    timeBonus,
    dryBonus,
    cleanBonus,
    total: state.score + timeBonus + dryBonus + cleanBonus,
  };
}

export function gradeFor(state) {
  if (state.mode !== 'won') return 'D';
  const total = scoreBreakdown(state).total;
  if (total >= 4200) return 'S';
  if (total >= 3400) return 'A';
  if (total >= 2600) return 'B';
  if (total >= 1800) return 'C';
  return 'D';
}

function winGame(state) {
  state.mode = 'won';
  const endings = [
    'You climb onto the dawn roof as the house sighs underwater.',
    'You slip through the sewer gate, brass key still warm in your fist.',
    'You ring the bell tower dry-shod while the rooms drown below.',
  ];
  state.ending = endings[state.spec.difficulty];
}
