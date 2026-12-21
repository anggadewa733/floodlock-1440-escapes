// Floodlock constants: the hook, the 1,440-escape table, themes, difficulties.
// Hook: every lock you open floods the next room. Water is the clock you can see.

export const TITLE = 'FLOODLOCK';
export const HOOK = 'Every lock you open floods the next room';
export const VIEW_W = 1280;
export const VIEW_H = 720;

// 24 chambers x 5 themes x 4 difficulties x 3 endings = 1,440 escapes.
export const CHAMBERS = 24;
export const ENDINGS = ['Dawn Roof', 'Sewer Gate', 'Bell Tower'];
export const TOTAL_ESCAPES = 1440;

export const THEMES = [
  {
    id: 'vault', name: 'Flooded Vault', wall: '#0d3b42', wallDark: '#08262c',
    trim: '#2dd4bf', accent: '#fbbf24', floor: '#123f47', glow: '#99f6e4',
    props: ['safe', 'porthole', 'pipes', 'crate', 'painting', 'lamp'],
    clueProp: 'painting', clueName: 'tide painting',
  },
  {
    id: 'library', name: 'Rotating Library', wall: '#4a2c14', wallDark: '#2e1a0b',
    trim: '#f59e0b', accent: '#fde68a', floor: '#3a2410', glow: '#fcd34d',
    props: ['shelves', 'globe', 'ladder', 'desk', 'clock', 'lamp'],
    clueProp: 'shelves', clueName: 'book spines',
  },
  {
    id: 'attic', name: 'Clockwork Attic', wall: '#3d2417', wallDark: '#241309',
    trim: '#fb923c', accent: '#fdba74', floor: '#2c1a0e', glow: '#ffedd5',
    props: ['gears', 'clock', 'beams', 'trunk', 'window', 'lamp'],
    clueProp: 'clock', clueName: 'stopped clock',
  },
  {
    id: 'greenhouse', name: 'Drowned Greenhouse', wall: '#14532d', wallDark: '#0a2e18',
    trim: '#4ade80', accent: '#facc15', floor: '#173d24', glow: '#bbf7d0',
    props: ['glass', 'plants', 'fountain', 'pots', 'bench', 'lamp'],
    clueProp: 'fountain', clueName: 'fountain tiles',
  },
  {
    id: 'observatory', name: 'Sunken Observatory', wall: '#232046', wallDark: '#141126',
    trim: '#a78bfa', accent: '#f0abfc', floor: '#1d1a38', glow: '#ddd6fe',
    props: ['telescope', 'dome', 'charts', 'orrery', 'desk', 'lamp'],
    clueProp: 'charts', clueName: 'star chart',
  },
];

export const DIFFICULTIES = [
  { name: 'Calm', seconds: 600, floodPerLock: 6, wrongSurge: 4, codeLen: 3 },
  { name: 'Rising', seconds: 480, floodPerLock: 8, wrongSurge: 6, codeLen: 4 },
  { name: 'Swell', seconds: 360, floodPerLock: 10, wrongSurge: 8, codeLen: 4 },
  { name: 'Deluge', seconds: 300, floodPerLock: 12, wrongSurge: 10, codeLen: 5 },
];

// Water rules: the whole game in four numbers. Even Deluge stays winnable:
// 14 + 9 locks x 12 - 2 guaranteed drains x 20 = 82% on a clean run.
export const WATER_START = 14;      // percent, room one
export const DRAIN_RELIEF = 20;     // percent removed by a correct valve sequence
export const HINT_STALL_SECONDS = 30;
export const ROOMS_PER_ESCAPE = 3;
export const LOCKS_PER_ROOM = 3;

// Decode escape number 1..1440 into its chamber/theme/difficulty/ending.
export function escapeSpec(n) {
  const i = ((n - 1) % TOTAL_ESCAPES + TOTAL_ESCAPES) % TOTAL_ESCAPES;
  const ending = i % 3;
  const difficulty = Math.floor(i / 3) % 4;
  const theme = Math.floor(i / 12) % 5;
  const chamber = Math.floor(i / 60) % 24;
  return { n: i + 1, chamber, theme, difficulty, ending };
}

export function escapeNumber(chamber, theme, difficulty, ending) {
  return chamber * 60 + theme * 12 + difficulty * 3 + ending + 1;
}
