# Bloom pods, PR 1: a raid on the ground

Spec: `../specs/2026-12-29-bloom-attack-design.md`, row 1 of section 12. Behind a debug key: no player meets it.

1. **Apart first** (done, alone in its commit): `sim/basedrops.js` out of `sim/basefight.js`. Proof: `simtrace.mjs` against the
   base commit, every scenario of the base (`attack on Cairn`, `your base`, `whole`), the same to the last bit.
2. **`sim/basepods.js`**: what `basedrops.js` answers, for pods. A pod's life: 9 s a spark out of reach, 5 s in reach, drills 3 s,
   stands 1 s, opens (its soldiers climb out 0.6 s apart), an empty shell 25 s. Its place: open ground beside a way, 330 to 480
   from the tower, no two of a wave on one side while another is free, under no dome. Test: 200 seeds of places; how many
   soldiers are lost as it is shot falling, drilling, opening.
3. **`sim/packs.js`**: one mind and one lane a pack (`laneFor`), its soldiers at uneven places about it, each its own beat. The
   wall's section in its way, then its job; whoever hurts it from within reach; a ship within 110, you first. Test: never
   through a wall, a building or each other; breaks in; turns on you, on a wingman.
4. **World**: roles `shellpod` and `bell`; makers beside `bothSides().dropship`; what the base's guns do to them is the landed
   force's own number, set so that the raid is as hard as a navy's.
5. **Models**: `gen/shipkit/bloomarmy.js` from the mockups (`units.js` soldier, `pod.js`) in `shellparts.js`; `render/bloomarmy.js`
   draws all pods and soldiers instanced: the soldier as two bodies (what turns to its mark, what hangs below), one far shape,
   the pod as its foot and five jaws. `modelcheck`; a sheet of near beside far at the distance it changes.
6. **Seen and heard**: the line of fire, earth that stays where it falls, the opening, shots no wider than the muzzle, death.
7. **Reached** by `attackBase('fight', 'bloom', 'raid')` and Tab+Delete; `basefight.mjs --by bloom`; shot scenario `bloom-pods`.
8. Review (opus), then the long measurements: raid beside a navy's (idle, weak, average; usual, full; sectors 5, 8, 12); frame.
