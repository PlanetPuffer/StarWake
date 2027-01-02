// The capital ships' performance budget (see docs/superpowers/specs/2026-11-26-capital-ships-design.md §4 and
// tests/benchkit.js): today's busiest boss sector's step time, headless, is the baseline. A sector with a capital ship
// in it steps within CAPITAL_MARGIN of it, and what the capital itself adds to that sector (the same sector timed
// without it) stays under ADDED_SHARE of it; a capital added on top of that busiest fight stays within STACKED_MARGIN.
// A capital raid (the Meridian's 53 parts, 36 of them turrets firing, or the Bastion's 44, 32 of them turrets and
// batteries firing, and its fighters launching through its doors; see capitalraid.js) steps within CAPITAL_MARGIN of
// that baseline too. The Bastion is held to all of it as the Meridian is. So does a squadron sector with your side's
// capital in it (its wing launching from it, docking and launching again, its turrets covering): through its waves
// within CAPITAL_MARGIN, and through its boss's fight, which is the busiest fight with a capital in it, within
// STACKED_MARGIN. `npm run bench` prints every boss sector's time and these.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BUSIEST_BOSS, RAID_BENCH_OFF, benchHeld, busiestFight, held, capitalRaid, capitalSector, cruiserSector, destroyerSector, yardstick, yourSquadron } from './benchkit.js';

const CAPITAL_MARGIN = 0.15; // a capital sector: at most 15% over the busiest boss sector
const ADDED_SHARE = 0.5;     // the capital's own cost in it: under half the busiest boss sector's whole step (it adds 2 to 30%)
const STACKED_MARGIN = 0.4;  // the busiest fight with a capital in it too (no sector stacks them): at most 40% over

test(`a sector with the Meridian carrier, or the Bastion, steps within ${CAPITAL_MARGIN * 100}% of the ${BUSIEST_BOSS}'s fight, the capital's own share under ${ADDED_SHARE * 100}% of it`, () => {
  benchHeld([yardstick, () => capitalSector(), () => capitalSector({ design: 'bastion' }), () => capitalSector({ capital: false })], ({ ms: [base, meridian, bastion, without] }) => {
    const ms = (x) => `${x.toFixed(3)} ms a step`;
    for (const [name, sector] of [['the Meridian', meridian], ['the Bastion', bastion]]) {
      held(`a sector with ${name}`, sector / base, 1 + CAPITAL_MARGIN, `${ms(sector)} against ${ms(base)}`);
      held(`what ${name} adds to its sector`, (sector - without) / base, ADDED_SHARE, `${ms(sector - without)} (${ms(without)} without it) against ${ms(base)}`);
    }
  });
});

test(`a sector with a cruiser at work in it, any side's, steps within ${CAPITAL_MARGIN * 100}% of the ${BUSIEST_BOSS}'s fight, its own share under ${ADDED_SHARE * 100}% of it`, () => {
  const designs = ['crescent', 'vigil', 'bombard'];
  benchHeld([yardstick, () => cruiserSector(null), ...designs.map((d) => () => cruiserSector(d))], ({ ms: [base, without, ...its] }) => {
    designs.forEach((name, i) => {
      held(`a sector with the ${name}`, its[i] / base, 1 + CAPITAL_MARGIN, `${its[i].toFixed(3)} ms a step against ${base.toFixed(3)}`);
      held(`what the ${name} adds to its sector`, (its[i] - without) / base, ADDED_SHARE, `${(its[i] - without).toFixed(3)} ms (${without.toFixed(3)} without it) against ${base.toFixed(3)}`);
    });
  });
});

test(`a sector with two of a navy's destroyers at work in it steps within ${CAPITAL_MARGIN * 100}% of the ${BUSIEST_BOSS}'s fight, their own share under ${ADDED_SHARE * 100}% of it`, () => {
  const navies = ['compact', 'hegemony'];
  benchHeld([yardstick, () => destroyerSector('destroyercompact', { beside: 0 }), ...navies.map((n) => () => destroyerSector(`destroyer${n}`))], ({ ms: [base, without, ...its], sims }) => {
    navies.forEach((name, i) => {
      assert.equal(sims[2 + i].enemies.filter((e) => e.alive && e.role === `destroyer${name}`).length, 2, `${name}: two stood through the timing`);
      held(`a sector with two of the ${name}'s`, its[i] / base, 1 + CAPITAL_MARGIN, `${its[i].toFixed(3)} ms a step against ${base.toFixed(3)}`);
      held(`what the ${name}'s two add to their sector`, (its[i] - without) / base, ADDED_SHARE, `${(its[i] - without).toFixed(3)} ms (${without.toFixed(3)} without them) against ${base.toFixed(3)}`);
    });
  });
});

test(`a capital raid, the Meridian's or the Bastion's, with every part and its fighters out, steps within ${CAPITAL_MARGIN * 100}% of the ${BUSIEST_BOSS}'s fight`, () => {
  benchHeld([yardstick, () => capitalRaid(), () => capitalRaid({ holder: 'hegemony' })], ({ ms: [base, meridian, bastion], sims: [, ...raids] }) => {
    for (const [name, raid] of [['the Meridian', meridian], ['the Bastion', bastion]]) held(`a raid on ${name}`, raid / base, 1 + CAPITAL_MARGIN, `${raid.toFixed(3)} ms a step against ${base.toFixed(3)}`);
    for (const sim of raids) {
      assert.ok(sim.raidStatus().out >= 6, `timed with its fighters out: ${sim.raidStatus().out}`);
      const [cap] = sim.capitals, off = sim.player.flight.position.distanceTo(cap.flight.position) - cap.hull.reach;
      assert.ok(off < RAID_BENCH_OFF + 60, `timed round its hull: ${off.toFixed(0)} past its reach at the end`);
    }
  });
});

test(`the Meridian, or the Bastion, added to the ${BUSIEST_BOSS}'s fight costs it under ${STACKED_MARGIN * 100}%`, () => {
  benchHeld([() => busiestFight(), () => busiestFight({ capital: 'meridian' }), () => busiestFight({ capital: 'bastion' })], ({ ms: [alone, meridian, bastion] }) => {
    for (const [name, stacked] of [['the Meridian', meridian], ['the Bastion', bastion]]) held(`${name} added to the boss's fight`, stacked / alone, 1 + STACKED_MARGIN, `${stacked.toFixed(3)} ms a step against ${alone.toFixed(3)}`);
  });
});

test(`a squadron sector with your capital, the Meridian or the Bastion, steps within ${CAPITAL_MARGIN * 100}% of the ${BUSIEST_BOSS}'s fight through its waves, and its boss's fight within ${STACKED_MARGIN * 100}% (a capital on top of it)`, () => {
  const squadrons = [{}, { side: 'hegemony' }, { boss: true }, { side: 'hegemony', boss: true }].map((opts) => () => yourSquadron(opts));
  benchHeld([yardstick, ...squadrons], ({ ms: [base, ...times], sims: [, ...sims] }) => {
    const cases = [['the Meridian, its waves', CAPITAL_MARGIN], ['the Bastion, its waves', CAPITAL_MARGIN], ['the Meridian, its boss', STACKED_MARGIN], ['the Bastion, its boss', STACKED_MARGIN]];
    cases.forEach(([name, margin], i) => {
      assert.ok(sims[i].home?.cap.alive && sims[i].wing.some((w) => w.alive && w.carrier === sims[i].home.cap.id), `${name}: your capital and its wing there`);
      held(`a squadron with ${name}`, times[i] / base, 1 + margin, `${times[i].toFixed(3)} ms a step against ${base.toFixed(3)}`);
    });
  });
});
