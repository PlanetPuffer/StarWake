// The ending of the last fight, drawn: its engines go out and it coasts, its plates shut, its hatch opens; then you fly it
// home with the wake behind you, and the beacons light down the road (docs/superpowers/specs/2026-12-27-starwake-boss-design.md, "The ending").
import * as THREE from 'three';
import { tenderPalette } from '../../../src/gen/palettes.js';
import { drawBeacon, drawBeaconLights } from '../../../src/gen/shipkit/beacon.js';
import { chase, flown, way } from '../starwake-boss/attackscenes.js';
import { TAU, clamp, ease, hash, mix } from '../starwake-boss/blocks.js';
import { COLD, add, lerp, put } from '../starwake-boss/fx.js';
import { lit, on } from '../starwake-boss/scenes.js';
import { dark, seams, trail } from '../starwake-duel/endscenes.js';
import { GOLD } from '../starwake-duel/models.js';
import { SUN, starwake } from '../starwake-duel/scenes.js';

/** Its hatch: the glass lit from within (`warm`), and its lid lifting off it, hinged behind (`open`). */
const HATCH = {
  name: 'hatch', origin: true, unit: 1,
  pieces: { all: { object() {
    const g = new THREE.Group(), half = new THREE.SphereGeometry(1, 32, 14, 0, TAU, 0, Math.PI / 2).scale(0.56, 0.52, 1.95), lid = new THREE.Group(), glow = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, toneMapped: false });
    const seat = new THREE.Mesh(half.clone().scale(0.98, 0.8, 0.98), glow); seat.position.set(0, 0.62, -2.85); g.add(seat);
    const skin = new THREE.Mesh(half, new THREE.MeshStandardMaterial({ color: 0x2c3440, roughness: 0.25, metalness: 0.5, side: THREE.DoubleSide, emissive: 0x3a2008 })); skin.position.set(0, 0, -1.95); lid.add(skin);
    const frame = new THREE.MeshStandardMaterial({ color: 0xb9ad98, roughness: 0.5, metalness: 0.4 }), rib = (z, s) => { const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.075, 6, 28, Math.PI), frame); m.scale.set(0.58 * s, 0.54 * s, 0.7); m.position.set(0, 0, -1.95 + z); lid.add(m); };
    for (const z of [-1.1, 0, 1.1]) rib(z, Math.sqrt(1 - (z / 1.95) ** 2)); const rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 6, 48).rotateX(Math.PI / 2).scale(0.58, 0.8, 1.98), frame); rim.position.set(0, 0, -1.95); lid.add(rim);
    lid.position.set(0, 0.66, -0.92); g.add(lid); g.userData = { lid, glow }; return g;
  } } },
  pose({ open = 0, warm = 0 }, { all }) { const { lid, glow } = all.children[0].userData; lid.rotation.x = 0.95 * open; glow.color.setRGB(0.95, 0.56, 0.24); glow.opacity = warm; },
};
const tower = (name, glow) => ({ name, palette: { ...tenderPalette(), rim: null, glow }, radius: 86, flame: 1, draw(k) { drawBeacon(k); drawBeaconLights(k); } });
export const MODELS = [HATCH, tower('beacon dead', 0x17140f), tower('beacon lit', 0xffd9a0)];

/** `x` one step at a time, each step a quick move and a rest. */
const steps = (x) => Math.floor(x) + ease((x - Math.floor(x)) * 2);
/** The road: it bends away to the left, and each beacon stands clear of the last. */
const ROW = Array.from({ length: 11 }, (_, i) => { const z = 190 + 300 * i, a = mix(0.27, -0.36, 1 - 0.80 ** i); return [Math.tan(a) * z, -36 + 0.02 * z, -z]; }), FIRST = 1.5, GAP = 0.36;

export const ENDING = {
  /** It has gone by you for the last time. Its fires stutter and are out; it coasts, and you turn and come in beside it. Its plates shut, one by one. Its hatch opens. */
  coasts(t, things, fx) {
    dark(things); const rest = ease((t - 0.6) / 4), at = [0, 0.4 * Math.sin(t * 0.5) * rest, 62 * Math.exp(-1.25 * t)], o = { at, yaw: 0.14 * rest, pitch: 0.03 * Math.sin(t * 0.6), roll: 0.42 * ease(t / 1.4) * (1 - ease((t - 2) / 4)) };
    const alive = clamp(1 - (t - 0.2) / 1.5), burn = alive * (Math.sin(t * 19) + Math.sin(t * 12.3) > -0.4 * alive ? 0.9 : 0.25), left = clamp((t - 3.1) / 3.7) * 12, shut = steps(left), warm = ease((t - 6.6) / 1.2), open = ease((t - 7.4) / 1.4);
    starwake(things, fx, o, { gun: 1, tornR: 6 - Math.min(6, shut / 2), tornL: 6 - Math.min(6, Math.max(0, shut - 1) / 2), breath: 1 - shut / 12, boost: 1 - shut / 12, burn, speed: 0.1 }); seams(fx, o, 1 - shut / 12, 0.30 * (1 - 0.4 * rest));
    if (warm > 0) { things.push({ model: 'hatch', ...o, state: { open, warm } }); const c = on(o, [0, 1.1, -2.9]); put(fx, 'glow', [c, 1.6 + 1.6 * open, SUN, 0.10 * warm + 0.14 * open], [c, 9, GOLD, 0.07 * open]); for (let i = 0; i < 26; i++) { const u = (hash(i, 3) + 0.16 * t) % 1; put(fx, 'ember', [add(c, [(hash(i, 1) - 0.5) * (1 + 3 * u), 4.5 * u, (hash(i, 2) - 0.5) * (3 + 2 * u)]), 0.07, SUN, 1.6 * open * Math.sin(Math.PI * u)]); } }
    const path = way([[0, [7, -2, 84]], [0.5, [9, -1, 106]], [1.2, [24, 2, 118]], [1.9, [40, 4, 98]], [2.8, [36, 4, 58]], [3.9, [23, 2, 24]], [5.4, [16, 0.8, 5]], [7, [15.2, 0.5, 1.5]], [9, [15.2, 0.4, 0.2]], [14, [15.2, 0.4, -1]]]), you = flown(path, t); you.at = path(t); you.roll *= 0.8; things.push(you); lit(fx, you, COLD, mix(1, 0.3, ease((t - 2.5) / 3)));
    for (let i = 0; i < 90; i++) put(fx, 'ember', [[(hash(i, 40) - 0.5) * 160, (hash(i, 41) - 0.5) * 90, (hash(i, 42) - 0.5) * 220 + 20], 0.14 + 0.2 * hash(i, 44), 0xd8c0a0, 0.5 * rest]);
    const near = chase(path, t, { far: 26, up: 7.5, to: at, w: 0.8 * ease((t - 0.7) / 1.5), lean: 0.25 }), u = ease((t - 2.4) / 2.6), v = ease((t - 5.3) / 3.2), beside = { eye: add(lerp([30, 10, 27], [-7.6, 4.1, -9.6], v), [0, 5 * Math.sin(Math.PI * v), 0]), look: lerp([6, 0.6, -3], [2.4, 0.9, -1.2], v) };
    return { eye: lerp(near.eye, beside.eye, u), look: lerp(lerp(near.eye, near.look, 0.08), beside.look, u), up: lerp(near.up, [0, 1, 0], u), fov: mix(60, 46, v) };
  },
  /** You fly it out. Its engines take, the wake runs out behind you, and ahead the beacons fire one after another, all the way down the road. */
  home(t, things, fx) {
    dark(things); const run = (q) => { const u = Math.max(0, q - 0.5); return [ -3 * ease(u / 5), 1.2 * Math.sin(u * 0.7), -(5 * Math.max(q, 0) + 15 * u * u)]; }, pose = (q) => ({ at: run(q), yaw: 0.05 * Math.sin(q * 0.6), pitch: 0.02, roll: 0.10 * Math.sin(q * 0.9) }), o = pose(t), burn = ease((t - 0.4) / 0.8), lift = ease((t - 0.5) / 1.3);
    starwake(things, fx, o, { gun: 1, burn: 1.1 * burn, speed: 0.6, breath: lift, boost: 0.5 * lift }); things.at(-1).you = true; trail(fx, pose, t, 0.62, { k: 1.25 * lift, n: 120 });
    ROW.forEach((p, i) => {
      const since = t - FIRST - i * GAP, k = ease(since / 0.5), foot = add(p, [0, 47, 0]); things.push({ model: since > 0.12 ? 'beacon lit' : 'beacon dead', at: p, yaw: 0, pitch: 0, roll: 0 }); if (since <= 0) return;
      const rise = 1 - (1 - clamp(since / 0.7)) ** 3, far = 1 + 0.25 * i, first = Math.exp(-since * 2.2); put(fx, 'beam', [foot, add(foot, [0, 1500 * rise, 0]), (1.5 + 0.5 * i) * (1 + first), GOLD, (0.42 + 0.7 * first) * k]); put(fx, 'glow', [foot, (20 + 30 * first) * far, GOLD, 0.5 * k + 0.4 * first], [foot, 6 * far, 0xffffff, 0.8 * k], [add(p, [0, 10, 0]), 64 * far, GOLD, 0.16 * k]);
    });
    for (let i = 0; i < 160; i++) put(fx, 'ember', [[(hash(i, 40) - 0.5) * 260, (hash(i, 41) - 0.5) * 140, -900 * hash(i, 42) + 30], 0.2 + 0.3 * hash(i, 44), 0xd8c0a0, 0.6]);
    const back = 19 + 26 * ease((t - 2) / 4.4) + 50 * ease((t - 3.4) / 3.4), up = 5.4 + 13 * ease((t - 2.2) / 4); return { eye: add(o.at, [0, up, back]), look: add(o.at, [-4 * ease((t - 1) / 3), mix(-14, -8, ease((t - 1) / 3)), -120]), fov: 60 };
  },
};
