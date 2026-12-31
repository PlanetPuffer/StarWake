// The rogues' cruiser as the game flies it (Tab+Space; docs/superpowers/specs/2026-12-30-rogue-cruiser-design.md), alone with you: it runs you
// down shut, opens, glides round you on its jets (from outside and from your seat), shuts and launches; a fin and a gun are shot off it by your
// own guns; badly hurt it leaves; another is broken. Everything is the sim's: only where you hang, when it shuts or is hurt and how much a
// part has left to take are set here.
//
//   npm run film -- rogue-cruiser <out> [--stills] --sound --ratio 1.5 --mb 11
import { f, sector, sim, steer, sw, v } from '../kit.js';

const HUD_WORDS = 84;
let c, stand, t, shots, words, eye, at, pan, done;

const to = (p) => f.quaternion.clone().setFromRotationMatrix(new sw.gfx.camera.matrix.constructor().lookAt(f.position, p, v(0, 1, 0)));
/** A sector's empty space, you still in it, and the cruiser called. */
function begin() {
  sector(9, { sectorSeed: 7, mix: { kind: 'solo', wing: 0 } });
  sim.spawnTimer = Infinity;
  sim.killAllEnemies();
  c = sim.callRogueCruiser();
  if (!c) throw new Error('the cruiser did not come');
  stand = f.position.clone(); t = 0; done = new Set(); eye = v(0, 0, 0); at = v(0, 0, 0); pan = 1;
  words = [...document.body.children].find((e) => e.style.zIndex === '99');
}
/** You hang where you `stand`, your nose on `on`; nothing else flies. */
function hold(on = c.flight.position, ease = 1) {
  for (const e of sim.enemies) if (e.alive && !e.mount && e.role !== 'husk') e.alive = false;
  f.position.copy(stand); f.velocity.set(0, 0, 0);
  if (ease < 1) steer(on, ease); else { f.quaternion.copy(to(on)); sw.aim.reset(f.quaternion); }
}
/** On till `until()`, unfilmed; it throws if that never comes. */
function warm(until) {
  for (let i = 0; !until(); i++) {
    if (i === 7200) throw new Error('it never did that');
    hold(); sw.advance(1 / 60);
  }
}
const once = (what) => !done.has(what) && Boolean(done.add(what));
/** From now on seen from a place standing still in space, `from` away (in its own frame) from where it will be `lead` seconds on; the camera
 * turns after it by `follows` of its way. */
function beside(from, lead, follows) {
  const flight = c.flight, mid = flight.position.clone().addScaledVector(flight.velocity, lead);
  eye.set(...from).applyQuaternion(flight.quaternion).add(mid);
  at.copy(mid); pan = follows;
}
const aimed = () => at.clone().lerp(c.flight.position, pan);
/** Words and view: from your seat (the game's camera, its HUD on) or from outside. */
function view(scene, seat, say) {
  scene.seat = seat;
  document.body.dataset.film = seat ? 'on' : '';
  Object.assign(words.style, seat ? { top: `${HUD_WORDS}px`, bottom: 'auto' } : { top: 'auto', bottom: '40px' });
  words.textContent = say;
}
/** A scene of `seconds` whose `shots` are [from what second, what is done once then]. */
const scene = (seconds, set, list, each) => ({
  seconds, fov: 50, rigid: true, seat: false,
  set() { set(); shots = list; },
  fly() {
    shots.forEach(([from, does], i) => { if (t >= from && once(i)) does(this); });
    each.call(this);
    t += 1 / 60;
  },
  eye: () => eye, at: aimed,
});

/** Your guns on part `p` till it is gone. */
function fire(p) {
  const lead = p.flight.position.clone().addScaledVector(p.flight.velocity, p.flight.position.distanceTo(f.position) / 420);
  hold(lead, 0.35);
  sw.input.fire = p.alive;
}
let fin, gun;
const FAR_OFF = 360;
/** Where to hang to have part `p` clear of the hull: out on its side of it, and ahead. */
function clearOf(p) {
  const nose = v(0, 0, -1).applyQuaternion(c.flight.quaternion), out = p.flight.position.clone().sub(c.flight.position);
  return out.addScaledVector(nose, -out.dot(nose)).normalize().add(nose).setLength(FAR_OFF).add(c.flight.position);
}

export const SCENES = {
  // One piece of the fight, uncut in the sim: only the camera changes.
  hunts: scene(23, () => { begin(); warm(() => c.flight.position.distanceTo(f.position) < 1000); }, [
    [0, (s) => { view(s, false, "The rogues' cruiser. Shut, it runs you down"); beside([-250, 50, -330], 1.7, 0.85); }],
    [4.2, (s) => { view(s, false, 'It brakes, turns its prow on you and opens'); beside([-270, 90, -200], 1.6, 0.7); }],
    [8.8, (s) => { view(s, false, 'Open, it glides round you. Its fins push it'); beside([-280, 120, -200], 2.2, 0.25); }],
    [14, (s) => { view(s, true, 'From your seat'); stand.sub(c.flight.position).setLength(310).add(c.flight.position); }],
    [18.4, (s) => { c.fly.since = Math.max(c.fly.since, c.fly.stay); view(s, false, 'It shuts, and launches'); beside([-330, 50, -60], 1.3, 0.8); }],
  ], () => hold()),
  shot: scene(12.5, () => {
    begin();
    warm(() => c.fly.state === 'glide' && c.fly.act === 1);
    fin = c.parts.find((p) => p.of === 'fin 1'); gun = null;
    stand.copy(clearOf(fin));
    hold(fin.flight.position);
  }, [
    [0, (s) => { view(s, true, 'Shoot off a fin, and it loses that push'); fin.dmg.hull = 45; }],
    [3.6, (s) => { view(s, true, 'And its guns (it fires none yet)'); gun = c.parts.find((p) => p.of === 'gun 4'); gun.dmg.hull = 35; }],
    [6.4, (s) => { c.dmg.hull = 0.14 * c.dmg.hullMax; view(s, false, 'Badly hurt, it shuts and leaves'); beside([-370, 150, -330], 2.2, 0.75); }],
  ], function () {
    if (t < 6.4) c.fly.since = Math.min(c.fly.since, 1.4); // (kept from shutting and running off while you shoot)
    const p = t >= 6.4 ? null : gun ? gun.alive && gun : fin.alive && fin;
    sw.input.fire = false;
    if (p) { stand.lerp(clearOf(p), 0.05); fire(p); } else hold();
    if (t >= 6.4 && once('off') && (fin.alive || gun.alive)) throw new Error(`still on: ${[fin, gun].filter((q) => q.alive).map((q) => `${q.of} hull ${q.dmg.hull.toFixed(1)} off ${q.flight.position.distanceTo(f.position).toFixed(0)} main ${c.dmg.hull.toFixed(0)}/${c.dmg.hullMax}`)}`);
  }),
  breaks: scene(6.5, () => { begin(); warm(() => c.fly.state === 'glide' && c.fly.act === 1); hold(); for (let i = 0; i < 90; i++) { hold(); sw.advance(1 / 60); } }, [
    [0, (s) => { view(s, false, 'Another, broken up. No weapons yet: Tab+Space calls it'); beside([-260, 70, -200], 1.5, 0.6); }],
    [1.1, () => {
      const way = v(0, 1, 0).applyQuaternion(c.flight.quaternion);
      sim.projectiles.spawn({ pos: c.flight.position.clone().addScaledVector(way, 60), vel: way.clone().multiplyScalar(-400), damage: 1e6, owner: 'player', life: 1, radius: 0.6 });
    }],
  ], () => hold()),
};
