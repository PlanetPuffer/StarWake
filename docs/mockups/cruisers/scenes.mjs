// What each picture of the cruisers is of. A scene is `(p, save) => …`: `p` the page (stage.js on `window.cruisers`),
// `save(name, jpeg)`. Places are the stage's own: the cruiser at its middle, forward -z.
import { seedFor } from '../../../src/gen/scene.js';

/** An empty sector under the sky of `seed` (scripts/shot-scenarios.mjs SKIES), the star `bearing` round from the bow. */
export const SKY = { dark: seedFor('belt', 4248), red: seedFor('belt', 4242), bright: seedFor('nebula', 4285), blue: 6562, teal: 5920, gold: 6691, rose: 5290 };
export const empty = (p, { sky = 'rose', bearing = 0.9 } = {}) => p.evaluate(({ seed, bearing }) => {
  starwake.jumpToSector(9, { planet: false, twist: null, battle: null, boss: null, capital: null, territory: { kind: 'rival', sides: ['hegemony'] }, mix: { kind: 'solo', wing: 0 }, sectorSeed: seed });
  starwake.loop.setPaused(true);
  starwake.sim.invincible = true;
  cruisers.clear(); cruisers.S.ships = {}; cruisers.rocks(false);
  return cruisers.stand({ bearing });
}, { seed: SKY[sky], bearing });

const OWN = { vigil: 'meridian', bombard: 'bastion', trawler: 'hiveark' };
const SHIPS = ['vigil-a', 'vigil-b', 'bombard-a', 'bombard-b', 'trawler-a', 'trawler-b'];
const snap = (p, view) => p.evaluate((v) => cruisers.snap(v), view);
/**
 * Each ship from the front, the side and behind, your ship ahead of the camera and its side's capital beyond for size.
 * `[eye, look, the capital's place and turn, your ship's place]`.
 */
const VIEWS = {
  front: { eye: [225, 125, -300], look: [-10, 52, 0], cap: [-300, 320, 250], yaw: 0.25, me: [186, 98, -266], to: [0, 0, 60] },
  side: { eye: [370, 40, -60], look: [0, 66, -8], cap: [-300, 325, 40], yaw: 0, me: [326, 30, -34], to: [0, 0, -140] },
  behind: { eye: [-215, 120, 300], look: [10, 56, -10], cap: [190, 330, -470], yaw: -1.2, me: [-182, 96, 262], to: [40, 0, -200] },
};
const look = (name) => async (p, save) => {
  for (const [view, { eye, look: at, cap, yaw, me, to }] of Object.entries(VIEWS)) {
    await empty(p, { bearing: view === 'behind' ? -2.15 : 0.9 });
    await p.evaluate(({ name, design, cap, yaw, me, to }) => { cruisers.put(name); cruisers.capital(design, cap, yaw); cruisers.you(me, to, 20); }, { name, design: OWN[name.split('-')[0]], cap, yaw, me, to });
    save(`${name}-${view}`, await snap(p, { eye, look: at, fov: 50 }));
  }
};

/** The three at one distance with their capitals and your ship: sizes to compare. */
const sizes = async (p, save) => {
  for (const name of ['vigil-a', 'bombard-a', 'trawler-a']) {
    await empty(p, { bearing: 0.9 });
    await p.evaluate(({ name, design }) => { cruisers.put(name, [0, -150, 0]); cruisers.capital(design, [0, 170, 0], 0); cruisers.you([0, -150, 215], [0, -150, -400], 20); }, { name, design: OWN[name.split('-')[0]] });
    save(`${name}-size`, await snap(p, { eye: [2300, 40, 0], look: [0, 40, 0], fov: 22 }));
  }
};

/** The Vigil at work: its lamps' beams stopping missiles on their way to the Meridian. */
const vigilWork = async (p, save) => {
  await empty(p, { bearing: 0.7 });
  save('vigil-a-work', await p.evaluate(() => {
    const c = cruisers;
    c.put('vigil-a'); c.capital('meridian', [-330, 310, 230], 0.25); c.you([205, 100, -196], [40, 60, -400], 20);
    const lamps = [[46, 14, -52], [87, 17, -104], [-46, 14, -52], [-87, 17, -104], [66, -6, -76]];
    const runs = [[[260, 330, -640], [10, 176, -300], 1], [[190, 330, -470], [-10, 190, -330], 1], [[30, 230, -470], [-40, 130, -250], 1], [[-120, 190, -520], [-150, 110, -260], 0], [[330, -20, -560], [130, 20, -300], 1], [[120, 250, -340], [-60, 190, -120], 0]];
    runs.forEach(([from, to, hit], i) => { // a missile's trail, and what became of it
      const back = (t) => from.map((v, k) => to[k] + (v - to[k]) * t);
      c.line(back(0.7), to, 1.1, 0xff8a3c, 0.05); c.line(back(0.35), to, 1.3, 0xff9a4c, 0.12); c.line(back(0.06), to, 1.6, 0xffe0b0, 1.2);
      if (hit) { c.beam(lamps[i], to, 1.1, 0x58c8ff); c.boom(to, 0.45); }
    });
    c.dial('vigil-a', { uLamp: 2.4 });
    c.you([205, 100, -196], [40, 60, -400], 10);
    return c.snap({ eye: [250, 150, -250], look: [0, 74, -92], fov: 62 });
  }));
};
/** The Bombard at work: its shot leaving, the breech behind it white hot. */
const bombardWork = async (p, save) => {
  await empty(p, { bearing: 0.7 });
  const [charge, shot] = await p.evaluate(() => {
    const c = cruisers, out = [];
    c.put('bombard-a'); c.capital('bastion', [-560, -40, 60], 0); c.capital('meridian', [60, -60, -1750], Math.PI / 2 + 0.25);
    c.you([66, 112, 92], [0, 20, -30], 20);
    c.dial('bombard-a', { uFire: 4.2 });
    c.line([0, 3, -190], [0, 3, -1700], 3, 0xff7a2a, 0.1); c.line([0, 3, -190], [0, 3, -1700], 0.8, 0xffc080, 0.4); // the lane it lights as it charges
    c.line([0, 3, -160], [0, 3, -180], 9, 0xffa040, 0.7);
    out.push(c.snap({ eye: [92, 146, 148], look: [-14, 6, -70], fov: 62 }));
    c.noCapitals(); c.capital('bastion', [-330, 310, 230], 0.25);
    c.you([176, 84, -150], [60, 60, -500], 3);
    for (const e of c.S.extras.splice(0)) e.removeFromParent();
    c.boom([0, 3, -200], 1.6); c.boom([0, 3, -222], 1.1); c.boom([9, 12, -190], 0.8); c.boom([-9, -6, -190], 0.8);
    c.you([176, 84, -150], [60, 60, -500], 9);
    c.line([0, 3, -186], [0, 3, -900], 4, 0xff9040, 0.16); c.line([0, 3, -186], [0, 3, -900], 1.4, 0xffe8c0, 0.6); c.line([0, 3, -186], [0, 3, -250], 13, 0xff8a30, 0.25);
    out.push(c.snap({ eye: [205, 120, -205], look: [-16, 46, -40], fov: 56 }));
    return out;
  });
  save('bombard-a-charge', charge); save('bombard-a-work', shot);
};
/** The Trawler at work: two lines out, a wreck of the last wave coming in on one, what it woke before going off on its own. */
const trawlerWork = async (p, save) => {
  await empty(p, { bearing: 0.7 });
  save('trawler-a-work', await p.evaluate(() => {
    const c = cruisers;
    c.put('trawler-a'); c.you([276, 62, -268], [120, 40, -160], 20);
    c.put('bombard-b', [150, 104, -250], [0.5, 0.9, 0.7], 'wreck'); c.size('wreck', 0.24); c.dial('wreck', { uDead: 1, uFire: 0, uLamp: 0, uWindow: 0, uKeep: [-160, 60] }); c.flame('wreck', 0);
    c.put('vigil-b', [138, -58, -214], [0.9, -0.6, 1.9], 'wreck2'); c.size('wreck2', 0.22); c.dial('wreck2', { uDead: 1, uFire: 0, uLamp: 0, uWindow: 0, uKeep: [-60, 160] }); c.flame('wreck2', 0);
    for (const [a, b] of [[[118, 80, -128], [146, 102, -238]], [[109, -74, -112], [136, -60, -204]]]) c.cable(a, b, 1.5, 0x7fe0a8);
    c.dial('trawler-a', { uLamp: 2.6 });
    c.burn([{ key: 'wreck', wind: [0.6, 0.5, -0.3], k: 1.2, tongues: [[0, 6, 0, 16], [4, 4, 10, 12]], trails: [[0, 6, 0, 110]] }]);
    c.woken([[214, 60, -298], [190, 74, -316], [196, 44, -312]], [330, 60, -470]);
    return c.snap({ eye: [318, 86, -320], look: [10, 14, -92], fov: 60 });
  }));
};

const HURT = {
  'vigil-a': { wounds: [[58, 6, -62, 26], [96, 9, -120, 17], [18, 4, 40, 22], [14, 16, -120, 15]], tongues: [[56, 10, -62, 26], [92, 11, -118, 18], [20, 12, 42, 22], [14, 14, -118, 14]], trails: [[56, 12, -60, 300], [20, 14, 44, 260]] },
  'bombard-a': { wounds: [[38, 8, -20, 26], [26, 24, 34, 24], [34, -8, 86, 24], [6, 6, -120, 12]], tongues: [[34, 18, -22, 26], [22, 30, 32, 34], [34, 2, 86, 20], [2, 14, -120, 12]], trails: [[22, 34, 34, 330], [36, 6, 86, 250]] },
  'trawler-a': { wounds: [[36, 8, -96, 26], [34, -8, 110, 24], [42, 34, -46, 16], [10, 30, -60, 14]], tongues: [[34, 16, -96, 26], [34, 6, 108, 22], [44, 38, -46, 20], [0, 20, 20, 18]], trails: [[36, 18, -94, 300], [36, 8, 110, 260]] },
};
const hurt = (name) => async (p, save) => {
  await empty(p, { bearing: 0.7 });
  save(`${name}-hurt`, await p.evaluate(({ name, design, w }) => {
    const c = cruisers;
    c.put(name); c.capital(design, [-330, 310, 230], 0.25); c.hurt(name, w.wounds); c.dial(name, { uWindow: 0.35, uFire: 0.7 }); c.flame(name, 0.2);
    c.you([190, 66, -210], [20, 10, -40], 20);
    c.burn([{ key: name, wind: [0.15, 0.35, 1], k: 2, tongues: w.tongues, trails: w.trails }]);
    c.boom([w.wounds[1][0] + 6, w.wounds[1][1] + 6, w.wounds[1][2]], 0.8);
    c.you([190, 66, -210], [20, 10, -40], 14);
    return c.snap({ eye: [235, 100, -255], look: [0, 60, -10], fov: 52 });
  }, { name, design: OWN[name.split('-')[0]], w: HURT[name] }));
};
/** Where each comes apart (z), and how its pieces have drifted: `[z0, z1, place, turn]`. */
const PIECES = {
  'vigil-a': [[-1e3, -24, [30, 22, -78], [0.24, 0.2, 0.34]], [-24, 58, [-6, -12, 2], [-0.16, 0.12, -0.35]], [58, 1e3, [-30, 22, 84], [0.26, -0.3, 0.25]]],
  'bombard-a': [[-1e3, -34, [30, 20, -74], [0.26, 0.2, 0.4]], [-34, 52, [-8, -14, 0], [-0.18, 0.1, -0.3]], [52, 1e3, [-26, 24, 80], [0.26, -0.35, 0.3]]],
  'trawler-a': [[-1e3, -27, [24, 12, -76], [0.18, 0.22, 0.3]], [-27, 62, [-10, -20, 2], [-0.24, 0.14, -0.5]], [62, 1e3, [-22, 24, 84], [0.24, -0.3, 0.3]]],
};
const broken = (name) => async (p, save) => {
  await empty(p, { bearing: 0.7 });
  save(`${name}-broken`, await p.evaluate(({ name, design, pieces, w }) => {
    const c = cruisers, fires = [];
    c.capital(design, [-330, 310, 230], 0.25);
    c.you([296, 66, -110], [20, 10, -20], 20);
    pieces.forEach(([z0, z1, pos, rot], i) => {
      const key = `${name} ${i}`;
      c.put(name, pos, rot, key); c.hurt(key, w.wounds); c.dial(key, { uKeep: [z0, z1], uDead: 0.6, uWindow: 0, uLamp: 0, uFire: 0.35 }); c.flame(key, 0);
      const cut = [z0, z1].filter((z) => Math.abs(z) < 900);
      fires.push({ key, wind: [0.2, 0.5, 0.7], k: 2.2, tongues: cut.flatMap((z) => [[8, 6, z, 26], [-8, 0, z, 20], [2, 12, z, 30]]), trails: cut.map((z) => [0, 12, z, 260]) });
    });
    c.burn(fires);
    c.boom([8, 0, -40], 1.5); c.boom([-14, 6, 52], 1.3); c.boom([20, 12, -58], 0.8);
    c.you([296, 66, -110], [20, 10, -20], 16);
    return c.snap({ eye: [350, 96, -170], look: [0, 60, 0], fov: 56 });
  }, { name, design: OWN[name.split('-')[0]], pieces: PIECES[name], w: HURT[name] }));
};
/**
 * A fleet battle, the game's own, half a minute in, with both navies' cruisers where the design stands them: the
 * Vigil over the Meridian's shoulder with its lamps at work, the Bombard over the Bastion's quarter, bow on.
 */
const battle = (name, from, seed = 3) => async (p, save) => {
  save(name, await p.evaluate(({ seed, from }) => {
    const c = cruisers, { THREE, S } = c;
    starwake.jumpToSector(9, { planet: false, twist: null, boss: null, capital: null, battle: { rival: 'hegemony' }, territory: { kind: 'rival', sides: ['hegemony'], wing: 0 }, mix: { kind: 'battle', wing: 0 }, sectorSeed: seed });
    starwake.loop.setPaused(true); starwake.sim.invincible = true;
    c.clear(); c.S.ships = {};
    starwake.advance(8);
    const { sim } = starwake;
    for (let i = 0; i < 34; i++) starwake.advance(1);
    const ours = sim.capitals.find((x) => x.side === 'compact'), theirs = sim.capitals.find((x) => x.side !== 'compact');
    // The stage's frame: its middle your capital, its -z toward the rival's.
    const to = theirs.flight.position.clone().sub(ours.flight.position), apart = to.length();
    S.origin.copy(ours.flight.position); S.turn.setFromUnitVectors(new THREE.Vector3(0, 0, -1), to.normalize());
    c.rocks(false);
    const f = new THREE.Vector3(0, 0, -1).applyQuaternion(ours.flight.quaternion).applyQuaternion(S.turn.clone().invert()), way = Math.sign(f.x) || 1, star = new THREE.Vector3(...sim.plan.star.pos).sub(S.origin).normalize().applyQuaternion(S.turn.clone().invert());
    const V = [way * 300, 285, -300], B = [-way * 330, 330, -apart + 420];
    c.put('vigil-a', V, [0, Math.atan2(-f.x, -f.z), 0]); c.put('bombard-a', B, [-0.2, Math.PI + Math.atan2(-B[0], -B[2]) , 0]);
    c.dial('vigil-a', { uLamp: 2.4 }); c.dial('bombard-a', { uFire: 2.4 });
    
    const [eye, look, me] = from === 'yours' ? [[-way * 150, 350, 20], [way * 40, 150, -600], [-way * 118, 322, -52]]
      : [[B[0] - way * 330, B[1] + 170, B[2] - 60], [B[0] + way * 120, B[1] - 60, B[2] + 160], [B[0] - way * 232, B[1] + 104, B[2] - 26]];
    for (let i = 0; i < 4; i++) { const pl = sim.player.flight; pl.position.copy(c.at(me)); pl.velocity.set(0, 0, 0); pl.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(pl.position, c.at(from === 'yours' ? B : [B[0], B[1] - 10, B[2] + 120]), new THREE.Vector3(0, 1, 0))); starwake.advance(1 / 60); }
    for (const id of ['screen', 'hud']) document.getElementById(id)?.style.setProperty('display', 'none');
    console.log(JSON.stringify({ seed, star: star.toArray().map((x) => +x.toFixed(2)), apart, f: f.toArray(), enemies: sim.enemies.filter((e) => e.alive && !e.mount).length }));
    return c.snap({ eye, look, fov: 62 });
  }, { seed, from }));
};
const PICKS = ['vigil-a', 'bombard-a', 'trawler-a'];
export const SCENES = {
  ...Object.fromEntries(SHIPS.map((n) => [`look-${n}`, look(n)])), size: sizes,
  battle: battle('battle', 'yours'), 'battle-theirs': battle('battle-theirs', 'theirs'), 'work-vigil': vigilWork, 'work-bombard': bombardWork, 'work-trawler': trawlerWork,
  ...Object.fromEntries(PICKS.flatMap((n) => [[`hurt-${n}`, hurt(n)], [`broken-${n}`, broken(n)]])),
};
