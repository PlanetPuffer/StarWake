// The satellite in its place, for pictures alone (nothing of the game reads it): `npm run film -- docs/mockups/satellite/scenes.mjs <out> --stills --at 0.5 --pictures 1`.
// `over`: the fourth level over Cairn with their cruiser, raiders and your ships; `strip...`: it seen from Cairn's strip, by day, by night, and coming down.
import * as THREE from 'three';
import { attackBase, f, hour, park, sim, sw, v } from '../../../scripts/film/kit.js';
import { createKit } from '../../../src/gen/shipkit/kit.js';
import { createRng } from '../../../src/core/rng.js';
import { BASE_SHIP_PAINT } from '../../../src/gen/palettes.js';
import { planShip } from '../../../src/gen/shipplan.js';
import { buildShipMesh } from '../../../src/render/ships.js';
import { createCruiser } from '../../../src/render/cruiser.js';
import { assembleKitShip, paintsOf } from '../../../src/render/kitship.js';
import { YOURS } from './models.js';
import { four } from './yours-a.js';

/** One of the round's models as a thing of the game's own scene, its unit the world's. */
function made(name, draw = null) {
  const model = YOURS.find((m) => m.name === name), k = createKit();
  (draw ?? model.draw)(k);
  const paints = { ...paintsOf(model.palette), ...Object.fromEntries(Object.entries(model.paints ?? {}).map(([slot, hex]) => [slot, new THREE.Color(hex)])) };
  const ship = assembleKitShip({ geometry: k.finish(), flames: null, parts: k.parts }, { palette: model.palette, paints, radius: 36, flame: 0 }), holder = new THREE.Group();
  ship.object.scale.setScalar(model.unit);
  holder.add(ship.object);
  ship.object.traverse((m) => { m.frustumCulled = false; });
  return { holder, ship };
}
const OUT = () => v(0.26, 0.836, 0.483);
let added = [];
const put = (o) => { sw.gfx.scene.add(o); added.push(o); return o; };
const clear = () => { for (const o of added) sw.gfx.scene.remove(o); added = []; };
/** A soft light that always faces you, `wide` across its half. */
const glow = (at, wide, color, strong = 1) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { uColor: { value: new THREE.Color(color) }, uWide: { value: wide }, uK: { value: strong } },
    vertexShader: 'uniform float uWide; varying vec2 vAt; void main() { vAt = position.xy; vec4 at = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); at.xy += position.xy * uWide; gl_Position = projectionMatrix * at; }',
    fragmentShader: 'uniform vec3 uColor; uniform float uK; varying vec2 vAt; void main() { float d = length(vAt), ray = exp(-abs(vAt.x) * 26.0) * exp(-abs(vAt.y) * 5.0) + exp(-abs(vAt.y) * 26.0) * exp(-abs(vAt.x) * 5.0); gl_FragColor = vec4(uColor * uK * (exp(-d * d * 60.0) * 2.4 + exp(-d * 6.0) * 0.5 + ray * 0.35) * smoothstep(1.0, 0.6, d), 1.0); }' }));
  m.position.copy(at); m.frustumCulled = false; m.renderOrder = 2;
  return put(m);
};
/** A burning piece on its way down, its tail back along the way it came. */
function streak(from, to, share, wide, color = 0xff9a40) {
  const head = from.clone().lerp(to, share), way = from.clone().sub(to).normalize(), long = 420 * wide / 9;
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 1, 1, 14, 1, true).translate(0, 0.5, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uColor: { value: new THREE.Color(color) } },
    vertexShader: 'varying float vT; void main() { vT = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform vec3 uColor; varying float vT; void main() { gl_FragColor = vec4(mix(vec3(1.0, 0.85, 0.6), uColor, smoothstep(0.0, 0.3, vT)) * pow(1.0 - vT, 1.6) * 1.5, 1.0); }' }));
  m.position.copy(head); m.scale.set(wide, long, wide); m.quaternion.setFromUnitVectors(v(0, 1, 0), way); m.frustumCulled = false;
  put(m); glow(head, wide * 5, color, 0.9);
}

// ---------- over the planet ----------
const HOLDS = [400, 50, -150]; // where their cruiser stands off it (right, up, toward you)
const turnTo = (to, from) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(from, to, OUT()));
/** The level way toward the sun, a little to one side of it: seen from there, what stands here is lit and has a shaded side. */
function sunward(up) {
  let sun = null;
  sw.gfx.scene.traverse((o) => { if (o.isDirectionalLight && (!sun || o.intensity > sun.intensity)) sun = o; });
  const way = sun.position.clone().sub(sun.target.position).normalize();
  return way.addScaledVector(up, -way.dot(up)).normalize().applyAxisAngle(up, 0.75);
}
const over = (words, eye, look, fov) => ({
  words, seconds: 4, fov, rigid: true, up: OUT,
  set: () => {
    clear();
    attackBase({ n: 8, how: 'full', kind: 'space', by: 'hegemony' });
    const held = f.position.clone();
    for (let n = 0; sim.time < 16 && n < 2000; n++) { sw.input.fire = false; f.position.copy(held); f.velocity.setLength(1); sw.advance(1 / 30); }
    f.position.addScaledVector(OUT(), 9000);
    const up = OUT().normalize(), ahead = sunward(up), side = up.clone().cross(ahead), at = (x, y, z) => up.clone().multiplyScalar(y).addScaledVector(side, x).addScaledVector(ahead, z);
    over.at = at;
    const { holder } = made('a4', (k) => four(k, { aim: 0.02, turn: 0.55 })); // its great gun on their cruiser
    holder.position.copy(at(0, 0, 0)); holder.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, up, ahead)); holder.rotateY(-0.55 + Math.atan2(-HOLDS[0], -HOLDS[2]));
    put(holder);
    const c = createCruiser('bombard');
    c.object.position.copy(at(...HOLDS)); c.object.quaternion.copy(turnTo(at(60, -20, -60), c.object.position)); c.object.rotateY(0.75); c.object.traverse((m) => { m.frustumCulled = false; });
    c.state.charge = 0.8; c.pose(); put(c.object);
    glow(at(258, -72, -96), 46, 0xffd0a0, 1.1);
    // Ships of both sides about it: four of the base's going out at theirs.
    for (const [role, x, y, z] of [['interceptor', -92, 92, 345], ['gunship', -52, 66, 322], ['nightjar', 40, 74, 190], ['wayfarer', -10, -52, 215]]) {
      const w = buildShipMesh(planShip(createRng(3), role), BASE_SHIP_PAINT);
      w.position.copy(at(x, y, z)); w.quaternion.copy(turnTo(at(230, 60, 60), w.position)); w.traverse((m) => { m.frustumCulled = false; }); put(w);
    }
    over.foes = [['dart', 118, 62, 215], ['dart', 146, 50, 190], ['gunboat', 235, 95, 90], ['strafer', 92, 100, 180], ['frigate', 300, -25, 40]].map(([role, x, y, z]) => ({ e: sim.spawnEnemy(role, at(x, y, z), undefined, 5, { side: 'hegemony' }), at: at(x, y, z) }));
  },
  fly: () => {
    for (const { e, at: p } of over.foes) { e.flight.position.copy(p); e.flight.quaternion.copy(turnTo(over.at(0, 0, 0), p)); e.flight.velocity.copy(over.at(0, 0, 0).sub(p).setLength(30)); e.flight.throttle = 1; e.dmg.hull = e.dmg.hullMax; }
  },
  eye: () => over.at(...eye), at: () => over.at(...look),
});

// ---------- from the strip ----------
const STANDS = { far: 2250, high: 0.6, round: 2.42 }; // where it stands in Cairn's sky
const strip = (words, at, show) => ({
  words, seconds: 4, fov: 62, rigid: true,
  set: () => {
    clear();
    attackBase({ n: 8, how: 'full', by: 'hegemony' });
    hour(at);
    const start = sim.time;
    while (sim.time - start < 8) sw.advance(1 / 30);
    park(v(0, 900, 1900));
    const p = v(Math.sin(STANDS.round) * Math.cos(STANDS.high) * STANDS.far, 200 + Math.sin(STANDS.high) * STANDS.far, Math.cos(STANDS.round) * Math.cos(STANDS.high) * STANDS.far);
    show(p, at < 5.5 || at > 18.5);
  },
  fly: () => park(v(0, 900, 1900)),
  eye: () => v(-120, 226, 372), at: () => v(110, 430, -300),
});
/** The fourth level small in the sky, its colours taken toward the sky's, and its light. */
function lit(p, night, times = 1.05) {
  const { holder, ship } = made('a4');
  ship.object.traverse((m) => { if (m.isMesh) { m.material.fog = false; m.renderOrder = -0.5; } });
  holder.scale.setScalar(times); holder.position.copy(p); holder.rotation.y = 0.6; put(holder);
  glow(p.clone().add(v(0, 14, 0)), night ? 105 : 115, 0xfff0d0, night ? 0.8 : 1);
}
export const SCENES = {
  over: over(' ', [-150, 130, 450], [95, -10, -40], 50),
  stripday: strip(' ', 11, lit),
  stripnight: strip(' ', 23, lit),
  stripfalls: strip(' ', 11, (p) => { const down = v(p.x * 0.2 - 500, 120, p.z * 0.3); for (const [dx, dz, s, w] of [[0, 0, 0.42, 11], [160, 60, 0.3, 7], [-190, -40, 0.34, 6], [60, 240, 0.55, 5], [-60, 90, 0.2, 5]]) streak(p.clone().add(v(dx * 0.3, 0, dz * 0.3)), down.clone().add(v(dx * 2.2, 0, dz * 2.2)), s, w); glow(p, 150, 0xffa050, 1); }),
};
