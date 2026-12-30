// Rogue space as a run meets it (sim/roguecard.js): its card on the route, the great ships being cut up with the crews at work,
// a watch of gunboats out of the wrecks, the way down, the Breaking Shore at sunrise and one of its yards, and up again to the
// boss. The place's own scenes are rogue-gangs' and shore-fights'. Staged: you cannot be hurt, the sectors are dealt by the
// debug jumps, waves are kept off or skipped where a scene is about other things, and the reactor has little hull.
//
//   npm run film -- rogue-card <out> --sound --mb 12
import { engage, f, inShip, point, sector, sim, steer, sw, taken, v } from '../kit.js';
import * as GANGS from './rogue-gangs.mjs';
import * as SHORE from './shore-fights.mjs';

const at = (a) => v(a[0], a[1], a[2]);
let mark = null;

/** `scene`, cut to its first `seconds` at the pace it was made for, or (`whole`) all of it in that time; `words` under it. */
const cut = (scene, seconds, words, whole = false) => ({ ...scene, seconds, words, fly: (u) => scene.fly(whole ? u : (u * seconds) / scene.seconds) });
const foes = () => sim.enemies.filter((e) => e.alive && !e.friendly && !e.gang);
const nearest = (list) => list.reduce((m, o) => (!m || o.flight.position.distanceTo(f.position) < m.flight.position.distanceTo(f.position) ? o : m), null);

/** Off the route page, left up by the card's scene: by its first way on. */
function leave() {
  if (document.body.dataset.mode !== 'route') return;
  document.querySelector('.route-dest:not([data-base])').click();
  sw.settleJump();
}

/** The route page of a sector that offers rogue space, its card open. */
function route() {
  inShip('wayfarer', { side: 'compact' });
  for (let n = 5; n < 65; n++) {
    sector(n);
    sw.warpToRoute();
    for (const b of document.querySelectorAll('.route-dest')) {
      b.focus();
      if (/ROGUE SPACE/.test(document.querySelector('.route-detail')?.textContent ?? '')) {
        for (const a of document.querySelector('.route-box').getAnimations({ subtree: true })) a.finish();
        return;
      }
    }
  }
  throw new Error('no route offers rogue space');
}

/** The rogues' space with a watch in a wave of it, that wave next. */
function watched() {
  inShip('wayfarer', { side: 'compact' });
  for (let seed = 1; seed < 80; seed++) {
    sector(9);
    sw.rogueSpace(seed, { sector: 9, spaceWaves: 2 });
    taken();
    const wave = sim.waves.findIndex((w) => w.some((g) => g.watch));
    if (wave < 0 || wave > 1) continue;
    for (let i = 0; i < wave; i++) { sim.skipWave(); sim.killAllEnemies(); sw.advance(1); }
    // Over the thick of the wrecks, looking down among them, so that what comes out of them comes up at you in view.
    const pieces = sim.plan.litter.ships.flatMap((s) => s.pieces), middle = pieces.reduce((m, p) => m.add(at(p.pos)), v(0, 0, 0)).multiplyScalar(1 / pieces.length);
    const from = middle.clone().add(v(0, 215, 175)), hold = () => { f.position.copy(from); f.velocity.set(0, 0, 0); f.throttle = 0; point(middle); sw.advance(0.1); };
    for (let t = 0; t < 30 && !foes().some((e) => e.role === 'gunboat'); t += 0.1) hold();
    const first = foes().find((e) => e.role === 'gunboat');
    if (!first) throw new Error('no watch came');
    mark = { from, middle };
    return;
  }
  throw new Error('no watch planned');
}
/** Held over the wrecks while they come out, your nose easing to the thick of them; then your guns on the nearest. */
function meet(u) {
  const guns = foes().filter((e) => e.role === 'gunboat'), e = nearest(guns.length ? guns : foes());
  if (!e) { sw.input.fire = false; return; }
  if (u < 0.6) {
    const them = guns.reduce((m, g) => m.add(g.flight.position), v(0, 0, 0)).multiplyScalar(1 / Math.max(1, guns.length));
    steer(them.lerp(mark.middle, 0.35), 0.04);
    f.position.lerp(mark.from, 0.05);
    f.velocity.set(0, 0, 0);
    f.throttle = 0;
    sw.input.fire = false;
  } else engage(e);
}

/** The space with its waves done, you short of the blue world's air and bound for it. */
function downward() {
  inShip('wayfarer', { side: 'compact' });
  sector(8);
  sw.rogueSpace(3, { sector: 8, spaceWaves: 2 });
  taken();
  for (let i = 0; i < 40 && sim.phase !== 'descend'; i++) { sim.skipWave(); sim.killAllEnemies(); sw.advance(1); }
  if (sim.phase !== 'descend') throw new Error(`no way down, ${sim.phase}`);
  const planet = sim.plan.planets[sim.plan.descent], c = at(planet.pos), from = f.position.clone().sub(c).normalize();
  mark = { c };
  f.position.copy(c).addScaledVector(from, (planet.clear ?? planet.radius * 1.12) + 500);
  point(c);
  f.velocity.copy(c).sub(f.position).normalize().multiplyScalar(120);
}
function diveIn() {
  if (sw.run.leg !== 'space') { if (sim !== sw.sim) taken(); return; }
  steer(mark.c, 0.1);
  f.throttle = 1;
  f.velocity.copy(mark.c).sub(f.position).normalize().multiplyScalar(260);
  sw.input.fire = false;
}

/** Over the shore with its yards broken, you climbing. */
function climbing() {
  inShip('wayfarer', { side: 'compact' });
  sector(8);
  sw.rogueSpace(3, { leg: 'surface', sector: 8 });
  taken();
  sim.invincible = true;
  for (let i = 0; i < 60 && !sim.objective.done; i++) {
    for (const e of sim.enemies) if (e.alive && e.objective) sim.projectiles.spawn({ pos: e.flight.position.clone(), vel: e.flight.velocity.clone(), damage: 1e6, owner: 'player', life: 1, radius: 5 });
    sw.advance(1);
  }
  if (!sim.objective.done) throw new Error('the yards stand');
  for (let i = 0; i < 80 && sw.run.leg === 'surface'; i++) { f.position.y += 80; sw.advance(0.2); }
  if (sw.run.leg !== 'orbit') throw new Error(`not up, ${sw.run.leg}`);
  taken();
  for (let t = 0; t < 30 && !sim.boss; t += 0.1) { f.velocity.set(0, 0, 0); sw.advance(0.1); }
  if (!sim.boss) throw new Error('no boss');
  for (let t = 0; t < 4; t += 0.1) { f.velocity.set(0, 0, 0); sw.advance(0.1); }
  const b = sim.boss.flight.position, back = f.position.clone().sub(b).normalize();
  f.position.copy(b).addScaledVector(back, sim.boss.radius + 330);
  point(b);
  f.velocity.copy(b).sub(f.position).normalize().multiplyScalar(60);
}
function atBoss() {
  const b = sim.boss;
  if (!b?.alive) { sw.input.fire = false; return; }
  steer(b.flight.position, 0.08);
  f.throttle = f.position.distanceTo(b.flight.position) > b.radius + 150 ? 0.7 : 0.2;
  sw.input.fire = true;
}

export const SCENES = (opts) => {
  const gangs = GANGS.SCENES(opts), shore = SHORE.SCENES(opts);
  const scenes = {
    card: { seconds: 6.5, seat: true, hud: false, words: '', set: route, fly: () => {} },
    approach: cut(gangs.approach, 6, 'Great ships, cut up for scrap', true),
    crane: cut(gangs.crane, 5.5, 'The crews work on if you let them be'),
    stir: cut(gangs.stir, 5, 'Shoot at them and they come for you'),
    watch: { seconds: 11, seat: true, words: 'A pack of gunboats, out of the wrecks', set: watched, fly: meet },
    down: { seconds: 4, seat: true, words: 'Then down', set: downward, fly: diveIn },
    come: cut(shore.come, 5, 'The Breaking Shore, at sunrise'),
    reactor: cut(shore.reactor, 7, 'A yard: break its reactor', true),
    die: cut(shore.die, 3.5, 'and its guns die'),
    boss: { seconds: 6.5, seat: true, words: 'Back up: the boss', set: climbing, fly: atBoss },
  };
  return Object.fromEntries(Object.entries(scenes).map(([name, scene]) => [name, { ...scene, set() { leave(); scene.set(); } }]));
};
