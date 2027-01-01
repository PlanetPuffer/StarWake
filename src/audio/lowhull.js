// The warning of a hull nearly gone: once, as it falls under a quarter in flight.
const LOW = 0.25, MENDED = 1 / 3; // under which share of the hull it comes, and over which it may come again
const WAITS = 0.12;               // seconds you have to outlive the blow: a warning as you die warns of nothing

/** What is left of `dmg`'s hull, and of the flesh that is part of it, 0 to 1. */
const left = ({ hull, hullMax, flesh = 0, fleshMax = 0 }) => (hull + flesh) / (hullMax + fleshMax);

/** Told every frame how you stand: `p` the player, `dt` seconds since the last, and whether you are `flying`, in a run that is not over. */
export function createLowHull(audio) {
  let ready = true, fell = 0; // whether it may come, and for how long you have been under a quarter
  return (p, dt, flying) => {
    const share = left(p.dmg);
    if (share > MENDED) ready = true;
    if (share >= LOW || !p.alive) fell = 0;
    else if (!flying) ready = false; // it came so, or it was not shot down to this
    else if (ready && (fell += dt) >= WAITS) {
      audio.lowHull();
      ready = false;
    }
  };
}
