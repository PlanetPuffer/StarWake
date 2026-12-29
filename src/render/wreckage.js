// A destroyed ship's wreck: its drawn hull cut, triangle by triangle, into the cells the sim chose (see sim/wreck.js),
// each chunk a piece of that very ship in its own colours, scorched (a creature's flesh, bleeding ichor instead). A
// chunk flies off with the ship's momentum, tumbling and trailing smoke, and shrinks away (on a surface it falls and
// comes to rest); a big wreck's hulk chunks ride their sim hulks, drifting and turning
// slowly, smouldering, and shrink with them as they go; one that `stays` (a fleet battle's) burns on as scenery (see
// fallen.js). One material for every chunk, made with the view so it
// compiles once; the visual chunks are bounded (the oldest goes first), the hulks by the sim.
import * as THREE from 'three';
import { nearestSeed } from '../sim/wreck.js';
import { createFallen } from './fallen.js';

export const MAX_CHUNKS = 32;      // visual chunks at once; past this the oldest goes at once
const CHUNK_LIFE = [2.5, 3.5];     // a visual chunk flies this long (s)…
const TORN_LIFE = 6;              // …a part shot off a dropship longer: it has further to fall…
const CHUNK_FADE = 0.6;            // …shrinking away over its last this-long
const KICK = [4, 10];              // a chunk flies out from the ship's middle this fast (u/s), plus…
const KICK_RADII = 0.5;            // …this many of the ship's radii a second
const SPIN = [1, 3];               // a visual chunk tumbles this fast (radians a second)…
const HULK_SPIN = [0.04, 0.15];    // …a hulk's this slowly
const DRAG = 0.2;                  // a visual chunk slows by this (per second)
const FALL = 20;                   // on a surface a visual chunk falls at this (u/s²)…
const REST = 4;                    // …and, down on the ground, scrapes to a stop at this (per second)
const SMOKE_FOR = 1.2;             // a visual chunk trails smoke this long…
const SMOKE_RATE = 12;             // …this many puffs a second
const SMOULDER = 3;                // a hulk chunk smoulders this many puffs a second
const SCORCH = 0.55;               // a machine's chunk's colours, darkened by fire (a creature's are flesh, unburnt)…
const PIECE_SCORCH = 0.8, PIECE_KICK = [9, 15]; // a piece shot off a ship that flies on: less burnt than its wreck, and thrown clear of it this fast
const ICHOR_LIFE = 1.4;            // a creature's chunk bleeds ichor in place of smoke, each puff lasting this long (s)
const CHARRED = 0.3;               // …more, one that lies burnt out on the ground (a vehicle's)…
const SCORCH_SPREAD = [0.7, 1.1];  // …and varied per triangle
const STRIKES = 0.2;               // the blast as one that fell strikes the ground, of its size: it is seen to lie there, not hidden in a flash as wide as it is

const range = ([lo, hi]) => lo + Math.random() * (hi - lo);

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _mid = new THREE.Vector3();
const _n = new THREE.Vector3();
const _color = new THREE.Color(), _paint = new THREE.Color();
/** `v` into `list` from `i` on: three's own toArray, called with plain arrays elsewhere, takes half of all a cut costs. */
const put = (v, list, i) => { list[i] = v.x; list[i + 1] = v.y; list[i + 2] = v.z; };
const NONE = 255; // a triangle that goes to no cell

/** `o`'s matrix in the frame of `root` (an ancestor), from their local matrices, however stale their world ones are. */
function frameMatrix(o, root, out) {
  out.identity();
  for (let n = o; n && n !== root; n = n.parent) {
    n.updateMatrix();
    out.premultiply(n.matrix);
  }
  return out;
}

/** Whether `o` is drawn as part of `root`'s hull: a solid mesh, shown, under shown groups (the root's own visibility aside). */
function hullPart(o, root) {
  if (!o.isMesh || o.isInstancedMesh || o.material.blending === THREE.AdditiveBlending) return false;
  for (let n = o; n && n !== root; n = n.parent) if (!n.visible) return false;
  return true;
}

/** How the corners of `o`, whose matrix in the ship's frame is `frame`, stand in that frame: `place(c, out)`, corner `c`, and `face(c, out)`, its normal (of no set length). */
function standsOf({ geometry: { attributes: { position, normal, part } }, userData: { standAt, standing } }, frame) {
  const turn = new THREE.Matrix3().getNormalMatrix(frame), whole = { at: frame, turn }, by = new Map(); // by moving part: its matrices; null for one that flares, whose corners are carried each by itself
  const stand = (c) => {
    if (!standAt) return whole;
    const k = part.getX(c);
    let s = by.get(k);
    if (s === undefined) {
      const m = standing(k);
      by.set(k, s = m && { at: new THREE.Matrix4().multiplyMatrices(frame, m), turn: new THREE.Matrix3().setFromMatrix4(m).premultiply(turn) });
    }
    return s;
  };
  return {
    place(c, out) {
      const s = stand(c);
      out.fromBufferAttribute(position, c);
      return s ? out.applyMatrix4(s.at) : standAt(c, out).applyMatrix4(frame);
    },
    face(c, out) {
      const s = stand(c);
      out.fromBufferAttribute(normal, c);
      return s ? out.applyMatrix3(s.turn) : standAt(c, out.add(_b.fromBufferAttribute(position, c))).sub(standAt(c, _b)).applyMatrix3(turn);
    },
  };
}

/**
 * The hull of ship mesh `root` cut into `cells` (each `{ seed, center }` in the ship's frame): per cell, a geometry of
 * every hull triangle (where its moving part stands, on a kit ship) whose centroid is nearest its seed, in the ship's frame less the cell's centre, coloured from
 * its material darkened by `scorch`; null for a cell no triangle falls in. `only(geometry, t)`: whether triangle `t` is wanted at all.
 */
export function cutMesh(root, cells, scorch = SCORCH, only = null) {
  const seeds = cells.map((c) => c.seed);
  const parts = [];
  root.traverse((o) => {
    if (!hullPart(o, root)) return;
    const m = frameMatrix(o, root, new THREE.Matrix4());
    parts.push({ geometry: o.geometry, order: m.determinant() < 0 ? [0, 2, 1] : [0, 1, 2], color: o.material.color, paintOf: o.userData.paintOf, ...standsOf(o, m) });
  });
  const triangles = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
  const corner = (g, t, k) => (g.index ? g.index.getX(t * 3 + k) : t * 3 + k);
  // Which cell each triangle goes to, counted first so each cell's buffers are made once at their size.
  const owners = parts.map((part) => {
    const { geometry: g, paintOf, place } = part;
    const out = new Uint8Array(triangles(g)).fill(NONE);
    for (let t = 0; t < out.length; t++) {
      if (only && !only(g, t)) continue;
      if (paintOf && !paintOf(t, _color)) continue; // nothing is drawn of it
      out[t] = cells.length === 1 ? 0 : nearestSeed(seeds, _mid.copy(place(corner(g, t, 0), _a)).add(place(corner(g, t, 1), _b)).add(place(corner(g, t, 2), _c)).divideScalar(3));
    }
    return out;
  });
  const counts = new Array(cells.length).fill(0);
  for (const o of owners) for (const k of o) if (k !== NONE) counts[k]++;
  const out = counts.map((n) => (n ? { pos: new Float32Array(n * 9), normal: new Float32Array(n * 9), color: new Float32Array(n * 9), at: 0 } : null));
  const scorched = (color) => _color.setRGB(Math.min(1, color.r), Math.min(1, color.g), Math.min(1, color.b)).multiplyScalar(scorch);
  parts.forEach((part, i) => {
    const { geometry: g, order, color, paintOf, place, face } = part, hasNormals = Boolean(g.attributes.normal);
    if (!paintOf) scorched(color); // one colour a material, or a colour a triangle
    owners[i].forEach((k, t) => {
      if (k === NONE) return;
      if (paintOf) { paintOf(t, _paint); scorched(_paint); }
      const b = out[k], center = cells[k].center, shade = range(SCORCH_SPREAD);
      for (let v = 0; v < 3; v++) {
        const c = corner(g, t, order[v]), at = b.at + v * 3;
        if (hasNormals) put(face(c, _n).normalize(), b.normal, at);
        put(place(c, _a).sub(center), b.pos, at);
        b.color[at] = _color.r * shade; b.color[at + 1] = _color.g * shade; b.color[at + 2] = _color.b * shade;
      }
      b.at += 9;
    });
  });
  return out.map((b) => {
    if (!b) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(b.pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(b.normal, 3));
    g.setAttribute('color', new THREE.BufferAttribute(b.color, 3));
    return g;
  });
}

/**
 * The wrecks under `group`, smoking through `effects`, lit by the star at `sun`; the `warships`' fires burn with theirs (warshipview.js). `break(entry, ev)` cuts drawn ship `entry` (its mesh) by an
 * `explode` event's `wreck`, a machine's throwing embers; `update(dt, ground, capitals, quality)` flies every chunk a frame on
 * (`ground(x, z)`: the surface's height there, on which chunks fall and come to rest; null in space), the burning
 * wrecks clear of `capitals`; `burst` breaks what drifted dead; `shed` takes one part off a ship that flies on; `raise(id)` takes a burning wreck away; `visual`, `hulks` and `fallen` count the chunks of
 * each kind and the wrecks burning; `dispose()` frees them all.
 */
export function createWreckage(group, effects, sun, warships) {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.35 });
  // Shown to the view's compile from the start (hidden), so the first wreck compiles nothing mid-fight.
  const swatch = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), material);
  swatch.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(swatch.geometry.attributes.position.count * 3).fill(1), 3));
  swatch.visible = false;
  group.add(swatch);
  const visual = []; // oldest first
  const waiting = []; // what a dropship carried, still to be cut: one a frame, as three at once lose one
  const hulks = [];
  const fallen = createFallen(group, sun, warships);

  function drop(list, i) {
    const [chunk] = list.splice(i, 1);
    group.remove(chunk.mesh);
    chunk.mesh.geometry.dispose();
  }

  function letGo(drawn) {
    group.remove(drawn);
    drawn.userData.dispose();
  }

  /** A puff off chunk `c` at `at`: smoke off a machine, ichor off a creature. */
  const puff = (c, at, size) => size > 0 && (c.flesh ? effects.damageSmoke(at, size, ICHOR_LIFE, 'ichor') : effects.smoke(at, size));
  /** Chunk `mesh` flies off at `vel`, trailing puffs `size` across, for `life` seconds; past MAX_CHUNKS the oldest goes at once. */
  function fling(mesh, vel, size, flesh, life = range(CHUNK_LIFE), spin = range(SPIN)) {
    if (visual.length >= MAX_CHUNKS) drop(visual, 0);
    visual.push({ mesh, vel, flesh, axis: spinAxis(), spin, life, age: 0, carry: 0, puff: size });
  }
  const spinAxis = () => new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
  const _turn = new THREE.Quaternion(), _none = new THREE.Vector3();

  /** How what stood at `from` in `ship`'s frame flies off it: outward from there, and on as it flew. */
  const outward = (ship, from) => from.clone().setY(0).normalize().multiplyScalar(range(KICK)).applyQuaternion(ship.flight.quaternion).add(ship.flight.velocity);
  /** `geometry`, cut from `drawn`, flies off as one chunk from `pos` at `vel`. */
  function off([geometry], drawn, { vel, pos, size }) {
    if (!geometry) return;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = 'chunk';
    drawn.getWorldQuaternion(mesh.quaternion);
    mesh.position.copy(pos);
    group.add(mesh);
    fling(mesh, vel, size, false, TORN_LIFE, range(SPIN) * 0.6);
  }

  return {
    get visual() { return visual.length; },
    get hulks() { return hulks.length; },
    get fallen() { return fallen.count; },
    /** Those that came down on the ground this frame: each `{ pos, size }`. */
    struck: fallen.struck,
    raise: fallen.raise,
    /** The parts `takes` of `ship`'s mesh `drawn` fly off it, shot off at `pos`, `from` in its own frame. */
    tear(ship, drawn, { takes, from, pos, size }) {
      off(cutMesh(drawn, [{ seed: from, center: from }], SCORCH, drawn.userData.piece(takes)), drawn, { vel: outward(ship, from), pos, size });
    },
    /** What rode on `ship`, drawn as `drawn` in its frame, falls away from it: `drawn` is this one's from here on, to be let go of once it is cut. */
    spill(ship, drawn, size) {
      const vel = outward(ship, drawn.position);
      group.attach(drawn);
      waiting.push({ drawn, vel, size });
    },
    break(entry, ev) {
      const w = ev.wreck, flesh = entry.ship.palette.finish === 'flesh';
      let pieces = cutMesh(entry.mesh, w.cells, flesh ? 1 : w.lies !== null ? CHARRED : SCORCH).map((geometry, k) => ({ geometry, ...w.cells[k] })).filter((p) => p.geometry);
      if (w.stays && !flesh) pieces = fallen.add(ev.id, pieces, w, ev.pos, ev.size);
      pieces.forEach(({ geometry, ...cell }) => {
        const mesh = new THREE.Mesh(geometry, material);
        mesh.name = 'chunk';
        mesh.quaternion.copy(w.quaternion);
        mesh.position.copy(cell.center).applyQuaternion(w.quaternion).add(ev.pos);
        group.add(mesh);
        if (entry.ship.violet) effects.violetSparks(mesh.position); // (your violet self: starwakeagain.js)
        else if (!flesh) effects.sparks(mesh.position, false); // embers, as it tears away
        const hulk = cell.hulk ?? cell.salvage; // one waiting for a capital's tug drifts as a hulk does (see sim/salvagetug.js)
        if (hulk) {
          hulks.push({ mesh, hulk, flesh, axis: spinAxis(), spin: range(HULK_SPIN), carry: 0 });
          return;
        }
        const out = _n.copy(mesh.position).sub(ev.pos);
        if (out.lengthSq() < 1e-9) out.copy(spinAxis());
        const vel = out.setLength(range(KICK) + ev.size * KICK_RADII).add(w.velocity).clone();
        fling(mesh, vel, entry.ship.violet ? 0 : Math.max(0.8, ev.size * 0.3), flesh);
      });
    },
    /** What drifts dead, drawn as `root` where it stands, `radius` across the half of it, comes apart in `cells`. */
    burst(root, cells, radius) {
      cutMesh(root, cells, PIECE_SCORCH).forEach((geometry, i) => {
        if (!geometry) return;
        const mesh = new THREE.Mesh(geometry, material);
        mesh.name = 'chunk';
        mesh.quaternion.copy(root.quaternion);
        mesh.position.copy(cells[i].center).applyQuaternion(root.quaternion);
        const vel = mesh.position.clone().setLength(range(KICK) + radius * KICK_RADII);
        mesh.position.add(root.position);
        group.add(mesh);
        fling(mesh, vel, radius * 0.08, false);
      });
    },
    /** What `takes` of drawn ship `entry`'s triangles (playership.js piece, plate) comes off it, from `at` in the ship's frame, trailing puffs `size` across (0: none): cut before the ship is drawn without it. */
    shed({ ship, mesh: from }, takes, at, size = Math.max(0.6, ship.radius * 0.16)) {
      const [geometry] = cutMesh(from, [{ seed: at, center: at }], PIECE_SCORCH, takes);
      if (!geometry) return;
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = 'chunk';
      mesh.quaternion.copy(from.quaternion);
      mesh.position.copy(at).applyQuaternion(from.quaternion).add(from.position);
      group.add(mesh);
      fling(mesh, _n.copy(mesh.position).sub(from.position).setLength(range(PIECE_KICK)).add(ship.flight.velocity).clone(), size, false);
    },
    update(dt, ground, capitals = [], quality = 'high') {
      fallen.update(dt, capitals, quality, ground);
      for (const { drawn, vel } of waiting) drawn.position.addScaledVector(vel, dt);
      if (waiting.length) {
        const { drawn, vel, size } = waiting.shift();
        off(cutMesh(drawn, [{ seed: _none, center: _none }]), drawn, { vel, pos: drawn.position, size });
        letGo(drawn);
      }
      for (const { pos, size } of fallen.struck) { effects.explosion(pos, size * STRIKES); effects.debris(pos, size * 0.6); }
      for (let i = visual.length - 1; i >= 0; i--) {
        const c = visual[i];
        c.life -= dt;
        c.age += dt;
        if (c.life <= 0) {
          drop(visual, i);
          continue;
        }
        if (ground) c.vel.y -= FALL * dt;
        c.vel.multiplyScalar(Math.exp(-DRAG * dt));
        const p = c.mesh.position.addScaledVector(c.vel, dt);
        const floor = ground ? ground(p.x, p.z) : -Infinity;
        if (p.y <= floor) { // down on the ground: it stops falling and scrapes to a stop
          p.y = floor;
          c.vel.y = 0;
          c.vel.multiplyScalar(Math.exp(-REST * dt));
          c.spin *= Math.exp(-REST * dt);
        }
        c.mesh.quaternion.premultiply(_turn.setFromAxisAngle(c.axis, c.spin * dt));
        c.mesh.scale.setScalar(Math.min(1, c.life / CHUNK_FADE));
        if (c.age < SMOKE_FOR && effects.room()) {
          c.carry += SMOKE_RATE * dt;
          for (; c.carry >= 1; c.carry--) puff(c, c.mesh.position, c.puff);
        }
      }
      for (let i = hulks.length - 1; i >= 0; i--) {
        const c = hulks[i];
        if (!c.hulk.alive) {
          drop(hulks, i);
          continue;
        }
        c.mesh.position.copy(c.hulk.pos);
        c.mesh.quaternion.premultiply(_turn.setFromAxisAngle(c.axis, c.spin * dt));
        c.mesh.scale.setScalar(((c.hulk.grown ?? 1) * c.hulk.radius) / c.hulk.base);
        if (effects.room()) {
          c.carry += SMOULDER * dt;
          for (; c.carry >= 1; c.carry--) puff(c, c.hulk.pos, Math.min(10, c.hulk.base * 0.4));
        }
      }
    },
    dispose() {
      while (visual.length) drop(visual, 0);
      while (waiting.length) letGo(waiting.pop().drawn);
      while (hulks.length) drop(hulks, 0);
      fallen.dispose();
      group.remove(swatch);
      swatch.geometry.dispose();
      material.dispose();
    },
  };
}
