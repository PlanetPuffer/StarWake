// The guards that hang in the bay in the Organ's keel (docs/superpowers/specs/2026-12-25-organ-design.md, "The guards"), a
// drawing of their own beside the fort's (organ.js), in its units and its frame: five rows of five on their rails, each guard
// far simpler than one that flies (organguards.js `racked`), and the five ladders that run down for them. Drawn as they hang
// with none gone; render/organview.js moves the rows up as those before them leave, and draws nothing of it while the bay is shut.
import { BAY, UNIT, rack } from './organlayout.js';
import { GUARD, racked } from './organguards.js';
import { ORGAN } from './organ.js';
import { WAVES } from '../../sim/organwave.js';

const LADDER = 6.5; // how long each is, and how far it runs down out of the bay's roof
export const ROWS = Array.from({ length: WAVES.rows }, (_, r) => `row-${r + 1}`);
/** How far apart the rows hang. */
const PITCH = rack(0, 1)[2] - rack(0, 0)[2];

function* draw(k, rig) {
  for (const [r, name] of ROWS.entries()) {
    rig.act(name, { how: 'slide', way: [0, 0, -PITCH * r] }, () => {
      for (const [c, kind] of WAVES.kinds.entries()) {
        const at = rack(c, r), s = GUARD[kind] / UNIT;
        k.turned((p) => p.map((v, i) => v * s + at[i]), () => racked[kind](k));
      }
    });
    yield;
  }
  rig.act('ladders', { when: 'always', how: 'slide', way: [0, -LADDER, 0] }, () => {
    for (let c = 0; c < WAVES.kinds.length; c++) {
      const [x, , z] = rack(c, 0), top = BAY.roof - 0.8 + LADDER, foot = top - LADDER, aft = z + 0.7;
      for (const s of [-0.7, 0.7]) {
        k.rod([x + s, top, aft], [x + s, foot, aft], 0.11, { seg: 4, paint: 'metal', ends: false });
        k.box([0.3, 0.3, 0.5], [x + s, foot, aft + 0.1], { paint: 'accent', both: false, cut: 0 });
      }
      for (let n = 0; n < 4; n++) k.rod([x - 0.7, foot + 0.1 + n * 2, aft], [x + 0.7, foot + 0.1 + n * 2, aft], 0.07, { seg: 4, paint: 'dark', ends: false });
    }
  });
}

/** Their design, as the fort's own: worn the same, in the same paint. A row's `open`: how far it has moved up, 1 as the front one. */
export const ORGAN_RACKS = Object.freeze({
  id: 'organ racks', name: "Organ's guards", unit: UNIT, length: ORGAN.length, scars: [], draw,
  fittings: [...ROWS.map((name, r) => ({ name, kind: 'row', at: rack(2, r).map((v) => v * UNIT), normal: [0, -1, 0], size: [76, 16], wound: null })),
    { name: 'ladders', kind: 'ladders', at: [0, BAY.roof * UNIT, 0], normal: [0, -1, 0], size: [76, 16], wound: null }],
  look: ORGAN.look,
});
