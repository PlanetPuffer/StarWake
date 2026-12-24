// What each picture of the two warships is of. A scene is `(p, save) => ...`: `p` the page (stage.js on
// `window.warships`), `save(name, jpeg)`. Places are the stage's own: the ship at its middle, forward -z.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { seedFor } from '../../../src/gen/scene.js';

const SKY = { dark: seedFor('belt', 4248), blue: 6562, teal: 5920, gold: 6691, rose: 5290 };
/** An empty sector under the sky of a seed, the star `bearing` round from the bow. */
export const empty = (p, { sky = 'rose', bearing = 0.9 } = {}) => p.evaluate(({ seed, bearing }) => {
  starwake.jumpToSector(9, { planet: false, twist: null, battle: null, boss: null, capital: null, territory: { kind: 'rival', sides: ['hegemony'] }, mix: { kind: 'solo', wing: 0 }, sectorSeed: seed });
  starwake.loop.setPaused(true);
  starwake.sim.invincible = true;
  warships.clear(); warships.S.cast = null; warships.rocks(false);
  warships.stand({ bearing });
}, { seed: SKY[sky], bearing });
const snap = (p, view) => p.evaluate((v) => warships.snap(v), view);
/** A picture set up wholly in the page: `draw(arg)` returns the jpeg (or an object of them by name). */
const scene = (name, draw, arg = null, sky = {}) => async (p, save) => {
  await empty(p, sky);
  const got = await p.evaluate(draw, arg);
  if (typeof got === 'string') save(name, got); else for (const [n, url] of Object.entries(got)) save(n, url);
};

/** Each ship from the front, the side and behind, and from above and below, your ship ahead of the camera. */
const VIEWS = {
  front: { eye: [215, 105, -330], look: [22, 10, -40], me: [160, 74, -262], to: [0, 0, 60] },
  side: { eye: [392, 60, -10], look: [0, 12, -2], me: [290, 26, -60], to: [0, 0, -100] },
  behind: { eye: [-215, 115, 330], look: [-14, 10, 30], me: [-160, 76, 255], to: [40, 0, -200] },
  above: { eye: [150, 360, -50], look: [0, 0, 0], me: [100, 190, -30], to: [0, 0, -200] },
  below: { eye: [210, -170, -230], look: [0, -8, 0], me: [150, -110, -170], to: [0, 0, 0] },
};
const look = (name) => async (p, save) => {
  for (const [view, { eye, look: at, me, to }] of Object.entries(VIEWS)) {
    await empty(p, { bearing: view === 'behind' ? -2.15 : 0.9 });
    await p.evaluate(({ name, me, to }) => { warships.put(name); warships.you(me, to, 20); }, { name, me, to });
    save(`${name}-${view}`, await snap(p, { eye, look: at, fov: 50 }));
  }
};
/** Today's ship and the new one, each side on at one distance from you. */
const today = (name) => async (p, save) => {
  for (const which of ['today', 'new']) {
    await empty(p);
    await p.evaluate(({ name, which }) => { const w = warships; if (which === 'today') w.today(name, [0, 0, 0], -0.5); else w.put(name, [0, 0, 0], [0, -0.5, 0]); w.you([330, 20, -40], [0, 5, 0], 90); }, { name, which });
    save(`${name}-${which}`, await p.evaluate(() => warships.seat({ me: [330, 20, -40], look: [0, 5, 0], fov: 60 })));
  }
};
/** You, today's boss, both new ones, a block as long as a cruiser and a capital, side on, one over another at one distance. */
const sizes = scene('sizes', () => {
  const w = warships;
  w.put('carrier', [0, 270, -245]); w.put('dreadnought', [0, 270, 245]);
  w.block([34, 40, 320], [0, 130, 290]); w.today('carrier', [0, 130, -250]); w.capital('meridian', [0, -160, 0], 0);
  w.you([0, 130, 20], [0, 130, -900], 400);
  return w.snap({ eye: [2300, 30, 0], look: [0, 30, 0], fov: 26 });
});
/** The three forms of a ship, by sector, side by side. */
const forms = (name) => async (p, save) => {
  for (const form of [1, 2, 3]) {
    await empty(p);
    save(`${name}-form-${form}`, await p.evaluate(({ name, form }) => { warships.put(name, [0, 0, 0], [0, 0, 0], { form }); warships.you([190, 88, -200], [0, 0, 0], 20); return warships.snap({ eye: [255, 145, -245], look: [6, 6, -14], fov: 50 }); }, { name, form }));
  }
};
/** Whoever flies it: one steel, the stripe theirs. */
const holders = (name) => async (p, save) => {
  for (const side of ['rogue', 'compact', 'hegemony']) {
    await empty(p);
    save(`${name}-${side}`, await p.evaluate(({ name, side }) => { warships.put(name, [0, 0, 0], [0, 0, 0], { side }); warships.you([-190, 88, 200], [0, 0, 0], 20); return warships.snap({ eye: [215, 125, -260], look: [6, 6, -14], fov: 50 }); }, { name, side }));
  }
};

// --- The Carrier's fight ---------------------------------------------------------------------------------------------

/** Flying up the deck from astern as a strike rolls: its fighters on the catapults ahead, one just off the bow. */
const deck = scene('carrier-deck', () => {
  const w = warships, me = [-6, 42, 78], look = [-2, 14, -120];
  w.put('carrier');
  for (const [x, y, z, yaw, roll] of [[-19, 28, 16, 0, 0], [19, 28, -14, 0, 0], [-20, 29, -62, 0, 0], [20, 32, -110, 0.1, 0.3]]) w.cast('strafer', [x, y, z], [yaw, 0, roll]);
  w.dial('carrier', { uLamp: 0.8 });
  for (const [g, t] of [[[-48, 27, -30], 0.55], [[50, 27, -30], 0.35], [[50, 27, -30], 0.6]]) w.bolt(g, [me[0] + 9, me[1] - 2, me[2]], t, { wide: 0.7, long: 14 });
  w.aimPart('carrier', 'gun0', Math.PI + 0.4); w.aimPart('carrier', 'gun1', Math.PI - 0.5); w.aimPart('carrier', 'gun7', Math.PI + 0.9);
  w.you(me, look, 30);
  return w.seat({ me, look, fov: 66 });
});
const phase1 = scene('carrier-1-guns', () => {
  const w = warships, me = [205, 118, -215], look = [6, 14, -56];
  w.put('carrier');
  w.dial('carrier', { uLamp: 1 });
  for (const [i, yaw] of [[1, -0.95], [4, -1.25], [0, -0.9], [5, -1.1], [7, -0.8], [2, -0.7]]) w.aimPart('carrier', `gun${i}`, yaw);
  for (const [g, t] of [[[50, 27, -20], 0.4], [[50, 27, -20], 0.6], [[48, 27, -95], 0.35], [[48, 27, -95], 0.55], [[-46, 27, -95], 0.4]]) w.bolt(g, [me[0] + 14, me[1] + 8, me[2] - 10], t, { wide: 0.9, long: 18 });
  for (const [x, y, z, yaw, pitch, roll] of [[-21, 27, -140, 0, 0, 0], [21, 27, -120, 0, 0, 0], [21, 34, -222, -0.2, 0.05, 0.3], [120, 86, -196, -1.9, 0.1, 0.7], [146, 122, -226, -2.3, 0, -0.6], [158, 96, -150, -1.6, 0, 0.4]]) w.cast('strafer', [x, y, z], [yaw, pitch, roll]);
  w.you(me, look, 30);
  return w.seat({ me, look });
});
const TORN = { wounds: [[-20, 20, -92, 14], [26, 18, -92, 12], [46, 18, -20, 13], [-44, 18, 88, 12], [-10, 2, -150, 16], [30, -10, -30, 13]] };
const phase2 = scene('carrier-2-bays', (t) => {
  const w = warships, me = [255, 40, 60], look = [10, 0, 10];
  w.put('carrier', [0, 0, 0], [0, 0, 0], { fore: false });
  w.hurt('carrier', t.wounds); w.hide('carrier', 'gun0', 'gun1', 'gun2', 'gun3', 'gun4', 'gun5', 'gun6', 'gun7', 'bay0', 'bay2'); w.show('carrier', 'bayopen0', 'bayopen2');
  for (const [x, y, z, yaw, roll] of [[74, -6, 50, -1.5, 0], [74, -6, 72, -1.5, 0], [178, 16, 34, -1.4, 0.5], [96, -8, -62, -1.5, 0], [186, 34, 84, -1.8, -0.5]]) w.cast('strafer', [x, y, z], [yaw, 0, roll]);
  w.cast('gunboat', [130, 52, 120], [-2.2, 0, 0]);
  w.burn([{ key: 'carrier', wind: [0.15, 0.35, 1], k: 2.2, tongues: [[-18, 22, -94, 24], [22, 20, -92, 20], [46, 22, -20, 18]], trails: [[0, 22, -92, 300], [46, 24, -18, 220]] }]);
  w.you(me, look, 30);
  return w.seat({ me, look });
}, TORN);
const phase3 = scene('carrier-3-bridge', (t) => {
  const w = warships, me = [196, 134, -120], look = [26, 30, 10];
  w.put('carrier', [0, 0, 0], [0, 0, 0], { fore: false, bridge: 'bare' });
  w.hurt('carrier', [...t.wounds, [44, -4, 62, 17], [44, -4, -62, 17]]); w.hide('carrier', 'gun0', 'gun1', 'gun2', 'gun3', 'gun4', 'gun5', 'gun6', 'gun7', 'bay0', 'bay2', 'bay1', 'bay3'); w.show('carrier', 'baydead0', 'baydead2', 'baydead1', 'baydead3');
  w.dial('carrier', { uWindow: 1.7 });
  w.burn([{ key: 'carrier', wind: [0.15, 0.35, 1], k: 2.2, tongues: [[-18, 22, -94, 24], [46, 22, -20, 20], [50, 4, 62, 24], [50, 4, -62, 22]], trails: [[0, 22, -92, 300], [48, 6, 60, 320], [48, 6, -60, 260]] }]);
  for (const [x, y, z, yaw] of [[128, 76, -74, -1.6], [140, 112, -42, -1.2]]) w.cast('strafer', [x, y, z], [yaw, 0.3, 0.3]);
  w.you(me, look, 12);
  return w.seat({ me, look });
}, TORN);
/** It dies: the fires run aft, it breaks at the torn bow and at the bays. */
const carrierBreaks = async (p, save) => {
  const W = [...TORN.wounds, [44, -4, 62, 20], [44, -4, -62, 20]];
  await empty(p, { bearing: 0.7 });
  save('carrier-breaks', await p.evaluate((W) => {
    const w = warships, me = [350, 78, 14], look = [0, 4, 14], fires = [];
    [[-1e3, -34, [22, -12, -52], [0.22, 0.2, 0.34]], [-34, 82, [-6, 6, 4], [-0.1, 0.06, -0.24]], [82, 1e3, [4, -16, 84], [0.24, -0.18, 0.32]]].forEach(([z0, z1, pos, rot], i) => {
      const key = `c${i}`;
      w.put('carrier', pos, rot, { fore: false, bridge: 'bare' }, key);
      for (const [n, m] of Object.entries(w.S.ships[key].userData.parts)) { const z = m.position.z; m.visible = m.visible && z > z0 + 14 && z < z1 - 14 && !/^(bay[0-9]|gun)/.test(n); }
      w.hurt(key, W); w.dial(key, { uKeep: [z0, z1], uWindow: 0, uLamp: 0, uDead: 0.4 }); w.flame(key, i === 2 ? 0.15 : 0);
      const cut = [z0, z1].filter((z) => Math.abs(z) < 900);
      fires.push({ key, wind: [0.2, 0.5, 0.7], k: 2.6, tongues: cut.flatMap((z) => [[12, 8, z, 26], [-16, -4, z, 22], [2, 16, z, 30]]), trails: cut.map((z) => [0, 14, z, 300]) });
    });
    w.burn(fires);
    w.boom([14, 0, -40], 2.2); w.boom([-14, 6, 84], 2);
    w.you(me, look, 34);
    return w.seat({ me, look, fov: 64 });
  }, W));
};

// --- The Dreadnought's fight -----------------------------------------------------------------------------------------

/** One side's guns firing in turn, bow to stern: the wall of fire, and the lane out of it past the bow. */
const broadside = scene('dreadnought-1-broadside', () => {
  const w = warships, me = [258, 74, -96], look = [6, 8, -16];
  w.put('dreadnought');
  w.dial('dreadnought', { uLamp: 2 });
  [-92, -38, 16, 70, 122].forEach((z, i) => {
    if (i < 3) for (const d of [-6, 0, 6]) w.line([82, 28, z + d], [92 - i * 3, 28, z + d], 3.4, 0xffb060, 0.35);
    const t = [0.46, 0.28, 0.12][i];
    if (t) for (const d of [-6, 0, 6]) w.bolt([88, 28, z + d], [330, 34 + d * 0.5, z * 0.9 + d], t, { long: 20, wide: 1.2 });
  });
  w.you(me, look, 12);
  return w.seat({ me, look, fov: 64 });
});
const stripped = scene('dreadnought-2-stripped', () => {
  const w = warships, me = [255, 44, -120], look = [6, -4, -20];
  w.put('dreadnought', [0, 0, 0], [0, 0, 0.16]);
  w.hide('dreadnought', 'slab10', 'slab11', 'slab12', 'slab13', 'slab-10', 'slab-11', 'slab-12', 'slab-13', 'gun11', 'gun12');
  w.hurt('dreadnought', [[44, 20, -38, 14], [44, 20, 16, 13], [30, -26, -90, 9], [32, -10, 40, 10]]);
  w.piece('dreadnought', 'slab11', [96, -34, -20], [0.5, 0.3, 0.9]); w.piece('dreadnought', 'slab12', [120, -70, 60], [1.1, 0.8, 0.3]); w.piece('dreadnought', 'slab10', [78, -6, -110], [0.2, -0.25, -0.5]);
  w.burn([{ key: 'dreadnought', wind: [0.15, 0.4, 1], k: 2.2, tongues: [[44, 24, -38, 24], [44, 24, 16, 24], [36, -10, 40, 14]], trails: [[44, 26, -36, 300], [44, 26, 18, 260]] }]);
  [[0, -62], [0, -26], [0, 10]].forEach(([x, z], i) => { const from = [x, 40, z], top = [40 + i * 16, 128 + i * 12, z - 40]; w.line(from, top, 2.6, 0x9a9088, 0.06); w.line([top[0] - 6, top[1] - 12, top[2] + 6], top, 2, 0xffd8a0, 0.9); });
  w.you(me, look, 14);
  return w.seat({ me, look, fov: 64 });
});
const lance = scene('dreadnought-3-beam', () => {
  const w = warships, me = [86, 50, -330], look = [14, 6, -120];
  w.put('dreadnought', [0, 0, 0], [0, -0.1, 0], { bare: true });
  w.hide('dreadnought', 'slab10', 'slab11', 'slab12', 'slab13', 'slab-10', 'slab-11', 'slab-12', 'slab-13', 'gun11', 'gun12', 'gun-10', 'gun-13');
  w.hurt('dreadnought', [[44, 20, -38, 14], [44, 20, 16, 13], [-44, 20, -92, 14], [20, 14, -128, 10]]);
  w.dial('dreadnought', { uLamp: 2 });
  w.piece('dreadnought', 'cheek1', [104, -44, -196], [0.5, -0.5, 0.7]); w.piece('dreadnought', 'cheek-1', [-88, 10, -230], [-0.3, 0.5, -0.6]);
  w.beam([21, -3, -220], [150, -14, -1500], 9, 0xffb050, 0xfff0d0);
  w.burn([{ key: 'dreadnought', wind: [0.15, 0.4, 1], k: 2.2, tongues: [[44, 24, -38, 24], [44, 24, 16, 24], [-44, 24, -92, 22]], trails: [[44, 26, -36, 300], [-44, 26, -90, 260]] }]);
  w.you(me, look, 14);
  return w.seat({ me, look, fov: 66 });
});
const dreadBreaks = async (p, save) => {
  await empty(p, { bearing: 0.7 });
  save('dreadnought-breaks', await p.evaluate(() => {
    const w = warships, me = [356, 78, 4], look = [0, 2, 6], fires = [], W = [[44, 20, -38, 18], [44, 20, 16, 17], [-44, 20, -92, 14], [30, -10, 60, 16], [10, 30, 30, 14]];
    [[-1e3, -50, [24, -12, -54], [0.24, 0.16, 0.4]], [-50, 60, [-4, 4, 0], [-0.08, 0.05, -0.2]], [60, 1e3, [2, 16, 86], [-0.24, -0.18, 0.28]]].forEach(([z0, z1, pos, rot], i) => {
      const key = `d${i}`;
      w.put('dreadnought', pos, rot, { bare: true }, key);
      for (const [n, m] of Object.entries(w.S.ships[key].userData.parts)) { const z = m.position.z; m.visible = m.visible && z > z0 + 16 && z < z1 - 16 && !/^(slab|cheek|gun1[12])/.test(n); }
      w.hurt(key, W); w.dial(key, { uKeep: [z0, z1], uWindow: 0, uLamp: 0, uDead: 0.4 }); w.flame(key, i === 2 ? 0.15 : 0);
      const cut = [z0, z1].filter((z) => Math.abs(z) < 900);
      fires.push({ key, wind: [0.2, 0.5, 0.7], k: 2.6, tongues: cut.flatMap((z) => [[12, 8, z, 26], [-16, -8, z, 22], [2, 20, z, 32]]), trails: cut.map((z) => [0, 16, z, 300]) });
    });
    w.burn(fires);
    w.boom([10, 0, -52], 2.2); w.boom([-10, 6, 62], 2);
    w.you(me, look, 34);
    return w.seat({ me, look, fov: 64 });
  }));
};

/** A film (film.js), its frames put together by ffmpeg into `<out>/<name>.mp4`. */
const film = (name) => async (p, save, out) => {
  await empty(p, { bearing: 0.8 });
  const dir = mkdtempSync(join(out, 'frames-')), n = Math.round(30 * await p.evaluate((x) => warships.filmLength(x), name));
  for (let f = 0; f < n; f++) writeFileSync(join(dir, `${String(f).padStart(4, '0')}.jpg`), Buffer.from((await p.evaluate(([x, i]) => warships.filmFrame(warships, x, i), [name, f])).split(',')[1], 'base64'));
  const made = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-i', join(dir, '%04d.jpg'), '-c:v', 'libx264', '-crf', '24', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', join(out, `${name}.mp4`)], { encoding: 'utf8' });
  if (made.status !== 0) throw new Error(made.stderr);
  rmSync(dir, { recursive: true });
};

export const SCENES = {
  'film-carrier': film('carrier'), 'film-dreadnought': film('dreadnought'),
  'look-carrier': look('carrier'), 'look-dreadnought': look('dreadnought'), 'today-carrier': today('carrier'), 'today-dreadnought': today('dreadnought'), sizes,
  'forms-carrier': forms('carrier'), 'forms-dreadnought': forms('dreadnought'), 'holders-carrier': holders('carrier'), 'holders-dreadnought': holders('dreadnought'),
  deck, 'fight-c1': phase1, 'fight-c2': phase2, 'fight-c3': phase3, 'fight-c4': carrierBreaks, 'fight-d1': broadside, 'fight-d2': stripped, 'fight-d3': lance, 'fight-d4': dreadBreaks,
};
