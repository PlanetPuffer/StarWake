// The rogues' cruiser as the game flies it (Tab+Space; docs/superpowers/specs/2026-12-30-rogue-cruiser-design.md), alone with you: it runs you
// down shut, opens, glides round you on its jets (from outside and from your seat), shuts and launches; a fin and a gun are shot off it by your
// own guns; badly hurt it leaves; another is broken. Everything is the sim's: only where you hang, when it shuts or is hurt and how much a
// part has left to take are set here.
//
//   npm run film -- rogue-cruiser <out> [--stills] --sound --ratio 1.5 --mb 11
import { f, sector, sim, steer, sw, v } from '../kit.js';

const HUD_WORDS = 84, ROAM_OFF = 330, LEFT = 17, FAR_BEHIND = 1300;
let c, stand, t, shots, words, eye, at, pan, done, opening;

const to = (p) => f.quaternion.clone().setFromRotationMatrix(new sw.gfx.camera.matrix.constructor().lookAt(f.position, p, v(0, 1, 0)));
/** Nothing else flies. */
const alone = () => { for (const e of sim.enemies) if (e.alive && !e.mount && e.role !== 'husk') e.alive = false; };
/** A sector's empty space, you still in it, and the cruiser called. */
function begin() {
  sector(9, { sectorSeed: 7, mix: { kind: 'solo', wing: 0 } });
  sim.spawnTimer = Infinity;
  sim.killAllEnemies();
  c = sim.callRogueCruiser(9);
  if (!c) throw new Error('the cruiser did not come');
  stand = f.position.clone(); t = 0; done = new Set(); opening = 0; eye = v(0, 0, 0); at = v(0, 0, 0); pan = 1;
  words = [...document.body.children].find((e) => e.style.zIndex === '99');
}
/** You hang where you `stand`, your nose on `on`; nothing else flies. */
function hold(on = c.flight.position, ease = 1) {
  alone();
  f.position.copy(stand); f.velocity.set(0, 0, 0);
  if (ease < 1) steer(on, ease); else { f.quaternion.copy(to(on)); sw.aim.reset(f.quaternion); }
}
/** You fly, weaving: your nose swings to one side of it and the other, and up and down, and you keep about `ROAM_OFF` from it. */
function roam() {
  alone();
  const to = c.flight.position.clone().sub(f.position), away = to.length();
  to.normalize().applyAxisAngle(v(0, 1, 0), 0.5 * Math.sin((2 * Math.PI * t) / 5));
  to.y += 0.18 * Math.sin((2 * Math.PI * t) / 3.3);
  steer(to.add(f.position), 0.1);
  f.throttle = Math.max(0.15, Math.min(1, 0.55 + (away - ROAM_OFF) / 250));
}
/** On till `until()`, unfilmed; it throws if that never comes. */
const warm = (until) => {
  for (let i = 0; !until(); i++) {
    if (i === 7200) throw new Error('it never did that');
    hold(); sw.advance(1 / 60);
  }
};
const once = (what) => !done.has(what) && Boolean(done.add(what));
/** From now on seen from a place standing still in space, `from` away (in its own frame) from where it will be `lead` seconds on; the camera
 * turns after it by `follows` of its way. */
function beside(from, lead, follows) {
  const flight = c.flight, mid = flight.position.clone().addScaledVector(flight.velocity, lead);
  eye.set(...from).applyQuaternion(flight.quaternion).add(mid);
  at.copy(mid); pan = follows;
}
/** The camera drawn after it, to `from` of it: it may run ahead, never out of sight. */
function keepBy(from) {
  eye.lerp(v(...from).applyQuaternion(c.flight.quaternion).add(c.flight.position), 0.025);
  pan += (1 - pan) * 0.05;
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
  hunts: scene(29, () => { begin(); warm(() => c.flight.position.distanceTo(f.position) < 1000); }, [
    [0, (s) => { view(s, false, "The rogues' cruiser. Shut, it runs you down"); beside([-250, 50, -330], 1.7, 0.85); }],
    [4.2, (s) => { view(s, false, 'It brakes, turns its prow on you and opens'); beside([-270, 90, -200], 1.6, 0.7); }],
    [8.8, (s) => { view(s, false, 'Open, it glides round you. Its fins push it'); beside([-280, 120, -200], 2.2, 0.6); }],
    [14, (s) => { view(s, true, 'From your seat'); }],
    [LEFT, (s) => {
      f.position.sub(c.flight.position).setLength(FAR_BEHIND).add(c.flight.position);
      view(s, false, 'Left behind, it shuts and launches after you'); beside([-330, 50, -60], 1.3, 0.8);
    }],
  ], function () {
    if (t < 8.8) { hold(); return; }
    roam();
    if (t < LEFT && c.fly.state === 'glide') c.fly.since = Math.min(c.fly.since, 5); // (not off before you have left it behind)
    else if (t > LEFT && c.fly.state === 'opens') opening += 1 / 60;
    if (t >= LEFT && !done.has('again')) keepBy([-330, 50, -60]);
    if (opening > 1.6 && once('again')) view(this, true, 'It opens again, near you');
    if (t > 28.9 && !done.has('again')) throw new Error(`it did not open again: ${c.fly.state}`);
  }),
  shot: scene(12.5, () => {
    begin();
    warm(() => c.fly.state === 'glide' && c.fly.act === 1);
    fin = c.parts.find((p) => p.of === 'fin 1'); gun = null;
    stand.copy(clearOf(fin));
    hold(fin.flight.position);
  }, [
    [0, (s) => { view(s, true, 'Shoot off a fin, and it loses that push'); fin.dmg.hull = 28; }],
    [3.6, (s) => { view(s, true, 'And its guns (it fires none yet)'); gun = c.parts.find((p) => p.of === 'gun 4'); gun.dmg.hull = 25; }],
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
