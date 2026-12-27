# The stalkers join the attack on Cairn

Spec: `docs/superpowers/specs/2026-12-25-home-planet-design.md`, "The stalkers in the fight".

1. `sim/stalkers.js`: which loads are a stalker, unfolding, standing before a whole section, the crouch held, the leap by `leapAt`, legs shot off.
2. `sim/vehicles.js` drives it as the others: a lane of its own (the way's middle, straight at the wall), its pace, who waits for whom.
3. `sim/basefight.js`: a load that is one counts, pays and weighs as three. `sim/world.js`: a hit takes a leg.
4. `render/stalkerlook.js`: feet that stay down through a turn, jets, dust; folded in the dropship (`landerlook.js`). Two sounds, one comms line.
5. Measured before and after (`npm run remote -- basefight`), the bands, `baseperf`, `gpuframe`; a film (`stalker-attack`).
