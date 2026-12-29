// The Swarm's last stage (docs/superpowers/specs/2026-12-24-swarm-design.md, "The fourth"): the third command drone falls and
// every light goes out; the fourth wakes and the bar climbs to half; it flies what is left in rounds of the earlier attacks (the drill
// through a rock, the rings with some that clamp on); at half its hull they build the warship, which fires its bow gun, drives at you, sends
// a stream off its deck and fires its side; its heart is reached. The attacks are the game's own; the film picks which, and where you stand for
// each, flies you and aims your shots.
//
//   npm run film -- swarm-fourth <out> --sound
import { boss, f, inShip, key, nose, point, say, sim, steer, sw, v } from '../kit.js';

const BOLT = 420; // how fast your pulse gun's flies, past your own way
let s, t, tale, outside, part, since0;
/** The way from the warship to you, level. */
const out = () => f.position.clone().sub(s.at).setY(0).normalize();
const lost = () => sim.boss === null || !sim.boss?.alive;

/** Nobody else about, and what is yours whole. */
function alone() {
  for (const e of sim.enemies) if (e !== sim.boss && e.mount?.host !== sim.boss) e.alive = false;
  for (const w of sim.wing) w.alive = false;
}
/** The Swarm with the last of its three command drones hurt and some of its drones left, `ahead` of you in open space. */
function meet(ahead = 170) {
  inShip('wayfarer', { primary: 'pulse', secondaries: ['seeker', 'flak'] });
  boss('droneswarm', { n: 12, ahead: 380, sectorSeed: 77, mix: { kind: 'solo', wing: 0 } });
  Object.assign(sim, { waveIndex: sim.waveTotal - 1, phase: 'boss', phaseTimer: 1e9 }); // the boss's own wave; the sim sends no second one after this, which it did not send itself
  for (const rock of sim.asteroids) if (rock.pos.distanceTo(f.position) < 1200) rock.pos.y -= 4000;
  for (const e of [sim.boss, ...sim.boss.parts]) e.arrival = 0;
  s = sim.swarm;
  s.begin('guns');
  for (const k of [0, 1]) s.commands[k].ship.alive = false;
  key('Space', false);
  f.boost = 100;
  const place = f.position.clone(), look = f.quaternion.clone();
  const wait = (seconds) => { for (let k = 0; k < 20 * seconds; k++) { alone(); f.position.copy(place); f.velocity.set(0, 0, 0); f.quaternion.copy(look); sw.aim.reset(look); sw.advance(1 / 20); } };
  wait(9);
  const c = s.commands[2];
  Object.assign(c, { defended: true });
  c.ship.phase = 2;
  s.begin('defend', c);
  wait(1.5);
  c.ship.dmg.hull = 0.16 * c.ship.dmg.hullMax;
  const to = c.pos.clone().sub(place).setY(0).normalize();
  f.position.copy(c.pos).addScaledVector(to, -ahead).add(v(0, 12, 0));
  point(c.pos);
  sw.advance(1 / 20);
  t = 0; tale = {}; outside = null; across = null;
}
/** Flown at `to`, firing when `fires` and on it. */
function fly(to, { ease = 0.12, throttle = 0.35, fires = false, wide = 0.1, boost = false } = {}) {
  f.throttle = throttle;
  steer(to, ease);
  sw.input.fire = fires && nose().angleTo(to.clone().sub(f.position)) < wide;
  key('Space', boost);
}
/** Where to aim for what is at `pos` and moves at `vel`. */
const led = (pos, vel) => pos.clone().addScaledVector(vel.clone().sub(f.velocity), pos.distanceTo(f.position) / BOLT);
const heart = () => led(s.fourth.pos, s.fourth.vel);

/** The film's parts, one after another: `[name, how long, set(), fly(on)]`, each begun by its `set`. */
const at = (x, y, z) => s.at.clone().addScaledVector(s.right, x).addScaledVector(s.up, y).addScaledVector(s.way, z);
/** You put at `place`, looking at `to`, with the way the warship has on it. */
function stand(place, to) {
  f.position.copy(place);
  f.velocity.copy(s.drift);
  point(to);
}
/** The warship picks its next attack now, by where you stand, whatever its last was. */
const sets = () => Object.assign(s.ship, { act: null, side: 0, reload: 0.35, waits: 9, last: null, times: 0, open: 0 });
/** A camera that stands `off` from `of`, and looks there. */
const beside = (of, off, to = of) => ({ eye: () => of().clone().add(off()), at: () => to().clone() });
const you = () => f.position;
const hold = (seconds) => t - since0 < seconds;

const PARTS = [
  ['third', () => {}, (on) => {
    const third = s.commands[2];
    say('Two command drones are down. The third is the last... or so it looks');
    if (on > 3) third.ship.dmg.hull = Math.min(third.ship.dmg.hull, 4);
    fly(led(third.pos, third.vel), { fires: true, throttle: 0.2 });
    return !third.fell;
  }],
  ['dark', () => {}, (on) => {
    say(on > 0.6 ? 'Every light goes out, and the bar is empty' : '');
    fly(s.fourth.pos.clone().lerp(s.commands[2].pos, 0.6), { ease: 0.04, throttle: 0.15 });
    return s.woke === Infinity;
  }],
  ['wakes', () => {}, () => {
    say('A fourth one wakes. The bar climbs back to half');
    fly(s.fourth.pos, { ease: 0.05, throttle: 0 });
    return hold(2.6);
  }],
  ['drill', () => {
    s.begin('drill');
    const rock = sim.asteroids.filter((r) => r.alive && r.hp !== Infinity && !r.structure).sort((a, b) => Math.abs(a.radius - 15) - Math.abs(b.radius - 15))[0];
    tale.rock = rock;
    tale.side = f.position.clone().sub(s.bound).setY(0).normalize().cross(v(0, 1, 0));
    rock.pos.copy(f.position).lerp(s.at, 0.36);
    rock.vel?.set(0, 0, 0);
  }, (on) => {
    const wound = s.act === 'hold' && s.t > 1.4;
    say(on < 3.4 ? 'It flies the rest in rounds. The drill: a light runs up to its point, then it comes' : tale.rock.alive ? 'A rock only holds it for a moment' : 'Boost clear of it, or shoot its point away');
    outside = on > 0.9 ? beside(() => f.position.clone().lerp(s.at, 0.5), () => tale.side.clone().multiplyScalar(150).add(v(0, 52, 0))) : null;
    const away = f.position.clone().addScaledVector(tale.side, wound && !tale.rock.alive ? -100 : 0).add(v(0, wound && !tale.rock.alive ? 40 : 0, 0));
    if (wound && !tale.rock.alive) fly(away, { boost: true, throttle: 1, ease: 0.2 });
    else fly(s.at, { ease: 0.06, throttle: 0 });
    return on < 9 && !(tale.rock && !tale.rock.alive && (tale.broke ??= t) < t - 1.7);
  }],
  ['clamps', () => { f.velocity.set(0, 0, 0); point(s.bound); s.begin('guns'); }, (on) => {
    const { drones } = s.clamps, held = sim.swarm.dragOn(sim.player) < 1, was = tale.held ??= Infinity;
    if (held && was === Infinity) tale.held = t;
    say(drones.length && !held && tale.held === Infinity ? 'Beside the rings, a few blink: they mean to clamp on to your hull' : held ? 'On your hull they slow you' : tale.held < t ? 'Boost or roll, and they are off' : 'The rings again, with something new beside them');
    outside = held || tale.held < t ? beside(you, () => nose().multiplyScalar(26).add(v(12, 5, 0))) : null;
    const [i] = drones;
    fly(i === undefined || held ? f.position.clone().addScaledVector(nose(), 100) : v(s.px[i], s.py[i], s.pz[i]), { ease: 0.07, throttle: held ? 0.8 : 0.1, boost: tale.held < t - 1.6 && tale.held > t - 3 });
    return on < 11 && !(tale.held < t - 3.2);
  }],
  ['build', () => {
    for (const i of s.clamps.drones) s.state[i] = 0;
    const { dmg } = s.fourth.ship;
    dmg.staying.seal = 0;
    dmg.hull = 0.5 * dmg.hullMax + 0.01;
  }, () => {
    const { dmg } = s.fourth.ship;
    if (!s.ship) dmg.hull = Math.min(dmg.hull, 0.5 * dmg.hullMax);
    s.fourth.ship.phase = Math.max(2, s.fourth.ship.phase);
    say('At its last quarter the launch ship is back, and they build a warship round it');
    if (s.ship) {
      const off = tale.off ??= out();
      f.position.copy(s.at).addScaledVector(off, 190).add(v(0, -6, 0));
      f.velocity.copy(s.drift);
      outside = beside(() => at(0, 8, 8), () => s.way.clone().multiplyScalar(150 - 14 * (t - (tale.wide ??= t))).addScaledVector(off, 185).add(v(0, 48, 0)));
    }
    fly(s.at, { ease: 0.05, throttle: 0 });
    return !(s.ship && s.act === 'hold');
  }],
  ['bow', () => { stand(at(14, 10, 330), s.at); sets(); }, (on) => {
    say('Ahead of it: its bow opens, and it fires one heavy gun');
    fly(on > 1.5 ? f.position.clone().addScaledVector(s.right, 60) : s.at, { ease: on > 1.5 ? 0.05 : 0.1, throttle: on > 1.5 ? 1 : 0, boost: on > 1.6 && on < 2.6 });
    return on < 3.6;
  }],
  ['drive', () => { stand(at(30, 34, -330), s.at); sets(); }, (on) => {
    const W = s.ship, comes = on > 0.6 && (W.act !== 'drive' || W.lay > W.tells - 0.6);
    say(comes ? 'Then it drives at you: break aside' : 'Astern of it: it comes round on you, engines up');
    if (comes) tale.away ??= nose().cross(v(0, 1, 0)).normalize();
    outside = comes ? beside(you, () => (tale.look ??= tale.away.clone().multiplyScalar(-90).add(v(0, 80, 0))), () => f.position.clone().lerp(s.at, 0.4)) : null;
    fly(comes ? f.position.clone().addScaledVector(tale.away, 80) : s.at, { ease: 0.12, throttle: comes ? 1 : 0, boost: comes });
    return on < 0.6 || W.act === 'drive' && W.lay < W.tells + 2.6;
  }],
  ['stream', () => { stand(at(0, 225, -20), s.at); sets(); }, (on) => {
    say('Over it or under it: its own drones peel off and dive in a stream');
    fly(s.at, { ease: 0.1, throttle: 0, fires: on > 0.6, wide: 0.3 });
    return on < 4;
  }],
  ['side', () => { stand(at(205, 6, 62), s.at); sets(); }, (on) => {
    say(on < 2.4 ? 'On its beam: the broadside, lit from bow to stern' : 'That side opens as it fires: there is its heart');
    fly(on < 1.4 ? s.at : heart(), { ease: 0.12, throttle: 0.1, fires: on > 1.9, wide: 0.3 });
    return on < 4.2;
  }],
  ['heart', () => { stand(at(10, 26, -210), s.at); Object.assign(s.ship, { act: null, side: 0, reload: 9 }); s.fourth.ship.dmg.staying.seal = 0; s.fourth.ship.dmg.hull = Math.min(s.fourth.ship.dmg.hull, 40); }, (on) => {
    say('Its stern stands open too');
    fly(heart(), { ease: 0.3, throttle: 0.5, fires: true, wide: 0.3 });
    if (on > 1.6) s.fourth.ship.dmg.hull = Math.min(s.fourth.ship.dmg.hull, 3);
    return true;
  }],
];

const last = {
  eye: () => (tale.eye ??= f.position.clone().sub(s.bound).setY(0).setLength(230).add(s.bound).add(v(0, 70, 0))),
  at: () => (tale.at ??= s.bound.clone()),
};
/** The warship comes apart, seen from off it. */
function over() {
  outside = last;
  say('Its heart gone, the ship comes apart');
  f.throttle = 0; sw.input.fire = false; key('Space', false);
}

export const SCENES = {
  fourth: {
    words: '', seconds: 53, hud: 'comms',
    get seat() { return !outside; },
    set: () => { meet(); part = 0; since0 = 0; },
    fly() {
      t += 1 / 60;
      alone();
      document.body.dataset.film = outside ? '' : 'on'; // the HUD with the seat alone
      if (lost()) { over(); return; }
      if (!PARTS[part][2](t - since0) && part < PARTS.length - 1) {
        part++;
        since0 = t;
        outside = null;
        PARTS[part][1]();
      }
    },
    eye: (u) => outside.eye(u), at: (u) => outside.at(u), rigid: true,
  },
};
