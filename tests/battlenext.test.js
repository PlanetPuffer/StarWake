// Which enemy part a fleet battle marks NEXT (the fleet war design §2): the next step of the section nearest you, or an
// engine nearer than any, held until it dies or something else is NEXT_SWITCH nearer; on both ship designs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { NEXT_SWITCH, nextPart } from '../src/sim/battlenext.js';
import { ENGINE, jobOf, open, sectionOf } from '../src/sim/capitalraid.js';
import { battleSector, capitalsOf, launched } from './battlekit.js';
import { breakPart } from './capitalkit.js';
import { DT, controls } from './simkit.js';

const DESIGNS = [['bastion', 'compact', 'hegemony'], ['meridian', 'hegemony', 'compact']];
const battle = (side, rival) => {
  const sim = launched(battleSector({ side, rival }));
  return { sim, cap: capitalsOf(sim).theirs };
};
/** A point `off` out from part `p` along the way it faces. */
const beside = (p, off = 120) => p.flight.position.clone().addScaledVector(p.mount.up.clone().applyQuaternion(p.mount.host.flight.quaternion), off);
const stepParts = (cap) => cap.parts.filter((p) => p.alive && p.role !== ENGINE && open(p) && jobOf(cap, sectionOf(p))?.role === p.role);
const nearestOf = (parts, from) => parts.reduce((a, b) => (b.flight.position.distanceTo(from) < a.flight.position.distanceTo(from) ? b : a));

for (const [design, side, rival] of DESIGNS) {
  test(`${design}: from far off, the step in hand of the section nearest you, or an engine nearer than any`, () => {
    const { cap } = battle(side, rival);
    assert.equal(cap.design, design);
    for (const x of [-900, 0, 900]) for (const z of [-900, 0, 900]) {
      const from = cap.flight.position.clone().add(new Vector3(x + 13, 200, z + 7)); // off the middle: its parts stand in mirrored pairs
      const want = nearestOf([...stepParts(cap), ...cap.parts.filter((p) => p.alive && p.role === ENGINE)], from);
      assert.equal(nextPart(cap, from), want, `${x},${z}: ${want.role}`);
    }
  });

  test(`${design}: held while it lives, however you circle the ship`, () => {
    const { cap } = battle(side, rival);
    const first = nextPart(cap, cap.flight.position.clone().add(new Vector3(0, 100, 700)));
    let held = first;
    for (let a = 0; a < 2 * Math.PI; a += 0.05) {
      held = nextPart(cap, cap.flight.position.clone().add(new Vector3(Math.sin(a) * 420, 60, Math.cos(a) * 420)), held);
      assert.equal(held, first, `at ${a.toFixed(2)} rad`);
    }
  });

  test(`${design}: another section ${NEXT_SWITCH} nearer takes it over, an engine never does`, () => {
    const { cap } = battle(side, rival);
    const engines = cap.parts.filter((p) => p.role === ENGINE), sections = stepParts(cap);
    // Beside an engine with a section's part held, however far off that part is: it stays.
    for (const held of sections) {
      for (const engine of engines) assert.equal(nextPart(cap, beside(engine, 20), held), held);
    }
    // Holding an engine from the bow end of the ship: a section's step there, NEXT_SWITCH nearer, takes it.
    const astern = engines[0];
    for (const p of sections) {
      const from = beside(p, 30), nearer = astern.flight.position.distanceTo(from) - nearestOf(sections, from).flight.position.distanceTo(from);
      assert.equal(nextPart(cap, from, astern), nearer > NEXT_SWITCH ? nearestOf(sections, from) : astern, `${p.role} ${nearer.toFixed(0)} nearer`);
    }
  });

  test(`${design}: through every step of every section, one open part, the section you are on carried on`, () => {
    const { sim, cap } = battle(side, rival);
    let held = nextPart(cap, cap.flight.position.clone().add(new Vector3(0, 100, 700)));
    const order = [];
    for (let k = 0; k < 40 && held && held.role !== ENGINE; k++) {
      const s = sectionOf(held);
      assert.ok(open(held) && jobOf(cap, s).role === held.role, `${held.role} is the step in hand`);
      if (order.at(-1) !== s) order.push(s);
      breakPart(sim, held);
      held = nextPart(cap, beside(held), held);
    }
    assert.equal(new Set(order).size, order.length, `no section left and come back to: ${order.join(' ')}`);
    if (!cap.crippled) assert.equal(held.role, ENGINE);
  });

  test(`${design}: none with its core exposed, crippled, or before it arrives`, () => {
    const early = battleSector({ side, rival });
    early.step(DT, controls(early));
    assert.equal(nextPart(capitalsOf(early).theirs, early.player.flight.position), null, 'still arriving');
    const { cap } = battle(side, rival);
    const from = cap.flight.position;
    cap.core = { left: 10 };
    assert.equal(nextPart(cap, from), null);
    cap.core = null;
    cap.crippled = true;
    assert.equal(nextPart(cap, from), null);
  });
}
