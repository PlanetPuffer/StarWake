// The film: the locked ship looses its one great lance; the locks open and the three part; the Splinter throws its
// spreads; the Guard turns your bolts, then turns its mirrors to the Lancer, takes its lance and throws it at you.
import * as THREE from 'three';
import { BEAM, LANCE_TIP, PIVOT, SIDE } from './ships.js';

export const LONG = 14;
/** Where you are, out ahead of the locked ship. */
export const YOU = [0, -40, -430];
const UNIT = 10, V = (x, y, z) => new THREE.Vector3(x, y, z), Y = V(0, 1, 0), Z = V(0, 0, 1);
const clamp = (v) => Math.min(1, Math.max(0, v));
const span = (t, a, b) => clamp((t - a) / (b - a));
const smooth = (t) => t * t * (3 - 2 * t);
const ease = (t, a, b) => smooth(span(t, a, b));
const rnd = (i, s = 0) => { const x = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453; return x - Math.floor(x); };
const glowing = (o = {}) => ({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, ...o });

/** A soft round glow. */
function soft() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [a, o] of [[0, 1], [0.25, 0.7], [0.6, 0.18], [1, 0]]) g.addColorStop(a, `rgba(255,255,255,${o})`);
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export function createFight({ group, parts, mirror }) {
  const sprite = soft(), you = V(...YOU);
  const glow = (color) => { const m = new THREE.Sprite(new THREE.SpriteMaterial(glowing({ map: sprite, color }))); m.visible = false; group.add(m); return m; };
  /** A lance: a white core in a sheath and a haze, stood from `a` to `b`, `r` thick. */
  const lance = () => {
    const layers = [[1, [1.0, 1.15, 1.3], 1], [1.9, [0.14, 0.3, 0.52], 0.8], [3.2, [0.02, 0.05, 0.12], 0.6]].map(([w, c, o]) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 14, 1, true), new THREE.MeshBasicMaterial(glowing({ color: new THREE.Color(...c), opacity: o })));
      m.frustumCulled = false;
      m.visible = false;
      group.add(m);
      return [m, w];
    });
    return (a, b, r) => {
      const d = b.clone().sub(a), long = d.length();
      for (const [m, w] of layers) {
        m.visible = r > 0.05 && long > 1;
        if (!m.visible) continue;
        m.position.copy(a).addScaledVector(d, 0.5);
        m.quaternion.setFromUnitVectors(Y, d.clone().normalize());
        m.scale.set(r * w, long, r * w);
      }
    };
  };
  const great = lance(), thin = lance(), thrown = lance(), muzzle = glow(0x9fd0ff), hit = glow(0xbfe2ff), flash = glow(0xffffff);
  const many = (geo, color, n) => {
    const m = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial(glowing({ color })), n), none = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < n; i++) m.setMatrixAt(i, none);
    m.frustumCulled = false;
    group.add(m);
    return m;
  };
  const shards = many(new THREE.OctahedronGeometry(1), new THREE.Color(0.42, 0.66, 0.95), 140);
  const bolts = many(new THREE.OctahedronGeometry(1), new THREE.Color(0.2, 0.75, 0.6), 40);
  const sent = many(new THREE.OctahedronGeometry(1), new THREE.Color(1.1, 0.4, 0.12), 40);
  const path = many(new THREE.BoxGeometry(1, 1, 1), new THREE.Color(0.45, 0.65, 0.9), 30);
  const M = new THREE.Matrix4(), S3 = V(1, 1, 1);
  const lay = (mesh, i, pos, way, w, long) => mesh.setMatrixAt(i, way ? M.compose(pos, new THREE.Quaternion().setFromUnitVectors(Z, way), S3.set(w, w, long)) : M.makeScale(0, 0, 0));

  const turned = (yaw, pitch = 0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ'));
  /** Turned so that the bow looks from `from` to `to`; a side ship turned further so that its outer flank does. */
  const facing = (from, to) => turned(Math.atan2(-(to.x - from.x), -(to.z - from.z)), Math.asin((to.y - from.y) / from.distanceTo(to)));
  const flank = (from, to, side) => facing(from, to).multiply(turned((side * Math.PI) / 2));
  const own = (name) => V(...PIVOT[name]).multiplyScalar(UNIT);

  // Where each one's own middle goes. The Guard first turns its mirror to you, between you and the Lancer, then steps
  // aside to bank its lance round to you.
  const LANCER = V(-30, 55, 60), SPLINTER = V(150, 45, -20), COVER = you.clone().lerp(LANCER, 0.45).add(V(-30, -25, 0)), BANK = V(-175, -20, -70);
  const lancerTurn = facing(LANCER, you), splinterTurn = facing(SPLINTER, you).multiply(turned(SIDE.splinter * 1.05)), coverTurn = flank(COVER, you, SIDE.guard);
  // The bank: the Guard's flank stood so that it sends the lance from the Lancer on to you.
  const faceAt = V(SIDE.guard * (BEAM + 2.4), 0, 3).multiplyScalar(UNIT).sub(own('guard'));
  const toLancer = LANCER.clone().sub(BANK).normalize(), toYou = you.clone().sub(BANK).normalize(), normal = toLancer.add(toYou).normalize();
  const bankTurn = flank(BANK, BANK.clone().add(normal), SIDE.guard);
  const bankAt = BANK.clone().sub(faceAt.clone().applyQuaternion(bankTurn));
  const tip = (g) => V(0, 0, LANCE_TIP * UNIT).applyQuaternion(g.quaternion).add(g.position);

  function set(t) {
    const unlock = ease(t, 3.0, 3.6), apart = ease(t, 3.4, 5.6), lockedTurn = facing(V(0, 0, 0), you);
    // Where each ship's middle is and how it is turned: locked, looking at you; then on its own.
    const pose = (name, middle, turn, u, via) => {
      const g = parts[name], from = own(name).applyQuaternion(lockedTurn);
      const at = from.lerp(middle, u).add(V(...via).multiplyScalar(Math.sin(Math.PI * u)));
      g.quaternion.copy(lockedTurn).slerp(turn, u);
      g.position.copy(at).sub(own(name).applyQuaternion(g.quaternion));
    };
    pose('lancer', LANCER, lancerTurn, apart, [0, 0, 0]);
    pose('splinter', SPLINTER, splinterTurn, apart, [0, 120, 0]);
    pose('guard', COVER, coverTurn, apart, [30, -90, -30]);
    // The Guard steps aside and banks the Lancer's shot.
    const bank = ease(t, 8.4, 9.8) - ease(t, 12.6, 13.8);
    if (bank > 0) {
      parts.guard.position.lerp(bankAt, bank);
      parts.guard.quaternion.slerp(bankTurn, bank);
    }
    // The locks let go and draw home into the two side ships.
    for (const name of ['guard', 'splinter']) parts[name].userData.open(unlock);

    // The one great lance, locked: it gathers at the emitter and looses straight past you.
    const from = tip(parts.lancer), aimed = you.clone().add(V(70, 10, 0)), past = from.clone().lerp(aimed, 1.5);
    const fired = span(t, 1.7, 1.85), held = 1 - span(t, 2.5, 2.8);
    great(from, from.clone().lerp(past, fired), t > 1.7 ? 5.5 * held : 0);
    const gather = ease(t, 0.4, 1.7) * held + ease(t, 9.0, 10.0) * (1 - span(t, 10.7, 10.9));
    muzzle.visible = gather > 0.02;
    muzzle.position.copy(from);
    muzzle.scale.setScalar(16 + 46 * gather);
    muzzle.material.color.setRGB(0.3 * gather, 0.55 * gather, 0.95 * gather);

    // Apart: its thin lance into the Guard's mirrors; the Guard glows; the path shows; the shot comes, thick and fast.
    const face = faceAt.clone().applyQuaternion(parts.guard.quaternion).add(parts.guard.position);
    const feed = span(t, 10.0, 10.15);
    thin(from, from.clone().lerp(face, feed), t > 10 && t < 11.0 ? 1.8 : 0);
    const charge = ease(t, 10.1, 10.8) * (1 - ease(t, 11.6, 12.4));
    // The mirror only carries the light that falls on it: the great lance's, then the lance fed to it.
    mirror.uniforms.uFrom.value.copy(t < 6 ? from : face.clone().lerp(from, 0.5)).applyMatrix4(group.matrixWorld);
    mirror.uniforms.uLance.value = t < 6 ? span(t, 1.7, 1.85) * held : charge;
    hit.visible = charge > 0.02;
    hit.position.copy(face);
    hit.scale.setScalar(14 + 26 * charge);
    hit.material.color.setRGB(0.14 * charge, 0.28 * charge, 0.5 * charge);
    const end = face.clone().lerp(you.clone().add(V(0, 4, 0)), 1.35);
    const way = end.clone().sub(face).normalize(), shown = t > 10.25 && t < 11.0 ? span(t, 10.25, 10.55) : 0;
    for (let i = 0; i < 30; i++) {
      const u = (i + 0.5) / 30;
      lay(path, i, u < shown ? face.clone().lerp(end, u) : null, u < shown ? way : null, 2.4, face.distanceTo(end) / 55);
    }
    const go = span(t, 11.0, 11.12), still = 1 - span(t, 11.55, 11.9);
    thrown(face, face.clone().lerp(end, go), t > 11 ? 8.5 * still : 0);
    flash.visible = t > 11 && t < 11.5;
    flash.position.copy(face);
    flash.scale.setScalar(90 * (1 - span(t, 11, 11.5)));
    flash.material.color.setRGB(0.6, 0.75, 1.0);

    // The Splinter's spreads of crystal, nine to a volley, from 5.4 on.
    // It fights broadside on: its flank's bank toward you.
    const muzzles = V(SIDE.splinter * (BEAM + 3) * UNIT, 0, 10).applyQuaternion(parts.splinter.quaternion).add(parts.splinter.position);
    for (let i = 0; i < 140; i++) {
      const volley = Math.floor(i / 14), n = i % 14, born = 5.5 + volley * 0.8, age = t - born - rnd(i, 1) * 0.06;
      if (age < 0 || age > 1.1) { lay(shards, i, null, null); continue; }
      const way = you.clone().sub(muzzles).normalize().add(V((n / 13 - 0.5) * 0.42, (rnd(i, 2) - 0.5) * 0.14 + (n % 2) * 0.04, 0)).normalize();
      lay(shards, i, muzzles.clone().addScaledVector(way, 520 * age).add(V(0, 0, (n - 6.5) * 13).applyQuaternion(parts.splinter.quaternion)), way, 2.4, 12);
    }
    // Your bolts at the Lancer, stopped by the Guard's mirror and sent back.
    const quat = parts.guard.quaternion, n = V(SIDE.guard, 0, 0).applyQuaternion(quat);
    for (let i = 0; i < 40; i++) {
      const born = 6.0 + i * 0.065, age = t - born;
      const spot = V(SIDE.guard * (BEAM + 2.3), (rnd(i, 3) - 0.5) * 1.6, -5 + rnd(i, 4) * 15).multiplyScalar(UNIT).applyQuaternion(quat).add(parts.guard.position);
      const start = you.clone().add(V((i % 2 ? 7 : -7), -4, 14)), d = spot.clone().sub(start), reach = d.length() / 620;
      d.normalize();
      const live = born < 8.0 && age > 0;
      lay(bolts, i, live && age < reach ? start.clone().addScaledVector(d, 620 * age) : null, live && age < reach ? d : null, 1.6, 11);
      const r = d.clone().addScaledVector(n, -2 * d.dot(n)).normalize(), back = age - reach;
      lay(sent, i, live && back > 0 && back < 0.7 ? spot.clone().addScaledVector(r, 520 * back) : null, live && back > 0 && back < 0.7 ? r : null, 2.2, 12);
    }
    for (const m of [shards, bolts, sent, path]) m.instanceMatrix.needsUpdate = true;
  }
  return { set };
}
