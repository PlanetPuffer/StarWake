# Bosses that last: plan

Spec: `docs/superpowers/specs/2026-12-21-boss-presence-design.md` §3, §5, §6 build 1. Not §2 (movement).

1. **The survey as a tool.** `tests/bosstimekit.js` (the pilot, the eight loadouts, the half-upgraded and stock ships)
   and `tests/tools/bossfights.mjs` over it; the table on `main` as the "today" to compare with.
2. **The rules, pure** (`src/sim/staying.js`): harden, the phase marks, the seal, its step. `tests/staying.test.js` first.
3. **In the sim:** `damage.js` hardens what reaches a boss's hull and stops it at its next mark; `world.js` arms a boss
   with it, seals it as a phase begins, keeps a tear that comes in the seal for its end, splits the tear between the
   guards; each boss's `knee` in `ROLE_STATS`; the carrier's hull. `tests/bossstaying.test.js`, a boss in the sim; the
   tests that pin the old tear, big hits and scripted kills follow.
4. **Tune** each knee with the tool, 3 seeds, until each loadout is inside 30 to 60 s; `tests/bosstime.test.js` holds it.
5. **The model:** `cost`'s `bossTime` for a boss, not for a capital raid. Bands unmoved.
6. **What the player sees:** dull sparks and a dull knock, the seams' glow (a uniform on the hull's own material), the
   bar's tags, the seal's flash and tone, Encounters' line. Look at two bosses in the shot tool.
7. Fragment, checklist, Built section, roadmap; rebase; full suite; review; PR.
