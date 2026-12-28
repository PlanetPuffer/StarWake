// The Devilfish's light clings: whoever one of its attacks burns glows with it, and their shield does not begin to come back until
// it fades (docs/superpowers/specs/2026-12-27-devilfish-boss-design.md, "Its light clings").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { applyDamage, clingTo, createDamageable, stepDamageable } from '../src/sim/damage.js';
import { clingsFor } from '../src/sim/devilfishattacks.js';
import { begin } from '../src/sim/devilfishmind.js';
import { messageFor } from '../src/ui/messages.js';
import { bossSim } from './bossquarrykit.js';
import { RAY, SIDES, attacked, ray } from './raykit.js';
import { DT, controls } from './simkit.js';

const LASTS = clingsFor(1); // these fights are of no sector
const wait = (d, seconds) => { for (let k = 0; k < Math.round(seconds / DT); k++) stepDamageable(d, DT); };
/** You with a shield that never gives out, so that every burn is seen on it, and none of its attacks but the one asked for. */
function shielded(options) {
  const kit = ray(options);
  Object.assign(kit.sim.player.dmg, { shield: 5e5, shieldMax: 1e6, regenRate: 30, regenDelay: 3 });
  return kit;
}
/** Shot down, as it happens in a fight. */
function fell(sim, boss) {
  boss.dmg.floor = 0;
  for (let k = 0; k < 40 && boss.alive; k++) {
    boss.dmg.hull = Math.min(boss.dmg.hull, 1);
    if (boss.dmg.staying) boss.dmg.staying.seal = 0;
    sim.projectiles.spawn({ pos: boss.flight.position.clone().add(new Vector3(0, 60, 0)), vel: new Vector3(0, -600, 0), damage: 1e6, owner: 'player', life: 1, radius: 3 });
    for (let n = 0; n < 12; n++) sim.step(DT, controls(sim));
  }
  assert.ok(!boss.alive, 'it falls');
}

test('what clings keeps a shield from beginning to come back, starts afresh with each burn and never adds up', () => {
  const d = createDamageable({ hull: 100, shield: 100, regenDelay: 3, regenRate: 10 });
  applyDamage(d, 50);
  clingTo(d, 7);
  wait(d, 6.9);
  assert.equal(d.shield, 50, 'held past its own wait');
  clingTo(d, 7);
  assert.equal(d.clung, 7, 'afresh, not added');
  wait(d, 6.9);
  assert.equal(d.shield, 50);
  wait(d, 1.1);
  assert.ok(d.clung === 0 && d.shield > 58 && d.shield < 61, `then as ever: ${d.shield.toFixed(1)}`);
  applyDamage(d, 1);
  wait(d, 3.5);
  assert.ok(d.shield > 62, 'a hit without it: its own wait only');
});

test('it lasts longer the later the sector, up to a point', () => {
  const of = [1, 5, 8, 12, 30].map((n) => clingsFor(n));
  assert.ok(of[0] === of[1] && of[1] === of[2] && of[2] < of[3] && of[3] === of[4] && of[4] <= 10, of.join());
});

test('…and nothing else that mends you: a hull that mends itself does, and a shield bought back stays', () => {
  const d = createDamageable({ hull: 100, shield: 100, flesh: 0, regenDelay: 3, regenRate: 10, mend: { wait: 1, rate: 5 } });
  applyDamage(d, 120);
  clingTo(d, 7);
  wait(d, 3);
  assert.ok(d.hull > 88, `its hull mends: ${d.hull.toFixed(1)}`);
  Object.assign(d, { shield: 100, regenTimer: 0 }); // a shield cell
  wait(d, 1);
  assert.equal(d.shield, 100);
});

for (const what of Object.keys(RAY)) test(`the ${what} burns you: its light clings, your shield held until it fades, told once`, () => {
  const kit = shielded({ stage: RAY[what].stage, at: SIDES[0] }), { player } = kit.sim;
  let was = player.dmg.shield, lit = 0, burned = -9, back = null, t = 0;
  const { events } = attacked(kit, what, { watch({ sim }) {
    t += DT;
    const { shield, clung } = sim.player.dmg;
    if (clung > lit) { // (its hull against yours is no burn)
      [burned, back] = [t, null];
      assert.ok(shield < was && clung > LASTS - 0.05 && clung <= LASTS, `afresh: ${clung.toFixed(2)} s`);
    } else if (shield > was) back ??= t - burned;
    [was, lit] = [shield, clung];
  } });
  assert.ok(burned > 0, 'it burned you');
  assert.ok(back === null || back >= LASTS - 0.05, `it came back after ${back?.toFixed(2)} s`);
  for (let k = 0; k < (LASTS + 0.5) / DT; k++) { kit.boss.ai.rest = Infinity; kit.sim.step(DT, controls(kit.sim)); }
  assert.ok(player.dmg.clung === 0 && player.dmg.shield > was, 'and comes back once it has faded');
  assert.equal(events.filter((e) => e.what === 'cling' && e.first).length, 1);
});

test('who dodges it all never meets it: out of each of its attacks, no light clings', () => {
  for (const what of Object.keys(RAY)) {
    const kit = shielded({ stage: RAY[what].stage, at: SIDES[0] });
    attacked(kit, what, { throttle: 0.6, out: true, hands: () => ({ boost: what === 'wrap' }) });
    assert.equal(kit.sim.player.dmg.clung, 0, what);
  }
});

test('a refractor shield is burned like any other, and what it turns back leaves no light on its own', () => {
  for (const what of ['ripple', 'drill', 'whip', 'cross']) {
    const kit = shielded({ stage: RAY[what].stage, at: SIDES[0] }), { sim, boss } = kit;
    sim.player.shield.returnShare = 0.5;
    let most = 0, turned = 0, theirs = 0;
    attacked(kit, what, { watch() {
      most = Math.max(most, sim.player.dmg.clung);
      theirs = Math.max(theirs, boss.dmg.clung, ...boss.parts.map((p) => p.dmg.clung));
      sim.projectiles.forEachActive((b) => { if (b.owner === 'player') { turned++; assert.equal(b.clings, 0, what); } });
    } });
    assert.ok(turned > 0, `${what}: some are turned back`);
    assert.ok(most > LASTS - 0.1, `${what}: its light clings to you`);
    assert.equal(theirs, 0, `${what}: and not to it`);
  }
});

test('it falls with its shots in the air: they burn you still, and leave no light', () => {
  const { sim, boss } = shielded({ stage: 1, at: SIDES[0] });
  for (let k = 0; k < 4; k++) sim.projectiles.spawn({ pos: sim.player.flight.position.clone().add(new Vector3(0, 0, -400 - 10 * k)), vel: new Vector3(0, 0, 150), damage: 5, owner: 'enemy', life: 20, radius: 3, clings: LASTS, source: boss.id });
  boss.ai.rest = Infinity;
  fell(sim, boss);
  assert.equal(sim.projectiles.activeCount > 0, true, 'some still fly');
  let burnt = false;
  for (let t = 0; t < 6; t += DT) { const was = sim.player.dmg.shield; sim.step(DT, controls(sim)); burnt ||= sim.player.dmg.shield < was; assert.equal(sim.player.dmg.clung, 0); }
  assert.ok(burnt, 'they burn you');
});

test('its missiles leave no light on you', () => {
  const { sim, boss } = shielded({ stage: 3, at: SIDES[0] });
  boss.ai.seeks = 0;
  let hits = 0;
  for (let t = 0; t < 60 && hits < 2; t += DT) {
    boss.ai.rest = Infinity;
    const was = sim.player.dmg.shield;
    sim.step(DT, controls(sim));
    if (sim.player.dmg.shield < was) hits++;
    assert.equal(sim.player.dmg.clung, 0);
  }
  assert.ok(hits >= 2, `${hits} hits`);
});

test('it clings to a squadmate as to you, told as theirs; and is off everyone as it falls', () => {
  const sim = bossSim({ boss: 'devilfish', number: 8, wing: 2, mates: 2, tier: 'regular', seed: 3 }), { boss, player, wing } = sim, [mate] = wing, told = [];
  for (const { dmg } of [player, ...wing]) Object.assign(dmg, { hull: 1e6, hullMax: 1e6, shield: 5e5, shieldMax: 1e6 });
  for (let t = 0; t < 60 && mate.dmg.clung === 0; t += DT) {
    if (!boss.ai.act && boss.ai.draws) begin(boss, 'horns', mate, 1);
    sim.step(DT, controls(sim));
    told.push(...sim.drainEvents().filter((e) => e.type === 'ray' && e.what === 'cling' && e.mate === mate.id));
  }
  assert.ok(mate.dmg.clung > 0, 'it clings to them');
  assert.ok(told.length > 0 && told.every((e) => messageFor(e, sim) === null), 'and says nothing of it to you');
  const { shield } = mate.dmg;
  for (let t = 0; t < 4; t += DT) { boss.ai.rest = Infinity; boss.ai.act = boss.ai.caught = null; sim.step(DT, controls(sim)); assert.ok(mate.dmg.shield <= shield, 'their shield is held as yours is'); }
  clingTo(player.dmg, 5);
  fell(sim, boss);
  assert.deepEqual([player, ...sim.wing].map((s) => s.dmg.clung), [player, ...sim.wing].map(() => 0));
});

test('its first is told in the comms, never in the middle of the screen', () => {
  const { sim, boss } = ray(), say = (more) => messageFor({ type: 'ray', id: boss.id, what: 'cling', pos: boss.flight.position, ...more }, sim);
  assert.ok(say({ first: true }).news && !say({ first: true }).centre);
  assert.equal(say(), null);
});
