# Messages in flight (run-over and messages spec, Part 2)

1. `src/ui/messages.js`, pure, with `tests/messages.test.js`: every message's home (`messageFor`, `arrivalMessage`,
   `slotMessage`, `swapMessage`), the centre's queue, the news, the voices, the kit notes, the reticle's timed lines,
   the boss tag and the one spoken line. The message words move here from `hud.js`.
2. `hud.js` and `index.template.html` draw the five homes; `show` and `debug` replace `message` and `callout`; the
   log is fitted under the status lines and the card; the status lines get a strip and drop under the hull bars.
3. `main.js` makes one `hud.show` call; the delays that spaced messages go. `world.js`: `pilotArrive` gains `side`.
4. Tests that read words updated; shot scenario `messages`, before and after at 1280x720 and 1920x1080.
