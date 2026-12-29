// The ship you left when you changed sides, met as an enemy (src/sim/capitalstate.js meetShip): what the side screen says before you go, your
// old Bastion jumping in with its crew's line, close along what you bought for it, and a rival's scars from the battle before.
import { RIVAL_LINES } from '../../../src/sim/voices/rivals.js';
import { lineKey } from '../../../src/sim/voices/heard.js';
import { battle, f, inShip, run, sector, sim, sw, v } from '../kit.js';

const LEVELS = { bays: 3, defences: 3, engines: 3, decks: 3 }, OWN = ['foundry', 'armour'], ALL = ['bays', 'defences', 'engines', 'decks'];
const OLD = { ships: { hegemony: { levels: LEVELS, own: OWN } }, scars: null };
const click = (s) => document.querySelector(s).click();
const done = new Set();
const at = (u, when, name, act) => { if (u >= when && !done.has(name)) { done.add(name); act(); } };
const cap = () => sim.capitals.find((c) => c.side !== sim.ship.side);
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
/** The eye along the lit flank from `a` to `b`, looking from `p` to `q`, all in the rival's frame, the lit flank as starboard. */
const along = (a, b, p, q) => {
  const on = (x, y) => (u) => { const [l, m, n] = x.map((k, i) => k + (y[i] - k) * u * u * (3 - 2 * u)); return by(l * lit(), m, n); };
  return { eye: on(a, b), at: on(p, q) };
};

export const SCENES = {
  side: {
    words: 'Before you change sides', seconds: 8,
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
  line: { words: '', seconds: 7, seat: true, top: 150, set: () => meet(OLD, 4) },
  flank: { words: 'All you bought for it: the shield plates and platforms laid up on its hull', seconds: 7, set: () => { meet(OLD, 14); aside(); }, fly: aside, ...along([330, 60, -420], [330, 70, 60], [120, 0, -220], [130, 0, 60]) },
  bow: { words: 'It fights whole and at ordinary strength, and uses none of it', seconds: 6, set: () => { meet(OLD, 14); aside(); }, fly: aside, ...along([170, 190, -560], [210, 230, -160], [10, 40, -340], [20, 50, 0]) },
  broke: {
    words: 'Break parts of a rival’s ship, and it goes home', seconds: 4,
    set: () => { meet({ ships: {}, scars: null }, 14); aside(); for (const p of cap().parts.filter((q) => q.role === 'bay').slice(0, 4)) p.alive = false; run(3); }, fly: aside, ...along([420, 90, -420], [400, 100, -300], [150, -10, -170], [150, -10, -150]),
  },
  again: { words: 'Meet it again in the same war, and the scars are there', seconds: 7, set: () => { meet({ ships: {}, scars: { side: 'hegemony', broken: ALL } }, 14); aside(); }, fly: aside, ...along([400, 90, -420], [390, 120, 260], [150, -10, -170], [130, 10, 220]) },
  far: { words: '', seconds: 4, set: () => { meet({ ships: {}, scars: { side: 'hegemony', broken: ALL } }, 14); aside(); }, fly: aside, ...along([640, 240, 520], [820, 260, 420], [0, 0, 60], [0, 0, 20]) },
};
