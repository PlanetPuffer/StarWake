// The Swarm's last stage (docs/superpowers/specs/2026-12-24-swarm-design.md, "The fourth"): the third command drone falls and
// every light goes out; the fourth wakes and calls the launch ship back; the drones build a warship round it; a broadside is
// dodged, holes are shot in it, and the command drone in its heart is reached. The fight is the game's own; you are flown and
// your shots are aimed by the film.
//
//   npm run film -- swarm-fourth <out> --sound
import { boss, f, inShip, key, nose, point, say, sim, steer, sw, v } from '../kit.js';

const BOLT = 420; // how fast your pulse gun's flies, past your own way
let s, t, tale, outside, across;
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
/** Seconds since `what` was first so, -1 before it. */
const since = (name, what) => { if (tale[name] === undefined && what) tale[name] = t; return tale[name] === undefined ? -1 : t - tale[name]; };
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

export const SCENES = {
  fourth: {
    words: '', seconds: 47, hud: 'comms',
    get seat() { return !outside; },
    set: () => meet(),
    fly() {
      t += 1 / 60;
      alone();
      document.body.dataset.film = outside ? '' : 'on'; // the HUD with the seat alone
      if (lost()) { this.ends(); return; }
      const third = s.commands[2], fell = since('fell', third.fell), wakes = since('wakes', s.shape === 'wake' || s.shape === 'ship'), back = since('back', s.launch?.back), built = since('built', s.ship && s.act === 'hold');
      if (fell < 0) {
        say('Two command drones are down. The third is the last... or so it looks');
        if (t > 4.5) third.ship.dmg.hull = Math.min(third.ship.dmg.hull, 4);
        fly(led(third.pos, third.vel), { fires: true, throttle: 0.2 });
        return;
      }
      if (wakes < 0) {
        say(fell > 0.8 ? 'Every light goes out' : '');
        fly(s.fourth.pos.clone().lerp(third.pos, 0.6), { ease: 0.04, throttle: 0.15 });
        return;
      }
      if (built < 0) {
        say(back < 0 ? 'Then a fourth one wakes, and lights them again' : back < 3.6 ? 'It calls the launch ship back, with fresh drones' : 'They build a warship round it');
        outside = back > 4.6 ? this.wide : null;
        if (outside) { tale.off ??= out(); f.position.copy(s.at).addScaledVector(tale.off, 190).add(v(0, -6, 0)); f.velocity.copy(s.drift); point(s.at); } // (you have stood off to look at it)
        fly(back < 1.6 ? s.fourth.pos : s.at, { ease: 0.05, throttle: 0 });
        return;
      }
      this.fight(built);
    },
    /** The whole of it, from off its bow, drawing slowly down its side. */
    wide: { eye: () => { const on = t - (tale.wide ??= t); return s.at.clone().addScaledVector(s.way, 165 - 16 * on).addScaledVector(out(), 178).add(v(0, 52 - 7 * on, 0)); }, at: () => s.at.clone().addScaledVector(s.way, 8).add(v(0, 8, 0)) },
    /** From where you were as it lit: you go down under it, and what it fires comes by. */
    dodge: { eye: () => { tale.from ??= f.position.clone().addScaledVector(out(), 62).addScaledVector(s.way, -26).add(v(0, 26, 0)); return tale.from; }, at: () => s.at.clone().lerp(f.position, 0.5) },
    fight(built) {
      outside = built < 0.8 ? this.wide : null;
      const { side } = s.ship, c = s.fourth, { dmg } = c.ship;
      const first = since('first', side !== 0), under = since('under', first > 1.2), over = since('over', under > 2.6), again = since('again', over > 1 && side !== 0), late = since('late', dmg.hull < 0.5 * dmg.hullMax && !(dmg.staying.seal > 0));
      if (under > 0.35 && under < 2.5) outside = this.dodge;
      if (over < 0) { // under its keel as it fires over you
        say(first < 0 ? '' : under < 1.3 ? 'Its side lights from bow to stern, then all of it fires' : 'Under it, over it or past an end: there it cannot reach you');
        if (under < 0) fly(s.at, { ease: 0.06, throttle: 0.2 });
        else fly(s.at.clone().addScaledVector(s.drift, 1).addScaledVector(across ??= out().negate(), 60).add(v(0, -78, 0)), { boost: under < 1.8, throttle: 1, ease: 0.16 });
        return;
      }
      say(again < 0 ? 'Shoot holes in it: each drone you kill drops the armour it holds' : again < 5 ? 'As it fires, that side opens amidships: there is its heart' : late < 0 ? 'The holes close from what is left, and the hull wears thin' : 'Now for the heart');
      fly(again < 0 ? heart().addScaledVector(s.way, 34) : heart(), { fires: true, throttle: 0.3, ease: Math.min(0.55, 0.1 + 0.15 * over), wide: 0.35 });
    },
    ends() {
      since('gone', true);
      outside = this.last;
      say('Its heart gone, the ship comes apart');
      f.throttle = 0; sw.input.fire = false;
    },
    last: { eye: () => { tale.eye ??= f.position.clone().sub(s.bound).setY(0).setLength(230).add(s.bound).add(v(0, 70, 0)); return tale.eye; }, at: () => { tale.at ??= s.bound.clone(); return tale.at; } },
    eye: (u) => outside.eye(u), at: (u) => outside.at(u), rigid: true,
  },
};
