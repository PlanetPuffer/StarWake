// A wild mimic: one of the field's own stones (stones.js) till it wakes, then that stone burst open along its petals
// (gen/shipkit/geode.js) over the glass that is drawn inside it, a kit ship's drawing like any other of the Bloom's.
import * as THREE from 'three';
import { PETALS, drawnIn, petalAt, petalHinge, petalStand } from '../gen/shipkit/geode.js';
import { PIECE_TONES } from './pieces.js';
import { buildPlayerShip } from './playership.js';
import { STONES, takeStones } from './stones.js';

const STOUT = 0.66;   // its petals are this share of its size deep at their broken edges
const BURSTS = 7;     // how fast it opens (a share a second of what is left)…
const SHUT = 0.004;   // …and shut to less than this, it is whole again

/**
 * The petals and the back of a stone, cut out of its `geometry` (a ball pulled into shape: stones.js): `pieces`, a geometry
 * each, the back last, their broken edges going in toward its middle (the cap over their tips is in none); `sync()` stands them again as the stone now is, once
 * it has been drawn.
 */
function cutStone(geometry) {
  const { position, normal } = geometry.attributes, index = geometry.index.array, owners = [], edges = new Map(), key = (a, b) => (a < b ? a * 65536 + b : b * 65536 + a);
  for (let t = 0; t < index.length; t += 3) { // (by its ball's own corners, `normal`: the same whatever its shape)
    const mid = [0, 1, 2].map((k) => normal.getComponent(index[t], k) + normal.getComponent(index[t + 1], k) + normal.getComponent(index[t + 2], k)), piece = petalAt(...mid);
    owners.push(piece);
    for (let k = 0; k < 3; k++) { const [a, b] = [index[t + k], index[t + (k + 1) % 3]], e = key(a, b), seen = edges.get(e); if (seen) seen.push([a, b, owners.at(-1)]); else edges.set(e, [[a, b, owners.at(-1)]]); }
  }
  const made = Array.from({ length: PETALS + 1 }, () => ({ from: [], deep: [], at: new Map(), index: [] })); // by piece: which corner of the stone each of its own is, and whether it lies at the edge's foot
  const corner = (p, c, deep) => { const k = c * 2 + deep; let i = p.at.get(k); if (i === undefined) { i = p.from.length; p.at.set(k, i); p.from.push(c); p.deep.push(deep); } return i; };
  owners.forEach((piece, t) => { if (piece >= 0) for (let k = 0; k < 3; k++) made[piece].index.push(corner(made[piece], index[t * 3 + k], 0)); });
  for (const pair of edges.values()) if (pair.length === 2 && pair[0][2] !== pair[1][2]) for (const [a, b, piece] of pair) if (piece >= 0) {
    const p = made[piece], [A, B, C, D] = [corner(p, a, 0), corner(p, b, 0), corner(p, b, 1), corner(p, a, 1)];
    p.index.push(B, A, D, B, D, C); // (out through the cut)
  }
  const pieces = made.map((p) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p.from.length * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(p.from.flatMap((c) => [normal.getX(c), normal.getY(c), normal.getZ(c)])), 3));
    g.setIndex(p.index);
    return g;
  });
  let stood = null;
  const self = {
    pieces,
    sync() {
      if (stood === position.version) return self;
      stood = position.version;
      pieces.forEach((g, i) => {
        const to = g.attributes.position;
        made[i].from.forEach((c, k) => { const q = made[i].deep[k] ? STOUT / Math.hypot(position.getX(c), position.getY(c), position.getZ(c)) : 1; to.setXYZ(k, position.getX(c) * q, position.getY(c) * q, position.getZ(c) * q); });
        to.needsUpdate = true;
        g.computeBoundingSphere();
      });
      return self;
    },
  };
  return self.sync();
}

const cuts = new WeakMap(); // a stone's geometry → its pieces, kept as long as it is
const _axis = new THREE.Vector3(), _at = new THREE.Vector3();
const HINGES = Array.from({ length: PETALS }, (_, i) => petalHinge(i));

/**
 * The mesh of a wild mimic of `plan` in `palette` (its `rock` the field's stuff), the stone it wears by its `seed`: as any
 * ship's (see buildShipMesh), with `wake(to, dt)`, eased toward `to` of the way open (0 shut: the stone, and nothing else
 * drawn), and `drawStone(bake)`: `bake` (gfx's) draws its stone, if the field has not.
 */
export function buildMimic(plan, palette, { seed = 0, ...how } = {}) {
  const stuff = palette.rock ?? 'rock', { stones, release } = takeStones(stuff), stone = stones[seed % STONES];
  if (!cuts.has(stone.fine)) cuts.set(stone.fine, cutStone(stone.fine));
  const cut = cuts.get(stone.fine).sync(), group = buildPlayerShip(plan, palette, { ...how, seed }), inside = group.children[0], { dispose } = group.userData;
  const [r, g, b] = PIECE_TONES[stuff][0], paintOf = (_, out) => { out.setRGB(r, g, b); return true; };
  const mesh = (geometry) => { const m = new THREE.Mesh(geometry, stone.alone); m.userData.paintOf = paintOf; return m; }; // (what it breaks into: wreckage.js)
  const whole = mesh(stone.fine), burst = new THREE.Group(), petals = cut.pieces.map(mesh);
  whole.scale.setScalar(plan.radius);
  burst.add(...petals);
  group.add(whole, burst);
  let open = 0, forget = null;
  function stand() {
    const { size, back } = drawnIn(open), shut = open < SHUT;
    whole.visible = shut;
    burst.visible = inside.visible = !shut;
    if (shut) return;
    burst.scale.setScalar(plan.radius * size);
    burst.position.z = plan.radius * back;
    for (let i = 0; i < PETALS; i++) {
      const { at, axis } = HINGES[i], { turn, slide } = petalStand(i, open);
      petals[i].quaternion.setFromAxisAngle(_axis.set(...axis), turn);
      petals[i].position.set(...at).sub(_at.set(...at).applyQuaternion(petals[i].quaternion)).add(_at.set(...slide));
    }
    group.userData.setAct(open);
  }
  Object.assign(group.userData, {
    wake(to, dt) {
      if (open === to) return;
      open = Math.abs(to - open) < SHUT ? to : open + (to - open) * (1 - Math.exp(-BURSTS * dt));
      stand();
    },
    drawStone(bake) {
      forget?.();
      forget = bake((renderer) => { stone.bake(renderer); cut.sync(); });
    },
    dispose() {
      forget?.();
      release();
      dispose();
    },
  });
  stand();
  return group;
}
