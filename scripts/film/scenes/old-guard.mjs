// The old guard (src/sim/lastwatch.js, src/sim/guardhelp.js): the dark beacon found, the duel with each of his attacks and its warning, his
// defeat; then, later in a run with your hull low, his words, his coming in, his rail, his swarm and his flares, and his leaving.
import { POST } from '../../../src/sim/oldguard.js';
import { THORNS } from '../../../src/sim/lastwatch.js';
import { engage, f, inShip, point, run, sector, sim, slow, sw, tough, v } from '../kit.js';

const KIT = { primary: 'pulse', secondaries: ['seeker'], shield: 'standard' };
const SKY = 4421, LIT = 77; // the last watch's own sky; and a sector whose star lights a ship well
const STORY = { heard: 16, done: 4, rank: 8, opened: 0, openedIn: 0, waiting: [], relic: 'lamp' };
let done = new Set(), foe = null, last;
/** `act` once, as `u` of the scene has gone. */
const at = (u, when, act) => { if (u >= when && !done.has(when)) { done.add(when); act(); } };
/** `x, y, z` off ship `s`, in its own frame. */
const off = (s, x, y, z) => v(x, y, z).applyQuaternion(s.flight.quaternion).add(s.flight.position);
const him = () => sim.enemies.find((e) => e.guarding) ?? sim.wing.find((w) => w.guard);
const near = (x, y, z, fov = 50) => ({ rigid: true, fov, eye: () => off(him(), x, y, z), at: () => off(him(), 0, 0, -2) });
/** `on` past him along the way to the beacon, `right` of it and `up`. */
const road = (on, right, up) => foe.flight.position.clone().addScaledVector(sim.mission.route.dir, on).addScaledVector(sim.mission.route.across, right).add(v(0, up, 0));
const hits = () => sim.guardHelp.youHit();

// ---------- the duel ----------
/** The last watch's sector, you `far` before him with the star behind you, `left` of his hull and shield. */
function duel(far, left = 1) {
  done = new Set();
  slow(1);
  inShip('wayfarer', KIT);
  sector(7, { sectorSeed: SKY, boss: null, territory: { kind: 'open', sides: ['rogue'] }, mix: { kind: 'lastwatch', wing: 0 } });
  foe = him();
  foe.holdUntil = Infinity;
  const { hullMax, shieldMax } = foe.dmg;
  Object.assign(foe.dmg, { hull: hullMax * Math.min(1, left * 1.4), shield: left < 1 ? 0 : shieldMax });
  if (far) before(far);
}
/** You `far` before him, he facing you. */
function before(far) {
  f.position.copy(off(foe, 0, 0, -far));
  f.velocity.set(0, 0, 0);
  f.throttle = 0;
  point(foe.flight.position);
}
/** You kept `far` before him and facing him; he may fire from now. */
const face = (far) => { const to = off(foe, 0, 4, -far); f.position.lerp(to, 0.08); f.throttle = 0; f.velocity.set(0, 0, 0); point(foe.flight.position); };

// ---------- his help ----------
/** A sector later in a run, your hull at a fifth and the lamp fitted; `here`: he has come, and `seconds` have gone. */
function later(here = true, seconds = 4) {
  done = new Set();
  slow(1);
  inShip('wayfarer', KIT);
  sector(8, { sectorSeed: LIT, boss: null, territory: { kind: 'open', sides: ['rogue'] }, mix: { kind: 'solo', wing: 0 }, voyage: STORY });
  const sun = v(...(sim.plan.star?.pos ?? [0, 400, 900])).sub(f.position).setY(0).normalize().applyAxisAngle(v(0, 1, 0), 0.5);
  point(f.position.clone().addScaledVector(sun, -500)); // the light over your shoulder
  run(6);
  foe = sim.enemies.find((e) => !e.mount);
  if (!foe) throw new Error('nobody to fight');
  tough(foe, 40);
  hold(260);
  if (!here) return;
  come();
  for (let t = 0; t < seconds; t += 0.1) { hold(260); sw.advance(0.1); }
}
/** Your hull under a quarter, till he is on his way. */
function come() {
  const d = sim.player.dmg;
  for (let i = 0; i < 400 && !sim.guardHelp.carried.lamp.came; i++) { d.hull = d.hullMax * (i % 2 ? 0.2 : 0.6); hold(260); sw.advance(1 / 60); }
  d.hull = d.hullMax * 0.2;
  for (let i = 0; i < 200 && !sim.helper; i++) { hold(260); sw.advance(1 / 60); }
  if (!sim.helper) throw new Error('he does not come');
}
/** The one enemy there is held `far` before you, a little `right`. */
function hold(far, right = 30) {
  for (const e of sim.enemies) if (e !== foe) e.alive = false;
  Object.assign(foe, { arrive: null, stun: 99 });
  foe.flight.velocity.set(0, 0, 0);
  foe.flight.position.copy(off(sim.player, right, 6, -far));
  foe.dmg.hull = foe.dmg.hullMax;
}
const calm = (throttle = 0.3) => { f.throttle = throttle; sim.player.dmg.hull = sim.player.dmg.hullMax * 0.2; };
/** `n` missiles after you from behind, `far` off. */
function missiles(n, far) {
  const p = sim.player;
  for (let i = 0; i < n; i++) {
    const pos = off(p, (i - (n - 1) / 2) * 16, 10 + 5 * (i % 2), far);
    sim.ordnance.spawn({ kind: 'missile', pos, vel: f.position.clone().sub(pos).setLength(130), damage: 5, owner: 'enemy', side: 'rogue', life: 9, speed: 130, turnRate: 2, radius: 1, target: p, targetId: p.id, source: -1 });
  }
}

export const SCENES = {
  found: {
    words: 'The last beacon, dark. Somebody stands before it.', seconds: 5, set: () => { duel(0); before(420); },
    fly: () => face(420), fov: 50, rigid: true, eye: (u) => road(-46 + 22 * u, 17 - 6 * u, 5), at: () => road(12, 2, 4),
  },
  rail: {
    words: 'His rails light: then the slug. Break as they do.', seconds: 4.5, ...near(-6, 2.8, -12), set: () => duel(190), fly: () => { face(190); foe.holdUntil = 0; },
  },
  star: {
    words: 'He holds the post: fly round it, not at it', seconds: 5, ...near(8, 4, -19), set: () => duel(150),
    fly: (u) => { face(150); at(u, 0.1, () => { foe.guarding.left = POST.lasts; }); sw.input.fire = u > 0.3; },
  },
  thorns: {
    words: 'Hurt, the living hull on him glows, and throws its thorns', seconds: 4.5, ...near(-7, 3, -12), set: () => { duel(170, 0.5); run(THORNS.every / 2 - 0.2); }, fly: () => { sw.input.fire = false; face(170); },
  },
  seat: { words: 'Near the end he presses you', seconds: 5.5, seat: true, set: () => { duel(170, 0.3); foe.holdUntil = 0; }, fly: () => { f.throttle = 0.4; engage(foe); } },
  beaten: {
    words: '', hud: 'comms', seconds: 8.5, rigid: true, fov: 50, set: () => { duel(70, 0.3); sw.input.fire = false; foe.dmg.hull = 1; sim.projectiles.spawn({ pos: off(foe, 0, 7, 0), vel: v(0, -420, 0), damage: 1e6, owner: 'player', life: 1, radius: 0.6 }); run(1.5); },
    fly: () => { f.velocity.set(0, 0, 0); f.throttle = 0; }, eye: (u) => off(him(), 9 - 4 * u, 4, -17 + 3 * u), at: () => off(him(), 0, 1, 0),
  },
  comes: { words: 'Later, your hull nearly gone', seconds: 5.5, seat: true, set: () => { later(false); come(); }, fly: () => { hold(3000); calm(); } },
  close: { words: 'Amos Hale stays a minute', seconds: 3.5, ...near(7, 2.4, -11), set: () => later(true, 2), fly: () => { hold(3000); calm(); } },
  beside: { words: 'His rail driver, on whom you fight', seconds: 4, ...near(6, 2.6, 11), set: () => later(), fly: () => { hold(230, 20); calm(); hits(); sim.player.target = foe; } },
  swarm: {
    words: 'His small missiles', seconds: 4.5, ...near(-6, 3.6, 12, 56), set: () => { later(); for (const s of him().kit.secondaries) Object.assign(s, { charges: 3, cooldown: 0 }); him().kit.cool = 0; },
    fly: () => { hold(200, 10); calm(); hits(); sim.player.target = foe; },
  },
  flares: {
    words: 'His flares, for missiles after you', seconds: 4.5, rigid: true, fov: 58, set: () => { later(); missiles(6, 230); },
    fly: () => { hold(3000); calm(0.35); }, eye: () => off(sim.player, 6, 13, -62), at: () => off(sim.player, 9, 3, 10),
  },
  leaves: {
    words: '', hud: 'comms', seconds: 5, rigid: true, fov: 50, set: () => later(true, 58), fly: () => { hold(3000); calm(); hits(); },
    eye: () => { if (him()) last = [off(him(), 5, 3, 13), off(him(), 0, 0, -2)]; return last[0]; }, at: () => last[1],
  },
};
