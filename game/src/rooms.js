// Room generation: three seeded rooms chained by one clue thread. Every
// room hides its keypad code in plain sight and yields one red tide digit;
// the final tide door takes the three red digits in room order, so the
// player who read the rooms walks out and the brute-forcer drowns.

import { THEMES, DIFFICULTIES, LOCK_SETS, ROOMS_PER_ESCAPE } from './config.js';
import { makeRng, rngInt, pick, shuffled } from './random.js';

export const DIAL_SYMBOLS = ['WAVE', 'KEY', 'MOON', 'BELL', 'FISH', 'STAR'];
export const VALVE_NAMES = ['RED', 'BRASS', 'TEAL'];

export const ITEMS = [
  { id: 'brass-key', name: 'Brass Key', icon: 'key' },
  { id: 'crank', name: 'Crank Handle', icon: 'crank' },
  { id: 'wrench', name: 'Pipe Wrench', icon: 'wrench' },
  { id: 'lens', name: 'Glass Lens', icon: 'lens' },
  { id: 'rope', name: 'Dry Rope', icon: 'rope' },
  { id: 'oil', name: 'Oil Flask', icon: 'oil' },
];

const HIDING_SPOTS = {
  vault: ['inside the sea crate', 'behind the porthole rim', 'under the safe'],
  library: ['inside the globe', 'between the tall books', 'under the desk blotter'],
  greenhouse: ['inside a clay pot', 'under the potting bench', 'in the fountain basin'],
  attic: ['inside the travel trunk', 'behind the big gear', 'on the window sill'],
  observatory: ['inside the orrery', 'under the star charts', 'beside the telescope'],
};

export function lockLabel(type) {
  return {
    keypad: 'KEYPAD LOCK',
    key: 'KEY LOCK',
    dial: 'DIAL LOCK',
    valve: 'DRAIN VALVES',
    item: 'MECHANISM LOCK',
    final: 'TIDE DOOR',
  }[type];
}

export function lockGoal(type) {
  return {
    keypad: 'code hidden in the clue',
    key: 'find the brass key',
    dial: 'align WAVE · KEY · MOON rings',
    valve: 'turn 3 valves in clue order',
    item: 'fit the missing mechanism part',
    final: 'three red tide digits, in order',
  }[type];
}

function clueSentence(theme, code, tideDigit) {
  const spaced = code.split('').join(' · ');
  const lines = {
    vault: `The tide painting shows ${code.length} brass fish at depths ${spaced}. A red buoy bobs at ${tideDigit}.`,
    library: `Book spines lean out of the row: ${spaced}. One red spine stands at ${tideDigit}.`,
    greenhouse: `Fountain tiles bubble in order: ${spaced}. A red flower floats at tile ${tideDigit}.`,
    attic: `The stopped clock's gears spell ${spaced}. The bell rope is knotted ${tideDigit} times.`,
    observatory: `The star chart circles ${code.length} stars: ${spaced}. One red star is marked ${tideDigit}.`,
  };
  return lines[theme.id];
}

function makeRoom(rng, spec, roomIndex) {
  const theme = THEMES[(spec.layout + roomIndex) % THEMES.length];
  const diff = DIFFICULTIES[spec.difficulty];
  const set = LOCK_SETS[(spec.lockSet + roomIndex) % LOCK_SETS.length];
  const code = Array.from({ length: diff.codeLen }, () => rngInt(rng, 0, 9)).join('');
  const tideDigit = rngInt(rng, 0, 9);
  const item = pick(rng, ITEMS.slice(1));
  const locks = set.map((type, i) => ({
    id: `room${roomIndex}-lock${i}`,
    type,
    open: false,
    label: lockLabel(type),
  }));
  if (roomIndex === ROOMS_PER_ESCAPE - 1) {
    locks[2] = { id: `room${roomIndex}-tide-door`, type: 'final', open: false, label: 'TIDE DOOR' };
  }
  return {
    index: roomIndex,
    theme,
    name: `${theme.name} ${['I', 'II', 'III'][roomIndex]}`,
    code,
    tideDigit,
    clueText: clueSentence(theme, code, tideDigit),
    dialTarget: [rngInt(rng, 0, 5), rngInt(rng, 0, 5), rngInt(rng, 0, 5)],
    valveOrder: shuffled(rng, [0, 1, 2]),
    keySpot: pick(rng, HIDING_SPOTS[theme.id]),
    item,
    itemSpot: pick(rng, HIDING_SPOTS[theme.id]),
    locks,
  };
}

export function generateEscape(spec) {
  const rng = makeRng(1000003 * spec.n + 7919 * spec.layout + 104729);
  const rooms = [];
  for (let i = 0; i < ROOMS_PER_ESCAPE; i++) rooms.push(makeRoom(rng, spec, i));
  // Guarantee at least two drain-valve locks, or the flood math is a trap:
  // nine locks of flood with no way back down is a drowning, not a puzzle.
  let valves = rooms.reduce((sum, r) => sum + r.locks.filter((l) => l.type === 'valve').length, 0);
  for (const room of rooms) {
    if (valves >= 2) break;
    if (room.locks.some((l) => l.type === 'valve')) continue;
    const swap = room.locks.find((l) => l.type === 'key' || l.type === 'item');
    if (swap) {
      swap.type = 'valve';
      swap.label = lockLabel('valve');
      valves++;
    }
  }
  return {
    spec,
    rooms,
    tideCode: rooms.map((r) => String(r.tideDigit)).join(''),
  };
}

// Hints name the next unsolved step, but only once the room has stalled.
export function nextHint(state) {
  const room = state.escape.rooms[state.roomIndex];
  const lock = room.locks.find((l) => !l.open);
  if (!lock) return 'The door is open. Walk through before the water does.';
  if (lock.type === 'keypad') return `Inspect the ${room.theme.clueName} — the code is hidden in plain sight.`;
  if (lock.type === 'key') {
    return state.inventory.some((i) => i.id === 'brass-key')
      ? 'Use the Brass Key on the key lock.'
      : `Search the room: a brass key glints ${room.keySpot}.`;
  }
  if (lock.type === 'dial') {
    return `Dial rings: ${room.dialTarget.map((d) => DIAL_SYMBOLS[d]).join(' · ')} — the carving shows the order.`;
  }
  if (lock.type === 'valve') {
    return `Drain in order: ${room.valveOrder.map((v) => VALVE_NAMES[v]).join(' → ')}. Wrong order surges.`;
  }
  if (lock.type === 'item') {
    return state.inventory.some((i) => i.id === room.item.id)
      ? `Fit the ${room.item.name} into the mechanism.`
      : `The mechanism wants a ${room.item.name}. Search ${room.itemSpot}.`;
  }
  return 'The tide door takes the three red tide digits, one from each room, in order.';
}
