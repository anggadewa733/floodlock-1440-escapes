# Floodlock — 1,440 Escapes

[![make.fun best-escape-room-game-20261221-1600](https://make.fun/badge/best-escape-room-game-20261221-1600.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600)
[![floodlock-1440-escapes rank](https://make.fun/badge/best-escape-room-game-20261221-1600/anggadewa733/floodlock-1440-escapes/rank.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600)
[![floodlock-1440-escapes reward](https://make.fun/badge/best-escape-room-game-20261221-1600/anggadewa733/floodlock-1440-escapes/reward.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600)

**Every lock you open floods the next room.**

Three rooms, three locks each — keypad, key hunt, dial, drain valves,
mechanism item, and a final tide door. Every lock you open pumps
**+6–12% water** into the house: the waterline climbs the walls,
crates and bottles float past, and at 100% you drown. Wrong codes
surge. The only way back down is turning the three drain valves in
the order carved in the clue — and even that lock floods the next
room when it opens.

**1,440 escapes = 24 chambers × 5 themes × 4 difficulties × 3 endings.**
Flooded Vault, Rotating Library, Clockwork Attic, Drowned Greenhouse
and Sunken Observatory, chained three rooms at a time toward the Dawn
Roof, the Sewer Gate or the Bell Tower. Every escape is seeded, so
escape 364 is the same flooded house for every player.

## The clue chain

Each room hides its code in plain sight — brass fish in a tide
painting, leaning book spines, fountain tiles, circled stars — plus
one **red tide digit**. The final tide door takes the three red
digits in room order: understanding opens it, brute force drowns you.
Hints exist, but only once the room has stalled for 30 seconds.

The HUD keeps the whole decision on screen: **ESCAPE n/1,440 · ROOM ·
timer · LOCKS · CLUES · SCORE** and a fat **WATER %** bar with the
flood/surge/drain rates beside it. The debrief grades the escape
S/A/B/C/D with time, wrong codes, rooms cleared and a score
breakdown (locks, clues + items, time, dryness, clean run).

## Controls

| Input | Action |
| --- | --- |
| Mouse click | inspect clue, search furniture, use locks/valves |
| Tab / ← → ↑ ↓ | move focus ring between hotspots |
| Enter / Space | use focused hotspot |
| 0–9, Backspace, Enter | keypad entry |
| Q / W / E | turn dial rings 1 / 2 / 3 |
| H | hint (only after 30s stalled, −100) |
| P / R / M / Esc | pause / restart / mute / close panel or menu |

In the menu, ← → chooses among the 1,440 escapes, ↑ ↓ jumps 60,
1–4 sets difficulty. Enter plays.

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
- `game/src/config.js` — the hook's constants, 5 themes, 4
  difficulties, the 1,440-escape table
- `game/src/rooms.js` — seeded room generation, clue chain, hints
- `game/src/state.js` — water rules, locks, valves, scoring, grades
  (pure, headless-tested)
- `game/src/render.js` — one room in a single frame, five theme
  interiors, climbing waterline, full instrument HUD, inventory,
  keypad/dial/clue panels, menu and graded debrief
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
