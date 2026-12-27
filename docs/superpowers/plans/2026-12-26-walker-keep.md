# The Keep, the second great walker: plan

Spec: `docs/superpowers/specs/2026-12-24-planet-fights-design.md`, section 1, build step 3 (the Keep; the gantry is later). Branch `walker-keep`, on
`walker-models` (#548). It stands on the siege gun's rules and code.

1. **Model and walk.** A crown of five horns over a wider tower, its guns on piers out of its foot where they can be seen and shot.
2. **Its fight, tests first.** `walkerattacks.js` keeps what every walker does (turrets, stamp, hatches, vents) and reads each body's own table;
   the siege gun's great gun moves to `walkergreatgun.js`, the Keep's crown, flak and wheel are `walkerkeep.js`.
   - Its five turrets are parts you can break (`walkergun`). Two bear on you wherever you go; break some and that side is
     quieter until it has turned its good ones to you, slowly. A gun gone is also a gap in its wheel of fire.
   - `flak` where you will be if you go on as you are; `salvo`, missiles from its crown, three and one more a knee; `wheel`, all its guns swept round at once.
   - At its work its flak fires over the horizon.
3. **Which one comes:** each side's own in half its meetings, the gantry's share to the other two evenly until it is built. The first of them the ground has a
   beat for, the Keep last.
4. **Its look, sounds, words:** `walkerview.js`, `walkerear.js`, the guide's page, the comms.
5. **Balance** by `tests/tools/walkerfight.mjs --walker keep` on GitHub, the siege gun's limits; every ship, every gun, with a wing; costs; film and sheet.
