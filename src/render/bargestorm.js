// The prison barge's scrap storm as it is drawn (docs/superpowers/specs/2026-12-29-prison-barge-design.md, section 4): what is left of the
// cell block that broke off her, sheets of its hull and lengths of its cells, flung from where it came apart (sim/bargebreak.js) into arms that
// swirl round her. Every piece lies where sim/bargestorm.js has an arm, so what you see is what hurts. Three draw calls, none while there is no storm. bargeview.js steps it.
import { Color, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three';
import { BARGE } from '../gen/warships/barge.js';
import { cellWall, tornChip, tornSheet } from '../gen/warships/bargesmall.js';
import { createKit } from '../gen/shipkit/kit.js';
import { UNIT } from '../gen/warships/bargelayout.js';
import { createMoves } from '../gen/shipkit/motion.js';
import { BREAKS, blockPose } from '../sim/bargebreak.js';
import { STORM, outerAt, trails } from '../sim/bargestorm.js';
import { createRng } from '../core/rng.js';
import { shipMaterial } from './kitship.js';

/** Sheets, lengths of cells, chips: what each is drawn as, how many, the smallest and largest, half across; how fast the largest and smallest of all tumble; none of them in the hull she still has (see `inHull`). */
const LARGEST = 5.1, KINDS = [[tornSheet, 230, 2.1, LARGEST], [cellWall, 230, 2.1, LARGEST], [tornChip, 500, 1, 2.3]].map(([draw, many, ...sizes]) => [draw, many, ...sizes.map((v) => v * UNIT)]), TUMBLES = [0.5, 2.6];
/** Whether `x, y, z` of her frame is in her hull, the block of side `lost` gone from it: what would fly through it is not drawn. */
const HULL = Object.fromEntries(Object.entries({ block: 37.4, yard: 15.7, under: -10.7, over: 13.6, fore: -41.4, aft: 49.3 }).map(([side, v]) => [side, v * UNIT]));
const inHull = (x, y, z, lost) => y > HULL.under && y < HULL.over && z > HULL.fore && z < HULL.aft && Math.abs(x) < (Math.sign(x) === lost ? HULL.yard : HULL.block);
/** It is thinned out within this of your ship, so that nothing fills your eyes; and, she gone, flies apart and is out so long after. */
const CLEAR = [16, 60];
export const STORM_ENDS = 5;
const paints = Object.fromEntries(Object.entries({ flesh: 0, bar: 0, heat: 0, skin: 0, fibre: 0, ...BARGE.look.paints, lamp: 0xff5a18 }).map(([slot, hex]) => [slot, new Color(hex)]));
const TAU = 2 * Math.PI, _m = new Matrix4(), _q = new Quaternion(), _t = new Quaternion(), _s = new Vector3(), _a = new Vector3(), _b = new Vector3(), _way = new Vector3();
const smooth = (u) => { const t = Math.max(0, Math.min(1, u)); return t * t * (3 - 2 * t); };

/** Where each piece belongs: in which arm, how far behind its front, how far along and out; and how it tumbles. */
function stations(rng) {
  const each = TAU / STORM.arms;
  return KINDS.flatMap(([, many, least, most], kind) => Array.from({ length: many }, (_, i) => {
    const z = rng.range(-1, 1) * STORM.long * 0.97, r = STORM.inner + (outerAt(z) - STORM.inner) * Math.sqrt(rng.next()), size = least + (most - least) * rng.next() ** 1.7, large = Math.min(1, size / (LARGEST * UNIT));
    const u = rng.next(), behind = (u < 0.4 ? u * 0.45 : 0.18 + (u - 0.4) * 1.367) * STORM.full * each; // thickest at an arm's front
    return {
      kind, i, z, r, size, angle: -trails(r, z) - (i % STORM.arms) * each - behind, axis: new Vector3(rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1)).normalize(),
      spin: (TUMBLES[1] - (TUMBLES[1] - TUMBLES[0]) * large) * (rng.next() < 0.5 ? -1 : 1), salt: rng.range(0, TAU), from: new Vector3(rng.range(-1, 1) * 11.4 * UNIT, rng.range(-1, 1) * 10 * UNIT, rng.range(-1, 1) * 58.6 * UNIT), late: rng.next(),
    };
  }));
}

export function createBargeStorm(group) {
  const kinds = KINDS.map(([draw, many], i) => {
    const k = createKit({ fine: false });
    draw(k);
    const mesh = new InstancedMesh(k.finish(), shipMaterial(paints, { moves: createMoves(k.parts), fill: 0.45 }), many);
    Object.assign(mesh, { name: `barge storm ${i}`, frustumCulled: false, visible: false, count: many });
    group.add(mesh);
    return mesh;
  });
  const all = stations(createRng(7).fork('barge storm'));
  return {
    /** The storm of `barge` as it is drawn: `after` seconds since she fell, 0 while she stands; `you` where your ship is. */
    sync(barge, after, time, poseOf, you) {
      const storm = barge?.ai.storm, shows = storm && storm.mode !== 'rest' && after < STORM_ENDS;
      for (const mesh of kinds) mesh.visible = Boolean(shows);
      if (!shows) return;
      const { block } = barge.ai, { position, quaternion } = after > 0 ? barge.flight : poseOf(barge), gathers = storm.mode === 'gathers', turn = storm.turn + STORM.turns * after, left = 1 - after / STORM_ENDS;
      if (gathers) blockPose(block, BREAKS.parts, _b, _q);
      for (const p of all) {
        const a = storm.way * (turn + p.angle), r = p.r + after * (30 + 50 * p.late); // let go, it goes on outward
        _a.set(Math.cos(a) * r, STORM.over + Math.sin(a) * r, p.z);
        const hidden = inHull(_a.x, _a.y, _a.z, block.side);
        _a.applyQuaternion(quaternion).add(position);
        if (gathers) { // from where the block came apart: out from there, then round into its place
          const u = smooth((storm.t - 0.5 * p.late) / (STORM.gathers - 0.6));
          _way.copy(p.from).applyQuaternion(_q).add(_b).addScaledVector(_s.copy(p.axis), 60 * storm.t);
          _a.lerpVectors(_way, _a, u);
        }
        const near = _a.distanceTo(you), size = (hidden && !gathers ? 0 : p.size) * left * smooth((near - CLEAR[0]) / (CLEAR[1] - CLEAR[0]));
        _t.setFromAxisAngle(p.axis, p.salt + p.spin * time);
        kinds[p.kind].setMatrixAt(p.i, _m.compose(_a, _t, _s.setScalar(size / 6)));
      }
      for (const mesh of kinds) mesh.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      for (const mesh of kinds) { group.remove(mesh); mesh.geometry.dispose(); mesh.material.dispose(); mesh.dispose(); }
    },
  };
}
