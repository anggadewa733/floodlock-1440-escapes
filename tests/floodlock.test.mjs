// Headless checks of the hook: locks flood, wrong codes surge, valves drain,
// the tide code chains the three rooms, and a full escape can be won and lost.
// Run: node tests/floodlock.test.mjs

import assert from 'node:assert';
import { escapeSpec, escapeNumber, TOTAL_ESCAPES } from '../game/src/config.js';
import { generateEscape } from '../game/src/rooms.js';
import {
  newGame, currentRoom, openLock, wrongCode, turnValve, searchSpot,
  tryKeyLock, tryItemLock, submitKeypad, submitDial, advanceRoom, tick,
  scoreBreakdown, gradeFor,
} from '../game/src/state.js';

// 1,440 escapes, each decoding to a unique chamber/theme/difficulty/ending.
const seen = new Set();
for (let n = 1; n <= TOTAL_ESCAPES; n++) {
  const s = escapeSpec(n);
  assert.equal(escapeNumber(s.chamber, s.theme, s.difficulty, s.ending), n);
  seen.add(`${s.chamber}/${s.theme}/${s.difficulty}/${s.ending}`);
}
assert.equal(seen.size, 1440);

// Seeded generation is deterministic and the tide code is the 3 red digits.
const a = generateEscape(escapeSpec(364));
const b = generateEscape(escapeSpec(364));
assert.deepEqual(a.tideCode, b.tideCode);
assert.equal(a.tideCode, a.rooms.map((r) => String(r.tideDigit)).join(''));
assert.equal(a.rooms.length, 3);
assert.ok(a.rooms.every((r) => r.locks.length === 3));

// The hook: opening a lock raises the water.
{
  const st = newGame(escapeSpec(364));
  st.mode = 'playing';
  const before = st.water;
  openLock(st, currentRoom(st).locks[0]);
  assert.ok(st.water > before, 'lock floods');
}

// Wrong code surges; correct valve order drains, wrong order surges.
{
  const st = newGame(escapeSpec(escapeNumber(2, 3, 2, 2)));
  st.mode = 'playing';
  const room = currentRoom(st);
  const valve = room.locks.find((l) => l.type === 'valve');
  const w0 = st.water;
  wrongCode(st, 'code');
  assert.ok(st.water > w0 && st.wrongCodes === 1);
  const wrongValve = [0, 1, 2].find((v) => v !== room.valveOrder[0]);
  turnValve(st, valve, wrongValve);
  assert.equal(st.valveProgress.length, 0);
  st.water = 60;
  for (const v of room.valveOrder) turnValve(st, valve, v);
  assert.ok(valve.open, 'valve lock opens after full sequence');
  assert.ok(st.water < 60, 'drain beats the lock flood');
}

// Full playthrough solver: search, then open every lock by its own rules.
function solveEscape(n) {
  const st = newGame(escapeSpec(n));
  st.mode = 'playing';
  for (let roomIdx = 0; roomIdx < 3; roomIdx++) {
    const room = currentRoom(st);
    searchSpot(st, 'clue');
    searchSpot(st, 'hide-a');
    searchSpot(st, 'hide-b');
    for (const lock of room.locks) {
      if (lock.open) continue;
      if (lock.type === 'keypad' || lock.type === 'final') {
        st.keypadEntry = lock.type === 'final' ? st.escape.tideCode : room.code;
        submitKeypad(st, lock);
      } else if (lock.type === 'key') tryKeyLock(st, lock);
      else if (lock.type === 'item') tryItemLock(st, lock);
      else if (lock.type === 'dial') {
        st.dialRings = room.dialTarget.slice();
        submitDial(st, lock);
      } else if (lock.type === 'valve') {
        for (const v of room.valveOrder) turnValve(st, lock, v);
      }
      assert.ok(lock.open, `escape ${n} room ${roomIdx} ${lock.type} opens`);
    }
    if (roomIdx < 2) assert.ok(advanceRoom(st), 'door advances when room clear');
  }
  return st;
}
for (const n of [1, 165, 364, 417, 999, 1440]) {
  const st = solveEscape(n);
  assert.equal(st.mode, 'won', `escape ${n} is winnable`);
  assert.ok(scoreBreakdown(st).total > 2000);
  assert.ok(['S', 'A', 'B', 'C', 'D'].includes(gradeFor(st)));
}

// Every escape has at least two drains, and Deluge is winnable clean.
for (let n = 1; n <= TOTAL_ESCAPES; n += 37) {
  const esc = generateEscape(escapeSpec(n));
  const valves = esc.rooms.reduce((s, r) => s + r.locks.filter((l) => l.type === 'valve').length, 0);
  assert.ok(valves >= 2, `escape ${n} has ${valves} valve locks`);
}
{
  const deluge = escapeNumber(6, 0, 3, 0);
  const st = solveEscape(deluge);
  assert.equal(st.mode, 'won');
  assert.ok(st.water < 100, `Deluge clean run ends at ${Math.round(st.water)}%`);
}

// Lose paths: drowning and the tide clock.
{
  const st = newGame(escapeSpec(364));
  st.mode = 'playing';
  st.water = 99;
  tick(st, 5);
  assert.equal(st.mode, 'lost');
  const st2 = newGame(escapeSpec(364));
  st2.mode = 'playing';
  st2.secondsLeft = 0.01;
  tick(st2, 0.05);
  assert.equal(st2.mode, 'lost');
}

console.log('floodlock tests: all pass (1440 escapes, hook, surge, drain, tide chain, win, lose)');
