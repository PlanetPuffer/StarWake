// The two guns at your side (sim/twoguns.js), drawn: each a kit model (gen/shipkit/twoguns.js), two draws, placed where the sim has it
// between its steps, its parts and its light as the sim says, its flame as hard as you fly. With them, in one draw, thin half
// rings: round what a gun has hit, in its colour, until the other hits it too; and the blast that sets off, the two winding round into one
// another as they go.
import * as THREE from 'three';
import { FLIGHT_DEFAULTS } from '../sim/flight.js';
import { createKit } from '../gen/shipkit/kit.js';
import { berthOf } from '../gen/shipkit/gunberth.js';
import { restState } from '../gen/shipkit/motion.js';
import { FLAME, GUN_PAINT, LIGHT, MIDDLE, UNIT, drawHalf } from '../gen/shipkit/twoguns.js';
import { easeFlame, flameLength } from './flames.js';
import { flamesOf } from './kitflames.js';
import { assembleKitShip } from './kitship.js';

const built = []; // each gun's shape, kept from sector to sector
/** Draws what is not drawn yet, a gun at a time. */
export function* twoGunShapes() {
  for (const i of [0, 1]) {
    if (built[i]) continue;
    const k = createKit();
    drawHalf(k, i);
    yield;
    built[i] = { geometry: k.finish(), flames: flamesOf(k.engines, { fine: true }), parts: k.parts };
    yield;
  }
}

const NO_HANDS = Object.freeze({ fire: false, aimDir: new THREE.Vector3() });
const RINGS = 24, THICK = 0.026;
const LONG = 0.62;              // seconds a blast's rings take to go out
const MARK = { from: 1.75, to: 1.25, in: 0.25, light: 0.9 }; // a mark's ring, in radii of what it is on: drawn in as it lands
/** The rings each gun throws out of a blast: how wide of it, how bright, from what turn and how far round it goes, and laid over. */
const THROWN = [
  { wide: 1, light: 2.3, from: 0, turns: 1.1, over: 0 },
  { wide: 0.9, light: 0.8, from: 0.25, turns: 1.5, over: 0 },
  { wide: 0.62, light: 1.5, from: 0, turns: -1.7, over: 0 },
  { wide: 0.8, light: 0.9, from: 0.4, turns: 0, over: 1.25 },
];
const COLORS = LIGHT.map((hex) => new THREE.Color(hex)), WHITE = new THREE.Color(1, 1, 1);
const HOT = COLORS.map((c) => c.clone().multiplyScalar(2.4));
const ease = (t) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _turn = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _c = new THREE.Color();
const ACROSS = new THREE.Vector3(1, 0, 0), ALONG = new THREE.Vector3(0, 0, 1);

/** Gun `i`'s own ship, its middle on its holder's. */
function drawnGun(i) {
  const v = assembleKitShip(built[i], { palette: GUN_PAINT[i], radius: 2, flame: FLAME, wounds: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] });
  const holder = new THREE.Group();
  v.object.scale.setScalar(UNIT);
  v.object.position.set(-(i * 2 - 1) * MIDDLE[0], 0, 0);
  holder.add(v.object);
  holder.name = `two guns ${i}`;
  return { ...v, holder, state: restState() };
}

/** The two, joined over the tail of a ship of `plan` as it stands in the hangar. */
export function joinedGuns(plan) {
  for (const _ of twoGunShapes());
  const [x, y, z] = berthOf(plan).joined, pair = new THREE.Group();
  for (const i of [0, 1]) {
    const v = drawnGun(i);
    v.holder.position.set((i * 2 - 1) * x, y, z);
    v.pose(v.state, 0);
    pair.add(v.holder);
  }
  pair.name = 'two guns';
  return pair;
}

/** `sim`'s guns in `scene`; `drawnAt(ship)`: where a ship is drawn now. */
export function createTwoGunsView(sim, scene, effects, drawnAt) {
  for (const _ of twoGunShapes()); // (built by the loading before this, else now)
  const { guns, marks } = sim.twoGuns;
  const views = guns.map((_, i) => drawnGun(i));
  for (const v of views) scene.add(v.holder);
  const rings = new THREE.InstancedMesh(new THREE.TorusGeometry(1, THICK, 5, 40, Math.PI), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }), RINGS);
  rings.setColorAt(0, WHITE);
  rings.frustumCulled = false;
  rings.count = 0;
  rings.name = 'two guns rings';
  scene.add(rings);
  const blasts = Array.from({ length: 2 }, () => ({ at: new THREE.Vector3(), born: -Infinity, wide: 0 }));
  const stood = new THREE.Vector3(), slid = new THREE.Vector3(); // where your ship was drawn as they were placed; how far it is drawn from there
  let flame = 0.3, last = 0, opacity = 1;

  function ring(at, radius, color, light, camera, angle, over = 0) {
    if (rings.count >= RINGS) return;
    _q.copy(camera.quaternion);
    if (over) _q.multiply(_turn.setFromAxisAngle(ACROSS, over));
    _q.multiply(_turn.setFromAxisAngle(ALONG, angle));
    rings.setMatrixAt(rings.count, _m.compose(at, _q, _s.setScalar(radius)));
    rings.setColorAt(rings.count++, _c.copy(color).multiplyScalar(light));
  }

  /** Your ship may be drawn from where it is, dropping out of a jump, or not at all. */
  function follow() {
    const ship = drawnAt(sim.player);
    slid.copy(ship.position).sub(stood);
    stood.copy(ship.position);
    for (const v of views) {
      v.holder.position.add(slid);
      v.holder.visible = sim.player.alive && ship.visible !== false;
    }
  }

  const view = {
    /** Gun `i`'s shot is away, from `pos`: its flash and a wisp of smoke. */
    shot(i, pos, quality) {
      effects.muzzle(null, pos, COLORS[i]);
      effects.flame(pos, HOT[i], 1.7, 0.12);
      if (quality === 'high') effects.smoke(pos, 0.35);
    },
    /** The blast at `pos`, `wide` to its edge. */
    blast(pos, wide, quality) {
      const b = blasts[0].born <= blasts[1].born ? blasts[0] : blasts[1];
      b.at.copy(pos);
      b.wide = wide;
      b.born = sim.twoGuns.time;
      effects.flame(pos, WHITE, wide * 0.2, 0.07);
      for (const i of [0, 1]) for (let n = quality === 'high' ? -2 : 0; n <= (quality === 'high' ? 2 : 0); n++) {
        const a = n * 0.52, s = i ? 1 : -1;
        effects.bounceSpark(_p.set(s * Math.cos(a), Math.sin(a), 0).multiplyScalar(wide * 0.2).add(pos), HOT[i]);
      }
    },
    /** The frames of a jump out, when the sim stands still: they come in and join, by your ship as it is drawn. */
    tow(dt) {
      const { player } = sim;
      sim.twoGuns.towed = true;
      if (dt > 0) sim.twoGuns.step(dt, NO_HANDS, player.primary.shot); // (the first frame after a pause has no time in it)
      view.update(1, dt, opacity);
      stood.copy(player.flight.position);
      follow();
    },
    /** The two as they are drawn, for the tunnel, which only you and they fly. */
    drawn: views.map((v) => v.holder),
    /** `alpha`: how far between the sim's last two steps; `see`: how solid you are drawn (cloaked, less than 1). */
    update(alpha, dt, see) {
      const { player } = sim, speed = player.flight.velocity.length();
      flame = easeFlame(flame, flameLength(speed, dt > 0 ? (speed - last) / dt : 0, FLIGHT_DEFAULTS), dt);
      last = speed;
      for (let i = 0; i < 2; i++) {
        const g = guns[i], v = views[i], st = v.state;
        v.holder.position.lerpVectors(g.prev, g.pos, alpha);
        v.holder.quaternion.slerpQuaternions(g.prevQuat, g.quat, alpha);
        st.act = g.act;
        st.kick = g.kick;
        st.recoil = g.recoil;
        st.charge = g.charge;
        st.feed = g.feed;
        st.pitch = Math.max(-1, Math.min(1, g.vpitch));
        st.yaw = Math.max(-1, Math.min(1, -g.vyaw));
        st.boost = Math.max(0, Math.min(1, (flame - 2.1) / 2));
        v.hull.material.userData.u.uLamp.value = 1 + 0.9 * g.recoil; // its lights run up with the shot
        v.pose(st, flame);
        if (see !== opacity) {
          const m = v.hull.material, thin = see < 1;
          if (m.transparent !== thin) { m.transparent = thin; m.depthWrite = !thin; m.needsUpdate = true; }
          m.opacity = see;
          v.flame.visible = !thin;
        }
      }
      opacity = see;
      stood.copy(drawnAt(player).position);
    },
    /** Once your ship and `camera` are placed: they go where it is drawn, and the rings turn to you. */
    draw(camera) {
      follow();
      const { time } = sim.twoGuns;
      rings.count = 0;
      for (const m of marks) {
        if (m.until <= time || !m.ship.alive || m.ship.hidden) continue;
        const near = MARK.to + (MARK.from - MARK.to) * (1 - ease((time - m.since) / MARK.in)), fade = Math.min(1, (m.until - time) / 0.4);
        ring(drawnAt(m.ship).position, Math.max(2.2, Math.min(9, m.ship.radius)) * (near + 0.1 * m.i), COLORS[m.i], MARK.light * fade, camera, m.i ? -Math.PI / 2 : Math.PI / 2);
      }
      for (const b of blasts) {
        const u = (time - b.born) / LONG;
        if (!(u >= 0 && u < 1)) continue;
        const r = b.wide * (1 - (1 - u) ** 2.6), fade = (1 - u) ** 0.8;
        for (let i = 0; i < 2; i++) for (const t of THROWN) ring(b.at, Math.max(0.01, r * t.wide), COLORS[i], t.light * fade, camera, (i ? -Math.PI / 2 : Math.PI / 2) + t.from + t.turns * u, t.over);
      }
      rings.visible = rings.count > 0;
      if (rings.count === 0) return;
      rings.instanceMatrix.needsUpdate = true;
      rings.instanceColor.needsUpdate = true;
    },
    dispose() { // (their shapes are kept for the next sector's)
      for (const v of views) {
        scene.remove(v.holder);
        v.hull.material.dispose();
        v.flame.material.dispose();
      }
      scene.remove(rings);
      rings.geometry.dispose();
      rings.material.dispose();
      rings.dispose();
    },
  };
  return view;
}
