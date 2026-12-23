# Plan: the scatter gun rework (weapons design PR 2)

Spec: `docs/superpowers/specs/2026-12-10-weapons-nightjar-design.md` §2, §4, §5.

1. Numbers in `arsenal.js` (player-only keys beside the kit's): `closeTo`, `longRange`, `longShare`, `refill`, `close`
   at levels 1 and 5. `range`, `rate`, `damage` unchanged: kits read those.
2. `guns.js`: `createPrimary(id, level, { player })` gives the player's gun its falloff; `falloffAt`. Kits unchanged.
3. `projectiles.js`: a shot with a falloff keeps how far it has flown (muzzle speed × time) and its damage follows it.
4. `world.js`: arm the player's gun, carry the falloff, refill the boost on a close kill. `reflect.js` drops it.
5. Cue (HUD, no sound: §2 asks none), pellet look, dock rows and blurb.
6. Tool `tests/tools/scatter.mjs`: scripted hands, before and after. Then the model's engagement distance from it, and
   §4's three checks.
Tests first: `tests/scatter.test.js`.
