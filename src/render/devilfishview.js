// How a Devilfish is shown from how it stands in the sim: its body as its fight bends it (sim/devilfishfight.js `ai.body`),
// smoothed over the frames between steps, and what is lit on it (`ai.lit`).

const KEEN = 40; // it follows what the sim's body does this quickly, most of the way in 1 / this seconds
const DIES = { flap: 0.05, cup: 0.75, bend: 0.5, open: 0.6, sweep: 0.6, spread: 0.1 }; // its body as it dies: folding in on itself, its horns apart

/** Its lamps, onto `fittings`: the slits along its wings, its horns' edges, its wing tips, its eye and the seams of its joints. */
export function poseDevilfish(fittings, rows, host) {
  const { lit } = host.ai;
  for (let i = 0; i < 7; i++) {
    fittings[`port right ${i + 1}`].heat = lit.ports[i];
    fittings[`port left ${i + 1}`].heat = lit.ports[i + 7];
  }
  fittings['edge right'].heat = lit.edgeR;
  fittings['edge left'].heat = lit.edgeL;
  fittings['burner right'].heat = lit.burnR;
  fittings['burner left'].heat = lit.burnL;
  fittings.eye.heat = lit.eye;
  fittings.joints.heat = lit.joints;
}

/** Its body as `flying`, `dt` on, towards `body`. */
function follow(flying, body, dt) {
  const k = 1 - Math.exp(-KEEN * dt);
  for (const name in body) {
    const by = body[name] - flying[name];
    flying[name] = Math.abs(by) > 6 ? body[name] : flying[name] + by * k; // its beat goes round
  }
}

/** The Devilfish `ship` (warship.js) as it falls, `t` in, still whole: its body folds. */
export function devilfishDies(ship, t) {
  const k = Math.min(1, t / 6);
  for (const name in DIES) ship.flying[name] += (DIES[name] - ship.flying[name]) * k;
}

/** What it needs besides its hull each frame: its body to stand as the sim has it. */
export function createDevilfishView() {
  let last = null;
  return {
    update({ host, ship }, time) {
      follow(ship.flying, host.ai.body, last === null ? 1 : Math.min(0.1, Math.max(0, time - last)));
      last = time;
    },
    dispose() {},
  };
}
