// A planet's airfield drawn (sim/airfield.js), over what its ship's mesh is (shipkit/airfield.js): its lamps, its doors and its radar told
// how they stand, the ships waiting on its apron, the trodden ground it stands on, and the dust of one that runs down its strip.
// Destroyed, it is a second model, built from the start and hidden till then: its pieces go one at each of its bursts, its tower comes
// down, and what is left burns.
import * as THREE from 'three';
import { createRng } from '../core/rng.js';
import { APRON, DECK, GUNS, OVER_DECK, RUNWAY, SHED, SHEDS, STANDS, TANKS, spotAt } from '../gen/airfieldplan.js';
import { TAKEN_BY } from '../gen/shipkit/airfield.js';
import { planAirfieldFor } from '../gen/shipplan.js';
import { planSideShip } from '../gen/sidekits.js';
import { pickSidePalette } from '../gen/sidepaints.js';
import { ROGUE_RINGS } from '../sim/sides.js';
import { shadesOf } from './grazerwake.js';
import { onPad, pavingMaterial } from './paving.js';
import { buildPlayerShip } from './playership.js';
import { createWreckFire } from './wreckfire.js';

const TROD = { half: 43, long: 104, lift: 0.35, sides: 64, square: 3.4, paint: 0x5a4f40, blend: 0.45 }; // the ground worn round it: a squared round
const FALLS = [2.2, 4.4];  // s after it is destroyed that its tower begins to topple, and lies
const WAKE = { every: 0.05, lift: 9, size: 5, thick: 0.5, up: 34 }; // the dust thrown up by one on the ramp and just off it
const EMBER = 26;          // tongues and trails of it at once, at the most
const WIND = new THREE.Vector3(0.55, 0.8, 0.22).normalize();
const _at = new THREE.Vector3(), _tint = new THREE.Color();

/** The ground worn round `site`, laid on its pads. */
function trodden(site, terrain) {
  const { at } = site, colour = new THREE.Color(TROD.paint).lerp(new THREE.Color(terrain.plan.ground[0]), TROD.blend), g = new THREE.CircleGeometry(1, TROD.sides).rotateX(-Math.PI / 2), p = g.attributes.position;
  onPad(g, 0, 0, 1, true);
  const { pad } = g.attributes, colours = new Float32Array(p.count * 3), sq = (v) => Math.sign(v) * Math.abs(v) ** (2 / TROD.square);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), q = spotAt(at, sq(x) * TROD.half, TROD.lift, 6 + sq(z) * TROD.long, _at);
    p.setXYZ(i, q.x, q.y, q.z);
    pad.setXYZ(i, x * TROD.half, z * TROD.half, TROD.half);
    colour.toArray(colours, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  g.computeBoundingSphere();
  return new THREE.Mesh(g, pavingMaterial(terrain.plan.biome));
}

/** What burns once it is down: each of its fires, the burst that lights it, where in its frame, how high its flames stand and how far its smoke goes. */
const FIRES = [
  ...SHEDS.map((z, i) => [TAKEN_BY.sheds[i], [SHED.back + 12, DECK + 1, z + 3 * (i - 1)], [13, 9, 11][i], [90, 0, 75][i]]),
  ...SHEDS.map((z, i) => [TAKEN_BY.sheds[i], [SHED.back + 18, DECK + 1, z - 5], [7, 10, 6][i], 0]),
  ...TANKS.map(([x, z], i) => [TAKEN_BY.tanks[i], [x, DECK + 1, z], [12, 15][i], [0, 120][i]]),
];

/** The airfield of `sim` under `root`, lit by the star at `sun`: `sync(dt, time, quality)` each frame, after the actors'; `meshOf(ship)`, `shade`: the actors' and the planet's. */
export function createAirfieldView(sim, root, sun, effects, { meshOf, shade = null } = {}) {
  const field = sim.airfield, { e, site } = field, { at } = site, side = sim.raiders, ground = { dust: null }, group = new THREE.Group();
  group.name = 'airfield';
  const floor = trodden(site, sim.terrain), falls = buildPlayerShip(planAirfieldFor(side, true), e.palette, { far: true });
  floor.name = 'airfieldGround';
  floor.renderOrder = -5; // with the sites' paving (sites.js)
  shade?.wear(floor.material);
  falls.position.copy(e.flight.position);
  falls.quaternion.copy(e.flight.quaternion);
  falls.userData.setField({ fewer: GUNS.length - field.guns.length, burst: 0, falls: 0 });
  falls.visible = false;
  const waiting = field.looks.map((look, i) => {
    const r = createRng(look), plan = planSideShip(r, 'strafer', side, { bounty: ROGUE_RINGS.plain }), mesh = buildPlayerShip(plan, pickSidePalette(r, side, 'strafer'), { far: true, builder: side });
    spotAt(at, APRON, DECK + OVER_DECK, STANDS[i], mesh.position);
    mesh.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), at.yaw - Math.PI / 2);
    return mesh;
  });
  group.add(floor, falls, ...waiting);
  root.add(group);
  const fire = createWreckFire(group, EMBER, sun), stand = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), scale: new THREE.Vector3(1, 1, 1) };
  const burning = FIRES.map(([lit, p, high, smoke], i) => {
    const place = spotAt(at, ...p), one = { lit, mesh: stand, wind: WIND, age: -1, tongues: [], trails: [] };
    for (let k = 0; k < 2; k++) one.tongues.push({ at: place.clone().add(new THREE.Vector3(3 * Math.sin(i + 2.4 * k), 0, 3 * Math.cos(i + 2.4 * k))), out: new THREE.Vector3(0.15 * (k ? -1 : 1), 1, 0.1).normalize(), long: high * (k ? 0.7 : 1), seed: i * 1.7 + k });
    if (smoke) one.trails.push({ at: place.clone(), long: smoke, seed: i * 2.3 });
    return one;
  });
  const foot = spotAt(at, RUNWAY.x, 0, RUNWAY.foot);
  const told = { full: field.full, fewer: GUNS.length - field.guns.length, left: 0, door0: 0, door1: 0, door2: 0, clock: 0, burst: 0, falls: 0 }, alight = [], meshes = [falls, ...waiting];
  let puff = 0;

  /** Dust off the ground from those on its ramp and just off it. */
  function dust(dt) {
    if ((puff -= dt) > 0) return;
    puff = WAKE.every;
    for (const s of sim.enemies) {
      if (!s.alive || s.onStrip?.host !== e) continue;
      const { position: p, velocity: v } = s.flight, speed = Math.hypot(v.x, v.z), low = sim.terrain.surfaceAt(p.x, p.z);
      if (speed < 45 || p.y - low > WAKE.up || _at.copy(p).sub(foot).dot(v) < 0) continue; // (none off the deck itself)
      const [light, dark] = shadesOf(sim.terrain, ground, p.x, p.z);
      for (const k of [-1, 1]) {
        _at.set(p.x - (v.z / speed) * k * 5, low + 0.5, p.z + (v.x / speed) * k * 5);
        effects.plume(_at, v.x * 0.25, v.z * 0.25, WAKE.lift, WAKE.size, _tint.copy(light).lerp(dark, Math.random()), WAKE.thick);
      }
    }
  }

  return {
    sync(dt, time, quality) {
      for (let i = 0; i < waiting.length; i++) {
        waiting[i].visible = e.alive && i < field.standing;
        if (waiting[i].visible) waiting[i].userData.setEngines(0);
      }
      dust(dt);
      if (e.alive) {
        told.left = field.left;
        [told.door0, told.door1, told.door2] = field.doors;
        told.clock = time % 6000;
        meshOf(e)?.userData.setField(told);
        return;
      }
      const { burst, down } = field;
      falls.visible = true;
      told.burst = burst;
      told.falls = Math.min(1, Math.max(0, (down - FALLS[0]) / (FALLS[1] - FALLS[0])));
      falls.userData.setField(told);
      falls.userData.fly(dt, null);
      falls.userData.setEngines(0);
      for (const one of burning) if (one.age >= 0) one.age += dt; else if (burst >= one.lit) {
        one.age = 0;
        alight.push(one);
      }
      fire.sync(alight, time, quality);
    },
    /** Once the camera is placed: each version by how large it is seen, `foes` how an enemy is drawn by night (view.js). */
    draw(camera, heightPx, foes = null) {
      for (const mesh of meshes) {
        mesh.userData.lod(camera, heightPx);
        if (foes) mesh.userData.setNight(foes);
      }
    },
    dispose() {
      fire.dispose();
      for (const mesh of meshes) mesh.userData.dispose();
      floor.geometry.dispose();
      floor.material.dispose();
      root.remove(group);
    },
  };
}
