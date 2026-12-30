# The bulwark (PR 7 of the Bloom's attack on Cairn): plan

Spec: `docs/superpowers/specs/2026-12-29-bloom-attack-design.md` section 6. Drawing: `docs/mockups/bloom-army/units.js` ('bulwark').

1. **Model**, `src/gen/shipkit/bulwark.js`: the chosen drawing in the pieces that move (body, two leaves of its gate, two sides of shields, two lids, a flare) and
   one far shape; in `scripts/studio/kitmodels.js` for `modelcheck`. `src/render/bulwarks.js` stands them, by the same herds and coat as the soldiers, and draws the flares.
2. **Sim**, `src/sim/bulwark.js`: its march at the head of its pack, whom it goes for (the nearest gun it can get at, else the wall in its way, else the tower), leaning,
   its plates (`plateShare`), its racks (lids, six flares, 20 s). `packs.js` keeps it as one of the pack and hands it over; `basepods.js` says which pods carry one
   (one a wave, from sector 7, never in a raid, two at once at most) on a stream of its own; `podsboth.js` keeps it in the record, counted as three.
3. The gun it leans on gives: its drawing is tipped by `sim`'s `lean` on that ship, in `actors.js`; no gun of a navy's fight has one.
4. One sound, `bulwarkflares`.
5. **Tests**: `tests/bulwark.test.js` (what is above, and each first gun alone kills one), `tests/bulwarkview.test.js`; `packs`, `basepods`, `podsboth`, `bloomraid` stay green.
6. A fresh review; then strength by `basefight --by bloom` before and after, `simtrace` for the navies, `baseperf`, `gpuframe`.
