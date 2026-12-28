// The diving warship's fight taken apart: its round, what wakes it, what reaches it, what it pays (docs/superpowers/specs/2026-12-24-planet-fights-design.md, "The diving warship").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { DIVER } from '../src/gen/diverplan.js';
import { ATTACKS, QUICKER } from '../src/sim/diverattacks.js';
import { FLINCH, ROUND } from '../src/sim/diverfight.js';
import { closedBy, hurtable } from '../src/sim/targeting.js';
import { WAKES, walkerPay } from '../src/sim/walkerfight.js';
import { bossBar, closedWord } from '../src/ui/hud.js';
import { messageFor } from '../src/ui/messages.js';
import { beside, emptySea, sea, strike, told, until } from './diverkit.js';
import { kill } from './groundkit.js';
import { DT, controls } from './simkit.js';
import { hold } from './walkerkit.js';

const up = (sim) => sim.diver.stage === 'guns' && sim.diver.clock > ROUND.under + 0.5;
const open = (sim) => sim.diver.open;
const under = (sim) => sim.diver.under && sim.diver.stage === 'under';

test('left alone it dives and comes up by its round and shells the horizon, and nothing of it is for you', () => {
  const sim = emptySea(), at = beside(sim, 700, 1, 60), { shield } = sim.player.dmg, events = hold(sim, 60, at);
  assert.equal(sim.diver.mode, 'work');
  assert.equal(events.filter((e) => e.type === 'callout' && e.what === 'space' && /^Warship out there/.test(e.text)).length, 1);
  assert.ok(told(events, 'horizon').length >= 3 && told(events, 'dives').length >= 2 && told(events, 'opens').length >= 2);
  assert.ok(!events.some((e) => e.type === 'playerHit' || e.type === 'flakFire'));
  assert.equal(sim.player.dmg.shield, shield);
  assert.equal(sim.ordnance.activeCount + sim.projectiles.activeCount, 0);
  assert.equal(bossBar(sim), null);
});

test('its round is 22 seconds: 8 under, the last 2.5 in a boil, 5 with its guns, 9 with its lids open; it never stops sailing', () => {
  const sim = emptySea(), at = beside(sim, 700), times = {};
  let last = null;
  hold(sim, 50, at, (now) => {
    for (const e of now) if (e.type === 'diver') (times[e.what] ??= []).push(sim.time);
    const p = sim.diver.body.flight.position;
    if (last) { const gone = Math.hypot(p.x - last.x, p.z - last.z) / DT; assert.ok(gone > 10 && gone < 18, `${gone}`); }
    last = p.clone();
  });
  const near = (a, b, what) => assert.ok(Math.abs(a - b) < 0.05, `${what}: ${a}`);
  near(times.dives[1] - times.dives[0], 22, 'round');
  const [dive] = times.dives, after = (what) => times[what].find((t) => t > dive) - dive;
  near(after('boil'), 5.5, 'boil');
  near(after('up'), 8, 'up');
  near(after('opens'), 13, 'opens');
});

test('a hit of yours while it is up turns it on you, on any of it; so does coming within 250 while it is up, never while it is under; your wing\'s fire does nothing to it before', () => {
  for (const how of ['house', 'core', 'hull', 'near']) {
    const sim = emptySea(), w = sim.diver, far = beside(sim, 600), near = beside(sim, WAKES.near - 60, 1.5, 60);
    until(sim, under, near);
    hold(sim, 1, near);
    assert.equal(w.mode, 'work', 'under water it minds nobody');
    until(sim, up, far);
    if (how === 'house' || how === 'core') strike(sim, how === 'house' ? w.houses[0] : w.core, 5);
    if (how === 'hull') sim.projectiles.spawn({ pos: w.body.flight.position.clone().add(new Vector3(0, 60, 0)), vel: new Vector3(0, -300, 0), damage: 1, owner: 'player', life: 0.5, radius: 0.6 });
    const events = hold(sim, 0.4, how === 'near' ? near : far);
    assert.equal(w.mode, 'fight', how);
    assert.equal(told(events, 'woken').length, 1, how);
  }
  const sim = emptySea(), w = sim.diver, far = beside(sim, 600), { hull } = w.houses[0].dmg;
  until(sim, up, far);
  strike(sim, w.houses[0], 50, 'wing');
  hold(sim, 0.4, far);
  assert.equal(w.houses[0].dmg.hull, hull);
  assert.equal(w.mode, 'work');
});

test('you 900 off for ten seconds and not hitting it, it goes back to its work, hurt as it is', () => {
  const sim = emptySea(), w = sim.diver, far = beside(sim, 600), away = beside(sim, WAKES.far + 60);
  until(sim, up, far);
  strike(sim, w.houses[0], 40);
  hold(sim, 0.4, far);
  const { hull } = w.houses[0].dmg;
  assert.ok(hull < w.houses[0].dmg.hullMax);
  hold(sim, WAKES.forgets - 1, away);
  assert.equal(w.mode, 'fight');
  const events = hold(sim, 1.5, away);
  assert.equal(w.mode, 'work');
  assert.equal(told(events, 'calm').length, 1);
  assert.equal(w.houses[0].dmg.hull, hull);
});

test('nothing reaches it under water, and the bracket says so; up, its core is sealed till its lids open by themselves', () => {
  const sim = emptySea(), w = sim.diver, at = beside(sim, 420), hits = [];
  until(sim, up, at);
  w.takes(w.core, 'player');
  assert.equal(closedBy(sim, w.core), 'sealed');
  assert.equal(closedBy(sim, w.houses[0]), null);
  const hit = (part, damage) => { const { hull } = part.dmg; strike(sim, part, damage); hits.push(...hold(sim, 0.25, at)); return hull - part.dmg.hull; };
  assert.equal(hit(w.core, 60), 0);
  assert.ok(hits.some((e) => e.type === 'hit' && e.effect === 'sealed'));
  until(sim, open, at);
  assert.equal(closedBy(sim, w.core), null);
  assert.ok(hurtable(sim, w.core));
  assert.ok(hit(w.core, 60) > 0, 'both its gun houses stand, and its vents are open');
  until(sim, under, at);
  hold(sim, 1.5, at);
  assert.ok(w.body.hull.max.y + w.body.flight.position.y < 0, 'all of its hull is under');
  assert.ok(DIVER.masts.every(([, y]) => y - DIVER.sink > 5), 'its masts are not');
  for (const part of [w.core, ...w.houses]) {
    assert.equal(closedBy(sim, part), 'under');
    assert.equal(hurtable(sim, part), false);
    assert.equal(hit(part, 60), 0);
  }
  until(sim, (s) => under(s) && s.diver.clock > 2.5, at);
  const near = beside(sim, 200, Math.PI / 2, 90);
  sim.player.flight.position.copy(near());
  sim.step(DT, controls(sim, { aimDir: w.core.flight.position.clone().sub(sim.player.flight.position).normalize() }));
  assert.equal(sim.player.closed, w.core);
  assert.equal(closedWord(sim.player.why, sim.player.closed), 'UNDER WATER');
});

test('it pays the table\'s sum whatever is left of it, no combo, and leaves one patch; its fall is counted once', () => {
  for (const first of [0, 1, 2]) {
    const sim = emptySea(), w = sim.diver, at = beside(sim, 500), events = [], { score, combo } = sim, whole = 10 * walkerPay(8);
    until(sim, up, at);
    w.takes(w.core, 'player');
    for (let k = 0; k < first; k++) { strike(sim, w.houses[k], 1e5); events.push(...hold(sim, 0.25, at)); }
    assert.equal(w.gone, first);
    assert.equal(sim.score - score, Math.round(whole * 0.2 * first));
    until(sim, open, at);
    strike(sim, w.core, 1e5);
    events.push(...hold(sim, 0.4, at));
    assert.equal(w.mode, 'dead');
    assert.equal(sim.score - score, whole);
    assert.equal(sim.combo, combo);
    assert.deepEqual(sim.defeated, { divercore: 1 });
    assert.equal(events.filter((e) => e.type === 'drop').map((e) => e.kind).join(), 'hull');
    assert.ok(!sim.enemies.some((e) => e.alive && w.has(e)));
    hold(sim, 12, at);
    assert.ok(w.settled && w.body.hull.max.y + w.body.flight.position.y < 0, 'it has gone under');
  }
});

test('every attack shows itself for its whole warning, however many gun houses are gone; only the rests go by faster', () => {
  const gap = {};
  for (const gone of [0, 1]) {
    const sim = emptySea(), w = sim.diver, at = beside(sim, 380, Math.PI / 2, 90), high = beside(sim, 60, Math.PI / 2, 330);
    until(sim, up, at);
    w.takes(w.core, 'player');
    for (let k = 0; k < gone; k++) { strike(sim, w.houses[k], 1e5); hold(sim, 0.1, at); }
    const began = {}, falls = { missiles: ['fired', 'missiles'], spout: ['spouted'], shells: ['fired', 'shells'], guns: ['fired', 'guns'], steam: ['steamed'] }, seen = {}, rests = [];
    for (const place of [at, high]) hold(sim, 66, place, (now) => {
      for (const e of now) if (e.type === 'diver') {
        if (ATTACKS[e.what]) { began[e.what] = sim.time; if (e.what === 'guns' && seen.gunsAt) rests.push(sim.time - seen.gunsAt); }
        for (const [name, [what, gun]] of Object.entries(falls)) if (e.what === what && (!gun || e.gun === gun)) {
          if (began[name] !== undefined) { assert.ok(sim.time - began[name] >= ATTACKS[name].warn - 2 * DT, `${name}: ${sim.time - began[name]}`); seen[name] = (seen[name] ?? 0) + 1; }
          delete began[name];
          if (name === 'guns') seen.gunsAt = sim.time;
        }
      }
    });
    for (const name of Object.keys(ATTACKS)) assert.ok(seen[name] > 0, `${name} never came, ${gone} gone`);
    gap[gone] = Math.min(...rests);
  }
  assert.ok(Math.abs(gap[0] / gap[1] - (1 + QUICKER)) < 0.06, `${gap[0]} and ${gap[1]}`);
});

test('a salvo ends when whom it was for is gone', () => {
  const sim = emptySea(), w = sim.diver, at = beside(sim, 420);
  until(sim, up, at);
  w.takes(w.core, 'player');
  until(sim, under, at);
  const events = until(sim, () => sim.ordnance.activeCount > 0, at);
  sim.player.alive = false;
  for (let t = 0; t < 1; t += DT) { sim.step(DT, controls(sim)); events.push(...sim.drainEvents()); }
  assert.equal(told(events, 'fired').filter((e) => e.gun === 'missiles').length, 1);
});

test('one more missile for each gun house gone', () => {
  for (const gone of [0, 1, 2]) {
    const sim = emptySea(), w = sim.diver, at = beside(sim, 420);
    until(sim, up, at);
    w.takes(w.core, 'player');
    for (let k = 0; k < gone; k++) { strike(sim, w.houses[k], 1e5); hold(sim, 0.1, at); }
    const events = [...until(sim, under, at), ...hold(sim, 3, at)];
    assert.equal(told(events, 'missiles').length, 1);
    assert.equal(told(events, 'fired').filter((e) => e.gun === 'missiles').length, ATTACKS.missiles.count + gone);
  }
});

test('a spout comes up where you were heading, not where you turned to', () => {
  const sim = emptySea(), w = sim.diver, f = sim.player.flight, start = beside(sim, 420, Math.PI / 2, 80), way = new Vector3(0, 0, -70);
  until(sim, up, start);
  w.takes(w.core, 'player');
  until(sim, under, start);
  const from = f.position.clone();
  let laid = null, at = null;
  for (let t = 0; t < 6 && !(laid && laid.t < -0.1); t += DT) {
    f.position.addScaledVector(laid ? new Vector3(60, 0, 0) : way, DT);
    f.velocity.copy(laid ? new Vector3(60, 0, 0) : way);
    sim.step(DT, controls(sim));
    if (laid || t < 0.5) continue;
    laid = w.attacks.spouts.find((s) => s.t > ATTACKS.spout.warn - 2 * DT);
    if (!laid) continue;
    at = { x: laid.x, z: laid.z };
    assert.ok(Math.hypot(laid.x - f.position.x - way.x * ATTACKS.spout.warn, laid.z - f.position.z - way.z * ATTACKS.spout.warn) < 6, `${f.position.toArray()}: ${laid.x}, ${laid.z}`);
  }
  assert.ok(laid && from.z > f.position.z);
  assert.deepEqual({ x: laid.x, z: laid.z }, at);
});

test('over land no spout is warned of, for none would come', () => {
  const sim = emptySea(), w = sim.diver, { terrain } = sim, { x, z } = w.place, dry = [];
  for (let u = -1400; u <= 1400; u += 40) for (let v = -1400; v <= 1400; v += 40) if ([[0, 0], [50, 0], [-50, 0], [0, 50], [0, -50]].every(([a, b]) => terrain.heightAt(u + a, v + b) > w.water + 1)) dry.push([Math.hypot(u - x, v - z), u, v]);
  const [, u, v] = dry.sort((a, b) => a[0] - b[0])[0], at = () => new Vector3(u, terrain.surfaceAt(u, v) + 60, v);
  until(sim, up, at);
  w.takes(w.core, 'player');
  const events = hold(sim, 44, at);
  assert.ok(told(events, 'missiles').length > 0, 'it fights');
  assert.equal(told(events, 'spout').length, 0);
  assert.equal(told(events, 'spouted').length, 0);
});

test('its guns begin nothing they cannot end before it dives: none fires from under the sea', () => {
  for (const out of [300, 420]) {
    const sim = emptySea(), w = sim.diver, at = beside(sim, out, Math.PI / 2, 90);
    until(sim, up, at);
    w.takes(w.core, 'player');
    let shots = 0;
    hold(sim, 88, at, (now) => { for (const e of told(now, 'fired')) if (e.gun !== 'missiles') { shots++; assert.ok(w.depth < 0.29, `${e.gun} ${w.depth} down`); } });
    assert.ok(shots > 40);
  }
});

test('its steam never comes with less than its whole warning', () => {
  const sim = emptySea(), w = sim.diver, at = beside(sim, 380, Math.PI / 2, 90);
  until(sim, () => w.stage === 'open' && w.clock > 21, at);
  w.takes(w.core, 'player');
  assert.equal(w.mode, 'fight');
  assert.equal(hold(sim, 1.5, at).filter((e) => /^steam/.test(e.what)).length, 0);
  assert.equal(told(until(sim, () => w.attacks.steam, at), 'steam').length, 1);
});

test('hurt badly in one opening it shuts there and then with its whole warning, sends missiles up as it goes, dives, and is back the sooner; hurt less, it stays open', () => {
  for (const [share, early] of [[FLINCH.share * 0.8, false], [FLINCH.share * 1.05, true]]) {
    const sim = emptySea(), w = sim.diver, at = beside(sim, 380, Math.PI / 2, 60), when = {};
    until(sim, up, at);
    w.takes(w.core, 'player');
    until(sim, () => w.open && w.clock > ROUND.under + ROUND.guns + 1.5 && w.attacks.busy() === 0, at);
    const hit = sim.time;
    strike(sim, w.core, share * w.core.dmg.hullMax);
    const events = hold(sim, 24, at, (now) => { for (const e of now) if (e.type === 'diver') when[e.what === 'fired' ? e.gun : e.what] ??= sim.time; });
    assert.equal(told(events, 'flinch').length, early ? 1 : 0, `hurt by ${share}`);
    if (!early) { assert.ok(when.dives - hit > 5, 'its lids stay open'); continue; }
    assert.ok(when.dives - hit < ATTACKS.steam.warn + 0.3 && when.steamed - when.steam >= ATTACKS.steam.warn - 2 * DT, 'shut early, but for its warning');
    assert.ok(when.missiles < when.dives && told(events, 'fired').filter((e) => e.gun === 'missiles' && !e.wet).length > ATTACKS.missiles.count, 'its missiles cover it, though you are no higher than its guns lift');
    assert.ok(Math.abs(when.up - when.dives - (ROUND.under - FLINCH.sooner)) < 0.1 && Math.abs(when.up - when.boil - ROUND.rises) < 0.1, 'back the sooner, its boil as long as ever');
  }
});

/** `sim`'s warship in its fight with its lids open, `when` holds and nothing of its guns begun; you at `at()`. */
const opened = (sim, at, when = () => true) => {
  const w = sim.diver;
  until(sim, up, at);
  w.takes(w.core, 'player');
  until(sim, () => w.open && w.lids >= 1 && w.attacks.busy() === 0 && when(), at);
};
const flinchBy = (sim, share = 1.05) => strike(sim, sim.diver.core, FLINCH.share * share * sim.diver.core.dmg.hullMax);

test('hurt while its guns are lit, it lets them all fire before it goes', () => {
  const sim = emptySea(), w = sim.diver, at = beside(sim, 380, Math.PI / 2, 60);
  opened(sim, at);
  until(sim, () => w.attacks.lit.shells >= 0 && w.attacks.lit.shells < 0.1, at);
  assert.equal(w.stage, 'open');
  flinchBy(sim);
  let shells = 0;
  const events = hold(sim, 3, at, (now) => { for (const e of told(now, 'fired')) if (e.gun !== 'missiles') { shells += e.gun === 'shells'; assert.equal(w.stage, 'open', `${e.gun} as it dives`); } });
  assert.equal(told(events, 'flinch').length, 1);
  assert.equal(shells, ATTACKS.shells.shots * w.houses.length);
});

test('hurt too late in its opening to shut sooner, it dives when it would have, once', () => {
  for (const left of [1.5, 1, 0.3]) {
    const sim = emptySea(), w = sim.diver, at = beside(sim, 380, Math.PI / 2, 60);
    opened(sim, at, () => w.clock > 22 - left);
    flinchBy(sim);
    const from = sim.time, events = hold(sim, 4, at, (now) => { if (told(now, 'dives').length) assert.ok(sim.time - from <= left + DT, `${left} left, gone after ${sim.time - from}`); });
    assert.equal(told(events, 'dives').length, 1);
    assert.equal(told(events, 'flinch').length, 0);
  }
});

test('hurt as its lids lift, they lift all the way before they shut', () => {
  const sim = emptySea(), w = sim.diver, at = beside(sim, 380, Math.PI / 2, 60);
  until(sim, up, at);
  w.takes(w.core, 'player');
  until(sim, () => w.open && w.lids < 0.6, at);
  flinchBy(sim);
  let was = w.lids, most = 0;
  const events = hold(sim, 1, at, () => { most = Math.max(most, w.lids - was); was = w.lids; });
  assert.equal(told(events, 'flinch').length, 1);
  assert.ok(most < 0.05, `opened by ${most.toFixed(2)} in one step`);
});

test('one hit that both turns it on you and hurts it badly: its steam still comes with its whole warning', () => {
  const sim = emptySea(), w = sim.diver, at = beside(sim, 380, Math.PI / 2, 60), when = {};
  until(sim, () => w.open && w.lids >= 1, at);
  flinchBy(sim);
  hold(sim, 4, at, (now) => { for (const e of now) if (e.type === 'diver') when[e.what] ??= sim.time; });
  assert.ok(when.flinch && when.steamed - when.steam >= ATTACKS.steam.warn - 2 * DT, JSON.stringify(when));
});

test('its covering missiles are for that dive alone: none kept for when it is up again, nor for the next fight', () => {
  for (const how of ['nobody near', 'gone back']) {
    const sim = emptySea(), w = sim.diver, near = beside(sim, 380, Math.PI / 2, 60), far = beside(sim, 1700, Math.PI / 2, 60);
    opened(sim, near);
    flinchBy(sim);
    assert.equal(told(hold(sim, 0.2, far), 'flinch').length, 1);
    assert.equal(w.stage, 'open');
    if (how === 'gone back') { w.mode = 'work'; w.attacks.end(); }
    until(sim, () => w.stage === 'guns', far);
    w.takes(w.core, 'player');
    const events = hold(sim, 4, near);
    assert.equal(told(events, 'missiles').length, 0, how);
  }
});

test('that it dives early is said once a planet', () => {
  const sim = emptySea(), at = beside(sim, 380, Math.PI / 2, 60), said = [];
  for (let k = 0; k < 2; k++) {
    opened(sim, at);
    flinchBy(sim);
    for (const e of told(hold(sim, 3, at), 'flinch')) said.push(messageFor(e, sim)?.news.text ?? null);
  }
  assert.equal(said.length, 2);
  assert.match(said[0], /DIVES EARLY/);
  assert.equal(said[1], null);
});

test('over 150 no spout reaches', () => {
  const sim = emptySea(), w = sim.diver, far = beside(sim, 420);
  until(sim, up, far);
  w.takes(w.core, 'player');
  until(sim, under, far);
  hold(sim, 6, beside(sim, 420, 1.5, 260));
  assert.equal(w.attacks.spouts.length, 0, 'you fly over them');
});

test('while it fights you no new group of fliers comes, and they come again when it has gone back', () => {
  const sim = sea({ whole: true }), w = sim.diver, at = beside(sim, 500, 1.5, 250), away = beside(sim, 1100, 1.5, 250);
  until(sim, up, at);
  w.takes(w.core, 'player');
  const flying = () => new Set(sim.enemies.filter((e) => !e.grounded && !w.has(e)).map((e) => e.id)), was = flying();
  hold(sim, 25, at);
  assert.ok([...flying()].every((id) => was.has(id)));
  sim.spawnTimer = 0;
  hold(sim, 14, away);
  assert.equal(w.mode, 'work');
  assert.ok([...flying()].some((id) => !was.has(id)));
});

test('the gate opens with it unhurt, and clearing every target never wakes it', () => {
  const sim = sea(), w = sim.diver, targets = sim.enemies.filter((e) => e.required);
  sim.invincible = true;
  for (let again = 0; again < 4; again++) for (const e of targets) if (e.alive) kill(sim, e); // a dome's falls once its generator has
  const events = hold(sim, 8, () => new Vector3(0, 400, 0));
  assert.ok(sim.objective.done && (sim.gate || events.some((e) => e.type === 'gateOpen')), 'the gate');
  assert.equal(w.mode, 'work');
  assert.equal(w.left(), 1);
  assert.ok(targets.every((t) => w.beat.places.every((p) => Math.hypot(p.x - t.flight.position.x, p.z - t.flight.position.z) >= 450)));
});

test('it fights the squadron too: some of its big attacks are for a wingman', () => {
  const mates = new Set();
  for (const seed of [4, 5, 6, 8]) {
    const sim = emptySea({ seed }), at = beside(sim, 450, 1.5, 130);
    until(sim, up, at);
    sim.callWing();
    sim.diver.takes(sim.diver.core, 'player');
    for (const e of hold(sim, 60, at)) if (e.type === 'diver' && e.mate) mates.add(e.what);
  }
  assert.ok(mates.has('shells') && mates.has('missiles') && mates.has('spout'), [...mates].join());
});
