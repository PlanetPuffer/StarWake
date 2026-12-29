// Your capital ship in the hangar's Capital tab (docs/superpowers/specs/2026-12-23-capital-tab-design.md, §8), as a show
// for the dock's preview to play (see preview.js): the game's own model of it lying still, seen from above its left side
// with its nose to the left. What is broken is gone, dark and burning as a battle leaves it (see breach.js), on the side
// seen; what is fixed is worked on for a moment by its crew, and its fire goes out. What is improved is built on it (see
// capitallook.js, hivegrowth.js), its lights out while its part is broken; and what its defences put out stands round it as in a battle,
// the enemy to this side of it (see sim/capitalguard.js),
// with its tug and its drones out.
import * as THREE from 'three';
import { CAPITAL_PLANS } from '../gen/capitalplan.js';
import { RAIDER_FINISH } from '../gen/palettes.js';
import { createCapital } from '../sim/capital.js';
import { OUT_TIME, createGuards } from '../sim/capitalguard.js';
import { bossParts, mountOn } from '../sim/bossparts.js';
import { createMount, pin } from '../sim/boss.js';
import { BAY, ENGINE, works } from '../sim/capitalraid.js';
import { capitalPerks, partOf } from '../sim/capitalstate.js';
import { BURNING, BURN_OUT, CATCH, CREW_AFTER, CREW_IN } from './breach.js';
import { createCapitals } from './capital.js';
import { createCapitalGuards } from './capitalguards.js';
import { outlineOf } from './show.js';
import { FOV, disposeTree, fitPoints, previewLights } from './preview.js';
import { buildShipMesh } from './ships.js';

/** Where the camera looks from: above the ship's left side, a little ahead of it. */
const FROM = new THREE.Vector3(-0.832, 0.444, -0.332).normalize();
/** Its names lie round it (dock.js): it is seen from this much farther off than would fill the view, on a wide one and a narrow one. */
const ROOM = 1.22, ROOM_NARROW = 1.05;
/** Narrower than this (width / height) its names are under it, not round it. */
const NARROW = 1.6;
/** A part fixed is worked on this long before its fire goes out (seconds). */
const FIXING = 2.5;
/** The ship's look, the same each time: its parts' own shapes are drawn from it (see bossParts). */
const LOOK = 7;

/**
 * Each side's ship as it is seen here. `at`: the place on it each part's name points to. `fires`: where each part burns
 * once broken, the first of each before the second (BURNING are drawn at most): by its part's place in the plan's
 * partMounts, or, for what has no working part on the side seen, a place on its hull `[pos, normal]`. `crew`: where its
 * tug flies and its drones stand.
 */
export const VIEWS = Object.freeze({
  meridian: {
    at: { bays: [-81, 0, -184], defences: [0, 116, -155], engines: [-146, 0, 340], decks: [0, 188, 215] },
    fires: { bays: [19, 21], defences: [[[-30, 88, -132], [0, 1, 0]], 9], engines: [[[-147, 0, 340], [-1, 0, 0]]], decks: [[[-62, 137, 230], [0, 1, 0]], [[-46, 111, 40], [0, 1, 0]]] },
    crew: { tug: [-260, -10, 120], drones: [[-52, 118, 70], [-60, 117, 95], [-84, 121, 160]] },
  },
  bastion: {
    at: { bays: [-147, -20, -196], defences: [0, 124, -234], engines: [-192, -20, 345], decks: [0, 212, 240] },
    fires: { bays: [17, 19], defences: [0, 13], engines: [[[-191, -20, 345], [-1, 0, 0]]], decks: [[[-41, 150, 262], [-1, 0, 0]], [[-60, 90, 130], [0, 1, 0]]] },
    crew: { tug: [-320, 20, 200], drones: [[-160, 28, 104], [-160, 28, 164], [-178, 28, 186]] },
  },
  hiveark: {
    at: { sacs: [-180, -64, -70], bladders: [-168, -66, 345], gut: [-62, 10, -312] },
    fires: { sacs: [15, 17], bladders: [[[-168, -61, 345], [-1, 0, 0]], [[-41, 109, 340], [-1, 0, 0]]], gut: [[[-58, 19, -112], [-0.8, 0.4, -0.4]], [[-107, 61, 30], [-0.87, 0.5, 0]]] },
    crew: {},
  },
});

/** Which of the tab's parts a working part `p` of the ship of `design` belongs to; of the Hive-ark's, its sacs and its bladders alone. */
const kindOf = (design, p) => (design === 'hiveark' ? { [BAY]: 'sacs', [ENGINE]: 'bladders' }[p.role] ?? null : partOf(p));

/** The parts of a ship in the tab's design by what they are: `kind` of the tab's, burning where it breaks or not. */
const partFrom = (kind, role, plan, burns) => ({ kind, role, plan, burns, alive: true, mending: false, radius: plan?.radius ?? 0, flight: { position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), velocity: new THREE.Vector3() } });

/** The ship of `design`, whole, with its working parts pinned on it and the places its hull burns at (`role` null). */
function shipOf(design) {
  const plan = CAPITAL_PLANS[design], { fires } = VIEWS[design];
  const cap = createCapital(0, plan, new THREE.Vector3(), new THREE.Quaternion());
  cap.arrival = 0;
  const burning = new Set(Object.values(fires).flat().filter((f) => typeof f === 'number'));
  cap.parts = [];
  bossParts(plan, LOOK).forEach((p, i) => {
    const part = partFrom(kindOf(design, p), p.role, p.plan, burning.has(i));
    part.mount = createMount(cap, mountOn(p.mount, cap.parts));
    pin(part);
    cap.parts.push(part);
  });
  for (const [kind, places] of Object.entries(fires)) {
    for (const place of places) {
      if (typeof place === 'number') continue;
      const part = partFrom(kind, null, null, true), [pos, normal] = place;
      part.mount = createMount(cap, { kind: null, pos, normal });
      cap.parts.push(part);
    }
  }
  return cap;
}

/** An enemy to the side it is seen from: its plates stand toward it. */
const FOE = Object.freeze({ alive: true, volley: null, flight: { position: new THREE.Vector3(-1000, 0, 0) } });
/** Which way its tug and its drones face here (they are built facing -Z): the tug out from its bay, the drones along the hull. */
const OUTWARD = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2), ALONG = new THREE.Quaternion();
/** They are drawn this many times their size here: at their own they are a speck. */
const LARGER = Object.freeze({ tug: 2.4, drone: 3 });
/** What `cap` with `broken` parts, improved to `levels`, has out round it, in `sim`, once there; its small craft (see sim/capitalcrew.js) at VIEWS' `crew`. */
function putOut(cap, sim, broken, levels) {
  cap.guards.length = 0;
  const { guards, crew } = capitalPerks({ broken, levels }), { tug, drones } = VIEWS[cap.design].crew;
  createGuards(cap, guards, FOE, { sim, emit() {}, newId: () => 0, cover() {} }).step(OUT_TIME);
  const craft = (kind, facing) => (at) => ({ kind, alive: true, working: true, flight: { position: new THREE.Vector3(...at), quaternion: facing } });
  cap.crew = [...(crew.tug ? [tug] : []).map(craft('tug', OUTWARD)), ...(crew.drones ? drones : []).map(craft('drone', ALONG))];
}

/** The parts of `cap` that burn with `broken` parts, at most BURNING: a fire to each broken part before any has two. */
export function burningOf(cap, broken) {
  const each = broken.map((kind) => cap.parts.filter((p) => p.burns && p.kind === kind)), out = [];
  for (let n = 0; out.length < BURNING && each.some((list) => list.length > n); n++) out.push(...each.map((list) => list[n]).filter(Boolean));
  return out.slice(0, BURNING);
}

/**
 * The ship of `design` with its `broken` parts, improved to `levels`, on screen: a show (`{ scene, camera, model, frame(dt, width, height),
 * dispose() }`, see preview.js), `model` what its places are measured on; and `mend(broken)`, those left broken now:
 * what was fixed is worked on and goes out. A part newly broken needs a new view: `mend` is false.
 * `compile(scene, camera)` readies its shaders.
 */
export function createCapitalView({ design, broken, levels = {}, compile = () => {} }) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, 1, 10000), model = new THREE.Group();
  scene.add(...previewLights(), model);
  const cap = shipOf(design), outline = outlineOf(cap.hull);
  cap.improved = { levels, dark: broken };
  // What the ship's own drawing reads of a sector: this one ship, nobody by it, and the time.
  const sim = { time: 0, capitals: [cap], enemies: [], wing: [], finisher: null, ship: { side: cap.side }, player: { alive: false, side: cap.side, flight: { position: new THREE.Vector3(1e6, 0, 0) } } };
  putOut(cap, sim, [], levels);
  for (const g of cap.guards) outline.push(...outlineOf(g.hull).map((p) => p.applyQuaternion(g.flight.quaternion).add(g.flight.position))); // room for them, broken or not: the ship keeps its size
  putOut(cap, sim, broken, levels);
  const guards = createCapitalGuards(model, LARGER), capitals = createCapitals(sim, model, null), palette = { ...cap.plan.partColors, ...(cap.plan.living ? { finish: 'flesh', glare: 0.4 } : RAIDER_FINISH) };
  const meshes = cap.parts.filter((p) => p.plan).map((part) => {
    const mesh = buildShipMesh(part.plan, palette);
    mesh.position.copy(part.flight.position);
    mesh.quaternion.copy(part.flight.quaternion);
    model.add(mesh);
    return { part, mesh };
  });
  let down = [...broken], fixedAt = null; // when the last fix was made, while its crew is at it
  const centre = new THREE.Vector3(), still = new THREE.Quaternion();

  const draw = () => {
    capitals.sync(1, 'high', sim.time);
    guards.sync(sim.capitals);
    for (const { part, mesh } of meshes) mesh.visible = part.alive;
  };

  // It opens burning: what broke out of sight first and burnt out long since, then the fires seen, each caught and its crew out.
  const seen = new Set(burningOf(cap, down));
  for (const part of cap.parts) if (down.includes(part.kind) && !seen.has(part)) part.alive = false;
  draw();
  for (const part of seen) part.alive = false;
  for (const wait of [BURN_OUT, CATCH + CREW_AFTER + CREW_IN]) {
    sim.time += wait;
    draw();
  }
  compile(scene, camera);

  return {
    scene, camera, model,
    mend(left) {
      if (left.some((id) => !down.includes(id))) return false;
      const fixed = down.filter((id) => !left.includes(id));
      down = [...left];
      if (fixed.length === 0) return true;
      for (const part of cap.parts) if (fixed.includes(part.kind)) Object.assign(part, { alive: true, mending: part.burns });
      fixedAt = sim.time;
      return true;
    },
    frame(dt, width, height) {
      sim.time += dt;
      if (fixedAt !== null && sim.time - fixedAt >= FIXING) {
        for (const part of cap.parts) part.mending = false;
        capitals.setDark(cap.id, down);
        putOut(cap, sim, down, levels);
        fixedAt = null;
      }
      draw();
      const aspect = width / height;
      const d = fitPoints(outline, still, FROM, aspect, centre.set(0, 0, 0)) * (aspect < NARROW ? ROOM_NARROW : ROOM);
      camera.aspect = aspect;
      camera.position.copy(centre).addScaledVector(FROM, d);
      camera.lookAt(centre);
      camera.near = d / 10;
      camera.far = d * 4;
      camera.updateProjectionMatrix();
    },
    dispose() {
      capitals.dispose();
      guards.dispose();
      for (const { mesh } of meshes) disposeTree(mesh);
    },
  };
}
