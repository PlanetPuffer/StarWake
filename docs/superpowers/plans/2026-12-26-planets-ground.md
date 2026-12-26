# The planets' ground touched up (planets-ground)

Approved by the owner on 26 December 2026 from the pictures in `docs/mockups/planets-touch-up/` ("Agreed on the planets"). That
folder's README is the spec: this is its steps 1, 3 and 4, and the city's streets. Shadows (2) and each planet's own (5) are other PRs.

1. `relief.js`: the two pictures of rough ground drawn on the GPU, not worked out by the processor; the wild grounds' look read from
   them, in place of the noise worked out per pixel. Its light only from the scene's lights, so that the hour can move them.
2. `litter.js`: rock, ice, grass and bushes in drifts round the camera, only what lies there kept, none on Low.
3. `paving.js`: plates, joints, a painted ring, and the ground blown in over it, under each target; a nest's a stain.
4. `streetwear.js`: a city's asphalt mended, cracked and wet, its kerbs, its lots stained.
5. Measured before and after: `gpuframe` on every ground, High and Low, and by a full site; `heat`; `planetload`; `groundlit`.
6. Tests: `tests/planetground.test.js`; the ones that pin the old look changed only where the owner's choice changed it.
