// The prison barge's ports, which throw scrap at whoever stays hard by her (sim/bargeflak.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion } from 'three';
import { FLANK, PORTS, UNIT } from '../src/gen/warships/bargelayout.js';
import { clearLine } from '../src/sim/bargebeam.js';
import { FLAK, blindTo } from '../src/sim/bargeflak.js';
import { createBargeEar } from '../src/audio/bargeear.js';
import { messageFor } from '../src/ui/messages.js';
import { V, forMate, meet, on, said } from './bargelinekit.js';

const ABOVE = V(0, 200, 30), FAR = V(0, 900, 30);
const close = (at, more = {}) => meet(at, { stage: 1, wants: ['flak'], ...more });

for (const [where, at] of Object.entries({ above: ABOVE, under: V(20, -190, -60), 'in her yard': V(0, 78, 10), 'on her right': V(330, 0, 40), 'on her left': V(-330, 20, 0) })) test(`who stays ${where}: a glow at the ports nearest, then scrap, again and again, each burst once at the most`, () => {
  const m = close(at);
  const stays = { over: 7, yard: 4, null: 5 }[blindTo(m.boss, m.sim.player.flight.position)];
  assert.equal(stays, where === 'in her yard' ? 4 : where.startsWith('on her') ? 5 : 7, where);
  assert.ok(!on(m, stays - 0.1, () => said(m, 'ports').length > 0), 'not before they have stayed');
  assert.ok(on(m, 0.3, () => said(m, 'ports').length > 0), 'then it glows');
  assert.ok(m.ai.flak.ports.length > 0 && m.ai.flak.ports.length <= FLAK.ports);
  assert.ok(!on(m, FLAK.tell - 0.1, () => said(m, 'flak').length > 0 || m.hurt > 0), 'nothing out while it glows');
  let one = Infinity, last = m.hurt, hits = 0;
  on(m, 60, () => false, { each: () => { if (m.hurt > last) { one = Math.min(one, m.hurt - last); hits++; } last = m.hurt; } });
  const bursts = said(m, 'flak').length;
  assert.ok(bursts >= 8 && bursts <= 9, `${bursts} bursts in a minute`);
  assert.ok(hits <= bursts && Math.abs(m.hurt / one - hits) < 1e-6, `${hits} hits of ${bursts} bursts: one each at the most`);
  assert.ok(hits >= bursts * 0.7, `${hits} of ${bursts} met who stayed still by her`);
});

test('who leaves while it glows is met by nothing, and passing by sets nothing off', () => {
  const m = close(ABOVE);
  assert.ok(on(m, FLAK.stays.over + 1, () => said(m, 'ports').length > 0));
  on(m, 0.6); // as long as it takes to notice
  let fast = 0; // …and from a standstill up to 110 a second: no boost
  on(m, 6, () => false, { each: () => { if (m.at.y < 900) m.at.y += (fast = Math.min(110, fast + 110 / 60)) / 60; } });
  assert.equal(m.hurt, 0);
  const by = close(FAR);
  for (let pass = 0; pass < 4; pass++) {
    by.at.copy(ABOVE);
    on(by, FLAK.stays.over / 2);
    by.at.copy(FAR);
    on(by, FLAK.stays.over / 2 / FLAK.back); // as long as its time takes to run back
  }
  assert.equal(said(by, 'ports').length, 0);
});

test('every plate leaves the mouth of a port, no wider than it, and flies clear of her', () => {
  for (const at of [ABOVE, V(-180, 170, -250), V(150, 190, 260), V(-20, -200, 200), V(330, 30, -60)]) {
    const m = close(at), { boss } = m, home = new Quaternion();
    assert.ok(on(m, FLAK.stays.over + FLAK.tell + 0.5, () => m.ai.flak.blasts.length > 0), `${at.toArray()}`);
    home.copy(boss.flight.quaternion).invert();
    for (const p of m.ai.flak.blasts[0].pieces) {
      const own = p.at.clone().sub(boss.flight.position).applyQuaternion(home);
      const [port, off] = PORTS.map((q) => [q, own.distanceTo(V(...q.at).multiplyScalar(UNIT))]).reduce((a, b) => (b[1] < a[1] ? b : a));
      assert.ok(off < 12, `${off} from the nearest mouth`); // one step on its way
      assert.ok(p.r <= port.wide * UNIT, 'it fits through');
      const way = p.vel.clone().sub(boss.flight.velocity).normalize();
      assert.ok(clearLine(boss, p.at, way.multiplyScalar(p.lasts * p.vel.clone().sub(boss.flight.velocity).length()).add(p.at), 0.5), `out of ${port.at} through her`);
    }
  }
});

test('the ports of a block that has broken off her throw nothing', () => {
  const m = close(V(-170, 190, 0));
  m.ai.block.mode = 'gone';
  m.ai.block.side = -1;
  on(m, 30);
  assert.ok(said(m, 'flak').length > 0, 'the others still do');
  assert.ok(m.ai.flak.ports.every((p) => PORTS[p].side !== -1));
});

test('a squadmate who stays by her is thrown at as well, and it says so', () => {
  const m = meet(V(0, 2500, 0), { stage: 1, wants: ['flak'], wing: 1 }), { mate, keeps } = forMate(m, 'flak', ABOVE), whole = mate.dmg.hull;
  on(m, 14, () => mate.dmg.hull < whole, { each: keeps });
  assert.ok(mate.dmg.hull < whole);
  const [ev] = said(m, 'ports');
  assert.equal(ev.mate, mate.id);
  assert.equal(messageFor(ev, m.sim).news.text, `SCRAP PORTS ON ${mate.callsign}`);
  assert.equal(m.hurt, 0);
});

test('a moment out of it does not wipe out how long one has stayed: it runs back at a third of the rate', () => {
  const m = close(ABOVE);
  on(m, 6);
  m.at.copy(FAR);
  on(m, 1.5);
  m.at.copy(ABOVE);
  assert.ok(!on(m, 1.3, () => said(m, 'ports').length > 0));
  assert.ok(on(m, 0.5, () => said(m, 'ports').length > 0));
});

test('beside her, farther than a hundred and twenty off, nothing comes', () => {
  const m = close(V(FLANK * UNIT + 135, 0, 40));
  on(m, 15);
  assert.equal(said(m, 'ports').length, 0);
});

test('not at one her beam holds: it cannot leave', () => {
  const m = close(ABOVE);
  on(m, 8, () => false, { each: () => { m.ai.grip.held = m.sim.player; } });
  assert.equal(said(m, 'ports').length, 0);
});

test('said in the comms the first time; heard as it glows, and as it goes', () => {
  const m = close(ABOVE);
  on(m, 20);
  const [first, second] = said(m, 'ports');
  const words = messageFor(first, m.sim);
  assert.ok(words.news && !words.centre && !words.turn);
  assert.equal(words.news.tone, 'bad');
  assert.equal(messageFor(second, m.sim), null);
  for (const what of ['ports', 'flak']) {
    const played = [], ear = createBargeEar(new Proxy({}, { get: (_, name) => () => played.push(name) }), () => ({}));
    ear.told(said(m, what)[0]);
    assert.ok(played.length > 0, what);
  }
});

test('cloaked in her yard, none heats for you, and one that does as you cloak dies down', () => {
  const cloak = { loadout: { modules: [{ id: 'cloak', level: 5 }] } }, keys = { modules: [true, false] }, m = close(V(0, 78, 10), cloak);
  assert.ok(on(m, 5, () => m.ai.flak.mode === 'glows'), 'seen, you are warned');
  on(m, 0.1, () => false, { keys });
  assert.ok(m.sim.player.unseen, 'you are cloaked');
  on(m, 3, () => !m.sim.player.unseen);
  assert.equal(said(m, 'flak').length, 0);
  assert.equal(said(m, 'ports').length, 1);
});
