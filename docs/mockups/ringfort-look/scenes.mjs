// What each picture is of. Places are the stage's own: the fort at its middle, forward -z.
const SKY = 5290, AWAY = [[0, 900, 900], [0, 900, 1900]];
/** An empty sector, the star `bearing` round from the bow. */
const empty = (p, bearing) => p.evaluate(({ seed, bearing }) => {
  starwake.jumpToSector(9, { planet: false, twist: null, battle: null, boss: null, capital: null, territory: { kind: 'rival', sides: ['hegemony'] }, mix: { kind: 'solo', wing: 0 }, sectorSeed: seed });
  starwake.loop.setPaused(true);
  starwake.sim.invincible = true;
  fortlooks.clear();
  fortlooks.stand({ bearing });
}, { seed: SKY, bearing });

const REST = {
  star: { state: { turn: [0.35, -0.4], aim: [140, 120, -900] }, pitch: 0, bearing: 1.0, camera: { eye: [250, 265, -400], look: [0, -2, 0], fov: 28 } },
  siege: { state: { aim: [260, 60, -900] }, pitch: 0, bearing: 1.0, camera: { eye: [300, 110, -390], look: [0, 0, 0], fov: 27 } },
  gyro: { state: { tilt: [0.3, 0.95], aim: [240, 80, -900] }, pitch: 0, bearing: 1.0, camera: { eye: [215, 275, -360], look: [0, -6, 30], fov: 28 } },
};
const quarter = (name, over = {}, tag = '') => async (p, save) => {
  const { state, pitch, bearing, camera } = REST[name];
  await empty(p, bearing);
  const n = await p.evaluate(({ name, state, pitch, away }) => { fortlooks.you(...away, 3); return fortlooks.put(name, state, [0, 0, 0], 0, pitch); }, { name, state: { ...state, ...over.state }, pitch, away: AWAY });
  console.log(name, 'triangles', n);
  save(`${name}-quarter${tag}`, await p.evaluate((v) => fortlooks.snap(v), { ...camera, ...over.camera }));
};


/** Your ship in front of the fort, seen from just behind it. */
const distance = (name, { you, eye, look = [0, 0, 0], state, fov = 36 }) => async (p, save) => {
  await empty(p, REST[name].bearing);
  await p.evaluate(({ name, state, you }) => { fortlooks.you(you, [0, 0, 0], 3); fortlooks.put(name, { ...state, aim: you }); }, { name, state: { ...REST[name].state, ...state }, you });
  save(`${name}-distance`, await p.evaluate((v) => fortlooks.snap(v), { eye, look, fov }));
};

/** The Dreadnought as the game flies it over the fort, side on: one distance, one scale. */
const beside = (name, yaw = 0, pitch = 0) => async (p, save) => {
  await empty(p, 1.2);
  await p.evaluate(({ name, state, yaw, pitch, away }) => {
    fortlooks.today('dreadnought', [0, 125, 0]);
    fortlooks.you(...away, 40);
    fortlooks.put(name, { ...state, aim: null }, [0, -85, 0], yaw, pitch);
  }, { name, state: REST[name].state, yaw, pitch, away: [[0, 1400, 1400], [0, 1400, 2400]] });
  save(`${name}-beside`, await p.evaluate(() => fortlooks.snap({ eye: [2100, 420, -700], look: [0, 12, 0], fov: 12, w: 1600, h: 1200 })));
};

const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);
/** A battery swung round to you, its guns laid, the light in their muzzles. */
const battery = async (p, save) => {
  const you = [70, 96, -330];
  await empty(p, 1.0);
  await p.evaluate(({ you }) => { fortlooks.you(you, [0, 0, 0], 3); fortlooks.put('star', { turn: [-0.2, 0.3], aim: you }); }, { you });
  const guns = await p.evaluate(() => fortlooks.muzzles('star'));
  const glows = guns.filter((g) => g.bears && g.battery === 0).flatMap((g) => g.at.map((m) => [add(m, g.way, 0.6), 1.9]));
  await p.evaluate((v) => fortlooks.fire(v), { glows });
  save('star-attack', await p.evaluate((v) => fortlooks.snap(v), { eye: [100, 122, -386], look: [16, 26, -60], fov: 38 }));
};
/** The gates of both rings in line: straight through to the furnace. */
const gates = async (p, save) => {
  await empty(p, 0.8);
  await p.evaluate((away) => { fortlooks.you(...away, 3); fortlooks.put('star', { turn: [Math.PI / 3, Math.PI / 3], aim: [0, 200, -700] }); }, AWAY);
  save('star-gates', await p.evaluate((v) => fortlooks.snap(v), { eye: [14, 40, -420], look: [0, 4, 0], fov: 34 }));
};

/** The segments out, stood in a ring round you, every gun turned in; the fort behind with empty arms. */
const siege = async (p, save) => {
  const you = [0, -12, -430], normal = [0.18, 0.3, 0.94], R = 118;
  const u = [0.98, 0, -0.19], v = [-0.06, 0.95, -0.29];
  const out = Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2 + 0.4; return { at: add(add(you, u, Math.cos(a) * R), v, Math.sin(a) * R), to: you, along: normal }; });
  await empty(p, 1.0);
  await p.evaluate(({ you, out }) => { fortlooks.you(you, [0, 0, 0], 3); fortlooks.put('siege', { out, aim: you }); }, { you, out });
  const guns = await p.evaluate(() => fortlooks.muzzles('siege'));
  await p.evaluate((v) => fortlooks.fire(v), { glows: guns.flatMap((g) => g.at.map((m) => [add(m, g.way, 0.8), 2.4])) });
  save('siege-attack', await p.evaluate((v) => fortlooks.snap(v), { eye: [70, 70, -712], look: [8, -10, -300], fov: 54 }));
};

/** The outer ring laid through you, its rim alight; then its shells out, a flat wheel of them. */
const planes = (after) => async (p, save) => {
  const you = [90, 40, -330];
  await empty(p, 1.0);
  await p.evaluate(({ you, after }) => { fortlooks.you(you, [0, 0, 0], 3); fortlooks.put('gyro', { at: [you, [-300, 260, -160]], heat: [1.6, after ? 0.5 : 0.03], aim: you }); }, { you, after });
  const shots = [], glows = [];
  for (let i = 0; i < 48; i++) {
    const a = (i / 16) * Math.PI * 2, slot = i % 16;
    if (slot === 4 || slot === 12) continue;
    if (i < 16) glows.push([await p.evaluate(([a]) => fortlooks.onRing(0, 10.45, a), [a]), 2.6]);
    if (!after) continue;
    const r = 13 + (47 - i) * 0.62;
    shots.push(await p.evaluate(([a, r]) => [fortlooks.onRing(0, r, a), fortlooks.onRing(0, r + 1.9, a), 1.9], [a, r]));
  }
  await p.evaluate((v) => fortlooks.fire(v), { shots, glows: after ? [] : glows });
  save(after ? 'gyro-after' : 'gyro-attack', await p.evaluate((v) => fortlooks.snap(v), after ? { eye: [190, 230, -500], look: [24, 6, -110], fov: 44 } : { eye: [126, 66, -388], look: [22, 10, -60], fov: 38 }));
};

export const SCENES = {
  'star-quarter': quarter('star'),
  'star-distance': distance('star', { you: [40, 70, -330], eye: [52, 92, -385], look: [0, 6, 0] }),
  'star-beside': beside('star', 0.4),
  'star-attack': battery,
  'star-gates': gates,
  'siege-quarter': quarter('siege'),
  'siege-distance': distance('siege', { you: [60, 20, -330], eye: [78, 36, -385], look: [0, 0, 0] }),
  'siege-beside': beside('siege', -0.2),
  'siege-attack': siege,
  'gyro-quarter': quarter('gyro'),
  'gyro-distance': distance('gyro', { you: [40, 30, -330], eye: [54, 48, -385], look: [0, 4, 0] }),
  'gyro-beside': beside('gyro', 0.55, 0.12),
  'gyro-attack': planes(false),
  'gyro-after': planes(true),
};
