# Capital ships: no flicker in their hull detail

Symptom (the owner's report): flying close past a capital ship (the Meridian or the Bastion), sections of its hull
flicker: a big dark face under a grid of lighter plates, a blue band across it. Z-fighting: surfaces that face the same
way and overlap, laid on top of each other with no gap, or a gap the depth buffer cannot tell apart at the distances a
900-long ship is seen at. The helipad's ring (#58) is the precedent: lift what is painted on clear of the depth
resolution.

1. Measure it in Node (test first): scan each capital's drawn triangles, both qualities, for pairs that face the same
   way, overlap, lie in open space (outside the hull) and differ in colour, and require each pair to stand apart by more
   than a 24-bit depth buffer resolves at twice the ship's length, with the view's near plane
   (`(2·length)² / (near · 2²⁴)`, about 0.39). Seen failing on `main`: coplanar faces of solids in different colours
   (the Meridian's dark core under its decks' tops), barrels' muzzles, ring ribs, plates in the Bastion's bays under
   their glow, the forge floor's lights, windows over panel lines, markings over windows and panel lines, the engines'
   mouths and rims, the spokes' strip lights under their bands.
2. Fix each at its cause in `src/render/capital.js`, keeping the hull the very solids it collides as: one layer step
   (`LAYER`, 0.5) for everything laid on a face, each kind of detail a whole number of steps over what it covers; faces
   of solids covered by another's in the same plane drawn a layer short; fittings that meet end on end stop short or
   reach past instead of ending in the same plane.
3. The view's near plane becomes a named export of `renderer.js` so the test reads it rather than a copy. No change to
   the near plane itself, no logarithmic depth buffer (both global, the second with a frame cost).
4. Full suite, a fresh review, CHANGELOG under [Unreleased], a verify-checklist line, PR (not merged).
