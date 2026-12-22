# The game runs cooler

The owner (2026-12-21): plays on a 16-inch MacBook Pro (M2 Pro, a 120 Hz screen) and a 2K monitor; the computer runs
hot. High quality's frame was already cut (`2026-12-21-high-perf.md`); what was left was drawing it 120 times a second.

1. **A measure**: `npm run heat` (`tests/tools/heat.mjs`), what the running game costs a second on a real GPU: frames,
   GPU time and watts, main-thread and whole-page CPU, Chrome's GPU process. The page and scenes are shared with
   `gpuframe` (`gamepage.mjs`). Headless Chrome only refreshes at 60, so a 120 Hz display is a timer in the page.
2. **A frame-rate limit** (`src/platform/loop.js`, `tests/loop.test.js`): `Frame rate: 60` (default) or `Display`.
   `refreshesPerFrame` picks a whole number of refreshes a frame; `createPacer` measures the display's rate and draws by the
   time since the last frame. The sim still steps at 60 and reads its input at each step. Kept in the save like Quality.
3. **The canvas smooths nothing** (`src/render/lowframe.js`): Low draws through a 4-sample buffer of its own and copies
   it. This takes back high-perf's ruling that the canvas's antialiasing stays. The pictures are the same to the pixel on both.
4. **Nothing nobody sees**: a paused loop asks for no animation frames; the route tunnel and the dock's ship draw at 30, and
   stand still while the window has no focus; blinking HUD parts are not animated while hidden.
5. **The HUD writes only what changed** (`src/ui/write.js`): writing an attribute its own value laid out the whole SVG
   again, every frame.

## Rulings

- **100 Hz is drawn at 50, 165 at 55, 75 at 75**: the whole divisor nearest 60 and not under 49. 100 at every refresh would
  save nothing; 165 as 82 is further from 60 than 55 and half as dear again.
- **A paced frame, not a dropped one**: 60 on 144 Hz would alternate two and three refreshes, which shows as judder.
- **"Display" also lifts the 30** of the route and the dock's ship, so it is exactly the old behaviour.
- **The title, the pause screen, the loadout tab and the run-over screen** drew nothing already; only their animation
  frame requests and hidden blinking went.
