// The Hegemony's destroyer's great missile as it flies (sim/bigmissile.js; the destroyers' design, §5, H3): the very one that lay in its cradle
// (gen/shipkit/destroyers.js GREAT_BODY); its shell parting in six round a short hard flash, in a ring of its bolts, its engine falling behind; and the six small ones that were in it,
// lights drawn in a flower that spreads and bends in, which is a look alone: they fly as they did, and are shot and strike where they fly. One draw for each of the four in one paint that keeps some light of its own, as the ship's does, and one for the bolts;
// none while there are none; nothing is made a frame.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DESTROYERS, GREAT_BODY } from '../gen/shipkit/destroyers.js';
import { GREAT_MISSILE, OPENS, PETAL } from '../sim/bigmissile.js';
import { createSoftLines } from './softlines.js';

const MOST = 8, OPENINGS = 4; // drawn at once: great ones, and shells parting
const { r: R, long: LONG, shell: SHELL, rounds: ROUNDS } = GREAT_BODY;
/** One of the six: short and blunt. */
const SMALL = Object.freeze({ r: 0.72, long: 4.2, rounds: [[0, 0.02, 'accent'], [0.03, 0.42, 'accent'], [0.12, 0.8, 'accent'], [0.26, 1, 'body'], [0.72, 1, 'dark'], [0.78, 1, 'accent'], [0.86, 1, 'dark'], [1, 0.74, 'soot'], [1, 0.02, 'soot']] });
/** The fires, all narrower than what they drive: the glow at a tail, across, and how wide a ribbon is (half of it, where it is young). */
export const GREAT_FIRE = Object.freeze({ glow: 7.5, ribbon: 2.6 }), SMALL_FIRE = Object.freeze({ glow: 1.2, ribbon: 0.36 });
const CATCHES = 0.3; // s it drops and swings round before its motor lights
/** The flower of the six as they come out: each drawn `wide` off where it flies by `out` s and back on it `back` s later, its glow `glow` wider while furthest out: you see six lights spread from 600 off. All of it less, and sooner over, where they come out nearer their mark than that: each is where it is seen by the time it can strike. */
export const FLOWER = Object.freeze({ wide: 32, out: 0.4, back: 0.6, glow: 9 });
/** How far off its way one of the six is drawn `age` s after it came out with `room` s till it may strike; `_spread.grows`: how fast that grows. */
function spread(age, room) {
  const share = Math.min(1, room / (FLOWER.out + FLOWER.back)), wide = FLOWER.wide * share, out = FLOWER.out * share, back = FLOWER.back * share;
  const a = (age / out) * (Math.PI / 2), b = ((age - out) / back) * Math.PI;
  if (age >= out + back) return 0;
  _spread.grows = age < out ? (wide * Math.cos(a) * Math.PI) / (2 * out) : (-wide * Math.sin(b) * Math.PI) / (2 * back);
  return age < out ? wide * Math.sin(a) : (wide * (1 + Math.cos(b))) / 2;
}
/** The shell parting: how long it is seen (s), how fast its pieces go out (u/s) and turn (radians a second), how soon they fall behind; the flash, its heart and all of it, across and for how long. */
const PARTS = Object.freeze({ lasts: 0.8, out: 62, turn: 7, drag: 1.1, heart: 20, hot: 0.1, flash: 54, flashes: 0.15 });
/** Its bolts, flung out in a ring: how many, how long they are seen (s), how far out they come, how long each is, how unlike one another, and how wide (softlines.js). */
const BOLTS = Object.freeze({ count: 40, lasts: 0.6, out: 66, long: 7, unlike: 0.16, line: Object.freeze({ wide: 0.16, hair: 0.0034, near: 12 }) });
/** Its warning: the light at its nose while the cradle has it lit, across as it begins and as it goes, how far ahead of the missile's middle, and how far that comes down out of its cradle meanwhile (gen/shipkit/destroyers.js `missile`). */
const WARNS = Object.freeze({ from: 4, to: 2 * R, ahead: LONG / 2 + 0.5, down: Object.freeze([0, -13, -6]) }), LAMP = new THREE.Color(1.9, 0.72, 0.13);
const FILL = 0.36; // how much of its paint shows with no light on it, as the destroyer's (gen/shipkit/destroyers.js)
const FIRE = new THREE.Color(3, 1.45, 0.5), FLASH = new THREE.Color(2.2, 1.15, 0.42), HEART = new THREE.Color(5, 4.4, 3.4), BOLT = new THREE.Color(1, 0.6, 0.24);
const _at = new THREE.Vector3(), _spread = { grows: 0 }; // (`grows`: how fast what `spread` gave last does)
const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _p = new THREE.Vector3(), _e = new THREE.Vector3(), _s = new THREE.Vector3(), _q = new THREE.Quaternion(), _turn = new THREE.Quaternion(), _m = new THREE.Matrix4();
const X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);

/** `rounds` of radius `r` and length `long` turned about +z, its nose there, between `from` and `to` of the way along, `arc` of it about +y; one that is part of a round has an inside, `thick` under its face. */
function turned({ r, long, rounds }, from = 0, to = 1, arc = 2 * Math.PI, thick = 0) {
  const at = [], tone = [], normal = [], { paints } = DESTROYERS.hegemony.look, color = new THREE.Color();
  const seg = Math.max(3, Math.round((24 * arc) / (2 * Math.PI)));
  const ring = (i, [t, w], under) => { const a = ((i / seg) - 0.5) * arc, q = Math.max(0.02, r * w - under); return [Math.sin(a) * q, Math.cos(a) * q, (0.5 - t) * long]; };
  const band = (one, two, under) => {
    const slope = Math.atan2((two[1] - one[1]) * r, (two[0] - one[0]) * long), way = under ? -1 : 1;
    color.set(under ? paints.soot : paints[one[2]]);
    for (let i = 0; i < seg; i++) {
      const corners = [[i, one], [i, two], [i + 1, two], [i, one], [i + 1, two], [i + 1, one]];
      for (const [n, round] of under ? corners.reverse() : corners) {
        const a = ((n / seg) - 0.5) * arc;
        at.push(...ring(n, round, under));
        normal.push(way * Math.sin(a) * Math.cos(slope), way * Math.cos(a) * Math.cos(slope), way * Math.sin(slope));
        tone.push(color.r, color.g, color.b);
      }
    }
  };
  for (let j = 0; j < rounds.length - 1; j++) if (rounds[j][0] >= from && rounds[j + 1][0] <= to) { band(rounds[j], rounds[j + 1], 0); if (thick) band(rounds[j], rounds[j + 1], thick); }
  const geometry = new THREE.BufferGeometry();
  for (const [name, list] of [['position', at], ['normal', normal], ['color', tone]]) geometry.setAttribute(name, new THREE.Float32BufferAttribute(list, 3));
  return geometry;
}

/** The turn that lays +z along `way` and +y as near up as it goes: the six come out of it evenly round from there (ordnance.js). */
function lay(way, out) {
  _z.copy(way).normalize();
  _y.set(0, 1, 0).addScaledVector(_z, -_z.y);
  if (_y.lengthSq() < 0.01) _y.set(1, 0, 0).addScaledVector(_z, -_z.x);
  _y.normalize();
  return out.setFromRotationMatrix(_m.makeBasis(_x.crossVectors(_y, _z), _y, _z));
}

/** Every one in `scene`, `small` of the six at once at the most, their fires `effects`' and `ribbons`'. Each frame: `begin`, `add(o)` for each in the pool, `end(dt)`. */
export function createGreatMissiles(scene, effects, ribbons, small) {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.1 });
  material.onBeforeCompile = (shader) => { shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += vColor * ${FILL};`); };
  const made = (name, geometry, most) => {
    const mesh = new THREE.InstancedMesh(geometry, material, most);
    mesh.name = name; mesh.frustumCulled = false; mesh.count = 0;
    scene.add(mesh);
    return mesh;
  };
  const seam = 0.97, rise = R * 0.8, along = (0.5 - SHELL / 2) * LONG; // (where the middle of a piece of the shell lies)
  const line = { r: R * 1.006, long: LONG, rounds: ROUNDS.map(([t, w]) => [t, w, 'soot']) }; // (a seam of it)
  const seams = Array.from({ length: OPENS.count }, (_, i) => turned(line, 0.2, SHELL, 0.05).rotateZ(((i + 0.5) / OPENS.count) * 2 * Math.PI));
  const whole = made('greatMissile', mergeGeometries([turned({ r: R, long: LONG, rounds: ROUNDS }), ...seams]), MOST);
  const shell = made('greatMissileShell', turned({ r: R, long: LONG, rounds: ROUNDS }, 0, SHELL, (seam * 2 * Math.PI) / OPENS.count, 0.4).translate(0, -rise, -along), OPENINGS * OPENS.count);
  const engine = made('greatMissileEngine', turned({ r: R, long: LONG, rounds: ROUNDS }, SHELL, 1), OPENINGS);
  const six = made('greatMissileSmall', turned(SMALL), small);
  const meshes = [whole, shell, engine, six], bolts = createSoftLines(scene, OPENINGS * BOLTS.count, 'greatMissileBolts');
  const open = Array.from({ length: OPENINGS }, () => ({ age: Infinity, at: new THREE.Vector3(), turn: new THREE.Quaternion() }));
  /** Its fire, its middle drawn at `_at`. */
  const fire = (o, long, { glow, ribbon }, wider = 0) => {
    _p.copy(_at).addScaledVector(_z, -long / 2);
    effects.flame(_p, FIRE, glow + wider, 0.04);
    ribbons.follow(o, _p, ribbon);
  };
  /** The bolts of the opening `o`, `went` on from where it was. */
  function ring({ age, at, turn }, went) {
    if (age >= BOLTS.lasts) return;
    const t = age / BOLTS.lasts, out = BOLTS.out * (1 - (1 - t) * (1 - t)), long = BOLTS.long * (1 - 0.6 * t);
    for (let i = 0; i < BOLTS.count; i++) {
      const a = ((i + 0.3 * Math.sin(i * 7.3)) / BOLTS.count) * 2 * Math.PI, far = R + out * (1 + BOLTS.unlike * Math.sin(i * 12.9));
      _x.set(Math.sin(a), Math.cos(a), 0.12 * Math.sin(i * 5.1)).applyQuaternion(turn);
      _p.copy(at).addScaledVector(_z, went).addScaledVector(_x, far);
      bolts.add(_p, _e.copy(_p).addScaledVector(_x, long), BOLT, 2.6 * (1 - t) * (0.7 + 0.3 * Math.sin(i * 3.7)), BOLTS.line);
    }
  }
  return {
    meshes,
    begin() { for (const mesh of meshes) mesh.count = 0; bolts.begin(); },
    add(o) {
      const mesh = o.big ? whole : six;
      if (mesh.count === mesh.instanceMatrix.count) return;
      _at.copy(o.pos); _s.copy(o.vel);
      const off = o.petal ? spread(PETAL.life - o.life, o.room) : 0;
      if (off) { _at.addScaledVector(o.aside, off); _s.addScaledVector(o.aside, _spread.grows); } // (its nose the way it is seen to go)
      lay(_s, _q);
      mesh.setMatrixAt(mesh.count++, _m.compose(_at, _q, _s.setScalar(1)));
      if (o.big) { if (o.life < GREAT_MISSILE.life - CATCHES) fire(o, LONG, GREAT_FIRE); } else fire(o, SMALL.long, SMALL_FIRE, (FLOWER.glow * off) / FLOWER.wide);
    },
    /** `ship` has one lit in its cradle, `t` s from leaving it. */
    lights({ flight: { position, quaternion }, attacks: { cradle: { t } } }) {
      const left = t / GREAT_MISSILE.light;
      _p.fromArray(GREAT_MISSILE.from).addScaledVector(_s.fromArray(WARNS.down), -left); _p.z -= WARNS.ahead;
      effects.flame(_p.applyQuaternion(quaternion).add(position), LAMP, WARNS.to + (WARNS.from - WARNS.to) * left, 0.04);
    },
    /** One opens at `pos`, on its way `dir`. */
    opens({ pos, dir }) {
      const o = open.reduce((a, b) => (b.age > a.age ? b : a));
      o.age = 0; o.at.copy(pos); lay(dir, o.turn);
      effects.flame(pos, FLASH, PARTS.flash, PARTS.flashes);
      effects.flame(pos, HEART, PARTS.heart, PARTS.hot);
    },
    end(dt) {
      for (const o of open) {
        if (o.age >= PARTS.lasts) continue;
        const { age } = o, left = 1 - age / PARTS.lasts, went = (GREAT_MISSILE.speed * (1 - Math.exp(-PARTS.drag * age))) / PARTS.drag;
        _s.setScalar(Math.min(1, left * 2));
        _z.copy(Z).applyQuaternion(o.turn);
        ring(o, went);
        for (let i = 0; i < OPENS.count; i++) {
          _q.copy(o.turn).multiply(_turn.setFromAxisAngle(Z, (i / OPENS.count) * 2 * Math.PI));
          const own = Math.sin(i * 2.7 + 1), gone = PARTS.out * (1 + 0.3 * own) * age * (1 - 0.45 * (age / PARTS.lasts)); // (no two alike)
          _p.set(3 * own * (age / PARTS.lasts) * rise, rise + gone, along).applyQuaternion(_q).add(o.at).addScaledVector(_z, went);
          shell.setMatrixAt(shell.count++, _m.compose(_p, _q.multiply(_turn.setFromAxisAngle(X, -PARTS.turn * (1 + 0.5 * own) * age)), _s));
        }
        engine.setMatrixAt(engine.count++, _m.compose(_p.copy(o.at).addScaledVector(_z, went * 0.7), _q.copy(o.turn).multiply(_turn.setFromAxisAngle(X, 0.8 * age)), _s));
        o.age += dt;
      }
      bolts.end(0);
      for (const mesh of meshes) if (mesh.count) mesh.instanceMatrix.needsUpdate = true;
    },
    dispose() { for (const mesh of meshes) { scene.remove(mesh); mesh.geometry.dispose(); mesh.dispose(); } material.dispose(); bolts.dispose(); },
  };
}
