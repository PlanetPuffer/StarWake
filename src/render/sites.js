// Sites on screen: every site's paving in one flat-shaded, vertex-coloured mesh, drawn in front of the levelled ground
// it lies on, and each site's standing structures merged into one more (one draw a site), rebuilt without a structure
// when it goes down. A structure's shape is built from its kind, sized to
// cover the spheres the sim meets it with (see gen/sites.js structureSpheres), and painted as a built thing, not in
// the ground's colours.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PAD_RADIUS } from '../gen/sites.js';
import { hash } from './props.js';
import { radialFog } from './fog.js';

const SHADE = 0.05;      // each corner's colour is up to this share lighter or darker
const PAD_LIFT = 0.3;    // the paving lies this far over the levelled ground (and is drawn in front of it)…
const PAD_SIDES = 24;    // …as a disc of this many sides
const PAD_BLEND = 0.35;  // …in its kind's colour, this share of the way to the ground's
/** A kind's colours: its body and its trim (a band, a beacon, a cap). */
const PAINT = {
  tank: [0xb8532c, 0xe6dcc0], pod: [0x7a4a8c, 0xb8d45a], mast: [0x8e949c, 0xd03a2a], silo: [0xb3ada0, 0x4a4e55],
  wall: [0x878275, 0x5c5850], bunker: [0x6a665a, 0x3c3a34], spire: [0xd6ccb0, 0xa89c80],
};
const PAVING = { outpost: 0x55534e, camp: 0x5e5446, nest: 0x3e3040 };

const cylinder = (top, bottom, height, sides) => new THREE.CylinderGeometry(top, bottom, height, sides).translate(0, height / 2, 0);
const dome = (radius, height, sides) => new THREE.SphereGeometry(radius, sides, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, height / radius, 1);

/** A box `length` along x, `depth` across, `height` up from its foot, its top narrowed to `taper` of its base. */
function tapered(length, height, depth, taper) {
  const geo = new THREE.BoxGeometry(length, height, depth).translate(0, height / 2, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) if (pos.getY(i) > height / 2) pos.setXYZ(i, pos.getX(i) * taper[0], pos.getY(i), pos.getZ(i) * taper[1]);
  return geo;
}

/** Each kind's parts in its own frame (y up from its foot, its length along x): [geometry, 0 for the body or 1 for trim]. */
const PARTS = {
  tank: () => [[cylinder(4.8, 4.8, 6, 10), 0], [dome(4.8, 2, 10).translate(0, 6, 0), 0], [cylinder(4.9, 4.9, 1, 10).translate(0, 3.5, 0), 1]],
  pod: () => [[new THREE.IcosahedronGeometry(1, 1).scale(4, 3.5, 4).translate(0, 3.5, 0), 0], [new THREE.IcosahedronGeometry(0.9, 0).translate(0, 7, 0), 1]],
  mast: () => [
    [cylinder(0.6, 1, 45, 6), 0], [new THREE.BoxGeometry(2, 0.8, 2).translate(0, 0.4, 0), 0],
    [new THREE.BoxGeometry(4, 0.5, 0.5).translate(0, 38, 0), 0], [new THREE.BoxGeometry(3, 0.5, 0.5).translate(0, 32, 0), 0],
    [new THREE.BoxGeometry(1.4, 1.4, 1.4).translate(0, 45.3, 0), 1],
  ],
  silo: () => [[cylinder(10, 10, 24, 14), 0], [dome(10, 5, 14).translate(0, 24, 0), 0], [cylinder(10.15, 10.15, 1.5, 14).translate(0, 18, 0), 1]],
  wall: () => [[tapered(30, 9, 6, [1, 0.67]), 0], [new THREE.BoxGeometry(30, 0.6, 4.4).translate(0, 9.3, 0), 1]],
  bunker: () => [[tapered(18, 5.5, 9, [0.7, 0.6]), 0], [new THREE.BoxGeometry(10, 0.8, 7.2).translate(0, 3.6, 0), 1]],
  spire: () => {
    const shaft = new THREE.CylinderGeometry(1.2, 4, 40, 7, 4).translate(0, 20, 0), pos = shaft.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setX(i, pos.getX(i) + 1.5 * (pos.getY(i) / 40) ** 2); // a bone's curve
    return [[shaft, 0], [cylinder(3.6, 3.6, 1.2, 7).translate(0, 8, 0), 1], [cylinder(2.9, 2.9, 1, 7).translate(0.4, 20, 0), 1]];
  },
};

/** `geo` flat-shaded (non-indexed, no uv) and coloured `color`, each corner shaded a little by where it is. */
export function paint(geo, color) {
  const flat = geo.index ? geo.toNonIndexed() : geo;
  if (flat !== geo) geo.dispose();
  if (flat.attributes.uv) flat.deleteAttribute('uv');
  flat.computeVertexNormals();
  const pos = flat.attributes.position, col = new Float32Array(pos.count * 3), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    c.copy(color).multiplyScalar(1 + SHADE * (hash(pos.getX(i), pos.getY(i), pos.getZ(i)) * 2 - 1));
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  flat.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return flat;
}

/** A structure (`{ kind, x, y, z, yaw }`) as one flat-shaded geometry with position, normal and colour, in the world. */
export function sitesGeometry({ kind, x, y, z, yaw }) {
  const colors = PAINT[kind].map((hex) => new THREE.Color(hex));
  const parts = PARTS[kind]().map(([geo, trim]) => paint(geo.rotateY(-yaw).translate(x, y, z), colors[trim]));
  const merged = mergeGeometries(parts);
  for (const g of parts) g.dispose();
  return merged;
}

/** Every one of `sites`' paving as one geometry; `ground` is the ground's low colour. */
function pavingGeometry(sites, ground) {
  const parts = sites.map((site) => paint(
    new THREE.CircleGeometry(PAD_RADIUS - 2, PAD_SIDES).rotateX(-Math.PI / 2).translate(site.x, site.pad.level + PAD_LIFT, site.z),
    new THREE.Color(PAVING[site.kind]).lerp(ground, PAD_BLEND),
  ));
  const merged = mergeGeometries(parts);
  for (const g of parts) g.dispose();
  merged.computeBoundingSphere();
  return merged;
}

/** A site's `standing` structures as one geometry: an empty one once none stands. */
function standingGeometry(standing) {
  if (standing.length === 0) {
    const empty = new THREE.BufferGeometry();
    for (const name of ['position', 'normal', 'color']) empty.setAttribute(name, new THREE.BufferAttribute(new Float32Array(0), 3));
    return empty;
  }
  const parts = standing.map(sitesGeometry);
  const merged = mergeGeometries(parts);
  for (const g of parts) g.dispose();
  merged.computeBoundingSphere();
  return merged;
}

/**
 * The sites of `sim` (on a surface) under `root`: their paving, and a mesh each for their structures: `remove(id)` marks structure `id`'s site for a redraw
 * without what has gone down, and `sync()` redraws each marked site once (a chain of blasts can fell several in a
 * frame); `dispose()` frees them.
 */
export function createSites(sim, root) {
  const ground = new THREE.Color(sim.terrain.plan.ground[0]);
  const pavingMaterial = radialFog(new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }));
  const material = radialFog(new THREE.MeshLambertMaterial({ vertexColors: true }));
  const standing = (i) => sim.structures.filter((s) => s.site === i && s.alive);
  const paving = sim.sites.length ? new THREE.Mesh(pavingGeometry(sim.sites, ground), pavingMaterial) : null;
  const meshes = sim.sites.map((site, i) => new THREE.Mesh(standingGeometry(standing(i)), material));
  if (paving) root.add(paving, ...meshes);
  const stale = new Set(); // sites with a structure down since the last sync
  return {
    remove(id) {
      stale.add(sim.structures[id].site);
    },
    sync() {
      for (const i of stale) {
        const mesh = meshes[i];
        mesh.geometry.dispose();
        mesh.geometry = standingGeometry(standing(i));
      }
      stale.clear();
    },
    dispose() {
      for (const mesh of paving ? [paving, ...meshes] : []) {
        root.remove(mesh);
        mesh.geometry.dispose();
      }
      pavingMaterial.dispose();
      material.dispose();
    },
  };
}
