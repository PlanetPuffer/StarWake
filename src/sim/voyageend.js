// The story's last sector (docs/superpowers/specs/2026-12-27-starwake-boss-design.md, "The ending"; the story design, Part 3), its fifth
// chapter's: the Gate stands ahead of you as you arrive, your squadron with you. As it opens your wing leaves, and the duel
// begins in it (starwakefight.js). The Starwake stopped, it is yours: you fly it out along the beacons to the gate at the
// last, and on in the run. Its card is storycard.js's, its last page voyagewords.js's ENDINGS. Here are what the sector does
// besides its two fights, what it pays, and the ship the run goes on in.
import { flying } from './landing.js';
import { BOSS_CLEAR_SHARE, bossPay } from './bosspay.js';
import { settleObjective } from './objectives.js';
import { GIVEN_SHIP, mergeLoadouts } from './progress.js';

/** The Gate, over a thousand across, stands this far ahead of you as you arrive. */
export const THE_GATE_AHEAD = 1500;
/** Said by a squadmate as the Gate opens and your wing leaves. */
export const LEAVES = "It isn't looking at us. This one is yours.";

/** What winning it pays, in score, as its gate opens: a chapter's own bonus, but where you have had it (`again`), and the clear's share of the Gate as a boss (its kill and its parts have paid the rest). */
export const endPay = (sector, again = false) => (again ? 0 : settleObjective({ sector, saved: 1, total: 1, kills: 0 }).pay) + Math.round(10 * bossPay('greatgate', sector) * BOSS_CLEAR_SHARE);

/**
 * The sector's own part of `sim`, stepped with it: `io.stands()` puts the Gate there, `io.leaves(w)` sends wingman `w` away, `io.parts()` what your abilities brought, `io.emit` an event,
 * `io.opens(gate, pay)` pays and opens the warp gate that stands at the last beacon.
 */
export function createLastSector(sim, { stands, leaves, parts, emit, opens }) {
  let stood = false, alone = false, open = false;
  return {
    step() {
      if (!stood) {
        stood = true;
        stands();
      }
      if (!alone && !sim.starwake.waits) {
        alone = true;
        const wing = sim.wing.filter((w) => w.alive), says = wing.find((w) => w.mate);
        if (says) emit({ type: 'callout', what: 'lastsector', name: says.callsign, text: LEAVES, foe: false });
        wing.forEach(leaves);
        parts();
      }
      const { gate, burning } = sim.starwake.ending;
      if (gate && burning && !open) {
        open = true;
        opens(gate, endPay(sim.sector, sim.mix.again));
      }
    },
  };
}

/**
 * `run` in its last sector `sim`, you aboard the Starwake: `{ run, ship, loadout, consumables }`, as a change of ship in a bay (landing.js
 * swapAboard) but free: from here the run flies it, with the picks it has for it, or, it having none yet, the guns, the shield and the
 * modules of the ship you came in, and its own ability. `progress` is the save, the ship already in it.
 * Null where the run flies it already: it is the one you came in, as it is.
 */
export function boards(run, sim, progress) {
  if (run.ship === GIVEN_SHIP) return null;
  const picks = run.loadouts[GIVEN_SHIP] ?? mergeLoadouts({ [GIVEN_SHIP]: { ...(run.loadouts[run.ship] ?? sim.loadout), abilities: {} } }, null, progress)[GIVEN_SHIP];
  return flying({ ...run, loadouts: { ...run.loadouts, [GIVEN_SHIP]: picks } }, sim, progress, GIVEN_SHIP);
}
