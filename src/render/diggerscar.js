// What the Bloom's digger leaves on the thing it drills (diggers.js): a torn trench where its blades went in, round the ring, a few long cracks running out from it, and along both sides lumps of the thing itself, broken up out of
// its face; all in its own colours, the trench and cracks a deep shade of them. Each piece sits on a face of that thing's own drawing, looked up once as the drilling begins; where none is in reach there is none. It deepens while the blades work and stays when they are gone, till
// the thing falls. What sits on a gun's moving part goes with that.
import * as THREE from 'three';
import { SCARRED } from '../sim/digger.js';
import { INK_MOST } from './base/soup.js';
import { onGround } from './sites.js';

/** How many are kept at once. */
export const SCARS = SCARRED.most;
const REACH = 3.4, NEAR = -0.6;       // units before the digger's middle: what its blades still break, and what is too near to be before it
const HALF = 9, CELL = 0.2, WIDE = Math.round((2 * HALF) / CELL); // units: what is looked at, as wide each way; how finely; cells across that
const FLAT = 0.24;                    // units a piece's edges may lie off the face under them, or it is made smaller
const DEEP = 6, LATE = SCARRED.late, COOLS = 3; // s of drilling till it is as good as whole, and till nothing more comes; s its light lasts after
const TRENCH = 46, CRACKS = 6, LONG = 6, SPLITS = TRENCH + CRACKS * LONG; // dark splits: the trench where the blades go round, and the cracks out from there, each of so many
const SLABS = 30, CORE = 16, RUBBLE = 30, LUMPS = SLABS + CORE + RUBBLE; // lumps: slabs heaved up along the outside, and along the inside, and small stuff all over
const KEPT = 13;                      // numbers of each piece: place 3, turn 4, size 3, when it comes, how fast, the part it is on
const { sin, cos, abs, min, max, PI, floor } = Math, { smoothstep } = THREE.MathUtils;
const rand = (i, n) => { const x = sin(i * 127.1 + n * 311.7) * 43758.5453; return x - floor(x); };

/** Whether `mesh` of the base's drawing is (part of) what `on` is: each lot's in the yard's one drawing. */
export function drawnAs({ stand }, { name }) {
  if (stand.kind === 'wall') return name === stand.at || name.startsWith('gate');
  return name === (stand.id === 'tower' ? 'town' : stand.id === 'garage' ? 'garage' : 'yard');
}

/** A gash, 1 long along x and 1 wide along z, flat: ragged, deepest in the middle (`core` 1), its edges broken. */
function splitShape() {
  const at = [], core = [], n = 9, rim = Array.from({ length: n }, (_, i) => { const a = (i * 2 * PI) / n, r = 0.5 * (i % 2 ? 1.12 : 0.8 + 0.12 * sin(i * 9)); return [r * cos(a), 0, r * sin(a)]; });
  const put = (p, k, c) => { at.push(p[0] * k, 0, p[2] * k); core.push(c); };
  for (let i = 0; i < n; i++) {
    const a = rim[i], b = rim[(i + 1) % n];
    put(a, 0, 1); put(b, 0.62, 1); put(a, 0.62, 1);
    put(a, 0.62, 0.8); put(b, 0.62, 0.8); put(b, 1, 0);
    put(a, 0.62, 0.8); put(b, 1, 0); put(a, 1, 0);
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(core.flatMap(() => [0, 1, 0]), 3)).setAttribute('core', new THREE.Float32BufferAttribute(core, 1));
}
/** A lump broken out of something flat: a block with no two sides alike, 1 each way. */
function lumpShape() {
  const g = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), p = g.attributes.position;
  g.deleteAttribute('uv');
  for (let i = 0; i < p.count; i++) { const k = (p.getX(i) > 0) + 2 * (p.getY(i) > 0) + 4 * (p.getZ(i) > 0), off = (n) => 1 - 0.55 * rand(k, n); p.setXYZ(i, p.getX(i) * off(1), p.getY(i) * off(2), p.getZ(i) * off(3)); }
  g.computeVertexNormals();
  return g;
}
function splitMaterial() {
  const material = onGround(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })), fogged = material.onBeforeCompile;
  material.onBeforeCompile = function (shader) {
    fogged.call(this, shader);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float core, heat; varying float vCore, vHeat;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCore = core; vHeat = heat;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vCore, vHeat;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= mix(0.46, 0.29, vCore);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vHeat * vCore * vCore * vec3(0.42, 1.1, 0.12);');
  };
  material.customProgramCacheKey = () => 'digger split';
  return material;
}

// The faces before the digger as it looks at them, cell by cell, the nearest in each: how far off (Infinity: none), and which of `met` it is.
const off = new Float32Array(WIDE * WIDE), which = new Int32Array(WIDE * WIDE), tri = new Float64Array(9), _p = new THREE.Vector3(), _c = new THREE.Color(), _m = new THREE.Matrix4(), _frame = new THREE.Matrix4();
/** Those of `meshes` looked at from (x, y, z) along (ax, az); by `which`: `{ n, color, part }`, its normal so seen, its colour, the moving part it is on (-1: none). */
function looks(meshes, x, y, z, ax, az) {
  const met = [];
  off.fill(Infinity);
  _frame.set(-az, 0, ax, az * x - ax * z, 0, 1, 0, -y, ax, 0, az, -ax * x - az * z, 0, 0, 0, 1);
  meshes.forEach((mesh, of) => {
    const g = mesh.geometry, at = g.attributes.position, index = g.index?.array, a = at.array, { standAt, paintOf } = mesh.userData, parts = g.attributes.part, ink = g.attributes.ink;
    if (!g.boundingSphere) g.computeBoundingSphere();
    const e = _m.multiplyMatrices(_frame, mesh.matrixWorld).elements, count = min(g.drawRange.start + g.drawRange.count, (g.index ?? at).count);
    if (!standAt && _p.copy(g.boundingSphere.center).applyMatrix4(_m).length() > g.boundingSphere.radius * _m.getMaxScaleOnAxis() + 1.5 * HALF) return;
    for (let i = g.drawRange.start; i + 2 < count; i += 3) {
      let low = Infinity, high = -Infinity;
      for (let k = 0; k < 3; k++) {
        const v = index ? index[i + k] : i + k;
        let px = a[3 * v], py = a[3 * v + 1], pz = a[3 * v + 2];
        if (standAt && parts.getX(v) >= 0) { standAt(v, _p.set(px, py, pz)); px = _p.x; py = _p.y; pz = _p.z; }
        const far = e[2] * px + e[6] * py + e[10] * pz + e[14];
        tri[3 * k] = e[0] * px + e[4] * py + e[8] * pz + e[12]; tri[3 * k + 1] = e[1] * px + e[5] * py + e[9] * pz + e[13]; tri[3 * k + 2] = far;
        low = min(low, far); high = max(high, far);
      }
      if (low > REACH || high < NEAR) continue;
      const [au, aw, ao, bu, bw, bo, cu, cw, co] = tri;
      const u0 = max(0, Math.ceil((min(au, bu, cu) + HALF) / CELL - 0.5)), u1 = min(WIDE - 1, floor((max(au, bu, cu) + HALF) / CELL - 0.5)), w0 = max(0, Math.ceil((min(aw, bw, cw) + HALF) / CELL - 0.5)), w1 = min(WIDE - 1, floor((max(aw, bw, cw) + HALF) / CELL - 0.5));
      if (u0 > u1 || w0 > w1) continue;
      const whole = (bu - au) * (cw - aw) - (bw - aw) * (cu - au);
      if (abs(whole) < 1e-7 || (mesh.material.side === THREE.FrontSide && whole < 0)) continue; // (edge on; or its back, which is not drawn)
      let mine = -1;
      for (let w = w0; w <= w1; w++) for (let u = u0; u <= u1; u++) {
        const du = (u + 0.5) * CELL - HALF - au, dw = (w + 0.5) * CELL - HALF - aw, p = (du * (cw - aw) - dw * (cu - au)) / whole, q = ((bu - au) * dw - (bw - aw) * du) / whole;
        if (p < 0 || q < 0 || p + q > 1) continue;
        const far = ao + p * (bo - ao) + q * (co - ao), cell = w * WIDE + u;
        if (far > REACH || far < NEAR || far >= off[cell]) continue;
        if (mine < 0) {
          if (paintOf && !paintOf(i / 3, _c)) break;
          if (!paintOf) _c.setRGB(ink.getX(i) * INK_MOST, ink.getY(i) * INK_MOST, ink.getZ(i) * INK_MOST);
          const nu = (bw - aw) * (co - ao) - (bo - ao) * (cw - aw), nw = (bo - ao) * (cu - au) - (bu - au) * (co - ao), long = (whole > 0 ? -1 : 1) * Math.hypot(nu, nw, whole);
          mine = met.push({ n: [nu / long, nw / long, whole / long], color: _c.clone(), part: standAt ? parts.getX(i) : -1, of }) - 1;
        }
        off[cell] = far; which[cell] = mine;
      }
    }
  });
  return met;
}
const cellAt = (u, w) => { const i = floor((u + HALF) / CELL), j = floor((w + HALF) / CELL); return i < 0 || j < 0 || i >= WIDE || j >= WIDE ? -1 : j * WIDE + i; };
/** The cell with a face in it nearest (u, w), no more than `most` cells from that; -1: none. */
function faceBy(u, w, most) {
  let best = -1, least = Infinity;
  for (let j = -most; j <= most; j++) for (let i = -most; i <= most; i++) {
    const cell = cellAt(u + i * CELL, w + j * CELL), d = i * i + j * j;
    if (cell >= 0 && off[cell] < Infinity && d < least && d <= most * most) { least = d; best = cell; }
  }
  return best;
}

const _t = new THREE.Vector3(), _n = new THREE.Vector3(), _b = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _s = new THREE.Vector3(), _to = new THREE.Matrix4(), _own = new THREE.Matrix4(), NONE = new THREE.Matrix4().makeScale(0, 0, 0), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);

/** The scars of a fight, two draws all of them. */
export function createScars() {
  const heat = new THREE.InstancedBufferAttribute(new Float32Array(SCARS * SPLITS), 1), splits = new THREE.InstancedMesh(splitShape(), splitMaterial(), SCARS * SPLITS), lumps = new THREE.InstancedMesh(lumpShape(), onGround(new THREE.MeshLambertMaterial({ flatShading: true })), SCARS * LUMPS);
  splits.geometry.setAttribute('heat', heat);
  for (const [mesh, name] of [[splits, 'splits'], [lumps, 'lumps']]) {
    mesh.name = `bloom digger ${name}`; mesh.frustumCulled = false; mesh.receiveShadow = true;
    for (let i = 0; i < mesh.count; i++) { mesh.setMatrixAt(i, NONE); mesh.setColorAt(i, _c.setRGB(0, 0, 0)); }
    mesh.count = 1;
  }
  const list = [], sends = [[splits.instanceMatrix, SPLITS], [splits.instanceColor, SPLITS], [heat, SPLITS], [lumps.instanceMatrix, LUMPS], [lumps.instanceColor, LUMPS]].map(([part, each]) => ({ part, ranges: Array.from({ length: SCARS }, (_, i) => ({ start: i * each * part.itemSize, count: each * part.itemSize })) }));
  let made = 0;

  /** One piece of scar `s` over cell `cell`, along the way (tu, tw) goes there: (long, high, wide) big, or as much smaller as the face there is; leaning `lean` out from the middle. */
  function piece(s, i, met, cell, tu, tw, long, high, wide, lean, lift, comes, takes, spin = 0) {
    const f = met[which[cell]], u = ((cell % WIDE) + 0.5) * CELL - HALF, w = (floor(cell / WIDE) + 0.5) * CELL - HALF, far = off[cell], [nu, nw, no] = f.n;
    // In the digger's own view of it: along the ring as the face goes there, off the face, and out from the middle.
    _n.set(nu, nw, no); _t.set(tu, tw, 0).addScaledVector(_n, -(tu * nu + tw * nw));
    if (_t.lengthSq() < 0.02) _t.set(-nw, nu, 0); // (it runs straight away from here)
    _t.normalize(); _b.crossVectors(_t, _n);
    let k = 1;
    for (; k > 0.3; k *= 0.68) {
      let flat = true;
      for (let c = 0; c < 8 && flat; c++) {
        const a = (c * PI) / 4, x = 0.46 * long * k * cos(a), z = 0.46 * wide * k * sin(a), at = cellAt(u + _t.x * x + _b.x * z, w + _t.y * x + _b.y * z);
        flat = at >= 0 && abs(off[at] - (far + _t.z * x + _b.z * z)) < FLAT;
      }
      if (flat) break;
    }
    if (i < SPLITS && k < 0.4) return false; // (no face for a gash here: a flake of one would stand alone)
    // To the world: across, up, and on from the digger.
    const { ax, az } = s, turn = (v) => v.set(-az * v.x + ax * v.z, v.y, ax * v.x + az * v.z), o = i * KEPT, { kept } = s;
    kept[o] = s.x - az * u + ax * far; kept[o + 1] = s.y + w; kept[o + 2] = s.z + ax * u + az * far;
    turn(_t); turn(_n); _b.crossVectors(_t, _n);
    _q.setFromRotationMatrix(_m.makeBasis(_t, _n, _b));
    if (lean) _q.multiply(_q2.setFromAxisAngle(X, lean));
    if (spin) _q.multiply(_q2.setFromAxisAngle(Y, spin));
    kept[o] += _n.x * lift * k; kept[o + 1] += _n.y * lift * k; kept[o + 2] += _n.z * lift * k;
    _q.toArray(kept, o + 3);
    kept[o + 7] = long * k; kept[o + 8] = high * k; kept[o + 9] = wide * k; kept[o + 10] = comes; kept[o + 11] = takes; kept[o + 12] = f.part;
    return f;
  }

  const scars = {
    splits, lumps, list,
    /** A new one on `on`, whose drawing `meshes` are, by a digger with its middle at (x, y, z) that faces (ax, az); `salt` settles its pieces; `worked`: s it has been worked already, and gone cold. */
    starts(on, meshes, x, y, z, ax, az, eye = null, salt = made++, worked = 0) {
      let slot = list.findIndex((s) => s.gone);
      if (slot < 0) slot = list.length;
      if (slot === SCARS) { slot = 0; const away = (s) => (eye ? (s.x - eye.x) ** 2 + (s.z - eye.z) ** 2 : -s.salt); for (let i = 1; i < SCARS; i++) if (away(list[i]) > away(list[slot])) slot = i; } // (the farthest from you)
      for (const mesh of meshes) mesh.updateWorldMatrix(true, false);
      const met = looks(meshes, x, y, z, ax, az), s = { slot, salt, on, x, y, z, ax, az, worked, hot: worked > 1 ? 0 : 1, gone: false, stale: true, kept: new Float32Array((SPLITS + LUMPS) * KEPT), parts: [], spots: [], color: new THREE.Color(0xd2cabd) };
      s.kept.fill(-1);
      const r = (i, n) => rand(i + 100 * n, salt + 0.37), first = SPLITS;
      const band = []; // (the thing under the blades: where a piece goes that has nothing before its own place, on something slender)
      for (let cell = 0; cell < off.length; cell++) if (off[cell] < Infinity && abs(Math.hypot(((cell % WIDE) + 0.5) * CELL - HALF, (floor(cell / WIDE) + 0.5) * CELL - HALF) - 3.6) < 1.3) band.push(cell);
      const lays = (i, a, far, most, more) => {
        let cell = faceBy(far * cos(a), far * sin(a), most);
        if (cell < 0 && band.length) { cell = band[floor(r(i, far) * band.length)]; a = Math.atan2((floor(cell / WIDE) + 0.5) * CELL - HALF, ((cell % WIDE) + 0.5) * CELL - HALF); }
        if (cell >= 0) more(cell, sin(a), -cos(a));
      };
      for (let i = 0; i < TRENCH; i++) { const a = ((i + 0.4 * r(i, 1)) * 2 * PI) / TRENCH; lays(i, a, 3.65 + 0.35 * (r(i, 2) - 0.5), 3, (cell, tu, tw) => { if (piece(s, i, met, cell, tu, tw, 1.7 + 0.5 * r(i, 3), 1, 1.1 + 0.6 * r(i, 4), 0, 0.03 + 0.03 * r(i, 5), 0.1 + 1.1 * r(i, 6), 0.8)) s.spots.push(cell); }); }
      const ways = []; // (where the cracks run: out where the face goes on furthest, well apart; a crack into the ground or the air would be none at all)
      for (const way of Array.from({ length: 36 }, (_, k) => {
        const a = ((k + r(k, 7)) * 2 * PI) / 36;
        let on = 0;
        while (on < LONG && faceBy((4.3 + 0.75 * on) * cos(a), (4.3 + 0.75 * on) * sin(a), 2) >= 0) on++;
        return { a, on };
      }).sort((p, q) => q.on - p.on || r(floor(p.a * 9), 8) - r(floor(q.a * 9), 8))) if (ways.length < CRACKS && way.on > 1 && ways.every((o) => cos(o.a - way.a) < cos(0.7))) ways.push(way);
      for (let i = 0; i < ways.length; i++) {
        let { a } = ways[i], far = 4.3;
        for (let l = 0; l < LONG; l++) {
          const j = TRENCH + i * LONG + l, step = 0.75 + 0.35 * r(j, 8), bend = 0.9 * (r(j, 9) - 0.5), cell = faceBy(far * cos(a), far * sin(a), 2);
          if (cell < 0) break; // (a crack ends where the face does: nothing of it stands alone beyond)
          if (!piece(s, j, met, cell, cos(a + bend), sin(a + bend), step * 2.2, 1, 1.05 - 0.13 * l, 0, 0.04, 0.6 + 2.6 * r(i, 10) + 0.45 * l, 0.5)) break;
          far += step * 0.85; a += (bend * step) / far;
        }
      }
      const lump = (i, f, light) => lumps.setColorAt(slot * LUMPS + i, _c.copy(f.color).multiplyScalar(light));
      for (let i = 0; i < SLABS; i++) { const a = ((i + 0.7 * r(i, 11)) * 2 * PI) / SLABS; lays(i, a, 4.75 + 0.35 * r(i, 12), 2, (cell, tu, tw) => lump(i, piece(s, first + i, met, cell, tu, tw, 0.65 + 0.75 * r(i, 13), 0.3 + 0.3 * r(i, 14), 0.55 + 0.5 * r(i, 15), 0.3 + 0.55 * r(i, 16), 0.1, 0.3 + 5 * r(i, 17), 0.3, 0.7 * (r(i, 18) - 0.5)), 0.8 + 0.4 * r(i, 19))); }
      for (let i = 0; i < CORE; i++) { const j = SLABS + i, a = ((i + 0.7 * r(j, 11)) * 2 * PI) / CORE; lays(j, a, 2.15 + 0.35 * r(j, 12), 2, (cell, tu, tw) => lump(j, piece(s, first + j, met, cell, tu, tw, 0.5 + 0.6 * r(j, 13), 0.3 + 0.25 * r(j, 14), 0.45 + 0.4 * r(j, 15), -0.3 - 0.5 * r(j, 16), 0.08, 0.8 + 5 * r(j, 17), 0.3, 0.7 * (r(j, 18) - 0.5)), 0.8 + 0.4 * r(j, 19))); }
      for (let i = 0; i < RUBBLE; i++) { const j = SLABS + CORE + i, a = ((i + r(j, 11)) * 2 * PI) / RUBBLE, big = 0.22 + 0.34 * r(j, 13) ** 2; lays(j, a, 2.9 + 2.6 * r(j, 12), 2, (cell, tu, tw) => lump(j, piece(s, first + j, met, cell, tu, tw, big * 1.3, big, big, 0.9 * (r(j, 16) - 0.5), 0.3 * big, 0.2 + (LATE - 4) * r(j, 17), 0.25, 6 * r(j, 18)), 0.65 + 0.5 * r(j, 19))); }
      // The gun's moving parts any of it is on: each where that part stood as it was laid.
      const gun = meshes.find((mesh) => mesh.userData.standing);
      if (gun) for (let i = 0; i < SPLITS + LUMPS; i++) {
        const part = s.kept[i * KEPT + 12];
        if (part < 0 || s.kept[i * KEPT + 7] < 0 || s.parts.some((p) => p.part === part)) continue;
        const stood = gun.userData.standing(part);
        if (stood) s.parts.push({ part, gun, was: stood.clone(), back: stood.clone().premultiply(gun.matrixWorld).invert(), by: new THREE.Matrix4() });
      }
      const shares = new Map(); // (its colour: that of most of what the blades are in, not of a leaf that hangs there)
      for (const cell of s.spots) { const { color } = met[which[cell]], key = color.getHex(), n = (shares.get(key)?.n ?? 0) + 1; shares.set(key, { n, color }); }
      let most = 0;
      for (const { n, color } of shares.values()) if (n > most) { most = n; s.color.copy(color); }
      for (let i = 0; i < SPLITS; i++) splits.setColorAt(slot * SPLITS + i, s.color); // (all one: it is one trench, whatever stripe or leaf it crosses)
      s.spots = s.spots.map((cell) => { const w = (floor(cell / WIDE) + 0.5) * CELL - HALF, u = ((cell % WIDE) + 0.5) * CELL - HALF, long = Math.hypot(u, w); return new THREE.Vector4(u, w, off[cell], long); });
      list[slot] = s;
      splits.count = max(splits.count, (slot + 1) * SPLITS); lumps.count = max(lumps.count, (slot + 1) * LUMPS);
      return s;
    },
    /** `s` worked `dt` longer. */
    works(s, dt) { if (s.worked < LATE) s.stale = true; s.worked += dt; if (s.hot < 1) { s.hot = 1; s.stale = true; } s.busy = true; },
    /** All of them as they are by now; `dt` since the last. Only one that changes is worked out and sent. */
    draw(dt) {
      for (const s of list) {
        if (s.gone) continue;
        if (!s.on.alive) { s.gone = true; s.stale = true; } else if (s.busy) s.busy = false;
        else if (s.hot > 0) { s.hot = max(0, s.hot - dt / COOLS); s.stale = true; }
        for (const p of s.parts) {
          if (s.gone || !p.gun.userData.standing(p.part, _to) || _to.equals(p.was)) continue;
          p.was.copy(_to); p.by.multiplyMatrices(p.gun.matrixWorld, _to).multiply(p.back); s.stale = true;
        }
        if (!s.stale) continue;
        s.stale = false;
        const { kept, slot } = s, deep = min(1, s.worked / DEEP), glow = s.hot * (0.35 + 0.3 * deep);
        for (let i = 0; i < SPLITS + LUMPS; i++) {
          const o = i * KEPT, dark = i < SPLITS, mesh = dark ? splits : lumps, at = dark ? slot * SPLITS + i : slot * LUMPS + i - SPLITS, k = s.gone || kept[o + 7] < 0 ? 0 : smoothstep((s.worked - kept[o + 10]) / kept[o + 11], 0, 1);
          if (k === 0) { mesh.setMatrixAt(at, NONE); if (dark) heat.array[at] = 0; continue; }
          const more = dark ? 0.55 + 0.45 * deep : 0.7 + 0.3 * deep, wide = dark ? k * (0.35 + 0.65 * deep) : k * more;
          _own.compose(_p.fromArray(kept, o), _q.fromArray(kept, o + 3), _s.set(kept[o + 7] * k * more, dark ? 1 : kept[o + 8] * k * more, kept[o + 9] * wide));
          for (const p of s.parts) if (p.part === kept[o + 12]) _own.premultiply(p.by);
          mesh.setMatrixAt(at, _own);
          if (dark) heat.array[at] = glow * (0.25 + 0.75 * rand(i, s.salt));
        }
        for (const { part, ranges } of sends) { if (!part.updateRanges.includes(ranges[slot])) part.updateRanges.push(ranges[slot]); part.needsUpdate = true; }
      }
    },
    dispose() { for (const mesh of [splits, lumps]) { mesh.geometry.dispose(); mesh.material.dispose(); mesh.dispose(); } },
  };
  return scars;
}
