# Hangar command PR 3: named pilots and the shuttle

Spec: `specs/2026-12-21-hangar-command-design.md` §2 (the pod), §3, §7, §9 item 3.

1. **Hiring.** `squadron.js hiresFor`: your side's roster fit to fly and not launching with you, as mates, fixed at launch
   like the squadron (`run.war.hires`). `bayorders.js` gains the order `pilot` with who, three orders a sector, and an elite
   or a pilot in a squadron sector. Lifting off marks them hired in the sector's pilot log, which the run already folds
   and carries: from it the run's `hired` list is read, for the next sectors' cards and for the bank.
2. **The answer.** A pilot in a new place counts as a card with that mate does: room in the field, and a veteran's
   weight in the waves.
3. **The bank.** `bankWar` settles the squadron and the hired as one list.
4. **Pods and the shuttle.** `src/sim/rescue.js`: a pod where a mate burned, and the shuttle's flight. The shuttle flies
   with your side's freighters (`sim.freighters`: marked, hunted at a wingman's weight, never ridden, in no wing), so
   no rule of the wing needs an exception. Fetched, the log says so and the bank skips the roll: out one run.
5. **Panel and words.** `landing.js` prices, `ui/bay.js` the pilot's line (`6`, `8` the next) and Fetch in a row,
   `messages.js`, a mark on the pod in flight, `main.js`.
6. **Measured.** Battles with a pilot bought (`fleetwar.mjs --buy`), the squadron bands with one, `fleetperf`, `simtrace`.
