# The Crescent with pods, PR 4 of the Bloom's attack on Cairn

Spec: `../specs/2026-12-29-bloom-attack-design.md`, sections 3 to 5 and 7. The look: `../../mockups/bloom-army/crescent-pods.js`. Behind debug keys: no player meets it. Two halves, two builders, one PR.

## First half: the ship, and the attack in space

1. **Proof first**: `simtrace.mjs` against a checkout of `bloom-raids` (the navies' attacks, the Bloom's raids, the Crescent's own fights): the same to the last bit after each step, but that nothing wakes over Cairn.
2. **The force** (`baseattack.js` `podsFor`): the table of section 3 for an assault and a siege, and which waves are the ship's (`ship: [1, 2]`).
3. **The seats** (`gen/warships/crescent.js` `SEATS`, `LADEN`): a second design, the Crescent and eight cups as fittings; the plain one untouched, so nothing of it changes in the Bloom's own space. A cup is lit while it is empty and brighter as its pod is about to go; shot open, it is torn.
4. **The ship** (`crescent.js`, `world.js` `callCrescent`): `laden` gives it hull and winches times 1.5, no wrecks of its own, level round, its bow dipped to the planet as it lets go, your lost ships alone to haul, its satellite to charge.
5. **The pods** (`spacepods.js`): the same pod, from a seat: lights 1.3 s, pushed off along its length, turns blunt end down, falls. In its seat it takes harm and gives it on to the ship. The half-hull rule. Alternate horns, never two at once.
6. **The attack** (`basespace.js`): the first four on their way as you arrive; at 60 s the ship; a pod down takes an eighth or a twelfth of the tower, and every second one breaks a thing; won with the pods settled, the ship broken, the raiders and what it woke gone.
7. **The satellite** (`crescentcharge.js`): one charge in two is at it while it stands; the run ends as the point where its beams meet is on it: one of its shots. Both peaks off, or the ship killed or stopped before: none. The satellite's guns and great gun know the ship.
8. **Drawn** (`crescentview.js`, `bloomarmy.js`): pods on the seats as big as in the mockup, stood by the ship as it is drawn. Debug keys, a `shot` scenario.
9. Review (opus), then the measurements beside a navy's (`basefight.mjs --by bloom --kind space --sizes assault,siege`), `gpuframe`, the perf tests.

## Second half: the ground alone, the ship in the sky (built; see the spec's last section)

- `basepods.js` still refuses an assault and a siege: it takes `podsFor`'s waves, the ship's among them, from a ship that is only looked at.
- Its place: `cruiserabove.js` `ABOVE`; pale, through `render/base/farair.js`. It comes at 60 s, lets four go, then four, and turns away with its last. No marker, no shot, nothing of the tower.
- Its pods: thin lines of fire from the seat to where a pod is made out (`POD_FALL`), then as any.
- At most 36 soldiers at once: one that would make it more waits on its seat.
- Pay: the pods carry it all. Then `basefight.mjs --by bloom --sizes assault,siege` beside a navy's, and `baseperf`.
