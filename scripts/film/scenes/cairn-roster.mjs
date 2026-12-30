// Who comes with the dropships in the attack on your base (src/sim/baseroster.js): a raid, an assault and a siege over Cairn, each dropship with its escort
// named as it comes, an escort fought off, others at their work over the town, and the sky above. For a change to who comes.
import { attackBase, engage, eye, f, fight, follow, from, hour, nose, park, past, point, say, sim, sw, tough, v } from '../kit.js';

let ship, leader, foe, last;
const NAMES = { strafer: 'Strafers', dart: 'Darts', frigate: 'a Missile frigate', gunboat: 'a Gunboat', aegis: 'an Aegis', tether: 'a Tether' };
const escorts = () => fight.fliers.filter((e) => e.alive && e.escorting);
const flier = (role, fits = () => true) => fight.fliers.find((e) => e.alive && e.role === role && !e.escorting && fits(e)) ?? null;
const town = () => v(0, 235, 0);
const flat = (p) => Math.hypot(p.x, p.z);
/** What flies beside the dropship, its lead first. */
function named() {
  const roles = escorts().filter((e) => e.escorting === ship).map((e) => e.role);
  return [...new Set(roles)].map((r) => (r === 'strafer' && roles.filter((o) => o === r).length === 1 ? 'a Strafer' : r === 'dart' && roles.filter((o) => o === r).length === 1 ? 'a Dart' : NAMES[r])).join(' and ');
}
/** On till `done()`, a picture only each half second, your ship parked and the tower kept: a search flies many seconds. */
function skip(done, most) {
  for (let t = 0; t < most; t += 0.5) {
    if (done()) return true;
    park();
    fight.stands.tower.dmg.hull = fight.stands.tower.dmg.hullMax;
    sw.advance(0.5);
  }
  return false;
}
/** The first attack of `size` by `by` whose first escort one of `leads` leads, its dropship still high. */
function escorted(size, by, leads) {
  for (let seed = 4242; seed < 4272; seed++) {
    attackBase({ size, by, seed });
    hour(12);
    if (!skip(() => escorts().length > 0, 90)) continue;
    const [lead] = escorts();
    if (!leads.includes(lead.role) || lead.escorting.flight.position.y < 330) continue;
    ship = lead.escorting;
    leader = lead;
    last = lead.flight.position.clone();
    for (const e of escorts()) tough(e, 6);
    return;
  }
  throw new Error(`no ${size} with an escort led by ${leads}`);
}
/** The attack on till a flier of `role` fits. */
function wait(role, fits, by = 'hegemony') {
  for (let seed = 4242; seed < 4254; seed++) {
    attackBase({ size: 'siege', by, seed });
    hour(12);
    if (!skip(() => flier(role, fits), 180)) continue;
    foe = flier(role, fits);
    tough(foe, 8);
    return;
  }
  throw new Error(`no ${role}`);
}
/** The escort's lead, or where it last was. */
const leadAt = () => (leader.alive ? last.copy(leader.flight.position) : last);
/** The dropship and all of its escort, from ahead of it and over it. */
const wide = (u) => v(0, 0, -1).applyQuaternion(ship.flight.quaternion).multiplyScalar(135 - 20 * u).add(ship.flight.position).add(v(0, 40, 0));
/** Close by `e` of the escort, ahead of it and to one side, so that its shape reads. */
const close = (e, u) => v(14, 8, -24 + 4 * u).applyQuaternion(e.flight.quaternion).add(e.flight.position);
/** A kind of attack comes: all of them, then its lead near, then one of those with it. */
function arrives(kind, size, by, leads, far = wide) {
  let mate = null, now = 0;
  const shown = () => (now < 0.34 ? null : now < 0.68 || !mate?.alive ? leader : mate);
  return {
    seconds: 9, cut: true, rigid: true, fov: 40,
    set: () => { now = 0; escorted(size, by, leads); mate = escorts().find((e) => e.escorting === ship && e !== leader) ?? null; say(`${kind}: beside the dropship, ${named()}`); },
    eye: (u) => { now = u; return shown() ? close(shown(), u) : far(u); },
    at: () => (shown() ?? ship).flight.position.clone(),
  };
}
/** From the ground by the town, looking up. */
const ground = () => v(ship.flight.position.x * 0.6, 245, ship.flight.position.z * 0.6);

export const SCENES = {
  above: {
    seconds: 6, cut: true,
    set: () => {
      attackBase({ size: 'siege', by: 'hegemony', kind: 'space' }); hour(12);
      for (let t = 0; t < 20; t += 0.5) { park(); sw.advance(0.5); }
      say('Their attack on Cairn, seen from space above it');
      foe = sim.enemies.filter((e) => e.alive).sort((a, b) => b.radius - a.radius)[0];
      from(foe.flight.position, 165, 30, 30); eye.copy(f.position).add(v(0, 12, 40));
    },
    fly: () => { point(foe.flight.position); f.throttle = 0.5; sw.input.fire = false; },
    eye: () => follow(20, 8), at: () => foe.flight.position.clone(),
  },
  raid: arrives('A raid', 'raid', 'hegemony', ['strafer', 'gunboat']),
  assault: arrives('An assault', 'assault', 'compact', ['aegis'], ground),
  off: {
    seconds: 10,
    set: () => {
      escorted('assault', 'hegemony', ['strafer', 'gunboat', 'frigate']);
      say(`Fly at the dropship and its escort turns on you: ${named()}`);
      tough(ship, 8); for (const e of escorts()) { tough(e, 0.035); e.dmg.shield = 0; }
      from(leadAt(), 65, 10, 15); eye.copy(f.position).add(v(0, 14, 40));
    },
    fly: () => { const e = escorts().find((o) => o.escorting === ship) ?? ship; if (e === ship) say('Its escort is fought off'); engage(e); if (f.position.distanceTo(e.flight.position) < 40) f.throttle = 0.15; },
    fov: 30, eye: () => follow(19, 6), at: () => f.position.clone().addScaledVector(nose(), 45),
  },
  siege: arrives('A siege', 'siege', 'hegemony', ['tether', 'frigate']),
  gunboat: {
    seconds: 6, cut: true,
    set: () => { wait('gunboat', (e) => e.raid && flat(e.flight.position) < 320 && e.flight.position.y < 360); say('Another Gunboat goes for your guns'); },
    fly: () => park(),
    rigid: true, fov: 30, eye: (u) => past(foe.flight.position, town(), 26 - 6 * u, 9, 10 - 5 * u), at: () => foe.flight.position.clone(),
  },
  frigate: {
    seconds: 6, cut: true,
    set: () => { wait('frigate', (e) => e.raid && flat(e.flight.position) < 380); say('A Missile frigate shells the base from off'); },
    fly: () => park(),
    rigid: true, fov: 30, eye: (u) => past(foe.flight.position, town(), 26 - 6 * u, 9, 12), at: () => foe.flight.position.clone(),
  },
};
