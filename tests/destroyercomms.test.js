// A destroyer's lines in the comms and the events its own sounds are played at (the destroyers' design §9).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { messageFor } from '../src/ui/messages.js';
import { clearOf, reaches, THICK, WARNINGS } from './warnfight.js';
import { DT, arena, controls, openSpace } from './simkit.js';

/** A destroyer of `side` in open space, you `far` ahead of it and kept whole; a blow is struck by a shot of yours at `at` in its frame, from `out`. */
function under(side, far = 850) {
  const sim = openSpace(arena({ moduleSlots: 0, modules: [] }, {}, 5)), me = sim.player, home = me.flight.position.clone();
  const spawn = () => {
    const made = sim.spawnEnemy(`destroyer${side}`, home.clone(), new Quaternion(), { side });
    made.small.left.fill(Infinity);
    return made;
  };
  let ship = spawn();
  const at = home.clone().add(new Vector3(0, 0, -far));
  const s = { sim, events: [],
    get ship() { return ship; },
    another() { ship = spawn(); },
    step(seconds) {
      for (let t = 0; t < seconds - 1e-9; t += DT) {
        me.flight.position.copy(at); me.flight.velocity.set(0, 0, 0); me.dmg.hull = me.dmg.hullMax;
        if (ship.alive) { ship.flight.position.copy(home); ship.flight.quaternion.identity(); ship.flight.velocity.set(0, 0, 0); }
        sim.step(DT, controls(sim, {}));
        s.events.push(...sim.drainEvents());
      }
    },
    until(what, most = 20) { for (let t = 0; !what() && t < most; t += DT) s.step(DT); assert.ok(what(), `not within ${most} s`); },
    shoot(point, out, damage) {
      const to = new Vector3(...point).add(home), from = new Vector3(...out);
      ship.dmg.shield = 0;
      sim.projectiles.spawn({ pos: to.clone().addScaledVector(from, 60), vel: from.multiplyScalar(-900), damage, owner: 'player', life: 0.2, radius: 0.6, source: me.id });
      s.step(0.2);
    },
    of: (type) => s.events.filter((e) => e.type === type),
    said: () => s.events.map((e) => messageFor(e, sim)?.news?.text).filter(Boolean),
  };
  return s;
}

test("an enemy's arrival is told once, your own side's not at all", () => {
  const theirs = under('compact');
  theirs.step(5);
  assert.equal(theirs.said().filter((t) => t === 'DESTROYER ON THE FIELD').length, 1);
  const ours = under('hegemony');
  ours.ship.friendly = true;
  ours.step(5);
  assert.equal(ours.of('destroyerIn').length, 0);
});

test('two plates of one side gone: its sides are bare, said once', () => {
  const s = under('hegemony');
  for (const plate of s.ship.plates.filter((p) => p.name === 'plate-r2')) plate.off = true;
  s.shoot([19, 2, 8], [1, 0, 0], 60);
  assert.equal(s.said().filter((t) => t === 'ITS SIDES ARE BARE').length, 1);
});

test('its gun and its dish gone are each told, and its end', () => {
  const heg = under('hegemony');
  heg.shoot([0, 7.5, -55], [0, 0, -1], heg.ship.dmg.hullMax * 0.3);
  assert.ok(heg.said().includes('ITS GUN IS OFF · NO MORE RAILGUN'), heg.said().join());
  const com = under('compact', 1200); // (beyond its jamming's reach)
  com.shoot([0, 10, -13], [0, 1, 0], com.ship.dmg.hullMax * 0.3);
  assert.ok(com.said().includes('ITS DISH IS OFF · IT TURNS NOTHING BACK'), com.said().join());
  com.shoot([0, 0, 0], [0, 1, 0], 1e6);
  assert.ok(com.said().includes('DESTROYER DOWN'), com.said().join());
});

test('the next one in the same fight says none of it again, and its dish shot off is still told', () => {
  const s = under('compact', 600);
  const blow = () => { s.shoot([0, 10, -13], [0, 1, 0], s.ship.dmg.hullMax * 0.3); };
  const count = (text) => s.said().filter((t) => t.startsWith(text)).length;
  s.until(() => s.sim.snow);
  blow();
  assert.equal(count('ITS DISH IS DOWN'), 1, s.said().join());
  s.shoot([0, 0, 0], [0, 1, 0], 1e6);
  s.step(1);
  const first = s.ship;
  s.another();
  s.step(5);
  assert.notEqual(s.ship, first);
  assert.equal(count('DESTROYER ON THE FIELD'), 1);
  assert.equal(count('OUR RADAR IS JAMMED'), 1);
  assert.equal(count('ITS DISH IS OFF'), 0);
  blow();
  assert.equal(count('ITS DISH IS OFF'), 1, s.said().join()); // (the radar's line has been said)
});

test('a missile of its salvo tells of its jump once, and one too near to jump tells nothing', () => {
  const s = under('compact', 850);
  s.until(() => s.of('missileLeaps').length >= 1);
  s.step(6);
  assert.equal(s.of('missileLeaps').length, 8);
  const near = under('compact', 200);
  near.until(() => near.of('destroyerHatches').length >= 1);
  near.step(5);
  assert.equal(near.of('missileLeaps').length, 0);
});

test('each of its warnings stands 20 dB clear of the heaviest fight, and none far over the game’s others', () => {
  for (const name of ['a destroyer\'s rail', 'its charge', 'its hatches', 'its great missile', 'its dish']) {
    const by = Object.keys(THICK).map((where) => clearOf(WARNINGS[name], where));
    assert.ok(by.every((one) => reaches(one, 20) && one.mean <= 34), `${name}: ${by.map(({ mean, worst }) => `${mean.toFixed(1)} dB, at worst ${worst.toFixed(1)}`)}`);
  }
});
