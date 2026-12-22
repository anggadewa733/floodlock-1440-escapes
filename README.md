# Floodlock — 1,440 Escapes

[![make.fun best-escape-room-game-20261221-1600](https://make.fun/badge/best-escape-room-game-20261221-1600.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600)
[![floodlock-1440-escapes rank](https://make.fun/badge/best-escape-room-game-20261221-1600/anggadewa733/floodlock-1440-escapes/rank.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600)
[![floodlock-1440-escapes reward](https://make.fun/badge/best-escape-room-game-20261221-1600/anggadewa733/floodlock-1440-escapes/reward.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600)

**Every lock you open floods the next room.**

Three rooms, three locks each — keypad, key hunt, dial, drain valves,
mechanism item, and a final tide door. Every lock you open pumps the
tide into the house: **+5% on a Neap tide, +10% on a King tide**. The
waterline climbs the wallpaper, crates and bottles float past, the
tide creeps even while you think, and at 100% you drown. Wrong codes
surge. The only way back down is turning the three drain valves in
the order carved beside them (−26%) — and even that lock floods the
next room when it opens.

**1,440 escapes = 24 rooms × 5 lock sets × 4 tides × 3 difficulties.**
The 24 room layouts rotate through the Flooded Vault, Rotating
Library, Drowned Greenhouse, Clockwork Attic and Sunken Observatory,
three rooms chained at a time; the 5 lock sets decide which three
locks guard each room; the 4 tides (Neap, Slack, Spring, King) set
the flood price of every lock; the 3 difficulties (Calm, Rising,
Deluge) set the clock, code length and surge. Every escape is
seeded, so escape 364 is the same flooded house for every player.

## The clue chain

Each room hides its code in plain sight — brass fish in a tide
painting, leaning book spines, fountain tiles, a stopped clock,
circled stars — plus one **red tide digit**. The final tide door
takes the three red digits in room order: understanding opens it,
brute force drowns you. Hints exist, but only once the room has
stalled for 30 seconds, and they cost 100 points.

The HUD keeps the whole decision on screen: **ESCAPE n/1,440 · ROOM ·
timer · LOCKS · CLUES · SCORE**, a fat **WATER %** bar with the
flood/surge/drain rates beside it, a house minimap with each room's
locks and waterline, and an inventory of what you have found. The
debrief grades the escape S/A/B/C/D with time, wrong codes, rooms
cleared and a score breakdown (locks, clues + items, time, dryness,
clean run).

## Controls

| Input | Action |
| --- | --- |
| Mouse click | inspect clue, search furniture, work locks/valves |
| Tab / ← → ↑ ↓ | move focus ring between hotspots |
| Enter / Space | use focused hotspot |
| 0–9, Backspace, Enter | keypad entry |
| Q / W / E | turn dial rings 1 / 2 / 3 |
| H | hint (only after 30s stalled, −100) |
| P / R / M / Esc | pause / restart / mute / close panel or menu |

In the menu, ← → chooses among the 1,440 escapes, ↑ ↓ jumps 60,
1–3 sets difficulty. Enter plays.

## Play it

Static files, no build step, no network, no assets: everything is
drawn and synthesized in code.

```sh
node serve.ts          # then open http://localhost:8080/
# or serve game/ with any static HTTP server
```

Deterministic screenshot scenes (the dossier shots are real renders
of this code): `?shot=cover`, `?shot=library`, `?shot=greenhouse`,
`?shot=end`. Any escape directly: `?escape=364`.

## Structure

- `game/index.html`, `game/style.css` — page shell, one canvas
- `game/src/config.js` — the hook's constants, 24 rooms × 5 lock
  sets × 4 tides × 3 difficulties = 1,440 escapes, five interiors
- `game/src/rooms.js` — seeded room generation, clue chain, hints
- `game/src/state.js` — water rules, locks, valves, scoring, grades
  (pure, headless-tested)
- `game/src/render.js` — one room in a single frame, five theme
  interiors, climbing waterline with floating debris, full
  instrument HUD, minimap, inventory, keypad/dial/clue panels,
  menu and graded debrief
- `game/src/input.js` — keyboard + mouse snapshot
- `game/src/audio.js` — synthesized drips, clunks, surges, drains
- `game/src/random.js` — seeded RNG
- `game/src/main.js` — state machine, actions, screenshot staging
- `main.ts` — hand-in entrypoint: copies `game/` + `screenshots/` to
  `/output` (`MAKEFUN_OUTPUT_DIR` locally) and writes `dossier.json`
- `tests/floodlock.test.mjs` — headless checks of the flood hook

## Verify

```sh
node tests/floodlock.test.mjs
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed. An original game: its own names, art, sound and house.
