// Which events of the sim are a great ship's death, or a cruiser's or a destroyer's, and when she splits after it (audio.shipDies); and which bring one that can die.
import { DYING } from '../gen/cruiserplan.js';
import { FALLS } from '../sim/breakup.js';
import { BREAKUP_TIME } from '../sim/capitalbreak.js';
import { isDestroyer } from '../sim/destroyer.js';

/** The death that `ev` of `sim` is the start of: `{ side, split, lesser }`, splitting `split` seconds on, `lesser` a cruiser's or a destroyer's; or null. */
export function deathIn(ev, sim) {
  switch (ev.type) {
    case 'explode': return ev.wreck?.fall || ev.ends ? { side: ev.side, split: ev.ends ? 0 : FALLS, lesser: isDestroyer(ev.role) } : null;
    case 'capitalDown': case 'capitalFinished': return { side: sim.capitals.find((c) => c.id === ev.id)?.side, split: BREAKUP_TIME, lesser: false };
    case 'cruiserDown': return sim.cruisers.find((c) => c.id === ev.id)?.sat ? null : { side: ev.side, split: DYING, lesser: true }; // (a satellite is no ship)
    default: return null;
  }
}
const COMES = new Set(['bossArrive', 'capitalIn', 'cruiserIn', 'crescentIn']);
/** Whether `ev` is a great ship, a cruiser or a destroyer come, maybe one its sector was not known to bring: her death is made ready then (audio.also). */
export const bringsLoss = (ev) => COMES.has(ev.type) || (ev.type === 'sheath' && ev.what === 'comes') || (ev.type === 'spawn' && isDestroyer(ev.ship.role));
