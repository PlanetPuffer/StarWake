// The ship you left when you changed sides, against you with all you bought for it (src/sim/oldship.js): what the side screen says before you
// go, your old Bastion jumping in with its crew's line, its plates and platforms out and firing, a plate shot off, its drones mending, its fall.
import { RIVAL_LINES } from '../../../src/sim/voices/rivals.js';
import { lineKey } from '../../../src/sim/voices/heard.js';
import { battle, f, inShip, point, run, sector, sim, sw, v } from '../kit.js';

const LEVELS = { bays: 3, defences: 3, engines: 3, decks: 3 }, OWN = ['foundry', 'armour'];
const OLD = { ships: { hegemony: { levels: LEVELS, own: OWN } }, scars: null };
const click = (s) => document.querySelector(s).click();
const done = new Set();
const at = (u, when, name, act) => { if (u >= when && !done.has(name)) { done.add(name); act(); } };
/** The rival's capital; once it has broken up, as it was. */
const cap = () => (last = sim.capitals.find((c) => c.side !== sim.ship.side) ?? last);
let last = null;
/** `x, y, z` in the rival ship's own frame. */
const by = (x, y, z) => v(x, y, z).applyQuaternion(cap().flight.quaternion).add(cap().flight.position);
/** Which of its flanks the star lights. */
const lit = () => (v(...sim.plan.star.pos).sub(cap().flight.position).dot(v(1, 0, 0).applyQuaternion(cap().flight.quaternion)) > 0 ? 1 : -1);
/** A fleet battle for the Compact against a Bastion the run knows as `foes`, `on` seconds in. */
function meet(foes, on) {
  document.getElementById('dock').hidden = true;
  sw.run.over = false;
  inShip('wayfarer', { side: 'compact' });
  sw.run.foes = foes;
  sw.run.radio.heard = RIVAL_LINES.capitalKnows.any.slice(1).map(lineKey).join(''); // so its crew say the first
  battle({ n: 9, battle: { rival: 'hegemony' }, territory: { kind: 'rival1', sides: ['hegemony'] }, sectorSeed: 4243 });
  document.body.dataset.mode = 'playing';
  run(on);
}
/** Your ship out of the picture, off your own side of the field. */
const aside = () => { f.position.copy(by(-lit() * 900, 300, 300)); f.velocity.set(0, 0, 0); };
/** Your ship at `x, y, z` off its lit flank, still. */
const place = (x, y, z) => { f.position.copy(by(x * lit(), y, z)); f.velocity.set(0, 0, 0); };
/** The nearest to you of what it has out of `kind`. */
const guard = (kind) => cap().guards.filter((g) => g.kind === kind && g.alive).sort((a, b) => a.flight.position.distanceTo(f.position) - b.flight.position.distanceTo(f.position))[0];
let broken = null;
/** The eye along the lit flank from `a` to `b`, looking from `p` to `q`, all in the rival's frame, the lit flank as starboard. */
const along = (a, b, p, q) => {
  const on = (x, y) => (u) => { const [l, m, n] = x.map((k, i) => k + (y[i] - k) * u * u * (3 - 2 * u)); return by(l * lit(), m, n); };
  return { eye: on(a, b), at: on(p, q) };
};

export const SCENES = {
  side: {
    words: 'Before you change sides', seconds: 7,
    set: () => {
      inShip('wayfarer', { side: 'hegemony' });
      sector();
      sw.progress.capitals = { hegemony: { broken: ['defences', 'decks'], levels: LEVELS, own: OWN } };
      sw.run.over = true;
      sw.showRunOver({ sector: 9, capital: { design: 'bastion', broken: ['defences', 'decks'] } }, { still: true });
      click('.ro-capital button');
    },
    fly: (u) => at(u, 0.25, 'open', () => click('.dock-switch')), eye: () => f.position.clone().add(v(0, 5, 20)), at: () => f.position,
  },
  jump: { words: 'You meet your old ship', seconds: 5, set: () => { meet(OLD, 0.1); aside(); }, fly: aside, ...along([620, 120, -760], [560, 150, -640], [0, 0, -60], [0, 0, 0]) },
  line: { words: '', seconds: 5, seat: true, top: 150, set: () => meet(OLD, 4) },
  out: { words: 'Its shield plates and gun platforms are out, against you', seconds: 6, set: () => { meet(OLD, 14); aside(); }, fly: aside, ...along([560, 130, -620], [420, 170, -120], [150, 0, -240], [180, 60, 0]) },
  guns: { words: 'The platforms fire on you as you come near', seconds: 5, seat: true, top: 150, set: () => { meet(OLD, 14); place(520, 210, -160); }, fly: (u) => { place(520 - 60 * u, 210, -160 + 120 * u); point(guard('platform').flight.position); } },
  plate: {
    words: 'Shoot them off, as anyone could shoot off yours', seconds: 6, seat: true, top: 150,
    set: () => { meet(OLD, 14); for (const g of cap().guards) if (g.kind === 'plate') g.hp *= 0.12; place(560, 60, -420); },
    fly: (u) => { const g = guard('plate'); place(560 - 60 * u, 60, -420); if (g) point(g.flight.position); sw.input.fire = u > 0.12 && Boolean(g); },
  },
  drones: {
    words: 'Its repair drones mend a gun you broke', seconds: 7,
    set: () => {
      sw.input.fire = false;
      meet(OLD, 14);
      aside();
      broken = cap().parts.find((p) => p.role === 'pdturret' && p.alive && p.mount.normal.x * lit() > 0.5) ?? cap().parts.find((p) => p.role === 'pdturret' && p.alive);
      cap().shields.clear();
      sim.projectiles.spawn({ pos: broken.flight.position.clone(), vel: cap().flight.velocity.clone(), damage: 1e6, owner: 'player', life: 1, radius: 0.6 });
      run(12);
    },
    fly: aside, eye: () => { const { offset: o, normal: n } = broken.mount; return by(o.x + 46 * n.x, o.y + 46 * n.y + 16, o.z + 46 * n.z - 28); }, at: () => by(...broken.mount.offset.toArray()),
  },
  fall: {
    words: 'It is harder than any other of its kind, and it falls like one', seconds: 9,
    set: () => { meet(OLD, 40); aside(); const c = cap(); for (const [i, p] of c.parts.entries()) if (i % 3 === 0) p.alive = false; c.hullBar.hp = 1; c.core = { hp: 400, left: 20, foe: sim.capitals.find((o) => o !== c).id }; for (let i = 0; i < 40 && !c.fall; i++) { aside(); run(0.5); } c.fall.finish(); run(4); },
    fly: aside, ...along([720, 200, -620], [820, 260, -520], [0, 0, 0], [0, 0, 0]),
  },
};
