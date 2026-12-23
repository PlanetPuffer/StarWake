# Hangar command PR 1: the panel and calling home

Spec: `../specs/2026-12-21-hangar-command-design.md` §2, §5, §6, §9 item 1.

1. **Sim** (`world.js`, `yourcapital.js`, `aid.js`): one berth for your wing, `sim.home`, in a squadron sector and in a
   battle (`fleet` set, bays from the fleet's standing parts); `callHome`, `stayOut`, `callHurt`, `hurryCrews`,
   `homeStatus`; bay lost and capital fallen with mates heading in or aboard; a cry for help met by bringing them home.
   Tests: `tests/callhome.test.js`.
2. **Money and model** (`landing.js`): the hurry price and purchase; `bayModel` with names, price places, the rows.
3. **Panel** (`ui/bay.js`, template CSS, `main.js`): head, your ship, call home, foot; keys 1 to 3; Launch keeps the
   focus. Tests: `baydom`, `baylayout` (1280x720 to 2560x1440, and 1024x600).
4. **Words and odds** (`messages.js`, `routemodel.js`, `yourcapital.js`).
5. **Look** (`shot -- bay`), presence under a calling habit (`tests/tools/callhome.mjs`), docs.
