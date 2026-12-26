// Two capital ships fighting, drawn (see sim/capitalfight.js and sim/capitalbreak.js): a broadside's lanes (see lanes.js),
// then a flash at the muzzles of each main battery that fires (see batteries.js), rolling bow to stern, and a glowing
// shell leaving its barrels and flying down its lane to where it lands in a blast, all in one instanced draw, flash,
// smoke and shells drawn larger from far off so a broadside reads; an exposed core
// as a pulsing glow at the ship's middle; the break-up's blasts down its length; then its sections, each drawn from its
// own solids (see capital.js buildSectionMesh), scorched and burning (rents glowing in its plate, fires at its edges,
// now and then something in it going up), riding the sim's and shrinking away over their last HULK_FADE; and the escape
// pods off one crippled or falling (see pods.js), which outlive it.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HULK_FADE } from '../sim/wreck.js';
import { lanePoint, shellAt } from '../sim/broadside.js';
import { coreOf } from '../sim/capitalfight.js';
import { inOneGo } from '../core/steps.js';
import { piecesOf } from '../sim/capitalbreak.js';
import { capitalSwatches, sectionMeshSteps } from './capital.js';
import { fromTear as bastionTear } from '../gen/bastionplan.js';
import { fromTear as meridianTear } from '../gen/talonplan.js';
import { burntMaterial } from './burnt.js';
import { createWreckFire } from './wreckfire.js';
import { scatter } from './capitallife.js';
import { MAX_LANES, createLanes } from './lanes.js';
import { createPods } from './pods.js';

const SHELL_LENGTH = 16;        // a shell's head is drawn this long…
const SHELL_WIDTH = 2.4;        // …and this thick, glowing, a tail tapering TAIL lengths behind it
const TAIL = 3;
const SHELL_HEAD = [1, 0.62, 0.26], SHELL_ROOT = [0.85, 0.27, 0.05], SHELL_TIP = [0.3, 0.04, 0.01]; // hot, then deep orange: it reads on a bright sky too
const SHELL_BOOST = 2.6;
/** From a kilometre off a broadside is drawn larger, so it reads: growing from FAR_FROM to FAR_AT off the eye. */
const FAR_FROM = 200, FAR_AT = 1100;
const SHELL_FAR = 4;            // a shell this much thicker far off (its length grown a third as fast)
const FLASH_FAR = 2.2;          // …its muzzle flash this much bigger…
const SMOKE_FAR = 2.4;          // …and the smoke, a billow lingering off the muzzles
const BILLOW_LIFE = 2.6;
const MUZZLE_SIZE = 9;          // the flash at a battery's muzzles as it fires (effects.pop)…
const MUZZLE_SMOKE = 6;         // …and the smoke it leaves there
const MUZZLE_GLOW = 24;         // …and a warm glow this wide, a moment longer, with a tongue of it ahead
const GLOW_LIFE = 0.22;
const MUZZLE_FIRE = new THREE.Color(1.8, 0.95, 0.35);
const IMPACT_SIZE = 5;          // a shell's blast on a hull (effects.explosion)
const GREAT = 2.2;              // a cruiser's great shot, its smoke and its blast, this much bigger than a broadside's (see cruiser.js)…
const GREAT_FLASH = 1.3;        // …and its flash
const JOIN = 0.15;              // a shell leaves the muzzle as drawn and is on its lane this share of the way along it…
const STRAY = 25;               // …if the muzzle is no further than this from the lane: one still swinging on fires from the lane's own end
export const CORE_GLOW = 100;   // an exposed core's glow, round its core and past the hull it sits in, unless its plan names a taller one (`coreGlow`)…
const ROUND_GLOW = Object.freeze([CORE_GLOW, CORE_GLOW, CORE_GLOW]);
const CORE_PULSE = 5;           // …pulsing this fast (rad/s)
const CORE_COLOR = 0xff7a30;
const BLAST_SCALE = 0.45;       // a break-up blast's size (the sim's, in units) to the effects' scale
const SMOULDER = 2;             // puffs a second off each section
const SMOKE_SIZE = 9;
/** Each section's fires: places on its solids, flames a second, seconds between something going up, and how big. */
const FIRE_SPOTS = 24, FLAMES = 9, FLARE_EVERY = 1.6, FLARE_SIZE = [1.2, 2.6];
const FIRE = new THREE.Color(2.2, 0.75, 0.16);
/** A Bastion's piece burns where it tore: its fires' places are the nearest to there of this many times as many, and tongues of flame stand on some of them, the furnace's more and taller. */
const SOUGHT = 8, TONGUES = 5, FURNACE_TONGUES = 11, TONGUE = [45, 90], TRAIL = 260;
const WIND = new THREE.Vector3(0.2, 0.5, 0.8).normalize(); // the way its smoke streams, as a broken cruiser's
const RENT = 14; // its plate's glowing rents, one to a few cells this wide

const _z = new THREE.Vector3(0, 0, 1);
const _dir = new THREE.Vector3();
const _p = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _way = new THREE.Vector3();

/** How much larger than it is something `dist` off the eye is drawn, `most` at the far end. */
const farGrow = (dist, most) => 1 + (most - 1) * THREE.MathUtils.smoothstep(dist, FAR_FROM, FAR_AT);

/** A shell along +z: its head from -0.5 to 0.5, its tail tapering back from it, painted by vertex. */
function shellGeometry() {
  const paint = (g, from) => {
    const at = g.attributes.position, color = new Float32Array(3 * at.count);
    for (let v = 0; v < at.count; v++) color.set(from(at.getZ(v)), 3 * v);
    g.setAttribute('color', new THREE.BufferAttribute(color, 3));
    return g;
  };
  const head = paint(new THREE.CylinderGeometry(0.5, 0.5, 1, 6).rotateX(Math.PI / 2), () => SHELL_HEAD);
  const tail = paint(new THREE.ConeGeometry(0.5, TAIL, 6, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -0.5 - TAIL / 2), (z) => (z > -1 ? SHELL_ROOT : SHELL_TIP));
  return mergeGeometries([head, tail]);
}

const _corner = new THREE.Vector3();
/** Places on the faces of `solids` (in their section's frame) its fires burn at, the same every time. */
export function fireSpots(solids, count = FIRE_SPOTS) {
  return Array.from({ length: count }, (_, i) => {
    const s = solids[Math.floor(scatter(i + 3) * solids.length)], r = (k) => scatter(i * 7 + k) * 2 - 1;
    const p = new THREE.Vector3();
    if (s.type === 'ring') {
      const a = scatter(i * 7 + 1) * Math.PI * 2;
      p.set(Math.cos(a) * s.outer, Math.sin(a) * s.outer, r(2) * s.half);
    } else if (s.type === 'cylinder') {
      const a = scatter(i * 7 + 1) * Math.PI * 2;
      p.set(Math.cos(a) * s.radius, Math.sin(a) * s.radius, r(3) * s.half);
    }
    else if (s.type === 'hull') { // on one of its faces, somewhere between that face's corners
      const faces = s.planes.map(([x, y, z, d]) => s.corners.filter((c) => Math.abs(c[0] * x + c[1] * y + c[2] * z - d) < 1e-3)).filter((f) => f.length > 2);
      const on = faces[Math.floor(scatter(i * 7 + 1) * faces.length)], share = on.map((_, k) => scatter(i * 7 + 2 + k) + 0.1), all = share.reduce((sum, x) => sum + x, 0);
      on.forEach((c, k) => p.addScaledVector(_corner.fromArray(c), share[k] / all));
    } else {
      const face = i % 3;
      p.set(r(1) * s.half[0], r(2) * s.half[1], r(3) * s.half[2]);
      p.setComponent(face, (scatter(i * 7 + 4) < 0.5 ? -1 : 1) * s.half[face]);
    }
    if (s.turn) p.applyQuaternion(s.turn);
    return p.add(new THREE.Vector3(...s.center));
  });
}

/** A beaten ship's batteries have sagged and lie still by this long (seconds) after its finisher opens, from as high as they go (see batteries.js RAISE): what is made ahead of it takes them so. */
const GUNS_STILL = 6.5;
/** The steps of a section made ahead that do not wait for them: where it burns, and its hull. */
const HULL_STEPS = 2;

/** How far a point of a navy's piece is from where it tore, by design; a living ship's burns all over. */
const TEARS = { meridian: meridianTear, bastion: bastionTear };
/** Where the section of `solids`, its middle `mid` on the ship, burns: a navy's piece at its torn ends, a living ship's all over. */
function burns(solids, [x, y, z]) {
  const { design, piece } = solids[0];
  const fromTear = TEARS[design];
  if (!fromTear) return fireSpots(solids);
  const far = new Map(fireSpots(solids, SOUGHT * FIRE_SPOTS).map((p) => [p, fromTear(piece, [p.x + x, p.y + y, p.z + z])]));
  return [...far.keys()].sort((a, b) => far.get(a) - far.get(b)).slice(0, FIRE_SPOTS);
}

/** The tongues of flame and the smoke of a navy's piece burning at `spots` (see wreckfire.js), from `mesh`; null on any other section. */
function blaze(solids, spots, mesh) {
  if (!TEARS[solids[0].design]) return null;
  const n = solids[0].piece === 'furnace' ? FURNACE_TONGUES : TONGUES, long = (i) => TONGUE[0] + (TONGUE[1] - TONGUE[0]) * scatter(i * 5 + 2);
  const tongues = Array.from({ length: n }, (_, i) => ({ at: spots[(i * 2) % spots.length], out: spots[(i * 2) % spots.length].clone().normalize(), long: long(i) * (n > TONGUES ? 1.4 : 1), seed: scatter(i + 11) }));
  return { mesh, wind: WIND, age: 0, tongues, trails: [{ at: tongues[0].at, long: TRAIL, seed: scatter(n) }] };
}

/**
 * The fight under `root`, its flashes and blasts through `effects`. `handle(ev)` for the sim's events; `sync(dt,
 * quality, eye, alpha)` each frame; `shellsInFlight`, `lanesLit`, `podsOut` and `coresGlowing` count what is drawn,
 * `sectionsAhead` the pieces of one breaking up made so far; `dispose()`.
 */
export function createCapitalFight(sim, root, effects, capitals = null) {
  const shellMaterial = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  shellMaterial.color.multiplyScalar(SHELL_BOOST);
  const shells = new THREE.InstancedMesh(shellGeometry(), shellMaterial, MAX_LANES);
  const eyeAt = new THREE.Vector3(); // the camera, as last synced
  let seen = false;
  shells.name = 'shells';
  shells.count = 0;
  shells.frustumCulled = false;
  root.add(shells);
  const coreMaterial = new THREE.MeshBasicMaterial({ color: CORE_COLOR, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const coreGeometry = new THREE.SphereGeometry(1, 16, 12);
  const sectionMaterial = burntMaterial(RENT);
  // Shown to the view's compile from the start (hidden), so the first capital's hull, core or section compiles nothing mid-fight.
  const swatch = new THREE.Group();
  swatch.visible = false;
  const swatchSection = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), sectionMaterial);
  swatchSection.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(swatchSection.geometry.attributes.position.count * 3).fill(1), 3));
  swatch.add(swatchSection, new THREE.Mesh(coreGeometry, coreMaterial));
  const hulls = capitalSwatches();
  const pods = createPods(sim, root);
  const lanes = createLanes(sim, root);
  const blazes = createWreckFire(root, 2 * (4 * TONGUES + FURNACE_TONGUES + 5), new THREE.Vector3().fromArray(sim.plan?.star?.pos ?? [0, 1, 0])), alight = [];
  root.add(swatch, hulls.object);

  // Shells in flight, pooled: the sim's `shell` of `volley`, and how far `off` its lane it left from.
  const pool = Array.from({ length: MAX_LANES }, () => ({ shell: null, volley: null, off: new THREE.Vector3() }));
  const cores = new Map(); // a capital's id → its glow
  const sections = new Map(); // a section's id → { mesh, section (the sim's), carry }
  // The id of one coming apart → `{ jobs (by piece: its section being made, see sectionAhead), whole (whether what is left of it is among them), wait }`:
  // made a step a frame, so that no break holds a frame up: its shells from the moment its finisher opens, what is left of it as it breaks up.
  const ahead = new Map();
  let quality = 'high', time = 0;

  function dropSection(id) {
    const d = sections.get(id);
    if (!d) return;
    root.remove(d.mesh);
    d.mesh.geometry.dispose();
    sections.delete(id);
  }
  /**
   * The section `cap` will break into as `solids` about `mid`, made into `job` in steps (see core/steps.js): where it burns, its hull, then
   * (from its step HULL_STEPS on) its guns as they lie by then, and its `mesh`.
   */
  function* sectionAhead(cap, { solids, mid }, job) {
    job.spots = burns(solids, mid);
    yield;
    const mesh = yield* sectionMeshSteps(solids, cap.colors, sectionMaterial, quality, capitals?.layOf(cap.id), mid);
    mesh.userData.spots = job.spots;
    job.mesh = mesh;
  }
  /** Take up in `jobs` the pieces of `cap` it has not, of those that `wanted(piece)`. */
  function begin(cap, jobs, wanted) {
    for (const section of piecesOf(cap)) {
      const { piece } = section.solids[0];
      if (jobs.has(piece) || !wanted(piece)) continue;
      const job = { steps: null, done: 0, spots: null, mesh: null };
      job.steps = sectionAhead(cap, section, job);
      jobs.set(piece, job);
    }
  }
  /** One more step of what `cap` will break into, if it is about to: a shell's hull at once, its guns once they lie still. */
  function makeAhead(cap, dt) {
    const { shells } = cap.plan, open = shells !== undefined && sim.finisher?.cap === cap;
    if (!cap.breakup && !open) return;
    let a = ahead.get(cap.id);
    if (!a) {
      ahead.set(cap.id, a = { jobs: new Map(), whole: false, wait: GUNS_STILL });
      if (open) begin(cap, a.jobs, (piece) => shells.some((x) => x.piece === piece));
    }
    if (cap.breakup && !a.whole) {
      begin(cap, a.jobs, () => true);
      a.whole = true;
    }
    a.wait -= dt;
    for (const job of a.jobs.values()) {
      if (job.mesh || (job.done >= HULL_STEPS && a.wait > 0 && !cap.breakup)) continue;
      job.steps.next();
      job.done++;
      return;
    }
  }
  /** The mesh of `job`, what was not made in time of it made now. */
  function finished(job) {
    if (!job.mesh) inOneGo(job.steps);
    return job.mesh;
  }
  /** What was made ahead of ship `id` and never came away, let go. */
  function dropAhead(id) {
    for (const { mesh } of ahead.get(id)?.jobs.values() ?? []) mesh?.geometry.dispose();
    ahead.delete(id);
  }
  function dropCore(id) {
    const glow = cores.get(id);
    if (!glow) return;
    root.remove(glow);
    cores.delete(id);
  }

  /** `shell` of capital `id`'s `volley` is away: from its battery's muzzles, which run back (or from its lane's end, with none). */
  function launch({ id, shell, volley }) {
    const s = pool.find((p) => !p.shell);
    if (!s) return;
    s.shell = shell;
    s.volley = volley;
    s.off.set(0, 0, 0);
    const far = seen ? shell.from.distanceTo(eyeAt) : 0, flash = farGrow(far, FLASH_FAR) * (volley.great ? GREAT_FLASH : 1), smoke = farGrow(far, SMOKE_FAR) * (volley.great ? GREAT : 1);
    const battery = shell.gun < 0 ? null : capitals?.batteriesOf(id);
    if (battery) {
      const { guns, mesh } = battery;
      guns.muzzle(shell.gun, _p).applyQuaternion(mesh.quaternion).add(mesh.position).sub(shell.from);
      if (_p.length() < STRAY) {
        s.off.copy(_p);
        guns.fire(shell.gun);
      }
    }
    const at = _s.copy(shell.from).add(s.off);
    effects.pop(at, MUZZLE_SIZE * flash);
    if (shell.gun < 0 && !volley.great) return;
    _way.copy(shell.mid).sub(shell.from).normalize();
    effects.flame(at, MUZZLE_FIRE, MUZZLE_GLOW * flash, GLOW_LIFE * flash);
    effects.flame(_p.copy(at).addScaledVector(_way, 9), MUZZLE_FIRE, MUZZLE_GLOW / 2 * flash, GLOW_LIFE * flash);
    if (effects.room()) {
      effects.smoke(_p.copy(at).addScaledVector(_way, 3), MUZZLE_SMOKE * smoke);
      if (smoke > 1) effects.damageSmoke(_p.copy(at).addScaledVector(_way, 10), MUZZLE_SMOKE * smoke, BILLOW_LIFE, 'dark');
    }
  }

  return {
    get shellsInFlight() { return shells.count; },
    get lanesLit() { return lanes.shown; },
    get podsOut() { return pods.out; },
    get coresGlowing() { return cores.size; },
    get sectionsAhead() { return [...ahead.values()].reduce((n, { jobs }) => n + [...jobs.values()].filter((j) => j.mesh).length, 0); },
    handle(ev) {
      switch (ev.type) {
        case 'shellAway': launch(ev); break;
        case 'broadsideHit': effects.explosion(ev.pos, IMPACT_SIZE * (ev.great ? GREAT : 1)); break;
        case 'coreExposed': {
          const glow = new THREE.Mesh(coreGeometry, coreMaterial);
          glow.name = 'core';
          glow.position.copy(ev.pos);
          cores.set(ev.id, glow);
          root.add(glow);
          effects.explosion(ev.pos, 8);
          break;
        }
        case 'capitalDown': effects.explosion(ev.pos, 14); break;
        case 'capitalBlast': effects.explosion(ev.pos, ev.size * BLAST_SCALE); break;
        case 'capitalBreak': case 'shellTorn': {
          if (ev.type === 'capitalBreak') dropCore(ev.id);
          const jobs = ahead.get(ev.id)?.jobs;
          for (const s of ev.sections) {
            const section = sim.capitalWrecks.find((w) => w.id === s.id);
            if (!section) continue;
            const { piece } = s.solids[0], job = jobs?.get(piece), mesh = job ? finished(job) : inOneGo(sectionMeshSteps(s.solids, s.colors, sectionMaterial, quality, capitals?.layOf(ev.id), s.mid));
            jobs?.delete(piece);
            mesh.userData.id = s.id;
            mesh.position.copy(s.position);
            mesh.quaternion.copy(s.quaternion);
            root.add(mesh);
            const spots = mesh.userData.spots ?? burns(s.solids, s.mid);
            sections.set(s.id, { mesh, section, carry: 0, spots, blaze: blaze(s.solids, spots, mesh), flames: 0, flare: FLARE_EVERY * scatter(s.id), flared: 0 });
          }
          if (ev.type === 'capitalBreak') dropAhead(ev.id);
          break;
        }
        case 'sectionGone': dropSection(ev.id); break;
        case 'capitalJumpOut': dropAhead(ev.id); break;
        default: break;
      }
    },
    sync(dt, q, eye = null, alpha = 1) {
      quality = q;
      seen = eye !== null;
      if (seen) eyeAt.copy(eye);
      time += dt;
      lanes.sync(time, alpha);
      let n = 0;
      for (const s of pool) {
        const { shell, volley } = s;
        if (!shell) continue;
        if (shell.state === 'done') {
          s.shell = s.volley = null; // a capital gone is not held on to
          continue;
        }
        const k = shellAt(volley, shell, (1 - alpha) * volley.step);
        lanePoint(shell, k, _p).addScaledVector(s.off, Math.max(0, 1 - k / JOIN));
        _way.copy(shell.mid).sub(shell.from).multiplyScalar(1 - k).addScaledVector(_dir.copy(shell.to).sub(shell.mid), k).normalize();
        _q.setFromUnitVectors(_z, _way);
        // Larger from far off; its tail never reaching back past its muzzle.
        const grow = (seen ? farGrow(_p.distanceTo(eyeAt), SHELL_FAR) : 1) * (volley.great ? GREAT : 1);
        const long = Math.min(SHELL_LENGTH * (1 + (grow - 1) / 3), _p.distanceTo(shell.from) / (TAIL + 0.5) + 1);
        shells.setMatrixAt(n++, _m.compose(_p, _q, _s.set(SHELL_WIDTH * grow, SHELL_WIDTH * grow, long)));
      }
      shells.count = n;
      shells.instanceMatrix.needsUpdate = true;
      for (const [id, glow] of cores) {
        const cap = sim.capitals.find((c) => c.id === id);
        if (!cap) continue;
        coreOf(cap, glow.position);
        glow.quaternion.copy(cap.flight.quaternion);
        glow.scale.fromArray(cap.plan.coreGlow ?? ROUND_GLOW).multiplyScalar(1 + 0.25 * Math.sin(time * CORE_PULSE));
      }
      pods.step(quality);
      for (const cap of sim.capitals) makeAhead(cap, dt);
      sectionMaterial.userData.time.value = time;
      alight.length = 0;
      for (const d of sections.values()) {
        const { mesh, section, spots } = d;
        mesh.position.copy(section.flight.position);
        mesh.quaternion.copy(section.flight.quaternion);
        const size = Math.min(1, section.life / HULK_FADE);
        mesh.scale.setScalar(size);
        if (d.blaze) {
          d.blaze.age += dt;
          alight.push(d.blaze);
        }
        if (!effects.room()) continue;
        d.carry += SMOULDER * dt;
        for (; d.carry >= 1; d.carry--) effects.smoke(mesh.position, SMOKE_SIZE);
        d.flames += FLAMES * dt;
        for (; d.flames >= 1; d.flames--) {
          const k = Math.floor(Math.random() * spots.length);
          _p.copy(spots[k]).multiplyScalar(size).applyQuaternion(mesh.quaternion).add(mesh.position);
          effects.flame(_p, FIRE, (2 + 4 * scatter(k)) * size, 0.5);
        }
        d.flare -= dt;
        if (d.flare <= 0 && size === 1) {
          d.flare = FLARE_EVERY * (0.5 + Math.random());
          const at = spots[d.flared++ % spots.length];
          effects.explosion(_p.copy(at).applyQuaternion(mesh.quaternion).add(mesh.position), FLARE_SIZE[0] + Math.random() * (FLARE_SIZE[1] - FLARE_SIZE[0]));
        }
      }
      blazes.sync(alight, time, quality);
    },
    dispose() {
      for (const id of [...sections.keys()]) dropSection(id);
      for (const id of [...ahead.keys()]) dropAhead(id);
      for (const id of [...cores.keys()]) dropCore(id);
      root.remove(shells, swatch, hulls.object);
      hulls.dispose();
      pods.dispose();
      blazes.dispose();
      lanes.dispose();
      shells.geometry.dispose();
      shells.dispose();
      swatchSection.geometry.dispose();
      for (const m of [shellMaterial, coreMaterial, sectionMaterial]) m.dispose();
      coreGeometry.dispose();
    },
  };
}
