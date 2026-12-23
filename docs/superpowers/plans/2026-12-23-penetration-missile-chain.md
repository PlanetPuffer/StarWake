# The penetration missile chains: plan

The weapons and Nightjar design, §1 and §5 PR 1.

1. Sim: `breach.js` gains the chain's order (`chainLinks`) and the lesser link factor; `arsenal.js` its levels;
   `world.js` strips the first target's shield and applies the links where the missile lands.
2. Seen and heard: one pooled arc draw (`render/chainarc.js`), a flash and a ping a link, the Loadout's rows.
3. Harness: the model's breach term from a share measured in the sim (`tests/tools/missiles.mjs`); before and after
   on waves, squadron sectors, bosses, a raid and a fleet battle.
