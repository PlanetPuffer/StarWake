# Repairs to your capital in a fleet battle: plan

Spec: `docs/superpowers/specs/2026-12-21-fleet-war-design.md` §9.1 (build 5 of six). Full tier.

1. **A module of its own**, `src/sim/battlerepairs.js`: a repair sends no ship, is bought three times and not once, and is
   lost to the enemy, so it is no row of `bayorders.js` `SOLD`. It holds the menu, the jobs open now, what each is worth now,
   the one under way, and what is owed. `world.js` gets its creation, one step call and the sim's three methods.
2. **What a part under repair is**: standing and hittable, doing nothing. One question, `capitalraid.js` `works`, asked
   wherever a part's work counts: sections, engines, bays, the tug of war, the commander. Doors a battery jammed work again.
3. **Money**: `landing.js` prices it on the curve every order uses; `main.js` pays, and pays back; `endRun` reads `owed`.
4. **The panel**: a block under Call home, key `0` and `-` for the others. The words: `ui/messages.js`, one line under your bar.
5. **The look**: the burning breach's own crew and welding (`render/breach.js`), no new draw.
6. **Measure**: `battlepilots.js` and `fleetwar.mjs --buy` learn repairs; each job alone, everything with all three, the
   three pilots. Tune the suggestion's worth from the figures.
7. Tests for each state, pictures, docs, changelog, checklist, roadmap; the suite; review; PR.
