// Two capital ships fighting, drawn (see sim/capitalfight.js and sim/capitalbreak.js): a broadside as a flash at each
// gun and a glowing shell crossing to where it lands in a blast, a few at a time in one instanced draw; an exposed core
// as a pulsing glow at the ship's middle; the break-up's blasts down its length; then its sections, each drawn from its
// own solids (see capital.js buildSectionMesh), scorched and smouldering, riding the sim's and shrinking away over
// their last HULK_FADE.
import * as THREE from 'three';
import { HULK_FADE } from '../sim/wreck.js';
import { coreOf } from '../sim/capitalfight.js';
import { buildSectionMesh, capitalSwatches } from './capital.js';

export const MAX_SHELLS = 16;   // shells drawn at once: two capitals' broadsides, with room
const SHELL_LENGTH = 16;        // a shell is drawn this long…
const SHELL_WIDTH = 2.4;        // …and this thick, glowing
const SHELL_COLOR = 0xffc27a;
const SHELL_BOOST = 3;
const MUZZLE_SIZE = 5;          // the flash at a gun as it fires (effects.pop)
const IMPACT_SIZE = 5;          // a shell's blast on a hull (effects.explosion)
export const CORE_GLOW = 100;   // an exposed core's glow, round its core and past the hub it sits in (96 to its corners)…
const CORE_PULSE = 5;           // …pulsing this fast (rad/s)
const CORE_COLOR = 0xff7a30;
const BLAST_SCALE = 0.45;       // a break-up blast's size (the sim's, in units) to the effects' scale
const SMOULDER = 2;             // puffs a second off each section
const SMOKE_SIZE = 9;

const _z = new THREE.Vector3(0, 0, 1);
const _dir = new THREE.Vector3();
const _p = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _m = new THREE.Matrix4();

/**
 * The fight under `root`, its flashes and blasts through `effects`. `handle(ev)` for the sim's events; `sync(dt,
 * quality)` each frame; `shellsInFlight` and `coresGlowing` count what is drawn; `dispose()`.
 */
export function createCapitalFight(sim, root, effects) {
  const shellMaterial = new THREE.MeshBasicMaterial({ color: SHELL_COLOR, toneMapped: false });
  shellMaterial.color.multiplyScalar(SHELL_BOOST);
  const shells = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.5, 0.5, 1, 6).rotateX(Math.PI / 2), shellMaterial, MAX_SHELLS);
  shells.name = 'shells';
  shells.count = 0;
  shells.frustumCulled = false;
  root.add(shells);
  const coreMaterial = new THREE.MeshBasicMaterial({ color: CORE_COLOR, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const coreGeometry = new THREE.SphereGeometry(CORE_GLOW, 16, 12);
  const sectionMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0.3 });
  // Shown to the view's compile from the start (hidden), so the first capital's hull, core or section compiles nothing mid-fight.
  const swatch = new THREE.Group();
  swatch.visible = false;
  const swatchSection = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), sectionMaterial);
  swatchSection.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(swatchSection.geometry.attributes.position.count * 3).fill(1), 3));
  swatch.add(swatchSection, new THREE.Mesh(coreGeometry, coreMaterial));
  const hulls = capitalSwatches();
  root.add(swatch, hulls.object);

  const flying = []; // { from, to, delay, travel, t, fired }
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

  return {
    get shellsInFlight() { return shells.count; },
    get coresGlowing() { return cores.size; },
    handle(ev) {
      switch (ev.type) {
        case 'broadside':
          for (const s of ev.shots) if (flying.length < MAX_SHELLS) flying.push({ ...s, t: 0, fired: false });
          break;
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
        case 'coreHit': effects.sparks(ev.pos, false, 'strong'); break;
        case 'capitalDown': effects.explosion(ev.pos, 14); break;
        case 'capitalBlast': effects.explosion(ev.pos, ev.size * BLAST_SCALE); break;
        case 'capitalBreak': case 'ringTorn':
          if (ev.type === 'capitalBreak') dropCore(ev.id);
          for (const s of ev.sections) {
            const section = sim.capitalWrecks.find((w) => w.id === s.id);
            if (!section) continue;
            const mesh = buildSectionMesh(s.solids, s.colors, sectionMaterial, quality);
            mesh.userData.id = s.id;
            mesh.position.copy(s.position);
            mesh.quaternion.copy(s.quaternion);
            root.add(mesh);
            sections.set(s.id, { mesh, section, carry: 0 });
          }
          break;
        case 'sectionGone': dropSection(ev.id); break;
        default: break;
      }
    },
    sync(dt, q) {
      quality = q;
      time += dt;
      let n = 0;
      for (let i = flying.length - 1; i >= 0; i--) {
        const s = flying[i];
        s.t += dt;
        if (!s.fired && s.t >= s.delay) {
          s.fired = true;
          effects.pop(s.from, MUZZLE_SIZE);
        }
        const k = (s.t - s.delay) / s.travel;
        if (k >= 1) {
          flying.splice(i, 1);
          continue;
        }
        if (k < 0) continue;
        _p.lerpVectors(s.from, s.to, k);
        _q.setFromUnitVectors(_z, _dir.copy(s.to).sub(s.from).normalize());
        shells.setMatrixAt(n++, _m.compose(_p, _q, _s.set(SHELL_WIDTH, SHELL_WIDTH, SHELL_LENGTH)));
      }
      shells.count = n;
      shells.instanceMatrix.needsUpdate = true;
      for (const [id, glow] of cores) {
        const cap = sim.capitals.find((c) => c.id === id);
        if (!cap) continue;
        coreOf(cap, glow.position);
        glow.scale.setScalar(1 + 0.25 * Math.sin(time * CORE_PULSE));
      }
      for (const d of sections.values()) {
        const { mesh, section } = d;
        mesh.position.copy(section.flight.position);
        mesh.quaternion.copy(section.flight.quaternion);
        mesh.scale.setScalar(Math.min(1, section.life / HULK_FADE));
        if (!effects.room()) continue;
        d.carry += SMOULDER * dt;
        for (; d.carry >= 1; d.carry--) effects.smoke(mesh.position, SMOKE_SIZE);
      }
    },
    dispose() {
      for (const id of [...sections.keys()]) dropSection(id);
      for (const id of [...cores.keys()]) dropCore(id);
      root.remove(shells, swatch, hulls.object);
      hulls.dispose();
      shells.geometry.dispose();
      shells.dispose();
      swatchSection.geometry.dispose();
      for (const m of [shellMaterial, coreMaterial, sectionMaterial]) m.dispose();
      coreGeometry.dispose();
    },
  };
}
