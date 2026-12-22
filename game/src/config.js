// Floodlock constants: the hook, the 1,440-escape table, rooms, tides.
// The hook in one line: every lock you open floods the next room.
// Water is the clock you can watch climbing the wallpaper.

export const TITLE = 'FLOODLOCK';
export const HOOK = 'Every lock you open floods the next room';
export const VIEW_W = 1280;
export const VIEW_H = 720;

// 1,440 escapes = 24 rooms x 5 lock sets x 4 tides x 3 difficulties.
export const ROOM_LAYOUTS = 24;
export const LOCK_SET_COUNT = 5;
export const QUANTITY_LINE = '24 rooms × 5 lock sets × 4 tides × 3 difficulties = 1,440 escapes';
export const TOTAL_ESCAPES = 1440;
export const ROOMS_PER_ESCAPE = 3;
export const LOCKS_PER_ROOM = 3;

// The five lock sets: which three locks guard a room, rotated per room so
// no two rooms in one escape ask the same question twice.
export const LOCK_SETS = [
  ['keypad', 'key', 'dial'],
  ['dial', 'valve', 'key'],
  ['item', 'keypad', 'valve'],
  ['key', 'dial', 'item'],
  ['valve', 'keypad', 'key'],
];

// Four tides set the price of every lock: a King tide floods +10% a lock
// and starts you ankle-deep; a Neap tide is almost polite.
export const TIDES = [
  { name: 'Neap tide', floodPerLock: 5, waterStart: 10 },
  { name: 'Slack tide', floodPerLock: 7, waterStart: 14 },
  { name: 'Spring tide', floodPerLock: 9, waterStart: 18 },
  { name: 'King tide', floodPerLock: 10, waterStart: 20 },
];

export const DIFFICULTIES = [
  { name: 'Calm', seconds: 600, wrongSurge: 4, codeLen: 3 },
  { name: 'Rising', seconds: 480, wrongSurge: 6, codeLen: 4 },
  { name: 'Deluge', seconds: 360, wrongSurge: 8, codeLen: 5 },
];

// Drain valves are the only way back down. Worst case stays winnable:
// King start 20 + 9 locks x 10 - 2 drains x 26 = 58% on a clean run.
export const DRAIN_RELIEF = 26;
export const CREEP_PER_SECOND = 0.35;
export const HINT_STALL_SECONDS = 30;

// Five interiors the 24 room layouts rotate through, three at a time.
export const THEMES = [
  {
    id: 'vault', name: 'Flooded Vault', wall: '#0e3d44', wallDark: '#07242a',
    trim: '#2dd4bf', accent: '#fbbf24', floor: '#11414a', glow: '#99f6e4',
    clueName: 'tide painting', hideA: 'sea crate', hideB: 'brass cabinet',
  },
  {
    id: 'library', name: 'Rotating Library', wall: '#4c2c13', wallDark: '#2c190a',
    trim: '#f59e0b', accent: '#fde68a', floor: '#3a2410', glow: '#fcd34d',
    clueName: 'leaning book spines', hideA: 'reading desk', hideB: 'globe stand',
  },
  {
    id: 'greenhouse', name: 'Drowned Greenhouse', wall: '#14532d', wallDark: '#092b17',
    trim: '#4ade80', accent: '#facc15', floor: '#173d24', glow: '#bbf7d0',
    clueName: 'fountain tiles', hideA: 'potting bench', hideB: 'clay pots',
  },
  {
    id: 'attic', name: 'Clockwork Attic', wall: '#3d2417', wallDark: '#221207',
    trim: '#fb923c', accent: '#fdba74', floor: '#2c1a0e', glow: '#ffedd5',
    clueName: 'stopped clock', hideA: 'travel trunk', hideB: 'gear cabinet',
  },
  {
    id: 'observatory', name: 'Sunken Observatory', wall: '#252046', wallDark: '#130f27',
    trim: '#a78bfa', accent: '#f0abfc', floor: '#1d1a38', glow: '#ddd6fe',
    clueName: 'star chart', hideA: 'chart table', hideB: 'orrery case',
  },
];

// Escape number 1..1440 decodes to one room layout, lock set, tide and
// difficulty — and back, so the menu can jump straight to any escape.
export function escapeSpec(n) {
  const i = (((n - 1) % TOTAL_ESCAPES) + TOTAL_ESCAPES) % TOTAL_ESCAPES;
  return {
    n: i + 1,
    difficulty: i % 3,
    tide: Math.floor(i / 3) % 4,
    lockSet: Math.floor(i / 12) % 5,
    layout: Math.floor(i / 60) % 24,
  };
}

export function escapeNumber(layout, lockSet, tide, difficulty) {
  return layout * 60 + lockSet * 12 + tide * 3 + difficulty + 1;
}
