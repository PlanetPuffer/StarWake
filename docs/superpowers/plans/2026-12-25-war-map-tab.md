# The war map, PR 1: the War tab

Spec: `docs/superpowers/specs/2026-12-25-war-map-design.md` (§2 to §6). Full tier; the sim is not touched but for an export.

1. The owner's change into the spec and the mockup: the map is a place (Compact left and blue, Hegemony right and bronze); measure
   the placing again for the four kinds of pilot (`shoot.mjs measure`), one picture of a Hegemony pilot's map.
2. Move the tracing to `scripts/mapshapes.mjs` and its page; run it into `src/ui/mapshapes.js`.
3. `src/ui/mapplaces.js`: the land, the homes, the named places, `lineOn`; the mockup draws from it.
4. `tests/warmap.test.js` first, then `src/ui/warmap.js`: the drawing at the box's size, again when that changes, its sentence.
5. `dock.js` draws the War tab with it; the old map loses its sliding line, `.front-was` and their CSS. The warp screen stays as it is.
6. A shot scenario, `warmap`, for the four kinds of pilot, looked at on a desktop and a phone; docs, changelog, checklist.
7. A fresh review, its confirmed findings fixed, the pull request.
