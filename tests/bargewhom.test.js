// Whom the prison barge's riot line, broadside and fire drums go for (sim/bargeriot.js, bargebroadside.js, bargefuel.js): a squadmate, who is
// shown and told it is for him and is hit by it; nobody she cannot see; and a decoy, while one flies.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIRE_DRUMS } from '../src/sim/bargefuel.js';
import { warned } from '../src/sim/bossquarry.js';
import { V, forMate, meet, on, said } from './bargelinekit.js';

const FLANK = V(420, -20, 0), ASTERN = V(0, 60, 800), OFF = V(620, 60, -420), SIDE = V(-460, 40, 60);
/** Each attack: where one must be for it, her stage, its word as it begins, who it is for, whether it has gone (not only warned), and how far off `f` it is meant. */
const ATTACKS = {
  line: { at: OFF, stage: 2, word: 'riot', who: (ai) => ai.line.who, gone: (ai) => ai.line.mode === 'stands' && ai.line.t > 5, off: (ai, f) => ai.line.way.angleTo(f.position.clone().sub(ai.line.at)) * 200 },
  broadside: { at: FLANK, stage: 2, word: 'lights', who: (ai) => ai.broadside.who, gone: (ai) => ai.broadside.laid, off: (ai, f) => ai.broadside.at.distanceTo(f.position) },
  fuel: { at: ASTERN, stage: 3, word: 'rattles', who: (ai) => ai.fuel.who, gone: (ai) => ai.fuel.out.length > 0, off: (ai, f) => ai.fuel.out[0].to.distanceTo(f.position) },
};

for (const [what, { at, stage, word, who, gone, off }] of Object.entries(ATTACKS)) {
  test(`${what}: one for a squadmate is his: he is told, warned, and it comes at him and not at you`, () => {
    const m = meet(SIDE, { stage, wants: [what], wing: 1 }), { mate, keeps } = forMate(m, what, at);
    assert.ok(on(m, 25, () => said(m, word).length > 0, { each: keeps }));
    assert.equal(who(m.ai), mate);
    assert.equal(said(m, word)[0].mate, mate.id);
    assert.ok(warned(m.boss, mate, m.sim.time), 'his own flying knows');
    const hull = mate.dmg.hull;
    assert.ok(on(m, 25, () => gone(m.ai), { each: keeps }));
    assert.ok(off(m.ai, mate.flight) < 90, `${off(m.ai, mate.flight).toFixed(0)} off him`);
    assert.ok(off(m.ai, m.sim.player.flight) > 150, 'and well off you');
    const spot = what === 'line' && m.ai.line.at.clone().addScaledVector(m.ai.line.way, 300); // (a wall that walks: he lets it come)
    on(m, 9, () => mate.dmg.hull < hull, { each: () => { keeps(); if (spot) { mate.flight.position.copy(spot); mate.flight.velocity.set(0, 0, 0); } } });
    assert.ok(mate.dmg.hull < hull, 'he is hit');
  });

  test(`${what}: none begins at one cloaked, and one that had not gone is called off as you cloak`, () => {
    const cloak = { stage, wants: [what], loadout: { modules: [{ id: 'cloak', level: 5 }] } }, keys = { modules: [true, false] };
    const m = meet(at, cloak);
    (what === 'line' ? m.ai.waves : m.ai[what]).wait = 1;
    on(m, 0.5);
    on(m, 0.1, () => false, { keys });
    assert.ok(m.sim.player.unseen);
    on(m, 2.5, () => false, { each: () => assert.ok(m.sim.player.unseen, 'still cloaked') });
    assert.equal(said(m, word).length, 0, 'nothing');
    if (what === 'line') return; // hers come out all the same: whom they can see is their own affair
    const late = meet(at, cloak);
    assert.ok(on(late, 5, () => said(late, word).length > 0));
    on(late, 0.1, () => false, { keys });
    on(late, 0.1);
    assert.ok(late.sim.player.unseen);
    assert.equal(late.ai[what].mode, 'rest');
    assert.equal(late.ai.turns.on, null);
    assert.equal(late.ai.turns.last, null, 'it took no turn');
  });

  test(`${what}: it goes for your decoy while one flies`, () => {
    const m = meet(at, { stage, wants: [what] });
    m.sim.player.consumables = [{ id: 'decoy', count: 1 }];
    assert.ok(on(m, 25, () => (what === 'line' ? m.ai.line.mode === 'stands' : said(m, word).length > 0)));
    on(m, 0.05, () => false, { keys: { useConsumable: true } });
    const { flight } = m.sim.decoy;
    m.at.add(V(0, 260, 0));
    assert.ok(on(m, 25, () => (what === 'line' ? m.ai.line.t > 5 : gone(m.ai))));
    assert.ok(m.sim.decoy?.flight === flight, 'it still flies');
    assert.ok(off(m.ai, flight) < off(m.ai, m.sim.player.flight) - (what === 'line' ? 10 : 80), `${off(m.ai, flight).toFixed(0)} off it, ${off(m.ai, m.sim.player.flight).toFixed(0)} off you`);
  });
}

test('those of her line hold their fire at one cloaked', () => {
  const m = meet(OFF, { wants: ['line'], loadout: { modules: [{ id: 'cloak', level: 5 }] } });
  assert.ok(on(m, 20, () => m.ai.line.mode === 'stands'));
  m.at = null; // you wait for it
  assert.ok(on(m, 15, () => m.ai.line.ships.some((s) => s.riot?.fires)), 'they fire');
  on(m, 0.1, () => false, { keys: { modules: [true, false] } });
  on(m, 1.5, () => false, { each: (t) => { if (t > 0.1) assert.ok(m.sim.player.unseen && !m.ai.line.ships.some((s) => s.riot?.fires), 'not one'); } });
});

test('a wingman in a fire is hurt as you are', () => {
  const m = meet(SIDE, { stage: 3, wants: ['fuel'], wing: 1 }), { mate, keeps } = forMate(m, 'fuel', ASTERN);
  assert.ok(on(m, 12, () => m.ai.fuel.out.length > 0 && m.ai.fuel.out[0].t > FIRE_DRUMS.rolls + 1, { each: keeps }));
  const spot = m.ai.fuel.out[0].pos.clone(), hull = mate.dmg.hull;
  on(m, 1, () => false, { each: () => { mate.flight.position.copy(spot); mate.flight.velocity.set(0, 0, 0); } });
  assert.ok(mate.dmg.hull < hull);
});
