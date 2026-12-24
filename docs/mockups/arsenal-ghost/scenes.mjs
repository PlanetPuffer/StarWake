// What each picture of the Arsenal and the Ghost is of. A scene is `(p, save) => …`: `p` the page (stage.js on
// `window.warships`), `save(name, jpeg)`. Places are the stage's own: the warship at its middle, forward -z.
import { seedFor } from '../../../src/gen/scene.js';

const SKY = { dark: seedFor('belt', 4248), red: seedFor('belt', 4242), bright: seedFor('nebula', 4285), blue: 6562, teal: 5920, gold: 6691, rose: 5290 };
export const empty = (p, { sky = 'blue', bearing = 0.9 } = {}) => p.evaluate(({ seed, bearing }) => {
  starwake.jumpToSector(9, { planet: false, twist: null, battle: null, boss: null, capital: null, territory: { kind: 'rival', sides: ['hegemony'] }, mix: { kind: 'solo', wing: 0 }, sectorSeed: seed });
  starwake.loop.setPaused(true);
  starwake.sim.invincible = true;
  warships.clear(); warships.S.ships = {}; warships.rocks(false);
  return warships.stand({ bearing });
}, { seed: SKY[sky], bearing });
export const snap = (p, view) => p.evaluate((v) => warships.snap(v), view);

/** `[eye, look, your ship's place, where it looks]` for each of the three views, by how long the ship is (232). */
const VIEWS = {
  front: { eye: [150, 72, -215], look: [-4, 0, -8], me: [104, 42, -158], to: [0, 0, 0] },
  side: { eye: [252, 34, 0], look: [0, 4, 0], me: [150, -34, 24], to: [0, -20, -60] },
  behind: { eye: [-140, 84, 208], look: [6, 0, 10], me: [-98, 46, 142], to: [0, 0, 0] },
};
const look = (name, sky) => async (p, save) => {
  for (const [view, { eye, look: to, me, to: aim }] of Object.entries(VIEWS)) {
    await empty(p, { sky, bearing: view === 'behind' ? -2.5 : view === 'side' ? 1.1 : 0.9 });
    const made = await p.evaluate(({ name, me, aim }) => { const m = warships.put(name); warships.you(me, aim, 20); return m; }, { name, me, aim });
    if (view === 'front') console.log(name, JSON.stringify(made));
    save(`${name}-${view}`, await snap(p, { eye, look: to, fov: 34 }));
  }
};

// --- The Arsenal's fight, shape A. Its right flank is to you; the banks there are 0 (bow), 1 and 2 (stern). ---

const OUT = [0.83, 0.56, 0], PIT = { 0: [2.9, 1.3, -6.1], 1: [2.9, 1.3, -1.15], 2: [2.9, 1.3, 3.8] };
/** The middle bank opening: lids up, light inside, a missile standing out of every cell. */
const opening = async (p, save) => {
  await empty(p, { sky: 'rose', bearing: 1.0 });
  await p.evaluate(() => { const w = warships; w.put('arsenal-a', [0, 0, 0], [0, 0, 0.0]); w.you([100, 40, -84], [14, 6, -8], 20); w.setBank('arsenal-a', 1, [0.92, 0, 1.6, 0]); w.setBank('arsenal-a', 0, [0.3, 0, 1.2, 0]); w.you([100, 40, -84], [14, 6, -8], 2); });
  save('arsenal-opening', await snap(p, { eye: [128, 66, -118], look: [6, 5, -6], fov: 42 }));
};
/** Two banks have fired: the wave, coming over the top and in at you. */
const wave = async (p, save) => {
  await empty(p, { sky: 'rose', bearing: 1.0 });
  await p.evaluate(() => {
    const w = warships, me = [330, 34, 20], to = [0, 0, -10];
    w.put('arsenal-a'); w.you(me, to, 20);
    for (const b of [0, 1, 2]) w.setBank('arsenal-a', b, [1, 0, 1.3, 1]);
    w.launch('arsenal-a', 1, 8, { seed: 2, spread: 0.9, turnRate: 0.8 });
    w.you(me, to, 30); w.launch('arsenal-a', 0, 8, { seed: 5, spread: 0.9, turnRate: 0.8 });
    w.you(me, to, 40); w.launch('arsenal-a', 2, 8, { seed: 8, spread: 0.9, turnRate: 0.8 }); w.you(me, to, 108);
  });
  save('arsenal-wave', await snap(p, { eye: [366, 74, 104], look: [178, 22, -14], fov: 60 }));
};
/** A bank hit while it was open and full. */
const blow = async (p, save) => {
  await empty(p, { sky: 'rose', bearing: 1.0 });
  await p.evaluate(({ OUT, PIT }) => {
    const w = warships, me = [190, 40, -60], to = [10, 0, -8], k = 'arsenal-a', go = (n) => w.you(me, to, n);
    w.put(k); go(20);
    w.setBank(k, 0, [1, 0, 1.5, 0]);
    w.setBank(k, 1, [1, 1, 0, 1]);
    w.hurt(k, [[24, 11, -9, 19], [19, 20, -14, 10]]);
    w.boom(k, PIT[1], 3.4, { plates: 16, out: OUT, seed: 3 });
    w.launch(k, 1, 5, { seed: 11, spread: 1.6, turnRate: 0.05, speed: 120 }); // what was loaded goes off anywhere
    for (const [i, d] of [[0, [0.6, 0.6, -1.6]], [1, [0.5, -0.9, 1.4]]]) { go(3); w.boom(k, PIT[1].map((v, j) => v + d[j]), 1.5 - i * 0.2, { plates: 5, out: OUT, seed: 9 + i }); }
    go(26);
    w.burn([{ key: k, wind: [0.75, 0.6, 0.12], k: 3.4, tongues: [[...PIT[1], 74, OUT], [2.8, 1.0, -2.2, 56, OUT], [2.8, 1.0, 0.1, 60, OUT], [2.6, 1.9, -1.7, 44, OUT]], trails: [[2.9, 1.6, -1, 130]] }]);
  }, { OUT, PIT });
  save('arsenal-blow', await snap(p, { eye: [226, 62, -112], look: [14, 14, -10], fov: 38 }));
};
/** Late: two banks of its right flank torn out, the last jammed open and still firing. */
const LATE = { wounds: [[24, 11, -9, 20], [24, 11, -49, 19], [14, 14, 78, 15], [12, 10, -100, 13], [22, -10, 40, 9]], tongues: [[...PIT[0], 26, OUT], [2.7, 0.9, -5.0, 20, OUT], [...PIT[1], 32, OUT], [2.7, 1.8, 0.2, 22, OUT], [1.6, 3.0, 9.8, 22], [1.3, 2.0, -12.6, 13]], trails: [[2.7, 1.8, -6, 230], [2.7, 1.8, -1, 280], [1.4, 3.2, 9.8, 250]] };
const late = async (p, save) => {
  await empty(p, { sky: 'rose', bearing: 1.0 });
  await p.evaluate(({ LATE, OUT }) => {
    const w = warships, k = 'arsenal-a', me = [196, 30, -96], to = [10, 0, 0], go = (n) => w.you(me, to, n);
    w.put(k, [0, 0, 0], [0, 0, 0.1]); go(20);
    w.setBank(k, 0, [1, 1, 0, 1]); w.setBank(k, 1, [1, 1, 0, 1]); w.setBank(k, 2, [0.9, 0, 1.6, 0.5]); w.setBank(k, 6, [0, 1, 0, 0]); w.setBank(k, 7, [1, 0, 1.4, 0]);
    w.hurt(k, LATE.wounds);
    w.launch(k, 2, 4, { seed: 4, spread: 0.5, turnRate: 0.9 }); go(34); w.launch(k, 2, 2, { seed: 7, spread: 0.4 }); go(16);
    w.boom(k, [3.2, 0.6, -4.4], 0.9, { plates: 4, out: OUT }); go(8);
    w.burn([{ key: k, wind: [0.25, 0.4, 1], k: 2, tongues: LATE.tongues, trails: LATE.trails }]);
  }, { LATE, OUT });
  save('arsenal-late', await snap(p, { eye: [240, 58, -150], look: [6, 6, 0], fov: 44 }));
};
/** Its end: broken in two at the magazines. */
const dying = async (p, save) => {
  await empty(p, { sky: 'rose', bearing: 1.0 });
  await p.evaluate(({ LATE, OUT }) => {
    const w = warships, me = [250, 60, -120], to = [0, 0, 0], go = (n) => w.you(me, to, n), fires = [];
    for (const [key, keep, pos, rot] of [['fore', [-1e3, -8], [22, 12, -34], [0.2, 0.22, 0.3]], ['aft', [-8, 1e3], [-8, -10, 24], [-0.2, 0.1, -0.24]]]) {
      w.put('arsenal-a', pos, rot, key); const { u, flame } = w.ship(key);
      u.uKeep.value.set(...keep, 0, 0); u.uDead.value = 0.45; u.uWindow.value = 0; u.uFire.value = 0.2; flame.visible = false;
      for (const b of [0, 1, 2, 3, 4]) w.setBank(key, b, [1, 1, 0, 1]);
      w.hurt(key, LATE.wounds);
      fires.push({ key, wind: [0.2, 0.45, 0.8], k: 2.4, tongues: [[1, 1, -1, 44], [-1, 0, -1, 36], [2, -1, -1, 34], ...LATE.tongues], trails: [[0, 1.5, -1, 300], ...LATE.trails.slice(key === 'fore' ? 0 : 2, key === 'fore' ? 1 : 3)] });
    }
    go(20);
    w.boom('aft', [0, 1, -2], 4.5, { plates: 14, out: [0.3, 1, 0] }); go(4); w.boom('fore', [1, 0, -1], 3, { plates: 10, out: OUT, seed: 8 }); go(4); w.boom('aft', [2, 2, 4], 1.6, { plates: 5 }); go(24);
    w.burn(fires);
  }, { LATE, OUT });
  save('arsenal-dying', await snap(p, { eye: [296, 92, -170], look: [0, 4, 0], fov: 46 }));
};

// --- The Ghost's fight, shape B. Banks 0 to 3 are its veil masts, 4 (right) and 5 (left) its gun ports. ---

const DARK = [400, 1, 0]; // the veil whole
/** In the open: ports back, guns out, running past you. */
const open_ = async (p, save) => {
  await empty(p, { sky: 'blue', bearing: 1.0 });
  await p.evaluate(() => {
    const w = warships, k = 'ghost-b', me = [150, 30, -120];
    w.put(k); w.setBank(k, 4, [1, 0, 1.2, 0]); w.setBank(k, 5, [1, 0, 1.2, 0]);
    w.fly(k, [[-60, -10, 260], [-10, -4, 120], [0, 0, 0]], 3, { me });
  });
  save('ghost-open', await snap(p, { eye: [212, 66, -168], look: [6, 0, 10], fov: 44 }));
};
/** Its masts are up and the veil is running aft along it. */
const fading = async (p, save) => {
  await empty(p, { sky: 'blue', bearing: 1.0 });
  await p.evaluate(() => {
    const w = warships, k = 'ghost-b', me = [150, 30, -120];
    w.put(k); for (const b of [0, 1, 2, 3]) w.setBank(k, b, [1, 0, 0, 0]);
    w.setVeil(k, [14, 1, 0.1]);
    w.fly(k, [[-60, -10, 260], [-10, -4, 120], [0, 0, 0]], 3, { me });
  });
  save('ghost-fading', await snap(p, { eye: [212, 66, -168], look: [6, 0, 10], fov: 44 }));
};
/** Dark: three lines of cooling exhaust curling round you, the head of them still bright, your shots finding it. */
const dark = async (p, save) => {
  await empty(p, { sky: 'blue', bearing: 1.0 });
  await p.evaluate((DARK) => {
    const w = warships, k = 'ghost-b', me = [0, 0, 330], path = [[-330, 40, 260], [-260, 30, 40], [-60, 6, -60], [120, -8, 10], [230, -4, 160]];
    w.put(k); w.setVeil(k, DARK); w.S.ships[k].userData.flame.visible = false;
    w.fly(k, path, 5.6, { me, t1: 0.86 });
    w.setVeil(k, [400, 1, 0.35]);
    for (const [d, side] of [[60, 2], [95, -2], [150, 2], [190, -2]]) { // your shots, led ahead of the bright end of its trail
      const from = new w.THREE.Vector3(...me), way = new w.THREE.Vector3(196, 0, 40).sub(from).normalize(), a = from.addScaledVector(way, d); a.x += side;
      w.line(w.at(a.toArray()), w.at(a.clone().addScaledVector(way, 11).toArray()), 1.1, 0x5fe8d0, 1.3);
    }
    const { effects } = starwake.view;
    for (const q of [[1.0, 0.8, -6], [1.2, 0.2, 1]]) effects.hullHit(w.onShip(k, q));
    w.you(me, [150, 0, 40], 2);
  }, DARK);
  save('ghost-dark', await snap(p, { eye: [-14, 38, 392], look: [40, -4, 60], fov: 62 }));
};
/** It strikes: the veil drawing off it bow first, ports open, a volley already on its way. */
const strike = async (p, save) => {
  await empty(p, { sky: 'teal', bearing: 0.1 });
  await p.evaluate(() => {
    const w = warships, k = 'ghost-b', me = [152, 12, -52];
    w.put(k); w.setBank(k, 4, [1, 0, 1.6, 0]); for (const b of [0, 1, 2, 3]) w.setBank(k, b, [0.6, 0, 0, 0]);
    w.setVeil(k, [-10, 1, 0.2]);
    w.fly(k, [[-220, -10, 230], [-60, -4, 120], [0, 0, 0]], 3, { me });
    for (const [ahead, seed] of [[10, 1], [62, 4], [114, 7]]) w.volley(k, 0, me, { ahead, seed, spread: 0.05 });
    w.you(me, [0, 0, 0], 1);
  });
  save('ghost-strike', await snap(p, { eye: [190, 70, -196], look: [74, -4, -14], fov: 50 }));
};
/** Hit hard as it shows itself: one outer hull burning, a mast gone, the veil torn and failing. */
const hit = async (p, save) => {
  await empty(p, { sky: 'blue', bearing: 1.0 });
  await p.evaluate(() => {
    const w = warships, k = 'ghost-b', me = [175, 24, -70], go = (n) => w.you(me, [0, 0, 0], n);
    w.put(k); w.setBank(k, 4, [1, 0, 1.2, 0]); w.setBank(k, 2, [0, 1, 0, 0]);
    w.hurt(k, [[56, -2, 40, 17], [12, 9, -52, 14], [10, 12, 62, 12]]);
    w.fly(k, [[-220, -10, 230], [-60, -4, 120], [0, 0, 0]], 3, { me });
    w.boom(k, [6.9, 0.2, 5.4], 2.2, { plates: 10, out: [1, 0.7, 0] }); go(3); w.boom(k, [1.8, 0.8, -6.4], 1.2, { plates: 6, out: [1, 0.6, 0], seed: 5 }); go(34);
    w.burn([{ key: k, wind: [0.1, 0.35, 1], k: 2.4, tongues: [[6.8, -0.2, 5, 46, [0.8, 0.7, 0]], [6.7, 0, 6.4, 34, [0.6, 1, 0]], [1.5, 1, -6.5, 26, [0.9, 0.6, 0]], [1.2, 1.6, 7.8, 24, [0.4, 1, 0]]], trails: [[6.7, 0.2, 5.4, 240], [1.3, 1.4, 7.8, 220]] }]);
  });
  save('ghost-hit', await snap(p, { eye: [236, 52, -104], look: [4, 0, 0], fov: 46 }));
};

export const SCENES = Object.fromEntries([['arsenal-a', 'rose'], ['arsenal-b', 'rose'], ['ghost-a', 'blue'], ['ghost-b', 'blue']].map(([n, sky]) => [`look-${n}`, look(n, sky)]));
Object.assign(SCENES, { 'fight-arsenal-opening': opening, 'fight-arsenal-wave': wave, 'fight-arsenal-blow': blow, 'fight-arsenal-late': late, 'fight-arsenal-dying': dying });
Object.assign(SCENES, { 'fight-ghost-open': open_, 'fight-ghost-fading': fading, 'fight-ghost-dark': dark, 'fight-ghost-strike': strike, 'fight-ghost-hit': hit });

/** Both beside today's Dreadnought and your ship, all side on. */
SCENES['sizes'] = async (p, save) => {
  await empty(p, { sky: 'rose', bearing: 1.1 });
  await p.evaluate(() => {
    const w = warships, { sim } = starwake;
    w.put('arsenal-a', [0, 96, 0]); w.put('ghost-b', [0, 0, 0]); w.you([60, -92, -128], [60, -92, -400], 20);
    const b = sim.spawnBoss(w.at([0, -92, 0]), 'dreadnought');
    b.arrival = 0; for (const q of b.parts) q.arrival = 0;
    b.flight.quaternion.copy(w.S.turn); b.flight.velocity.set(0, 0, 0); starwake.advance(1 / 60);
  });
  save('sizes', await snap(p, { eye: [440, 4, 0], look: [0, 4, 0], fov: 42 }));
};
