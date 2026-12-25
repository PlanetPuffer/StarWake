// What an improved part of your capital does in a sector (see docs/superpowers/specs/2026-12-23-capital-tab-design.md, §4):
// its crews are quick from the start, a battle takes a third order and none is dearer than the first, its ward has every
// mate shot down where it flies, and repair and rearm aboard cost half; and none of it while its part is broken.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { REPAIR_TIME } from '../src/sim/capitalraid.js';
import { HURRIED_REPAIR } from '../src/sim/yourcapital.js';
import { bayModel, fetchPrice, hullPointPrice, hurryAboard, hurryPrice, orderPrice, rearmPrice } from '../src/sim/landing.js';
import { createBoard, messageFor } from '../src/ui/messages.js';
import { DT } from './simkit.js';
import { bank, battle, bombed, calm, land, send, squadron, status, toHire, typed, unshield } from './baykit.js';

const mateOf = (sim) => sim.wing.find((w) => w.alive && w.mate);
/** Mate `w` shot down by an enemy's bolt, burned, or broken up by one of `damage`: the events of the step it lands in. */
function shoot(sim, w, damage = 3) {
  if (damage === 3) w.dmg.hull = 1;
  w.dmg.shield = 0;
  const source = sim.enemies.find((e) => e.alive && !e.friendly) ?? sim.spawnEnemy('dart', sim.player.flight.position.clone().addScalar(900));
  sim.projectiles.spawn({ pos: w.flight.position.clone(), vel: w.flight.velocity.clone(), damage, owner: 'enemy', life: 1, radius: 0.6, source: source.id, side: source.side });
  return calm(sim, DT);
}

test('bays improved: a ship taken aboard is ready in 4 s from the start, landing after landing, and hurrying is not sold', () => {
  for (const [levels, takes] of [[{}, REPAIR_TIME], [{ bays: 1 }, HURRIED_REPAIR]]) {
    const sim = squadron({ wing: 2, levels }), [w] = sim.wing;
    assert.ok(sim.callHome(w.id));
    for (let i = 0; i < 40 / DT && sim.home.stowed.length === 0; i++) calm(sim, DT);
    assert.ok(Math.abs(sim.home.stowed[0].repair - takes) < 2 * DT, `${sim.home.stowed[0].repair}`);
    land(sim);
    sim.launch();
    assert.equal(sim.homeStatus().hurried, takes === HURRIED_REPAIR, 'after a landing too');
  }
  const sim = squadron({ levels: { bays: 1 } }), [r, progress] = bank(sim);
  land(sim);
  assert.deepEqual(hurryAboard(r, sim, progress), { ok: false, reason: 'hurried' });
  assert.equal(bayModel(r, sim, progress).home.crews.done, true);
  assert.equal(squadron({ broken: ['bays'], levels: { bays: 2 } }).homeStatus().hurried, false, 'broken, they are as they were');
});

test("improved twice, a battle takes a third order, and every order anywhere is at the first one's price", () => {
  const hires = toHire('compact', ['regular']);
  const whole = battle({ rank: 3, hires }), sim = battle({ rank: 3, hires, levels: { bays: 2 } });
  for (const [s, most] of [[whole, 2], [sim, 3]]) {
    land(s);
    const all = ['bombers', 'elite', 'fighters'], first = all.map((id) => orderPrice(s, id));
    for (const [i, id] of all.slice(0, most).entries()) {
      assert.equal(orderPrice(s, id) > first[i], s === whole && i > 0, `${id}, order ${i + 1}`);
      assert.ok(send(s, id));
    }
  }
  assert.equal(status(whole, 'fighters').reason, 'limit');
  assert.equal(status(sim, 'pilot').reason, 'limit', 'and no fourth');
  const [r, progress] = bank(sim);
  assert.equal(bayModel(r, sim, progress).send.pilots[0].price, 'Three sent');
  const sector = squadron({ wing: 0, rank: 3, levels: { bays: 2 } }), price = (land(sector), orderPrice(sector, 'fighters'));
  assert.ok(send(sector, 'elite'));
  assert.equal(orderPrice(sector, 'fighters'), price, 'in a squadron sector too');
});

test('decks improved: a mate shot down where it flies is home at once, whatever took them, with no pod to fetch and one run to miss', () => {
  for (const damage of [3, 1e6]) {
    const sim = squadron({ wing: 2, mates: 1, levels: { decks: 1 } }), w = mateOf(sim), [r, progress] = bank(sim);
    const [down] = typed(shoot(sim, w, damage), 'wingDown');
    assert.deepEqual([down.how, down.pod], ['gotOut', undefined]);
    assert.match(messageFor(down, sim, createBoard()).news.text, new RegExp(`^${w.callsign} DOWN · .* · GOT OUT$`));
    const { downed } = sim.pilotLog[w.mate.id];
    assert.deepEqual([downed.how, downed.fetched], ['gotOut', true], 'fetched: the bank rolls for nothing (rescue.test.js)');
    land(sim);
    const row = bayModel(r, sim, progress).home.rows.find((x) => x.callsign === w.callsign);
    assert.equal(row.state, 'safe');
    assert.notEqual(row.act, 'fetch');
  }
});

test("the ward has a mate lost aboard with their bay, not one lost as your capital falls or one it did not fly with; broken decks have none", () => {
  const inBay = (levels) => {
    const sim = battle({ mates: 1, levels }), w = mateOf(sim);
    unshield(sim, sim.home.cap);
    land(sim);
    assert.ok(sim.callHome(w.id));
    for (let i = 0; i < 60 && sim.home.stowed.length === 0; i++) calm(sim, 1);
    const part = sim.home.cap.parts.find((p) => p.role === 'bay' && p.mount.bay === sim.home.stowed[0].bay);
    for (let i = 0; i < 5 && part.alive; i++) bombed(sim, part);
    return sim.pilotLog[w.mate.id].downed;
  };
  assert.deepEqual([inBay({}).how, inBay({ decks: 1 }).how, inBay({ decks: 1 }).fetched], ['burned', 'gotOut', true]);
  const gone = (over, lose = () => {}) => {
    const sim = squadron({ wing: 2, mates: 1, levels: { decks: 2 }, ...over }), w = mateOf(sim);
    lose(sim);
    shoot(sim, w);
    return sim.pilotLog[w.mate.id].downed.how;
  };
  assert.equal(gone({}), 'gotOut');
  assert.equal(gone({ broken: ['decks'] }), 'burned');
  assert.equal(gone({}, (sim) => { sim.home = null; }), 'burned');
});

test('improved twice, repair and rearm aboard cost half, and nothing else there does', () => {
  const at = (levels, broken = []) => {
    const sim = squadron({ levels, broken, mates: 1 });
    land(sim);
    return { hull: hullPointPrice(sim), rearm: rearmPrice(sim), hurry: hurryPrice(sim), fighters: orderPrice(sim, 'fighters'), fetch: fetchPrice(sim) };
  };
  const whole = at({ decks: 1 }), half = at({ decks: 2 });
  assert.ok(Math.abs(half.hull / whole.hull - 0.5) < 1e-9);
  assert.ok(Math.abs(half.rearm - 0.5 * whole.rearm) <= 1);
  assert.deepEqual([half.hurry, half.fighters, half.fetch], [whole.hurry, whole.fighters, whole.fetch]);
  assert.ok(Math.abs(at({ decks: 2 }, ['decks']).hull / whole.hull - 1.5) < 1e-9, 'broken, it is dearer whatever was bought');
});
