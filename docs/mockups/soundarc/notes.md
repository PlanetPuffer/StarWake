# The electric sounds, three ways

The owner, 31 December 2026: "The arc guns, arc burst, emp all sound too scratchy and bad to hear. / As loud as today."
The film (`node docs/mockups/soundarc/film.mjs <out>`) plays each as the game has it, then in each way, equally loud. Nothing here is in the game.

## Why they scratch
By `node docs/mockups/soundarc/figures.mjs` (dry takes, equally loud; liked: pulse, cannon, rail):

| | liked guns, the worst of them | arc, arc burst, EMP today |
|---|---|---|
| over 3 kHz once 30 ms have gone | -16.9 dB | -9.7, -8.8, -8.5 |
| over 6 kHz, the same | -22.8 dB | -13.1, -14.8, -13.5 |
| hiss lasts (over 3 kHz, within 30 dB) | 0.12 s | 0.09, 0.26, 0.48 s |
| like noise (1 is hiss) | 0.37 | 0.46, 0.43, 0.45 |
| roughness, 30 to 150 a second | 4.9 | 11.1, 9.7, 8.8 |
| sudden jumps a sound | 0 | 4.7, 10.7, 15.3 |

1. **The splinters.** Eleven bursts of noise at 2.6 to 7 kHz, thrown at random into 0.13 s: the jumps and the roughness.
2. **The hiss never falls.** In the liked guns it is a click with a body behind it; here it stays until the end.
3. **One recipe for all three.** The burst is 3 and the EMP 5 to 7 of the same crackle in a row, so the scratch lasts longer.
4. Clipping is not it: the waves that come within 1 dB of the top are as few as in the liked guns. `dense` only lifts the splinters.

## The three ways (arc gun, arc burst, EMP)

| | 1 THUNDER | 2 CLEAN ZAP | 3 PLASMA |
|---|---|---|---|
| over 3 kHz after 30 ms, dB | -65, -30, -52 | -49, -24, -56 | -29, -33, -37 |
| hiss, s | 0.01, 0.02, 0.01 | 0.02, 0.06, 0.01 | 0.04, 0, 0 |
| like noise | 0.13, 0.04, 0.01 | 0.02, 0, 0 | 0, 0, 0 |
| roughness | 1.7, 3.5, 2.1 | 1.9, 2.2, 1.6 | 1.0, 2.2, 1.3 |
| jumps | 0, 0, 1.5 | 0, 0.3, 0.5 | 0, 0, 1.5 |
| nearest other gun, dB | 10.1 flak, 11.9 mortar, 16.8 pod | 13.3 cannon, 14.2 rail, 19.1 seeker | 11.2 pulse, 13.3 mortar, 15.7 seeker |
| a laptop's speaker keeps, dB (gate -6) | -2.3, -5.0, -5.5 | -1.4, -3.2, -4.7 | -3.1, -4.7, -4.3 |
| held in memory, MB (today 0.8) | 2.0 | 1.8 | 2.0 |

The jumps left are nearly all the front of the EMP's own blow. Two figures are a little over the liked guns': the waves near the top of
the EMP are 3.5 in CLEAN ZAP and 4.0 in PLASMA, against the rail's 3.3 (a low note held, not a cut one).
The arc burst keeps its three strikes, 0.13 s apart, and its 0.54 s. The EMP keeps its 1.05 s (longer at level 5) but is one event now, not 5 to 7
strikes: a pull of 0.2 s, 0.06 s of nothing, the wave.

## To move one in
1. Its three entries from `ways.js` into `src/audio/baked/recipes.js` in the place of `arc`, with the small makers they use (`glide`, `soft`, `held`, `swell`, and its own).
2. `USERS` of `ways.js` over the three lines in `src/audio/baked/users.js`.
3. Its line of `levels.js` into `BAKED_SHEET` (`src/audio/sheet.js`): as loud as today, measured through the game's mix.
4. `tests/baked.test.js` counts 5, 7 and 3 takes for the EMP and the burst: each is one take now. `tests/bakedmix.test.js` holds the rest as it is.
5. Delete this folder, and `instead` in `../soundweight/player.js`.

## What else scratches the same way
All of these use `crackle` (`src/audio/weapons.js`), the same splinters, and the owner's taste holds for them too. Found by reading, not measured or changed:
- `src/audio/storm.js`: ten sounds, among them `zapped`; the 26 splinters in 0.9 s at line 128 are the worst.
- `src/audio/rogueguns.js`: the Storm Fort's lightning in a hull (line 154), and lines 90, 113, 135 and 145.
- `src/audio/groundwar.js` line 14, an arc gun's horns filling: no splinters, but a sawtooth up to 1.5 kHz and hiss up to 5.2 kHz.
- `src/audio/sounds.js`, `arcLeap` (the chain arcs): two ticks of noise at 2.4 and 3.8 kHz, very quiet, once a link.
- `src/audio/weapons.js`: the plain makers of the three, heard until the baked ones are ready.
