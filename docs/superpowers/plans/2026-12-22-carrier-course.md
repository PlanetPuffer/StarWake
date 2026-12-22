# The carrier, whole: plan

Specs: `2026-12-21-boss-presence-design.md` §2 (the carrier), §4, §5, §6 build 2; `2026-12-08-boss-offence-design.md`
§1, §6, §7 PR 1 as amended. Not the dreadnought's course (the next build), nor damage past sector 6 (offence PR 5).

1. **The course, pure** (`src/sim/course.js`): a leg past the player, picked once and not re-aimed, the surge and the
   ease, clear of bodies, the arena's edge and the player. Its numbers are data on a role (`ROLE_STATS[role].course`),
   so the dreadnought joins by adding its own. `tests/bosscourse.test.js` first: the presence spec's terms.
2. **The carrier flies it** in `ai.js`: top speed 44, turn 0.2, the late-following path; bays launch only on the
   straight; a new phase starts a leg and brings its bays due.
3. **Hull flak**: four mounts on its plan (gun mounts, not parts), a shell set where the player is, 0.8 s after its
   ring is drawn. **Side flares**: launchers on both flanks, a leash of 250 and 3 s, through the flare pool.
   **The last stand**: hatches, the reserve, 600. `tests/carrier.test.js` for each, then `tests/carrierfight.test.js` on `fightkit.js`.
4. **Tune**: `bossfights.mjs carrier` (30 to 60 s, stock at most 90), the fight floors, the ace; the numbers the specs
   mark *measure* only.
5. **What the player sees and hears**: the ring, muzzles that light, hatches and launchers drawn, notes, sounds; a
   `carrier` shot scenario; look.
6. Encounters' text, fragment, checklist, Built sections, roadmap; full suite; review on Opus; PR on `boss-staying`.
