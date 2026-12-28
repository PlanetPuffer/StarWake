// The sky fortress's fight taken apart (src/sim/fortfight.js, fortattacks.js): what wakes it, how it breaks, what it pays, each attack with its sign and its way out, and what it launches.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { FORT } from '../src/gen/fortplan.js';
import { ANSWER, ATTACKS } from '../src/sim/fortattacks.js';
import { closedBy } from '../src/sim/targeting.js';
import { walkerPay } from '../src/sim/walkerfight.js';
import { messageFor } from '../src/ui/messages.js';
import { hangBeside, openSky, stay, strike, told, breakFans } from './fortkit.js';

const FAR = [700, Math.PI / 2, 0];

test('it leaves you alone: near its targets, or 300 off, nothing of it fires and nothing is launched; it says once that it is there', () => {
  const sim = openSky(), { fort } = sim, events = stay(sim, 40, hangBeside(sim, 320, 1.2, 60));
  assert.equal(fort.mode, 'work');
  assert.deepEqual([told(events, 'fired').length, told(events, 'launched').length, fort.fighters], [0, 0, 8]);
  assert.equal(events.filter((e) => e.type === 'chatter' || e.type === 'comms' || JSON.stringify(e).includes('Sky fortress up there')).length > 0, true);
});

test('it turns on you when you hit it, or come within 250; 900 off for ten seconds and it goes back, hurt as it is', () => {
  const near = openSky();
  stay(near, 0.5, hangBeside(near, 200, 0.4, 120));
  assert.equal(near.fort.mode, 'fight');
  const sim = openSky(), { fort } = sim;
  strike(sim, fort.fans[0], 30);
  stay(sim, 1, hangBeside(sim, ...FAR));
  assert.equal(fort.mode, 'fight');
  assert.ok(fort.fans[0].dmg.hull < fort.fans[0].dmg.hullMax);
  const hurt = fort.fans[0].dmg.hull, events = stay(sim, 11, hangBeside(sim, 1300, 2, 0));
  assert.equal(fort.mode, 'work');
  assert.equal(told(events, 'calm').length, 1);
  assert.equal(fort.fans[0].dmg.hull, hurt);
});

test('a fan is hit through its duct from any side, and your wing does it no harm at its work', () => {
  for (const way of [[0, 1, 0], [0, -1, 0], [1, 0, 0], [0, 0, 1]]) for (let i = 0; i < 4; i++) {
    const sim = openSky(), fan = sim.fort.fans[i], from = way[0] ? [FORT.fans[i].side, 0, 0] : way[2] ? [0, 0, Math.sign(FORT.fans[i].at[2])] : way;
    strike(sim, fan, 20, 'wing', from);
    stay(sim, 0.4, hangBeside(sim, ...FAR));
    assert.equal(fan.dmg.hull, fan.dmg.hullMax, 'your wing hurt it at its work');
    strike(sim, fan, 20, 'player', from);
    stay(sim, 0.4, hangBeside(sim, ...FAR));
    assert.ok(fan.dmg.hull < fan.dmg.hullMax, `fan ${i} from ${from}: the shot never reached it`);
  }
});

test('its core is sealed till two fans are gone; then it sinks 90, launches no more, and is hit from below', () => {
  const sim = openSky(), { fort } = sim, y = fort.body.flight.position.y;
  strike(sim, fort.core, 50, 'player', [0, -1, 0]);
  stay(sim, 0.5, hangBeside(sim, ...FAR));
  assert.equal(fort.core.dmg.hull, fort.core.dmg.hullMax);
  assert.equal(closedBy(sim, fort.core), 'sealed');
  const events = breakFans(sim, 2);
  assert.equal(told(events, 'falls').length, 1);
  stay(sim, 12, hangBeside(sim, ...FAR));
  assert.ok(Math.abs(y - fort.body.flight.position.y - 90) < 0.5);
  assert.equal(closedBy(sim, fort.core), null);
  assert.ok(Math.abs(fort.remains() - fort.opensAt) < 0.01, 'the bar is not at its mark as its core is bare');
  const { fighters } = fort, later = stay(sim, 20, hangBeside(sim, 400, 1, 0));
  assert.equal(told(later, 'launched').length, 0);
  assert.equal(fort.fighters, fighters);
  for (const way of [[0, -1, 0], [1, 0, 0], [0, -0.4, -1]]) {
    const had = fort.core.dmg.hull;
    strike(sim, fort.core, 50, 'player', way);
    stay(sim, 0.4, hangBeside(sim, ...FAR));
    assert.ok(fort.core.dmg.hull < had, `from ${way}: the shot never reached it`);
  }
});

test('its pay: a fifth with each of the first two fans, all the rest with the core, whatever still stands; one hull patch; nothing blocks the gate for it', () => {
  for (const first of [0, 1, 3]) {
    const sim = openSky(), { fort } = sim, whole = 10 * walkerPay(8), from = sim.score, pays = [];
    breakFans(sim, 2 + (first === 3 ? 1 : 0), (e) => pays.push(e));
    if (first === 1) { fort.guns[0].dmg.hull = 1; strike(sim, fort.guns[0], 60); stay(sim, 0.4, hangBeside(sim, ...FAR)); assert.equal(fort.turrets[0].alive, false); }
    assert.equal(sim.score - from, Math.round(whole * 0.4));
    stay(sim, 10, hangBeside(sim, ...FAR));
    fort.core.dmg.hull = 1;
    strike(sim, fort.core, 60, 'player', [0, -1, 0]);
    const events = stay(sim, 0.5, hangBeside(sim, ...FAR));
    assert.equal(sim.score - from, whole);
    assert.equal(told(events, 'broken').length, 1);
    assert.equal(sim.pickups.filter((p) => p.alive && p.kind === 'hull').length, 1);
    assert.ok([...fort.fans, ...fort.guns, fort.core].every((p) => !p.alive));
    assert.ok(!sim.solidHulls.includes(fort.body), 'what is gone is still solid');
    stay(sim, 10, hangBeside(sim, ...FAR));
    assert.ok(fort.settled);
  }
});

/** The first of each thing told while you hang at a place, once it fights. */
function firsts(sim, seconds, place) {
  strike(sim, sim.fort.fans[0], 1);
  const when = {};
  stay(sim, seconds, place, (now) => { for (const e of now) if (e.type === 'fort') when[e.what === 'fired' ? `${e.gun} fired` : e.what] ??= sim.time; });
  return when;
}

test('each attack is for its own place, and shows itself for its whole warning first', () => {
  const { table } = openSky().fort.attacks;
  for (const [name, place, others] of [
    ['guns', [330, 1.2, 0], ['beam', 'rockets', 'missiles']], ['flak', [440, 2, 0], ['beam', 'rockets', 'missiles']],
    ['rockets', [350, 0.8, 260], ['beam']], ['missiles', [120, 0.8, 330], ['beam']], ['beam', [120, 2, -200], ['rockets', 'missiles']],
  ]) {
    const sim = openSky(), when = firsts(sim, 14, hangBeside(sim, ...place)), fired = name === 'beam' ? when.beamed : when[`${name} fired`];
    assert.ok(fired - when[name] >= table[name].warn - 1 / 30, `${name}: ${fired} after ${when[name]}`);
    for (const o of others) assert.equal(when[o], undefined, `${o} at ${place}`);
  }
});

test('its rests shorten by three tenths a fan, its warnings never', () => {
  const every = (gone) => {
    const sim = openSky(), at = [], warned = [];
    if (gone) breakFans(sim, gone);
    strike(sim, sim.fort.guns[3], 1);
    stay(sim, 40, hangBeside(sim, 900, 2, 60), (now) => { for (const e of now) if (e.type === 'fort') { if (e.what === 'flak') warned.push(sim.time); if (e.what === 'fired' && e.gun === 'flak' && at.length < warned.length) at.push(sim.time); } });
    return { gap: (warned.at(-1) - warned[0]) / (warned.length - 1), warn: Math.min(...at.map((t, i) => t - warned[i])) };
  };
  const [whole, two] = [every(0), every(2)];
  assert.ok(two.gap < whole.gap - 0.6, `${whole.gap} then ${two.gap}`);
  assert.ok(two.warn >= ATTACKS.flak.warn - 0.04 && whole.warn >= ATTACKS.flak.warn - 0.04);
});

test('hurt badly, a fan lost or a quarter of its core, it answers at once with all it has, each still shown first, and it is said once', () => {
  const sim = openSky(), far = hangBeside(sim, 330, 2, 20), { fort } = sim, { of, core } = ANSWER, said = [], see = (now) => { for (const e of told(now, 'answers')) said.push(messageFor(e, sim)?.news.text ?? null); };
  strike(sim, fort.fans[0], 1);
  stay(sim, 1, far, see);
  assert.equal(said.length, 0);
  /** What it does in the 4 s after `hurt()`: each attack's warning, and what it let go, when. */
  const after = (hurt) => {
    const from = sim.time, when = {}, busy = { ...fort.attacks.lit };
    hurt();
    stay(sim, 4, far, (now) => { see(now); for (const e of now) if (e.type === 'fort') when[e.what === 'fired' ? `${e.gun} fired` : e.what] ??= sim.time - from; });
    return { when, busy };
  };
  const wear = () => { fort.core.dmg.hull -= core * fort.core.dmg.hullMax; };
  for (const hurt of [() => { fort.fans[0].dmg.hull = 1; strike(sim, fort.fans[0], 60); }, () => { fort.fans[1].dmg.hull = 1; strike(sim, fort.fans[1], 60); }, wear, wear, wear]) {
    const { when, busy } = after(hurt);
    for (const name of of) if (name !== 'rockets' && busy[name] < 0) { // (rockets are for whoever is over it, and what is under way goes on)
      assert.ok(when[name] < 1, `${name}: ${JSON.stringify(when)}`);
      assert.ok(when[`${name} fired`] - when[name] >= fort.attacks.table[name].warn - 1 / 30, JSON.stringify(when));
    }
  }
  assert.equal(said.length, 5);
  assert.match(said[0], /FIRES EVERYTHING/);
  assert.deepEqual(said.slice(1), [null, null, null, null]);
});

test('its beam follows you, stands, burns down to the ground and comes round after you slowly: stay and it hits once, fly straight on and it does not', () => {
  for (const goes of [0, 90]) {
    const sim = openSky(), place = hangBeside(sim, 60, 1, -230), at = new Vector3(), { fort } = sim;
    strike(sim, fort.fans[0], 1);
    let from = null, hits = 0, seen = 0, burnt = null;
    for (const g of fort.guns) g.alive = false; // (its beam alone)
    fort.turrets.forEach((g) => { g.alive = false; }); fort.flak.alive = false;
    stay(sim, 9, () => {
      const { beam } = fort.attacks;
      if (!beam && !burnt) return place();
      from ??= sim.time;
      return at.copy(place()).addScaledVector(new Vector3(1, 0, 0), goes * (sim.time - from));
    }, (now) => { const { beam } = fort.attacks; if (beam) seen++; if (beam?.burns > 0) { burnt = { y: beam.to.y - sim.terrain.surfaceAt(beam.to.x, beam.to.z) }; } hits += now.filter((e) => e.type === 'playerHit').length; }, { goes });
    assert.ok(seen > 60 && burnt.y < 5, 'it stops short of the ground');
    assert.equal(hits, goes ? 0 : 1, `flying ${goes}`);
  }
});

test('it launches two at a time, 12 s apart, never more than four up, and eight in all; none before it is woken', () => {
  const sim = openSky(), { fort } = sim, out = [];
  strike(sim, fort.fans[0], 1);
  let most = 0;
  stay(sim, 90, hangBeside(sim, 850, 2, 80), (now) => {
    for (const e of now) if (e.type === 'fort' && e.what === 'launched') out.push([sim.time, sim.enemies.find((s) => s.id === e.ship).role]);
    most = Math.max(most, fort.attacks.ships.filter((s) => s.alive).length);
    if (sim.time > 40) for (const s of fort.attacks.ships) s.alive = false;
  });
  assert.equal(out.length, 8);
  assert.equal(fort.fighters, 0);
  assert.equal(most, 4);
  assert.deepEqual(new Set(out.map(([, role]) => role)), new Set(['dart', 'strafer']));
  assert.ok(Math.abs(out[2][0] - out[0][0] - 12) < 0.1 && out[1][0] - out[0][0] < 1.5, `${out[2][0] - out[0][0]}`);
});

test('its shots are not stopped by its own hull, and nothing of it hurts it', () => {
  for (const place of [[330, 1.2, 40], [900, 2, -150], [150, 0.8, 330], [700, 3, 0]]) {
    const sim = openSky();
    strike(sim, sim.fort.fans[0], 1);
    let shells = 0, near = 0;
    stay(sim, 12, hangBeside(sim, ...place), (now) => { for (const e of now) if (e.type === 'burst' && e.kind === 'flak') { shells++; if (e.pos.distanceTo(sim.fort.body.flight.position) < 120) near++; } });
    assert.ok(shells >= 4, `${shells} shells burst, ${place}`);
    assert.equal(near, 0, `${near} burst on it, ${place}`);
    assert.ok(sim.fort.guns.every((g) => g.dmg.hull === g.dmg.hullMax));
  }
});

/** The fight on till `done()`, you at `at()` and wingman `mate`, if any, at `his()`: the steps' new shots by `seen(shot)`. */
function on(sim, done, at, { mate = null, his = null, seen = null, seconds = 60 } = {}) {
  const known = new Set();
  sim.projectiles.forEachActive((b) => known.add(b));
  for (let t = 0; t < seconds && !done(); t += 1 / 60) stay(sim, 1 / 60, () => {
    if (mate?.alive) { mate.flight.position.copy(his()); mate.flight.velocity.set(0, 0, 0); mate.dmg.hull = mate.dmg.hullMax; }
    return at();
  }, () => { if (seen) sim.projectiles.forEachActive((b) => { if (!known.has(b)) { known.add(b); seen(b); } }); });
  assert.ok(done(), 'never came');
}
/** You alone with one wingman over or under it: its `name` begun and for him. */
function forHim(name, at, his) {
  const sim = openSky({ wing: 1 }), { fort } = sim, [mate] = sim.wing;
  strike(sim, fort.fans[0], 1);
  const { rests } = fort.attacks;
  on(sim, () => { for (const k of Object.keys(rests)) if (k !== name) rests[k] = 5; return fort.attacks.lit[name] > 0.3; }, at(sim), { mate, his: his(sim) });
  assert.equal(fort.core.ai.marks[name].on, mate);
  return { sim, fort, mate };
}

test('you cloak as its rockets leave: the rest go where you were, not after you', () => {
  const sim = openSky(), { fort } = sim, from = hangBeside(sim, 250, 1, 200), to = hangBeside(sim, 420, 2.4, 60), offs = [];
  strike(sim, fort.fans[0], 1);
  on(sim, () => fort.rockets.spent > 0.2, from);
  const was = sim.player.flight.position.clone();
  on(sim, () => fort.rockets.spent === 1, () => { sim.player.cloaked = true; return to(); }, { seen: (b) => { if (b.owner === 'enemy' && b.kind === 'rocket') offs.push(b.vel.angleTo(was.clone().sub(b.pos))); } });
  assert.ok(offs.length >= 4 && offs.every((a) => a < 0.12), offs.map((a) => a.toFixed(2)).join());
});

test('its beam shown for a wingman who is lost burns where it was laid: it never turns on you', () => {
  const { sim, fort, mate } = forHim('beam', (s) => hangBeside(s, 600, 2, 0), (s) => hangBeside(s, 100, 1, -200)), at = hangBeside(sim, 100, 2.5, -200);
  mate.alive = false;
  on(sim, () => fort.attacks.beam?.burns > 0, at);
  const way = fort.attacks.beam.way.clone();
  on(sim, () => fort.attacks.beam?.burns < 0.2, at);
  assert.ok(fort.attacks.beam.way.angleTo(way) < 1e-6);
});

test('its rockets go on at where he was when their mark is lost, whatever else it aims meanwhile', () => {
  const { sim, fort, mate } = forHim('rockets', (s) => hangBeside(s, 600, 2, -20), (s) => hangBeside(s, 200, 1, 250)), at = hangBeside(sim, 100, 2.5, -200), offs = [];
  let last = null;
  const rack = () => fort.rockets.spent;
  on(sim, () => rack() > 0.2, at, { mate, his: hangBeside(sim, 200, 1, 250) });
  last = mate.flight.position.clone();
  mate.alive = false;
  fort.attacks.rests.beam = 0; // (its line is laid on you, under it, as they leave)
  on(sim, () => rack() === 1, at, { seen: (b) => { if (b.owner === 'enemy' && b.kind === 'rocket') offs.push(b.vel.angleTo(last.clone().sub(b.pos))); } });
  assert.ok(offs.length >= 4 && offs.every((a) => a < 0.12), offs.map((a) => a.toFixed(2)).join());
});

test('its attacks go for your wingmen too, you far off or not', () => {
  const sim = openSky({ wing: 2 }), mates = new Set();
  strike(sim, sim.fort.fans[0], 1);
  stay(sim, 60, hangBeside(sim, 600, 2, 80), (now) => { for (const e of now) if (e.type === 'fort' && e.mate) mates.add(e.what); });
  assert.ok(mates.size > 0, 'none is ever for a wingman');
});
