# The alien world's look fix

The owner's brief (2026-12-07): PR 1 of `docs/superpowers/specs/2026-12-07-bloom-descent-design.md`, "§1 The look
fix" only. Rulings go in a Built section of that spec. Seen in the browser before the change (main at d54ac31, debug
key L to the alien surface): the veins (`render/grounddetail.js`, the shared crust code) are a bright white-aqua mesh
over every face, crossing the bloom threshold; the violet and deep green ground does not show; the sky and fog are a
flat violet-grey (one of the three skies, `0x6a7a80`, plain grey).

1. **Veins: narrower, far dimmer, sparser** (test first, `tests/grounddetail.test.js`):
   - A JS mirror of the shader's vein term measures, over a patch of ground at near range, the share of the ground the
     veins cover and the mean light they add at the breath's peak; the fix must cut the cover to well under half of
     today's and the light to a small fraction, and keep a vein's peak light under the bloom threshold
     (`renderer.js`, exported as `BLOOM_THRESHOLD`), so a vein glows but never blooms white.
   - The breath (`pulse 0.35`) stays.
   - Sparser: a new crust part, `gaps` (the level of a broad noise below which the veins thin out to nothing), so they
     run in stretches through the ground rather than netting all of it. Gated by its uniform, as the breath is, so
     lava's cracks run no new noise: lava's crust entry and its uniforms are pinned to today's values by a test.
2. **Sky and fog** (test first, `tests/alien.test.js` / `tests/surfaceview.test.js`):
   - The three alien skies re-tinted a dusky violet and deep green: each horizon (the fog's colour) clearly saturated
     (HSL s ≥ 0.25; today's 0.09–0.14) and violet or green in hue; the draw from the seed is unchanged (still three).
   - Thinner fog on the alien world only: a per-biome fog start (`render/surface.js surfaceFog`), its end kept at
     `SURFACE.fog[1]` since the chunks stream to it; every other biome keeps `SURFACE.fog`.
3. Browser before/after at default quality (screenshots to `docs/mockups/`), lava before/after to show it unchanged;
   frame rate compared on the frame-rate readout.
4. Full suite, a fresh opus review, CHANGELOG, Built section, verify-checklist lines, PR (not merged: the owner merges).
