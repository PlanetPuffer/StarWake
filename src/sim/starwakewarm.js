// Stay warm, one of the Starwake's great attacks at the end of the road (the boss design, from its story: "Keep them warm"):
// the cold closes in from everywhere but about the ship itself, where it is warm; and there its guns are. The one attack you
// fly to. Here is how far it has closed; the fight (starwakefight.js) flies the ship by it, and the view (render/starwakefrost.js) draws the frost.

/**
 * The frost closes from `from` to `pool` off the ship in `closes` s, stands `stands` s, and is gone in `lifts`. Outside the pool you lose `bites` of a stock hull a second once it has closed on you.
 * Meanwhile the ship flies at `speed`, turned to you, and fires at `rate` of its pace.
 */
export const WARM = Object.freeze({ from: 470, pool: 120, closes: 4, stands: 7, lifts: 1.2, bites: 0.04, speed: 45, rate: 0.5 });

/** `{ on, t, edge, cold }`: how far off the ship the frost stands, and how cold you are (0 to 1: the frost on your glass). */
export function createWarmth() {
  const s = {
    on: false, t: 0, edge: WARM.from, cold: 0,
    begin() { s.on = true; s.t = 0; s.edge = WARM.from; },
    end() { s.on = false; s.cold = 0; },
    /** How much of the frost there is to see (0 to 1). */
    get shows() { return !s.on ? 0 : Math.min(1, s.t / 0.8, Math.max(0, (WARM.closes + WARM.stands + WARM.lifts - s.t) / WARM.lifts)); },
    /** `off` you from the ship, `seen` whether you are there to be bitten; `burns(share)`. */
    step(dt, off, seen, burns) {
      if (!s.on) { s.cold = Math.max(0, s.cold - dt); return; }
      s.t += dt;
      const u = Math.min(1, s.t / WARM.closes);
      s.edge = WARM.from + (WARM.pool - WARM.from) * u * u * (3 - 2 * u);
      const over = s.t > WARM.closes + WARM.stands, bitten = seen && !over && off > s.edge;
      s.cold = Math.min(1, Math.max(0, s.cold + (bitten ? dt / 1.2 : -dt / 0.8)));
      if (bitten) burns(WARM.bites * dt);
      if (s.t > WARM.closes + WARM.stands + WARM.lifts) s.on = false;
    },
  };
  return s;
}
