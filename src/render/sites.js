// Sites on screen: every site's paving (a disc on each of its pads) in one flat-shaded, vertex-coloured mesh, drawn in
// front of the levelled ground it lies on; every spread outpost's links (trenches, roads, pipes, or on living ground
// glowing root-veins) in one more; and each site's standing structures merged into one more (one draw a site), rebuilt
// without a structure when it goes down. A structure's shape is built from its kind, sized to cover the spheres the sim meets it with (see
// gen/sites.js structureSpheres), and painted as a built thing, not in the ground's colours: what people built is drawn
// in the ship kit (gen/shipkit/works.js) in its holder's paint, what grew in plain shapes.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hash } from './props.js';
import { radialFog } from './fog.js';
import { reliefMaps } from './relief.js';
import { BLOOM_PAINT, DEFENCE_PAINTS } from '../gen/palettes.js';
import { createKit, SLOTS } from '../gen/shipkit/kit.js';
import { FIT, WORKS } from '../gen/shipkit/works.js';
import { NESTLINGS } from '../gen/shipkit/bloomground.js';
import { LAMP_UNIT, VEIN_UNIT, bloomPaints, groundPaints, shares } from './groundlook.js';
import { createMoves } from '../gen/shipkit/motion.js';
import { shipMaterial } from './kitship.js';

const SHADE = 0.05;      // each corner's colour is up to this share lighter or darker
const PAD_LIFT = 0.3;    // the paving lies this far over the levelled ground (and is drawn in front of it)…
const PAD_SIDES = 24;    // …as a disc of this many sides
const PAD_BLEND = 0.35;  // …in its kind's colour, this share of the way to the ground's
const GRAIN = 0.2;  // the kit's plates are drawn for a gun's size: a structure's are this many times as broad…
const GROWN_GRAIN = 0.1; // …and a grown one's, broader still
const NEST_VEIN = 0.6, NEST_LAMP = 0.62, NEST_BREATH = 0.14; // a nest's brood light, and its acid, which breathes (bloomground.js's units)
const FUEL = { mark: 0xa8482a, bar: 0xc9bfa6 }; // a fuel drum is rust red and cream, whoever holds it…
const FUEL_AS = { accent: 'mark', patch: 'bar' }; // …in these slots, in place of its holder's
/** A site's paving by its layout (a nest's whatever its shape). */
const PAVING = { base: 0x55534e, ridge: 0x5a564e, canyon: 0x5e5446, spread: 0x58564f, network: 0x4f5458, islands: 0x5a5650, camp: 0x5e5446, nest: 0x3e3040 };
/** A spread outpost's links by biome: their colour, half-width and lift over the ground; `glow` drawn unlit (a vein). */
const LINKS = {
  rocky: { color: 0x2c2a26, half: 2.4, lift: 0.35 }, ice: { color: 0x39434c, half: 2.4, lift: 0.35 }, // cable trenches
  desert: { color: 0x6a5e4c, half: 3.4, lift: 0.3 },                                                 // a track
  lava: { color: 0x7c7a74, half: 1.3, lift: 1.4 }, ocean: { color: 0x7c7a74, half: 1.3, lift: 1.4 },   // pipes
  alien: { color: 0x7be0c8, half: 1.4, lift: 0.4, glow: true },                                     // root-veins
};
const LINK_STEP = 4; // a link follows the ground in samples this far apart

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

/** The paints of `holder`'s structures, by the kit's slots. */
const worksPaints = (holder) => ({ ...groundPaints(DEFENCE_PAINTS[holder], 'works'), mark: new THREE.Color(FUEL.mark), bar: new THREE.Color(FUEL.bar) });

const drawn = new Map(); // by kind, what the kit draws of it, built once: in its own frame, its length along x
function work(kind) {
  let g = drawn.get(kind);
  if (g) return g;
  const k = createKit();
  k.place([0, 0, 0], FIT[kind], () => WORKS[kind](k));
  g = k.finish();
  const { uv, slot } = g.attributes;
  for (let i = 0; i < uv.array.length; i++) uv.array[i] *= Object.hasOwn(NESTLINGS, kind) ? GROWN_GRAIN : GRAIN;
  if (kind === 'tank') for (const [from, to] of Object.entries(FUEL_AS)) for (let v = 0; v < slot.count; v++) if (slot.getX(v) === SLOTS.indexOf(from)) slot.setX(v, SLOTS.indexOf(to));
  drawn.set(kind, g);
  return g;
}

/** The paints a structure of `kind` wears where none are said: a grown one the Bloom's, a built one the Hegemony's. */
const paintsFor = (kind) => (Object.hasOwn(NESTLINGS, kind) ? bloomPaints() : worksPaints('hegemony'));

/**
 * A structure (`{ kind, x, y, z, yaw }`) as one geometry with position, normal and colour, in the world. It is painted
 * by its slots (the site's material, createSites), its colour what `paints` puts in each.
 */
export function sitesGeometry({ kind, x, y, z, yaw }, paints = paintsFor(kind)) {
  const g = work(kind).clone().rotateY(-yaw).translate(x, y, z), { slot } = g.attributes, colour = new Float32Array(slot.count * 3);
  for (let v = 0; v < slot.count; v++) paints[SLOTS[slot.getX(v)]].toArray(colour, v * 3);
  return g.setAttribute('color', new THREE.BufferAttribute(colour, 3));
}

/** The paving laid in plates, each of its own tone, a painted ring round it, worn in the middle, and the ground blown in over its edge. */
function wearPaving(material, nest) {
  const fogged = material.onBeforeCompile;
  material.transparent = true;
  material.depthWrite = false;
  material.onBeforeCompile = (shader) => {
    fogged(shader);
    shader.uniforms.uSoftMap = { value: reliefMaps().soft };
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 pad; varying vec3 vPad; varying vec2 vOn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPad = pad; vOn = position.xz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uSoftMap; varying vec3 vPad; varying vec2 vOn;')
      .replace('#include <color_fragment>', `#include <color_fragment>
      {
        float d = length(vPad.xy), w = max(length(fwidth(vPad.xy)), 0.02), far = 1.0 - smoothstep(0.6, 3.0, w), out_ = vPad.z - d;
        float dirt = texture2D(uSoftMap, vOn / 47.0).b, grit = texture2D(uSoftMap, vOn / 11.0).b;
        ${nest ? 'diffuseColor.rgb *= 0.7 + 0.9 * dirt * grit * 1.6;' : `
        vec2 q = vPad.xy / 9.0, f = abs(fract(q) - 0.5), id = floor(q);
        float tone = fract(sin(dot(id, vec2(127.1, 311.7))) * 43758.5453);
        diffuseColor.rgb *= 1.75 * (0.86 + 0.26 * tone * far) * (0.7 + 0.6 * dirt);
        diffuseColor.rgb *= 1.0 - 0.55 * far * smoothstep(0.5 - (0.22 + w) / 9.0, 0.5 - 0.1 / 9.0, max(f.x, f.y));
        float ring = 1.0 - smoothstep(0.7, 0.7 + w, abs(out_ - vPad.z * 0.13));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.52, 0.3), 0.75 * ring * step(0.34, grit));`}
        diffuseColor.a = smoothstep(0.0, 0.9, out_ - vPad.z * 0.16 * smoothstep(0.36, 0.72, dirt * 0.7 + grit * 0.3) - 0.3);
      }`);
  };
  material.customProgramCacheKey = () => `paving ${nest}`;
}

/** Every one of `sites`' paving as one geometry, a disc on each pad; `ground` is the ground's low colour. */
function pavingGeometry(sites, ground) {
  const parts = sites.flatMap((site) => site.pads.map((pad) => {
    const R = pad.radius - 2, g = paint(new THREE.RingGeometry(0, R, PAD_SIDES * 2, 3).rotateX(-Math.PI / 2).translate(pad.x, pad.level + PAD_LIFT, pad.z), new THREE.Color(PAVING[site.nest ? 'nest' : site.kind]).lerp(ground, PAD_BLEND));
    const p = g.attributes.position, at = new Float32Array(p.count * 3); // from the pad's middle, and its radius
    for (let i = 0; i < p.count; i++) at.set([p.getX(i) - pad.x, p.getZ(i) - pad.z, R], i * 3);
    return g.setAttribute('pad', new THREE.BufferAttribute(at, 3));
  }));
  const merged = mergeGeometries(parts);
  for (const g of parts) g.dispose();
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Every link of `sites` (each `[a, b]` on the ground) as one ribbon geometry following `terrain`'s surface, in `style`
 * (see LINKS); null with none.
 */
export function linksGeometry(sites, terrain, style) {
  const position = [], color = [], index = [], c = new THREE.Color(style.color);
  for (const [a, b] of sites.flatMap((site) => site.links)) {
    const len = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.ceil(len / LINK_STEP));
    const sx = -(b.z - a.z) / len, sz = (b.x - a.x) / len, base = position.length / 3;
    for (let i = 0; i <= n; i++) {
      const x = a.x + ((b.x - a.x) * i) / n, z = a.z + ((b.z - a.z) * i) / n;
      for (const side of [-1, 1]) {
        const px = x + sx * style.half * side, pz = z + sz * style.half * side;
        position.push(px, terrain.surfaceAt(px, pz) + style.lift, pz);
        const shade = 1 + SHADE * (hash(px, 0, pz) * 2 - 1);
        color.push(c.r * shade, c.g * shade, c.b * shade);
      }
      if (i < n) index.push(base + i * 2, base + i * 2 + 1, base + i * 2 + 2, base + i * 2 + 1, base + i * 2 + 3, base + i * 2 + 2);
    }
  }
  if (!index.length) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/** A site's `standing` structures as one geometry: an empty one once none stands. */
function standingGeometry(standing, paints) {
  if (standing.length === 0) {
    const empty = new THREE.BufferGeometry();
    for (const name of ['position', 'normal', 'color']) empty.setAttribute(name, new THREE.BufferAttribute(new Float32Array(0), 3));
    return empty;
  }
  const parts = standing.map((s) => sitesGeometry(s, paints));
  const merged = mergeGeometries(parts);
  for (const g of parts) g.dispose();
  merged.computeBoundingSphere();
  return merged;
}

/** What the kit draws of a site, in `paints`: lit to be seen on the ground as the defences beside it are. */
function worksMaterial(paints, rim) {
  const material = shipMaterial(paints, { rim, moves: createMoves([]) }), u = material.userData.u;
  u.uFill.value = 0;
  u.uShare.value = shares(paints);
  u.uFire.value = 0.3;
  u.uLamp.value = 0.8;
  // (and in the radial fog the ground under it wears, over the kit's own shader: a program of its own)
  const paint = material.onBeforeCompile, fog = radialFog(new THREE.Material()).onBeforeCompile;
  material.onBeforeCompile = function (shader) {
    paint.call(this, shader);
    fog(shader);
  };
  material.customProgramCacheKey = () => 'ship-kit-site';
  return material;
}

/**
 * The sites of `sim` (on a surface) under `root`: their paving, and a mesh each for their structures. `remove(id)`
 * marks structure `id`'s site for a redraw without what has gone down, and `sync()` redraws each marked site once (a
 * chain of blasts can fell several in a frame); `dispose()` frees them.
 */
export function createSites(sim, root) {
  const ground = new THREE.Color(sim.terrain.plan.ground[0]);
  const pavingMaterial = radialFog(new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }));
  wearPaving(pavingMaterial, sim.sites[0]?.nest ?? false);
  // A site is built or a nest, so one material draws its structures.
  const paints = worksPaints(sim.raiders), built = worksMaterial(paints, DEFENCE_PAINTS[sim.raiders].rim);
  const flesh = bloomPaints(), grown = worksMaterial(flesh, BLOOM_PAINT.rim), lights = grown.userData.u;
  lights.uMottle.value = 1;
  lights.uVein.value = NEST_VEIN / VEIN_UNIT;
  const paintsAt = (i) => (sim.sites[i].nest ? flesh : paints);
  const standing = (i) => sim.structures.filter((s) => s.site === i && s.alive);
  const paving = sim.sites.length ? new THREE.Mesh(pavingGeometry(sim.sites, ground), pavingMaterial) : null;
  const meshes = sim.sites.map((site, i) => new THREE.Mesh(standingGeometry(standing(i), paintsAt(i)), site.nest ? grown : built));
  if (paving) paving.name = 'sitePaving';
  for (const m of meshes) m.name = 'siteStructures';
  if (paving) root.add(paving, ...meshes);
  if (paving) paving.receiveShadow = true;
  for (const m of meshes) m.castShadow = m.receiveShadow = true;
  const style = LINKS[sim.terrain.plan.biome] ?? LINKS.rocky, linkGeometry = linksGeometry(sim.sites, sim.terrain, style);
  const linkMaterial = linkGeometry && radialFog(style.glow
    ? new THREE.MeshBasicMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })
    : new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }));
  const links = linkGeometry ? new THREE.Mesh(linkGeometry, linkMaterial) : null;
  if (links) {
    links.name = 'siteLinks';
    root.add(links);
  }
  const stale = new Set(); // sites with a structure down since the last sync
  return {
    remove(id) {
      stale.add(sim.structures[id].site);
    },
    sync(time = 0) {
      lights.uLamp.value = (NEST_LAMP + NEST_BREATH * Math.sin(time * 2)) / LAMP_UNIT;
      for (const i of stale) {
        const mesh = meshes[i];
        mesh.geometry.dispose();
        mesh.geometry = standingGeometry(standing(i), paintsAt(i));
      }
      stale.clear();
    },
    dispose() {
      for (const mesh of [...(paving ? [paving, ...meshes] : []), ...(links ? [links] : [])]) {
        root.remove(mesh);
        mesh.geometry.dispose();
      }
      pavingMaterial.dispose();
      built.dispose();
      grown.dispose();
      linkMaterial?.dispose();
    },
  };
}
