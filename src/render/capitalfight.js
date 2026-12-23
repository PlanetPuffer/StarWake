// Two capital ships fighting, drawn (see sim/capitalfight.js and sim/capitalbreak.js): a broadside as a flash at the
// muzzles of each main battery that bears (see batteries.js), rolling bow to stern, and a glowing shell leaving its
// barrels and arcing to where it lands in a blast, all in one instanced draw, flash, smoke and shells drawn larger from far
// off so a broadside reads; an exposed core
// as a pulsing glow at the ship's middle; the break-up's blasts down its length; then its sections, each drawn from its
// own solids (see capital.js buildSectionMesh), scorched and burning (rents glowing in its plate, fires at its edges,
// now and then something in it going up), riding the sim's and shrinking away over their last HULK_FADE; and the escape
// pods off one crippled or falling (see pods.js), which outlive it.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HULK_FADE } from '../sim/wreck.js';
import { VOLLEY_STAGGER, coreOf } from '../sim/capitalfight.js';
import { shipHit } from '../sim/boss.js';
import { buildSectionMesh, capitalSwatches } from './capital.js';
import { addFill, FILL_FACING } from './fill.js';
import { scatter } from './capitallife.js';
import { createPods } from './pods.js';

export const MAX_SHELLS = 24;   // shells drawn at once: two capitals' broadsides, every battery firing, with room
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
const EXTRA_IMPACT = 2.5;       // …and that of a battery's shell past the broadside's own, which deals nothing
const EXTRA_SPREAD = 22;        // those land this far along the hull from the broadside's own
const ARC = 0.35;               // a shell leaves along its barrel this share of the way, then bends onto its mark
export const CORE_GLOW = 100;   // an exposed core's glow, round its core and past the hub it sits in (96 to its corners)…
const CORE_PULSE = 5;           // …pulsing this fast (rad/s)
const CORE_COLOR = 0xff7a30;
const BLAST_SCALE = 0.45;       // a break-up blast's size (the sim's, in units) to the effects' scale
const SMOULDER = 2;             // puffs a second off each section
const SMOKE_SIZE = 9;
/** Each section's fires: places on its solids, flames a second, seconds between something going up, and how big. */
const FIRE_SPOTS = 24, FLAMES = 9, FLARE_EVERY = 1.6, FLARE_SIZE = [1.2, 2.6];
const FIRE = new THREE.Color(2.2, 0.75, 0.16);
const WRECK_FILL = 0.2; // what a section gives off of its own, so its shape reads away from the star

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

/** A section's paint, filled so it reads in the dark, with torn rents in its plate still glowing. */
function wreckMaterial() {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0.3 });
  material.userData.fill = { value: WRECK_FILL };
  material.userData.time = { value: 0 };
  material.onBeforeCompile = wreckPatch;
  return material;
}
function wreckPatch(shader) {
  addFill(shader, this.userData.fill, `0.4 + 0.6 * ${FILL_FACING}`);
  shader.uniforms.uTime = this.userData.time;
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vAt;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position;');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vAt;\nuniform float uTime;')
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  {
    // A few jagged rents still glowing: in each of a few cells, where a wavering plane cuts the plate.
    vec3 q = vAt / 14.0, cell = floor( q ), f = fract( q ) - 0.5;
    float h = fract( sin( dot( cell, vec3( 12.9898, 78.233, 37.719 ) ) ) * 43758.5453 );
    if ( h > 0.82 ) {
      vec3 cut = normalize( fract( h * vec3( 13.0, 57.0, 91.0 ) ) - 0.5 );
      float d = abs( dot( f, cut ) + 0.05 * sin( f.x * 23.0 + h * 50.0 ) * sin( f.y * 19.0 + f.z * 29.0 ) );
      float glow = ( 1.0 - smoothstep( 0.012, 0.05, d ) ) * ( 1.0 - smoothstep( 0.25, 0.48, length( f ) ) );
      float beat = 0.7 + 0.3 * sin( uTime * ( 2.0 + 5.0 * h ) + h * 40.0 );
      totalEmissiveRadiance += vec3( 1.6, 0.46, 0.07 ) * glow * beat;
    }
  }`);
}

/** Places on the faces of `solids` (in their section's frame) its fires burn at, the same every time. */
function fireSpots(solids) {
  return Array.from({ length: FIRE_SPOTS }, (_, i) => {
    const s = solids[Math.floor(scatter(i + 3) * solids.length)], r = (k) => scatter(i * 7 + k) * 2 - 1;
    const p = new THREE.Vector3();
    if (s.type === 'ring') {
      const a = scatter(i * 7 + 1) * Math.PI * 2;
      p.set(Math.cos(a) * s.outer, Math.sin(a) * s.outer, r(2) * s.half);
    } else if (s.type === 'cylinder') {
      const a = scatter(i * 7 + 1) * Math.PI * 2;
      p.set(Math.cos(a) * s.radius, Math.sin(a) * s.radius, r(3) * s.half);
    }
    else {
      const face = i % 3;
      p.set(r(1) * s.half[0], r(2) * s.half[1], r(3) * s.half[2]);
      p.setComponent(face, (scatter(i * 7 + 4) < 0.5 ? -1 : 1) * s.half[face]);
    }
    if (s.turn) p.applyQuaternion(s.turn);
    return p.add(new THREE.Vector3(...s.center));
  });
}

/**
 * The fight under `root`, its flashes and blasts through `effects`. `handle(ev)` for the sim's events; `sync(dt,
 * quality)` each frame; `shellsInFlight`, `podsOut` and `coresGlowing` count what is drawn; `dispose()`.
 */
export function createCapitalFight(sim, root, effects, capitals = null) {
  const shellMaterial = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  shellMaterial.color.multiplyScalar(SHELL_BOOST);
  const shells = new THREE.InstancedMesh(shellGeometry(), shellMaterial, MAX_SHELLS);
  const eyeAt = new THREE.Vector3(); // the camera, as last synced
  let seen = false;
  shells.name = 'shells';
  shells.count = 0;
  shells.frustumCulled = false;
  root.add(shells);
  const coreMaterial = new THREE.MeshBasicMaterial({ color: CORE_COLOR, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const coreGeometry = new THREE.SphereGeometry(CORE_GLOW, 16, 12);
  const sectionMaterial = wreckMaterial();
  // Shown to the view's compile from the start (hidden), so the first capital's hull, core or section compiles nothing mid-fight.
  const swatch = new THREE.Group();
  swatch.visible = false;
  const swatchSection = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), sectionMaterial);
  swatchSection.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(swatchSection.geometry.attributes.position.count * 3).fill(1), 3));
  swatch.add(swatchSection, new THREE.Mesh(coreGeometry, coreMaterial));
  const hulls = capitalSwatches();
  const pods = createPods(sim, root);
  root.add(swatch, hulls.object);

  // Shells waiting or in flight, pooled: a broadside's, from a battery (`battery`, index `gun`) or a flank spot.
  const pool = Array.from({ length: MAX_SHELLS }, () => ({ from: new THREE.Vector3(), mid: new THREE.Vector3(), to: new THREE.Vector3(), delay: 0, travel: 0, t: 0, fired: false, live: false, extra: false, battery: null, gun: 0 }));
  const cores = new Map(); // a capital's id → its glow
  const sections = new Map(); // a section's id → { mesh, section (the sim's), carry }
  let quality = 'high', time = 0;

  function dropSection(id) {
    const d = sections.get(id);
    if (!d) return;
    root.remove(d.mesh);
    d.mesh.geometry.dispose();
    sections.delete(id);
  }
  function dropCore(id) {
    const glow = cores.get(id);
    if (!glow) return;
    root.remove(glow);
    cores.delete(id);
  }

  function load(battery, gun, from, to, delay, travel, extra) {
    const s = pool.find((p) => !p.live);
    if (!s) return;
    Object.assign(s, { battery, gun, delay, travel, extra, t: 0, fired: false, live: true });
    s.from.copy(from);
    s.to.copy(to);
  }
  /**
   * A broadside's shells: every main battery of the firing ship that bears fires, bow to stern, the sim's shots shared
   * among them, landing where and when the sim lands them; a battery past the sim's shots fires one that only shows.
   * The `last` (see sim/finisher.js) are aimed and timed one by one: a battery each, nothing more. With none that bears (all still swinging across, say), the shots leave from the sim's spots.
   */
  function broadside(ev) {
    const battery = capitals?.batteriesOf(ev.id) ?? null, guns = battery?.guns.bearing() ?? [];
    if (!guns.length) {
      for (const s of ev.shots) load(null, 0, s.from, s.to, s.delay, s.travel, false);
      return;
    }
    const foe = sim.capitals.find((c) => c.id === ev.target);
    for (let k = 0; k < (ev.last ? ev.shots.length : Math.max(guns.length, ev.shots.length)); k++) {
      const shot = ev.shots[k % ev.shots.length], gun = guns[k % guns.length], extra = k >= ev.shots.length;
      const delay = ev.last ? shot.delay : k * VOLLEY_STAGGER;
      _p.copy(shot.to);
      if (extra && foe) { // along its foe's hull from the shot it shadows, on its plate
        _p.addScaledVector(_dir.set(0, 0, k % 2 ? 1 : -1).applyQuaternion(foe.flight.quaternion), EXTRA_SPREAD);
        const t = shipHit(foe, shot.from, _p, 0, 1);
        if (t === null) _p.copy(shot.to);
        else _p.lerpVectors(shot.from, _p, t);
      }
      load(battery, gun, shot.from, _p, delay, extra ? shot.travel : shot.delay + shot.travel - delay, extra);
    }
  }
  /** `s`'s shell is away: from its battery's muzzles, along its barrels (or from the sim's spot, straight). */
  function launch(s) {
    s.fired = true;
    if (s.battery && !s.battery.guns.stands(s.gun)) { // its section fell during the roll: a real shot goes from the flank
      s.battery = null;
      if (s.extra) {
        s.live = false;
        return;
      }
    }
    const off = seen ? s.from.distanceTo(eyeAt) : 0, flash = farGrow(off, FLASH_FAR), smoke = farGrow(off, SMOKE_FAR);
    if (!s.battery) {
      s.mid.lerpVectors(s.from, s.to, 0.5);
      effects.pop(s.from, MUZZLE_SIZE * flash);
      return;
    }
    const { guns, mesh } = s.battery;
    guns.muzzle(s.gun, s.from, _way);
    s.from.applyQuaternion(mesh.quaternion).add(mesh.position);
    _way.applyQuaternion(mesh.quaternion);
    s.mid.copy(s.from).addScaledVector(_way, ARC * s.from.distanceTo(s.to));
    guns.fire(s.gun);
    effects.pop(s.from, MUZZLE_SIZE * flash);
    effects.flame(s.from, MUZZLE_FIRE, MUZZLE_GLOW * flash, GLOW_LIFE * flash);
    effects.flame(_p.copy(s.from).addScaledVector(_way, 9), MUZZLE_FIRE, MUZZLE_GLOW / 2 * flash, GLOW_LIFE * flash);
    if (effects.room()) {
      effects.smoke(_p.copy(s.from).addScaledVector(_way, 3), MUZZLE_SMOKE * smoke);
      if (smoke > 1) effects.damageSmoke(_p.copy(s.from).addScaledVector(_way, 10), MUZZLE_SMOKE * smoke, BILLOW_LIFE, 'dark');
    }
  }

  return {
    get shellsInFlight() { return shells.count; },
    get podsOut() { return pods.out; },
    get coresGlowing() { return cores.size; },
    handle(ev) {
      switch (ev.type) {
        case 'broadside': broadside(ev); break;
        case 'broadsideHit': effects.explosion(ev.pos, IMPACT_SIZE); break;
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
        case 'capitalBreak': case 'ringTorn':
          if (ev.type === 'capitalBreak') dropCore(ev.id);
          for (const s of ev.sections) {
            const section = sim.capitalWrecks.find((w) => w.id === s.id);
            if (!section) continue;
            const mesh = buildSectionMesh(s.solids, s.colors, sectionMaterial, quality, capitals?.layOf(ev.id));
            mesh.userData.id = s.id;
            mesh.position.copy(s.position);
            mesh.quaternion.copy(s.quaternion);
            root.add(mesh);
            sections.set(s.id, { mesh, section, carry: 0, spots: fireSpots(s.solids), flames: 0, flare: FLARE_EVERY * scatter(s.id), flared: 0 });
          }
          break;
        case 'sectionGone': dropSection(ev.id); break;
        default: break;
      }
    },
    sync(dt, q, eye = null) {
      quality = q;
      seen = eye !== null;
      if (seen) eyeAt.copy(eye);
      time += dt;
      let n = 0;
      for (const s of pool) {
        if (!s.live) continue;
        s.t += dt;
        if (!s.fired && s.t >= s.delay) launch(s);
        if (!s.live) continue;
        const k = (s.t - s.delay) / s.travel;
        if (k >= 1) {
          s.live = false;
          s.battery = null; // a capital gone is not held on to
          if (s.extra) effects.explosion(s.to, EXTRA_IMPACT);
          continue;
        }
        if (k < 0) continue;
        // Along the bend from its muzzle to its mark, lying along its way.
        _p.copy(s.from).multiplyScalar((1 - k) ** 2).addScaledVector(s.mid, 2 * k * (1 - k)).addScaledVector(s.to, k * k);
        _way.copy(s.mid).sub(s.from).multiplyScalar(1 - k).addScaledVector(_dir.copy(s.to).sub(s.mid), k).normalize();
        _q.setFromUnitVectors(_z, _way);
        // Larger from far off; its tail never reaching back past its muzzle.
        const grow = seen ? farGrow(_p.distanceTo(eyeAt), SHELL_FAR) : 1;
        const long = Math.min(SHELL_LENGTH * (1 + (grow - 1) / 3), _p.distanceTo(s.from) / (TAIL + 0.5) + 1);
        shells.setMatrixAt(n++, _m.compose(_p, _q, _s.set(SHELL_WIDTH * grow, SHELL_WIDTH * grow, long)));
      }
      shells.count = n;
      shells.instanceMatrix.needsUpdate = true;
      for (const [id, glow] of cores) {
        const cap = sim.capitals.find((c) => c.id === id);
        if (!cap) continue;
        coreOf(cap, glow.position);
        glow.scale.setScalar(1 + 0.25 * Math.sin(time * CORE_PULSE));
      }
      pods.step(quality);
      sectionMaterial.userData.time.value = time;
      for (const d of sections.values()) {
        const { mesh, section, spots } = d;
        mesh.position.copy(section.flight.position);
        mesh.quaternion.copy(section.flight.quaternion);
        const size = Math.min(1, section.life / HULK_FADE);
        mesh.scale.setScalar(size);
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
    },
    dispose() {
      for (const id of [...sections.keys()]) dropSection(id);
      for (const id of [...cores.keys()]) dropCore(id);
      root.remove(shells, swatch, hulls.object);
      hulls.dispose();
      pods.dispose();
      shells.geometry.dispose();
      shells.dispose();
      swatchSection.geometry.dispose();
      for (const m of [shellMaterial, coreMaterial, sectionMaterial]) m.dispose();
      coreGeometry.dispose();
    },
  };
}
