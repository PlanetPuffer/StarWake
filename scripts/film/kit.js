// What a film's scenes are made of: the game put into a state, your ship flown, the camera placed, words and lines drawn
// over the picture. A scene file (scenes/<name>.mjs) imports from here and nowhere else in the kit; film.mjs films it.
//
// A scene: { words, seconds, set(), fly(u), eye(u), at(u), up(), hud: 'comms', seat: true, rigid: true, cut: true, fov }. `set`
// runs once; then each frame `fly` (your ship), `eye` and `at` (the camera's place and what it looks at), with `u` the
// scene's share gone, 0 to 1. `fly` may be left out (your ship parked far off). `seat`: the pilot's own camera and HUD,
// no `eye` or `at` (`hud: false`: its camera alone). `hud: 'comms'` shows the comms. `rigid`: the camera looks straight where `at` says (else it eases
// there); `cut`: it eases, but jumps to a target over 150 away.
import { fillTerritory } from '../../src/sim/territory.js';

/** The page's own, live: the hook (window.starwake), the sim, your ship's flight, the camera, the base fight, Vector3, the camera's place. */
export let sw, sim, f, cam, fight, V, eye;

let aim, words, canvas, airless = false, keeps = false, scale = 1, owed = 0, lines = null, went = null, RATE = 60, FAR = 0;

export const v = (x, y, z) => new V(x, y, z);
export const nose = () => v(0, 0, -1).applyQuaternion(f.quaternion);
const turned = (to, up = v(0, 1, 0)) => f.quaternion.clone().setFromRotationMatrix(new cam.matrix.constructor().lookAt(f.position, to, up));

// ---------- getting the game to a state ----------
const taken = () => { sim = sw.sim; f = sim.player.flight; fight = sim.baseFight; sim.invincible = true; };
const OWN_TRACKS = ['tractor', 'afterburner', 'plating', 'workshop', 'baffles', 'hangar', 'mounts', 'loaders']; // each ship reads its own: without it a figure of its flight is no number
/** From the next sector on you fly `ship` with these at level 5 (secondaries and modules in their slots), for `side` (null: none). */
export function inShip(ship, { primary = 'pulse', secondaries = ['seeker'], shield = 'standard', modules = [], side = null } = {}) {
  const { progress, run } = sw, at = (id) => (id ? { id, level: 5 } : null);
  for (const id of [primary, shield, ...secondaries, ...modules]) progress.items[id] = 5;
  if (ship === 'starwake') { progress.voyage.ship = true; run.given = true; } else progress.fleet[ship] ??= { ...progress.fleet.wayfarer, tracks: { ...Object.fromEntries(OWN_TRACKS.map((t) => [t, 0])), ...progress.fleet.wayfarer.tracks } };
  Object.assign(run, { ship, side, hull: null });
  progress.side = side;
  run.loadouts = { ...run.loadouts, [ship]: { primary: at(primary), secondarySlots: 4, secondaries: secondaries.map(at), shield: at(shield), moduleSlots: 3, modules: modules.map(at), consumables: [null, null, null], abilities: {} } };
}
/** Sector `n` anew: space, no planet, twist, battle or capital unless `changes` says (see main.js jumpToSector). */
export function sector(n = 9, changes = {}) {
  if (!sw.jumpToSector(n, { planet: false, twist: null, battle: null, capital: null, sectorSeed: 4242, ...changes })) throw new Error('jumpToSector refused');
  taken();
}
/** Down to a planet of `biome`, from sector `n` with `changes`. */
export function planet(biome, { n = 9, ...changes } = {}) {
  sector(n, changes);
  for (let i = 0; i < 12 && sw.sim.terrain?.plan.biome !== biome; i++) {
    key('KeyL');
    key('KeyL', false);
    sw.advance(1 / 60);
  }
  if (sw.sim.terrain?.plan.biome !== biome) throw new Error(`no ${biome} planet`);
  taken();
}
/** Down over the gas giant (Tab+Enter): a sector's surface, its works manned. */
export function gasGiant(changes = {}) {
  sector(9, changes);
  for (const [code, down] of [['Tab', true], ['Enter', true], ['Enter', false], ['Tab', false]]) key(code, down);
  if (sw.sim.terrain?.plan.biome !== 'gas') throw new Error('no gas giant');
  taken();
  sw.advance(1 / 60);
}
/** Great walker `id` (or 'diver', an ocean's diving warship, or 'fort', a sky fortress, over a gas giant too) on a planet of `biome`, or where that has no beat for it, on a desert; the rest as planet's. */
export function walker(biome, { id = 'siege', ...changes } = {}) {
  const there = () => (sim.diver ? 'diver' : sim.fort ? 'fort' : sim.walker?.id) === id;
  if (biome === 'gas') gasGiant(changes); else planet(biome, changes);
  for (let i = 0; i < 4 && !there(); i++) {
    for (const [type, code] of [['keydown', 'Tab'], ['keydown', 'Backquote'], ['keyup', 'Backquote'], ['keyup', 'Tab']]) window.dispatchEvent(new KeyboardEvent(type, { code }));
    sw.advance(1 / 60);
    taken();
  }
  if (!there()) throw new Error(`no ${id}`);
}
/** The attack on your base, on the ground at Cairn, by the other navy or `by`; `how` it stands, one of render/base/showing.js BASE_STATES. */
export function attackBase({ n = 12, seed = 4242, by = null, how = 'fight', size = 'assault' } = {}) {
  sector(n, { sectorSeed: seed });
  if (!sw.attackBase(how, by, size)) throw new Error('no attack on the base');
  taken();
}
/** Cairn at peace as you take off: your base in `state` (render/base/showing.js), your ship in the air over it. Keep it under 500 high, or it is in the cloud. */
export function overCairn(state = 'full') {
  sw.showBase(state, 'strip');
  document.querySelector('.dock-launch').click();
  for (let t = 0; sw.takeoff?.phase !== 'air'; t++) { if (t > 60) throw new Error('never took off'); sw.advance(0.5); }
  taken();
}
/** `seconds` later for what only the view moves: Cairn's traffic, birds and water. */
export const later = (seconds) => sw.view.frame(seconds, 1, f.quaternion);
/** Cairn's movers as its glows have them: the time, and the picture of their ways (src/render/base/movers.js). */
const movers = () => { let light = null; sw.gfx.scene.traverse((o) => { if (o.name === 'glows') light = o.material.uniforms; }); return { time: light.uTime.value, data: light.uWays.value.image.data, wide: light.uWays.value.image.width, deep: light.uWays.value.image.height }; };
/** On to second `s` of the round of Cairn's traffic (`tests/tools/cairntraffic.mjs --when`), `round` seconds long. */
export const roundAt = (s, round = 768) => later((((s - movers().time) % round) + round) % round);
/** The mover that is nearest to `at` ([x, y, z]) at second `s` of its round, and where it is as it goes: a function giving a Vector3. */
export function moverBy(at, s) {
  const KEYS = 256, { data, wide, deep } = movers(), how = (row) => data.subarray((row * wide + KEYS * 2) * 4, (row * wide + KEYS * 2) * 4 + 4);
  const place = (row, time = movers().time) => { const [period, phase, , all] = how(row), u = (((time / period + phase) % 1) + 1) % 1 * all, i = Math.floor(u), key = (k) => { const j = k % all, p = ((row + Math.floor(j / KEYS)) * wide + (j % KEYS) * 2) * 4; return v(data[p], data[p + 1], data[p + 2]); }; return key(i).lerp(key(i + 1), u - i); };
  let best = 0, least = Infinity;
  for (let row = 0; row < deep; row += how(row)[3] / KEYS) { const far = how(row)[3] > KEYS ? place(row, s).distanceTo(v(...at)) : Infinity; if (far < least) { least = far; best = row; } }
  return () => place(best);
}
/** Boss `role` (maelstrom, stormfort, ghost, ...) ahead of you in space. */
export function boss(role, { n = 12, ahead = 400, ...changes } = {}) {
  sector(n, { boss: role, ...changes });
  if (!sim.spawnBoss(nose().multiplyScalar(ahead).add(f.position), role)) throw new Error(`no ${role}`);
}
const navies = () => { const side = sw.run.side === 'hegemony' ? 'hegemony' : 'compact'; return [side, side === 'compact' ? 'hegemony' : 'compact']; };
/** A capital raid as it is met: the other navy's capital in its own space, its fighters cleared till it is in. */
export function raid({ n = 9 } = {}) {
  const [side, rival] = navies();
  sector(n, { territory: fillTerritory('rival1', side, rival), mix: { kind: 'solo', wing: 0 }, capital: side === 'compact' ? 'bastion' : 'meridian' });
  for (let i = 0; i < 80 && !sim.capitals.length; i++) { for (const e of sim.enemies) if (!e.mount) e.alive = false; sw.advance(0.25); }
  if (!sim.capitals.length) throw new Error('no capital came');
}
/** Two armies over a strip of desert, `role` as src/sim/groundwar.js ROLES has them (Tab+PgUp). */
export function groundWar(role = 'push', { n = 8, ...changes } = {}) {
  sector(n, changes);
  if (!sw.groundWar(role, n)) throw new Error('no ground war');
  taken();
}
/** A fleet battle against the other navy. */
export function battle({ n = 9, ...changes } = {}) {
  const [side, rival] = navies();
  sector(n, { territory: fillTerritory('rival1', side, rival), mix: { kind: 'battle', wing: 0 }, battle: { rival }, ...changes });
}

// ---------- time ----------
export const run = (seconds) => { for (let t = 0; t < seconds; t += 0.1) sw.advance(0.1); };
/** Your ship parked far off (at the base, out of the fight) and its guns still. */
export const park = (at = v(-500, 700, 900)) => { sw.input.fire = false; f.position.copy(at); f.velocity.set(0, 0, 0); };
/** The base's tower kept whole, and after `keep()` all else of yours. */
const mend = () => {
  if (!fight) return;
  for (const e of keeps ? [...sim.standing, ...fight.guns.guns.map((g) => g.ship)] : [fight.stands.tower]) if (e.alive) e.dmg.hull = e.dmg.hullMax;
};
export const keep = () => { keeps = true; for (const g of fight.guns.guns) g.ship.stun = 400; };
/** Key `code` pressed, or let go. */
export const key = (code, down = true) => window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code }));
/** On, your ship parked, till `done()`; throws past `most` seconds. */
export function until(done, most = 200) {
  let t = 0;
  for (; t < most && !done(); t += 0.1) { park(); mend(); sw.advance(0.1); }
  if (t >= most) throw new Error(`never came in ${most} s: ${done}`);
}
/** The hour at your base (0 to 24), held: noon in every film till a scene says. For a day that goes by, say it each frame, in `fly`. */
export const hour = (h) => sw.day.set(((h % 24) + 24) % 24);
/** Slow motion from here: 0.5 is half speed (the sim steps 60 times a second, so under half it shows). */
export const slow = (k) => { scale = k; };
export const tough = (e, n) => { e.dmg.hull = e.dmg.hullMax *= n; };

// ---------- flying ----------
export const point = (to) => { f.quaternion.copy(turned(to)); sw.aim.reset(f.quaternion); };
/** The aim eased to `to`, the ship following as it does. */
export const steer = (to, ease) => { sw.aim.reset(f.quaternion.clone().slerp(turned(to), ease)); };
/** Autopilot at enemy `e`: led, closing, firing when on it. */
export function engage(e) {
  const d = e.flight.position.distanceTo(f.position), lead = e.flight.position.clone().addScaledVector(e.flight.velocity, d / 420);
  f.throttle = d < 130 ? 0.12 : 0.55;
  steer(lead, 0.5);
  sw.input.fire = e.alive && nose().angleTo(lead.sub(f.position)) < 0.06;
}
/** Your ship put `far` out from `p` on the line from the world's middle, `up` over it and `off` to the side, its nose on it. */
export function from(p, far, up, off) {
  const r = Math.hypot(p.x, p.z), x = p.x / r, z = p.z / r;
  f.position.set(p.x + x * far - z * off, p.y + up, p.z + z * far + x * off);
  point(p);
  f.velocity.copy(nose()).multiplyScalar(50);
}
/** Your ship put `far` behind enemy `e` on its way. */
export function chase(e, far) {
  const way = e.flight.velocity.clone().setY(0).normalize();
  f.position.copy(e.flight.position).addScaledVector(way, -far).add(v(0, 25, 0));
  point(e.flight.position);
  f.velocity.copy(nose()).multiplyScalar(70);
}
/** Your ship where `path(t)` is at `t` seconds, at the path's own speed, banked into its turns. */
export function ride(path, t) {
  const velocity = (at) => path(at + 0.05).sub(path(at - 0.05)).multiplyScalar(10);
  const speed = velocity(t), way = speed.clone().normalize(), then = velocity(t + 0.4).normalize();
  const bank = Math.max(-0.7, Math.min(0.7, (way.x * then.z - way.z * then.x) * 7));
  sw.input.fire = false; f.throttle = 1;
  f.position.copy(path(t)); f.velocity.copy(speed);
  f.quaternion.copy(turned(f.position.clone().add(way), v(0, 1, 0).applyAxisAngle(way, bank)));
  sw.aim.reset(f.quaternion);
  went = way;
}

// ---------- cameras (each a place; `eye` and `at` are any of these) ----------
/** `back` behind your nose and `up`, easing there as you turn. */
export const follow = (back, up) => eye.lerp(f.position.clone().addScaledVector(nose(), -back).add(v(0, up, 0)), 1 - Math.exp(-4.5 / RATE));
/** Fast to your tail on a `ride`; `ahead`, a place on its way. */
export const tail = (back, up) => f.position.clone().addScaledVector(went ?? nose(), -back).add(v(0, up, 0));
export const ahead = (far) => f.position.clone().addScaledVector(went ?? nose(), far);
/** `far` behind `p` as seen from `q`, `up` over it and `off` to its side. */
export function past(p, q, far, up, off = 0) {
  const o = v(p.x - q.x, 0, p.z - q.z).normalize();
  return v(p.x + o.x * far - o.z * off, p.y + up, p.z + o.z * far + o.x * off);
}
/** `far` round `p` from the side away from the world's middle, turned by `turn` radians. */
export function round(p, far, up, turn = 0) {
  const a = Math.atan2(p.x, p.z) + turn;
  return v(p.x + Math.sin(a) * far, p.y + up, p.z + Math.cos(a) * far);
}
/** Straight down on `p` from `high` over it. */
export const above = (p, high) => v(p.x, p.y + high, p.z + 0.1 * high);

// ---------- words and lines over the picture ----------
export const say = (text) => { words.textContent = text; };
/** `paint()` run every frame of this scene, after the camera is placed: where `outline` and `label` are called. */
export const overlay = (paint) => { lines = paint; };
const seen = (x, y, z) => { const p = v(x, y, z).project(cam); return { x: (p.x + 1) * 640, y: (1 - p.y) * 360, before: p.z < 1 }; };
/** A line through `points` ([x, z] at height `y`, or [x, y, z]) over the world. */
export function outline(points, { colour = '#fff', wide = 3, y = 0, dash = [] } = {}) {
  const g = canvas.getContext('2d');
  g.lineJoin = 'round'; g.strokeStyle = colour; g.lineWidth = wide; g.setLineDash(dash); g.beginPath();
  points.forEach((p, i) => { const q = p.length === 3 ? seen(...p) : seen(p[0], y, p[1]); if (i) g.lineTo(q.x, q.y); else g.moveTo(q.x, q.y); });
  g.stroke();
}
export function label(text, [x, y, z], colour = '#fff') {
  const p = seen(x, y, z), g = canvas.getContext('2d');
  if (!p.before) return;
  g.setLineDash([]); g.font = '600 20px system-ui,sans-serif'; g.textAlign = 'center';
  g.lineWidth = 5; g.strokeStyle = 'rgba(0,0,0,.75)'; g.strokeText(text, p.x, p.y);
  g.fillStyle = colour; g.fillText(text, p.x, p.y);
}
/** The haze and clouds gone and the eye seeing far, for a view from high above. */
export function clearAir(on = true) {
  airless = on;
  const fog = sw.gfx.scene.fog;
  if (fog) { fog.was ??= [fog.near, fog.far]; [fog.near, fog.far] = on ? [2e4, 4e4] : fog.was; }
  sw.gfx.scene.traverse((m) => { if (m.isMesh && m.renderOrder === -2) m.visible = !on; });
  cam.far = on ? 12000 : FAR;
  cam.updateProjectionMatrix();
}

// ---------- the reel (film.mjs's side of the kit) ----------
function look(c, u, first) {
  if (!c.seat) {
    const e = c.eye(u);
    if (e !== eye) eye.copy(e);
    const at = c.at(u);
    if (first || c.rigid || (c.cut && at.distanceTo(aim) > 150)) aim.copy(at); else aim.lerp(at, 1 - Math.exp(-4.5 / RATE));
    cam.position.copy(eye); if (c.up) cam.up.copy(c.up()); else cam.up.set(0, 1, 0); cam.lookAt(aim); cam.fov = c.fov ?? 60; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }
  const g = canvas.getContext('2d');
  g.clearRect(0, 0, canvas.width, canvas.height);
  lines?.();
}
function draw() {
  sw.view.redraw();
  if (airless) clearAir(true); // (the redraw brings the air back)
  sw.gfx.render();
}

/**
 * What the game asks of its own sound from here on (film.mjs `--sound`), `[film seconds, name, ...arguments]` each in `calls`, a held sound's only as it changes;
 * `at(seconds)`: the film's clock; `opens()`, a scene set up: what was asked for meanwhile is gone, but for what is held and what began with its last moment.
 */
function listening() {
  const NOT = new Set(['resume', 'suspend', 'finish', 'setHidden', 'setVolume', 'sample', 'playing']), held = {};
  let calls = [], now = 0;
  for (const [name, fn] of Object.entries(sw.audio)) {
    if (typeof fn !== 'function' || NOT.has(name)) continue;
    sw.audio[name] = (...args) => {
      const said = JSON.stringify(args);
      if (!name.startsWith('set')) calls.push([now, name, ...JSON.parse(said), sw.sim.time]);
      else if (held[name] !== said) { held[name] = said; calls.push([now, name, ...JSON.parse(said), sw.sim.time]); }
      return fn(...args);
    };
  }
  return {
    at: (seconds) => { now = seconds; },
    opens() {
      const start = sw.sim.time, late = calls.filter((c) => !c[1].startsWith('set') && c[1] !== 'cut' && start - c.at(-1) < 0.3 && start >= c.at(-1));
      calls = [...Object.entries(held).map(([name, said]) => [0, name, ...JSON.parse(said), 0]), ...late.map((c) => [0, ...c.slice(1)])];
    },
    get calls() { return calls.map((c) => c.slice(0, -1)); },
  };
}

/** The page side of film.mjs: `window.film`, to start a scene of `scenes` and step it; `sound`: and to say what it asked of the game's sound. */
export function roll(scenes, rate, sound = false) {
  sw = window.starwake; cam = sw.gfx.camera; V = cam.position.constructor; RATE = rate; FAR = cam.far;
  eye = new V(); aim = new V();
  words = document.createElement('div');
  words.style.cssText = 'position:fixed;left:0;right:0;bottom:40px;text-align:center;font:600 34px/1.3 system-ui,sans-serif;color:#fff;text-shadow:0 0 3px #000,0 2px 12px #000;z-index:99';
  canvas = Object.assign(document.createElement('canvas'), { width: 1280, height: 720 });
  canvas.style.cssText = 'position:fixed;inset:0;width:1280px;height:720px;z-index:98;pointer-events:none';
  const style = document.createElement('style');
  style.textContent = 'body:not([data-film="on"]):not([data-film="comms"]) #hud, body[data-film="comms"] #hud :is(.top, .deck, .hud-svg, .shots, .warnings, .radar-box) { visibility: hidden !important; }';
  document.body.append(canvas, words);
  document.head.append(style);
  const ears = sound ? listening() : null;
  window.film = {
    /** What the scene now filmed asked of the game's sound. */
    heard: () => ears.calls,
    start(id) {
      const c = scenes[id];
      window.__shotReseed(7); // (a scene comes out the same whatever was filmed before it)
      keeps = false; scale = 1; owed = 0; lines = null; went = null;
      if (airless) clearAir(false);
      sw.input.fire = false;
      say(c.words ?? '');
      const hud = c.seat && c.hud !== false;
      document.body.dataset.film = hud ? 'on' : c.hud || '';
      c.set();
      Object.assign(words.style, hud ? { top: `${c.top ?? (sw.sim.boss ? 92 : 84)}px`, bottom: 'auto' } : { top: 'auto', bottom: '40px' }); // (clear of the HUD, a boss's bar on it; a battle's bars are taller: its scene says `top`)
      sw.loop.setPaused(true);
      look(c, 0, true);
      ears?.opens();
    },
    /** Frames `from` to before `to` of the scene's `frames`; the last of them drawn. */
    steps(id, from, to, frames) {
      const c = scenes[id];
      for (let k = from; k < to; k++) {
        ears?.at(k / RATE);
        if (keeps) mend();
        if (c.fly) c.fly(k / frames); else park();
        for (owed += scale * 60 / RATE; owed >= 1 - 1e-9; owed--) sw.advance(1 / 60);
        if (sw.mode === 'summary') say('');
        look(c, k / frames, false);
      }
      if (!c.seat) draw();
    },
  };
}
