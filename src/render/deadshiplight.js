// The light in and on the dead ship (see src/render/deadship.js). It and the sun hold still, so all of it is worked out
// once, against the very solids the sim collides with: for each corner of what is drawn, the share of the sky it sees
// (with what the sunlit walls it sees throw back), and the light of the lamps still lit in there. The sun itself is a depth
// map drawn once from its side (createSunMap), so that its patches fall with sharp edges across the plates.
import * as THREE from 'three';
import { createRng } from '../core/rng.js';

/** A corner's light is worked out this far off its face, clear of the plates and pipes that stand on the walls. */
const OFF = 4.5;
/** The points it is worked out at stand on a grid this fine, and a corner takes what the eight round it have. */
const CELL = 13;
/** How many ways round such a point looks for sky, how far, and what a wall in the sun throws back beside open sky. */
const RAYS = 14, FAR = 1100, THROWN = 0.55;
const WAYS = Array.from({ length: RAYS }, (_, j) => {
  const u = -1 + (2 * (j + 0.5)) / RAYS, a = j * 2.39996, s = Math.sqrt(1 - u * u);
  return [s * Math.cos(a), u, s * Math.sin(a)];
});
/** How much each way counts for each of the six faces of a cube (+x, -x, +y, …), a face's all adding to one. */
const SHARE = Array.from({ length: 6 }, (_, f) => {
  const w = WAYS.map((d) => Math.max(0, d[f >> 1] * (f & 1 ? -1 : 1))), all = w.reduce((x, y) => x + y);
  return w.map((x) => x / all);
});
/** The light is worked out in steps of this many points of the grid, or this many corners. */
const POINTS = 40, CORNERS = 6000;

/** What is drawn past its solids (its mast, the farthest) is within this of them, and so is where its light is worked out. */
const ROOM = 48;

/** What `solids` (boxes, as sim/solids.js has them, each of a `piece`) hide, asked in plain numbers. */
export function createSight(solids) {
  const n = solids.length, SIZE = 16, box = new Float64Array(n * SIZE), axis = new THREE.Vector3();
  const groups = []; // a piece's solids, one after another in `box`, and the box round them all: `{ from, to, lo, hi }`
  const sorted = [...solids].sort((a, b) => a.piece - b.piece);
  sorted.forEach(({ piece, center, half, turn }, i) => {
    const o = i * SIZE, reach = [0, 0, 0];
    box.set(center, o);
    for (let k = 0; k < 3; k++) {
      axis.set(0, 0, 0).setComponent(k, 1);
      if (turn) axis.applyQuaternion(turn);
      for (let c = 0; c < 3; c++) reach[c] += Math.abs(axis.getComponent(c)) * half[k];
      box.set([axis.x, axis.y, axis.z], o + 3 + 3 * k);
    }
    box.set(half, o + 12);
    box[o + 15] = Math.hypot(...half);
    if (piece !== sorted[i - 1]?.piece) groups.push({ from: i, to: i, lo: [Infinity, Infinity, Infinity], hi: [-Infinity, -Infinity, -Infinity] });
    const g = groups.at(-1);
    g.to = i + 1;
    for (let c = 0; c < 3; c++) { g.lo[c] = Math.min(g.lo[c], center[c] - reach[c]); g.hi[c] = Math.max(g.hi[c], center[c] + reach[c]); }
  });
  /** How far along the unit way (dx, dy, dz) from (x, y, z) solid `i` is entered, or Infinity: 0 from inside it. */
  function entry(i, x, y, z, dx, dy, dz) {
    const o = i * SIZE, cx = box[o] - x, cy = box[o + 1] - y, cz = box[o + 2] - z;
    const along = cx * dx + cy * dy + cz * dz, r = box[o + 15];
    if (along < -r || cx * cx + cy * cy + cz * cz - along * along > r * r) return Infinity;
    let t0 = 0, t1 = Infinity;
    for (let k = 0; k < 3; k++) {
      const a = o + 3 + 3 * k, c = cx * box[a] + cy * box[a + 1] + cz * box[a + 2], d = dx * box[a] + dy * box[a + 1] + dz * box[a + 2], h = box[o + 12 + k];
      if (Math.abs(d) < 1e-9) {
        if (Math.abs(c) > h) return Infinity;
        continue;
      }
      const u = (c - h) / d, v = (c + h) / d;
      t0 = Math.max(t0, Math.min(u, v));
      t1 = Math.min(t1, Math.max(u, v));
      if (t0 > t1) return Infinity;
    }
    return t0;
  }
  /** Whether that way meets the box round group `g` nearer than `reach`. */
  function near({ lo, hi }, x, y, z, dx, dy, dz, reach) {
    const ax = (lo[0] - x) / dx, bx = (hi[0] - x) / dx, ay = (lo[1] - y) / dy, by = (hi[1] - y) / dy, az = (lo[2] - z) / dz, bz = (hi[2] - z) / dz;
    const t0 = Math.max(0, Math.min(ax, bx), Math.min(ay, by), Math.min(az, bz)), t1 = Math.min(reach, Math.max(ax, bx), Math.max(ay, by), Math.max(az, bz));
    return !(t0 > t1); // a way along a face of it divides by nothing: it is then looked at
  }
  return {
    /** How far the first solid along the unit way (dx, dy, dz) from (x, y, z) is, or Infinity. */
    first(x, y, z, dx, dy, dz) {
      let far = Infinity;
      for (const g of groups) if (near(g, x, y, z, dx, dy, dz, far)) for (let i = g.from; i < g.to; i++) far = Math.min(far, entry(i, x, y, z, dx, dy, dz));
      return far;
    },
    /** Whether a solid stands within `reach` of (x, y, z) along the unit way (dx, dy, dz). */
    hidden(x, y, z, dx, dy, dz, reach) {
      for (const g of groups) if (near(g, x, y, z, dx, dy, dz, reach)) for (let i = g.from; i < g.to; i++) if (entry(i, x, y, z, dx, dy, dz) < reach) return true;
      return false;
    },
    /** Whether (x, y, z) is in a solid but `but`. */
    within(x, y, z, but = null) {
      for (const { from, to, lo, hi } of groups) {
        if (x < lo[0] || x > hi[0] || y < lo[1] || y > hi[1] || z < lo[2] || z > hi[2]) continue;
        for (let i = from; i < to; i++) {
          if (sorted[i] === but) continue;
          const o = i * SIZE, px = x - box[o], py = y - box[o + 1], pz = z - box[o + 2];
          let inside = true;
          for (let k = 0; inside && k < 3; k++) { const a = o + 3 + 3 * k; inside = Math.abs(px * box[a] + py * box[a + 1] + pz * box[a + 2]) < box[o + 12 + k]; }
          if (inside) return true;
        }
      }
      return false;
    },
    /** The box round it all, [least, greatest] corner. */
    bounds: [0, 1].map((e) => [0, 1, 2].map((c) => (e ? Math.max(...groups.map((g) => g.hi[c])) : Math.min(...groups.map((g) => g.lo[c]))))),
  };
}

/** `geometry`'s `aLight` until its own is worked out (see createLight): a guess, by whether a face looks out from the line down its piece's middle, `centre`, and no lamp. */
export function firstLight(geometry, centre) {
  const p = geometry.attributes.position.array, n = geometry.attributes.normal.array, out = new Uint8Array((p.length / 3) * 4);
  for (let v = 0; v < p.length / 3; v++) {
    const o = v * 3;
    out[v * 4] = (p[o] - centre.x) * n[o] + (p[o + 1] - centre.y) * n[o + 1] > 0 ? 230 : 80;
    out[v * 4 + 3] = 128;
  }
  geometry.setAttribute('aLight', new THREE.BufferAttribute(out, 4, true));
}

/** What of a light `reach` far, (dx, dy, dz) off, `r` away, falls on a face that looks along (nx, ny, nz). */
const falls = (dx, dy, dz, r, nx, ny, nz, reach) => (1 - r / reach) ** 2 * (0.3 + 0.7 * Math.max(0, (dx * nx + dy * ny + dz * nz) / (r + 1e-6)));

/**
 * The light of a dead ship, `sun` the unit way to the sun in its own frame, `lamps` its lights (`{ at, reach, amber }`), `seed` its own,
 * by what `sight` (see createSight) says is hidden. `light(geometry)`, a generator (as buildView's steps), writes a
 * geometry's `aLight` (see firstLight), a byte each: the sky and what sunlit walls throw back, the pale lamps', the amber mark's, and how
 * clean it is (patches of old grime).
 */
export function createLight(sight, sun, lamps, seed) {
  const [lo, hi] = sight.bounds, low = lo.map((v) => v - ROOM), size = hi.map((v, c) => Math.ceil((v + ROOM - low[c]) / CELL) + 2);
  const cells = size[0] * size[1] * size[2], known = new Uint8Array(cells); // 1: worked out, 2: in a wall
  const grime = createRng(seed).fork('dead ship grime'), clean = Float32Array.from({ length: cells }, () => grime.next());
  const sky = new Float32Array(cells * 6), sees = new Uint32Array(cells); // by the way faced; and which lamps are in sight, a bit each
  let points = 0; // worked out so far

  function look(c, i, j, k) {
    const x = low[0] + i * CELL, y = low[1] + j * CELL, z = low[2] + k * CELL;
    points++;
    known[c] = 1;
    if (sight.within(x, y, z)) { known[c] = 2; return; }
    for (let w = 0; w < RAYS; w++) {
      const [dx, dy, dz] = WAYS[w], t = sight.first(x, y, z, dx, dy, dz);
      let light = 0;
      if (t > FAR) light = 1;
      else if (!sight.hidden(x + dx * (t - 1), y + dy * (t - 1), z + dz * (t - 1), sun.x, sun.y, sun.z, FAR)) light = THROWN;
      if (light) for (let f = 0; f < 6; f++) sky[c * 6 + f] += light * SHARE[f][w];
    }
    lamps.forEach(({ at, reach }, l) => {
      const dx = at.x - x, dy = at.y - y, dz = at.z - z, r = Math.hypot(dx, dy, dz);
      if (r < reach + 2 * CELL && (r < 4 || !sight.hidden(x, y, z, dx / r, dy / r, dz / r, r - 3))) sees[c] |= 1 << l;
    });
  }

  return {
    *light(geometry) {
      const p = geometry.attributes.position.array, n = geometry.attributes.normal.array, count = p.length / 3, out = geometry.attributes.aLight.array;
      const seen = new Float32Array(lamps.length);
      let since = points;
      /** Whether corner `v` is corner `u` again, as two of a quad's are. */
      const same = (v, u) => { for (let c = 0; c < 3; c++) if (p[v * 3 + c] !== p[u * 3 + c] || n[v * 3 + c] !== n[u * 3 + c]) return false; return true; };
      for (let v = 0; v < count; v++) {
        const twin = v % 3 === 2 || v < 3 ? -1 : v - (v % 3 === 0 ? 3 : 2);
        if (twin >= 0 && same(v, twin)) { out.copyWithin(v * 4, twin * 4, twin * 4 + 4); continue; }
        const o = v * 3, nx = n[o], ny = n[o + 1], nz = n[o + 2], x = p[o] + nx * OFF, y = p[o + 1] + ny * OFF, z = p[o + 2] + nz * OFF;
        const gx = (x - low[0]) / CELL, gy = (y - low[1]) / CELL, gz = (z - low[2]) / CELL, i = Math.floor(gx), j = Math.floor(gy), k = Math.floor(gz), fx = gx - i, fy = gy - j, fz = gz - k;
        const ax = nx < 0 ? 1 : 0, ay = ny < 0 ? 3 : 2, az = nz < 0 ? 5 : 4;
        let sum = 0, all = 0, bright = 0;
        seen.fill(0);
        for (let q = 0; q < 8; q++) {
          const a = i + (q & 1), b = j + ((q >> 1) & 1), d = k + (q >> 2), c = (d * size[1] + b) * size[0] + a;
          if (!known[c]) look(c, a, b, d);
          const w = 0.001 + (q & 1 ? fx : 1 - fx) * (q & 2 ? fy : 1 - fy) * (q & 4 ? fz : 1 - fz), e = c * 6;
          bright += w * clean[c];
          if (known[c] === 2) continue;
          all += w;
          sum += w * (nx * nx * sky[e + ax] + ny * ny * sky[e + ay] + nz * nz * sky[e + az]);
          if (sees[c]) for (let l = 0; l < lamps.length; l++) if (sees[c] & (1 << l)) seen[l] += w;
        }
        let pale = 0, amber = 0;
        if (all > 0) for (let l = 0; l < lamps.length; l++) {
          if (seen[l] === 0) continue;
          const { at, reach } = lamps[l], dx = at.x - x, dy = at.y - y, dz = at.z - z, r = Math.hypot(dx, dy, dz);
          if (r >= reach) continue;
          const got = (seen[l] / all) * falls(dx, dy, dz, r, nx, ny, nz, reach);
          if (lamps[l].amber) amber += got;
          else pale += got;
        }
        out[v * 4] = 255 * Math.min(1, all > 0 ? sum / all : 0);
        out[v * 4 + 1] = 255 * Math.min(1, pale);
        out[v * 4 + 2] = 255 * Math.min(1, amber);
        out[v * 4 + 3] = 255 * Math.min(1, bright);
        if (points - since >= POINTS || v % CORNERS === CORNERS - 1) { since = points; yield; }
      }
      geometry.attributes.aLight.needsUpdate = true;
    },
  };
}

/** The sun's depth map, across and down, in texels: about half a unit each over the wreck. */
const MAP = Object.freeze([2048, 1024]);
/** What it is drawn with, never let go: its program stays compiled for the next wreck's. */
const SHADE = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2 });

/**
 * What the sun, along the unit way `sun`, sees of what `solids` (all in one frame) are drawn as: a depth map drawn once.
 * `uniforms`: `uSunMatrix`, from that frame to the map; `uSunMap`; `uSunTexel`. `draw(renderer, things)` draws
 * what is in that frame into it, geometries or instanced meshes of them; `dispose()` frees it. `size`: its texels.
 */
export function createSunMap(solids, sun, size = MAP) {
  const camera = new THREE.OrthographicCamera(), p = new THREE.Vector3(), box = new THREE.Box3();
  camera.up.set(0, 0, 1).cross(sun).normalize(); // the ship's length across it
  camera.lookAt(p.copy(sun).negate());
  const into = camera.quaternion.clone().invert();
  for (const { center, half, turn } of solids) {
    for (let i = 0; i < 8; i++) {
      p.set(i & 1 ? half[0] : -half[0], i & 2 ? half[1] : -half[1], i & 4 ? half[2] : -half[2]);
      if (turn) p.applyQuaternion(turn);
      p.x += center[0]; p.y += center[1]; p.z += center[2];
      box.expandByPoint(p.applyQuaternion(into));
    }
  }
  box.expandByScalar(ROOM);
  Object.assign(camera, { left: box.min.x, right: box.max.x, bottom: box.min.y, top: box.max.y, near: -box.max.z, far: -box.min.z });
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  const depth = new THREE.DepthTexture(...size);
  depth.compareFunction = THREE.LessEqualCompare;
  depth.minFilter = depth.magFilter = THREE.LinearFilter;
  const target = new THREE.WebGLRenderTarget(...size, { depthTexture: depth, format: THREE.RedFormat });
  const half = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  return {
    uniforms: {
      uSunMap: { value: depth },
      uSunTexel: { value: new THREE.Vector2(1 / size[0], 1 / size[1]) },
      uSunMatrix: { value: half.multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse) },
    },
    draw(renderer, things) {
      const scene = new THREE.Scene(), was = renderer.getRenderTarget();
      const instanced = [];
      for (const thing of things) {
        const mesh = thing.isInstancedMesh ? new THREE.InstancedMesh(thing.geometry, SHADE, 0) : new THREE.Mesh(thing, SHADE);
        if (thing.isInstancedMesh) instanced.push(Object.assign(mesh, { instanceMatrix: thing.instanceMatrix, count: thing.count }));
        mesh.frustumCulled = false;
        scene.add(mesh);
      }
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.setRenderTarget(was);
      for (const mesh of instanced) mesh.dispose();
    },
    dispose() { target.dispose(); },
  };
}
