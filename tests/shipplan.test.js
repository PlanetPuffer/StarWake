import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { planShip, ROLE_RADIUS } from '../src/gen/shipplan.js';
import { UNIT as BARGE_UNIT } from '../src/gen/warships/bargelayout.js';
import { pickPalette, typeColor, TYPE_COLORS, ALLY_COLOR, wornPalette } from '../src/gen/palettes.js';
import { SIDE_IDS } from '../src/sim/sides.js';

/** Every worn paint: each side's, and the independents' (no side yet). */
const WORN_SIDES = [...SIDE_IDS, null];

const SHIPS = ['wayfarer', 'interceptor', 'gunship', 'tendership', 'nightjar', 'mattock', 'shepherd', 'ironclad', 'grafter', 'switchblade'];
const CREATURES = ['leech', 'jelly', 'spore', 'mimic', 'hive'];
// The shared raider roles have no design of their own: each side's look of them is tested in sidekits.test.js.
const DRAWN_WHOLE = ['carrier', 'deckgun', 'ironmaw', 'dreadnought', 'broadside', 'slab', 'rack', 'core', 'arsenal', 'frame', 'hatch', 'rockets', 'stormfort', 'stormcoil', 'speargun', 'stormrod', 'barge', 'rocketdrum', 'catchbeam', 'scrapbank', 'organ', 'organgun', 'organsat', 'organbay', 'ghost', 'nose', 'drive', 'veilmast', 'tailgun', 'falseghost', 'maelstrom', 'clamp']; // a warship and what is on it (gen/warships): one design, drawn as one ship
const ENEMIES = ['turret', 'hangar', 'vent', 'capacitor', 'pulser', 'buzzblade', 'gear', 'generator', 'flak', ...CREATURES];
const HAULERS = ['freighter', 'beacontender', 'livinghull', 'dropship', 'burner']; // one design each
const ROLES = [...SHIPS, ...ENEMIES, ...DRAWN_WHOLE, ...HAULERS];

test('planShip is deterministic per seed', () => {
  for (const role of ROLES) assert.deepEqual(planShip(createRng(5), role), planShip(createRng(5), role));
});

test('radius stays inside the role range', () => {
  assert.deepEqual(ROLE_RADIUS, {
    wayfarer: [2.6, 3.2], interceptor: [2.3, 2.8], gunship: [3.3, 3.9], tendership: [2.8, 3.4], nightjar: [2.2, 2.6], mattock: [3.6, 4.2], shepherd: [3, 3.6], ironclad: [3.8, 4.4], grafter: [2.8, 3.4], switchblade: [3.8, 4.3], starwake: [9.8, 9.8], dart: [1.5, 2.5], strafer: [3, 4.5], grazer: [3.2, 3.8], rammer: [2, 3],
    destroyerhegemony: [58, 58], destroyercompact: [58, 58], sniper: [2.5, 3.2], minelayer: [3, 3.8], courier: [3.8, 4.4], frigate: [4, 5], shielder: [1.8, 2.4], gunboat: [5, 6], warden: [9.6, 10.4], pulsedrone: [2.4, 3], scavenger: [3.6, 4.4], buzzsaw: [2.8, 3.4], buzzblade: [1.5, 1.9], aegis: [4.6, 5.4], aegisring: [1.5, 1.7], tether: [5, 5.8], tetherarm: [1.7, 2.1],
    barge: [80.9 * BARGE_UNIT, 80.9 * BARGE_UNIT], rocketdrum: [9.4 * 0.585 * BARGE_UNIT, 9.4 * 0.585 * BARGE_UNIT], catchbeam: [7 * BARGE_UNIT, 7 * BARGE_UNIT], scrapbank: [6.9 * BARGE_UNIT, 6.9 * BARGE_UNIT], // the prison barge's
    marker: [14, 14], shellpod: [9, 9], bell: [3.7, 3.7], bulwark: [6.8, 6.8], digger: [4.8, 4.8], skyguard: [8.2, 8.2], falseghost: [27, 27], deckdrone: [4.5, 4.5], carrier: [222, 222], deckgun: [12, 12], turret: [3.4, 3.9], hangar: [8, 9.6], vent: [6.4, 7.4], dreadnought: [235, 235], broadside: [16, 16], slab: [24, 24], rack: [13, 13], core: [14, 14], bridge: [12, 12], arsenal: [141, 141], frame: [20, 20], hatch: [14, 14], rockets: [12, 12], stormfort: [224, 224], stormcoil: [38, 38], speargun: [16, 16], stormrod: [53, 53], organ: [357, 357], organgun: [11, 11], organsat: [14, 14], organbay: [30, 30], fork: [5, 5], anvil: [6.5, 6.5], droneswarm: [8, 8], commanddrone: [9, 9], flagdrone: [14, 14], ghost: [27, 27], nose: [2.9, 3], drive: [4.5, 5.1], veilmast: [2.2, 2.3], tailgun: [4, 4.1],
    leech: [1.4, 1.8], jelly: [3.5, 4.5], spore: [0.7, 0.9], mimic: [6, 8],
    devilfish: [125, 125], rayhorn: [60, 60], raywing: [60, 60], raytail: [60, 60],
    greatgate: [820, 820], gatebow: [120, 120], gategun: [120, 120], gatehood: [120, 120], gatehorn: [120, 120], gatepetal: [120, 120], gateeye: [60, 60], gateheart: [120, 120],
    generator: [11, 14], reactor: [15, 15], airfield: [112, 112], flak: [7, 8.5], hive: [13, 16], spitter: [7, 8.5], eggsac: [13, 16],
    battery: [7, 8.5], beamtower: [8, 9.5], mortar: [6.5, 8], fieldgun: [6, 7], pointdef: [5.5, 6.5], radar: [8, 9.5], popup: [7.5, 8.5], flakbattery: [9, 9.5], rocketcarrier: [9, 9.5], repairrig: [8.5, 9.2], smokegun: [9, 9.5], truck: [7, 8.5], railcar: [8, 9], crawler: [7, 8.5], vehicle: [8.6, 8.6],
    relay: [16, 19], tender: [14, 17], needlefin: [1.1, 1.4], veilwing: [3.6, 4.4], skimmer: [2, 2.5], striker: [6, 6], gunner: [6, 6], shutter: [5, 5], rider: [1.8, 2.2], husk: [1.5, 3], barbshell: [3.2, 4],
    ovarch: [73, 73], plate: [12, 12], gland: [7, 7], ironmaw: [115, 125], capacitor: [6, 7], pulser: [3.6, 4.2], launcher: [38, 42], gear: [5, 6], freighter: [9.5, 10.5], beacontender: [17, 17], livinghull: [108, 108], oldguard: [3.4, 3.4],
    maelstrom: [100, 100], clamp: [19, 19],
    reflector: [50, 50], prism: [201, 201], lancer: [171, 171], guard: [98, 98], splinter: [101, 101], reaver: [7.5, 8.7], scrap: [2.2, 2.5],
    crawlerrack: [6, 7], crawlergun: [5, 9.5],
    satdish: [16, 17], satheart: [15, 16],
    pdturret: [6.4, 7.2], bay: [12, 13], engine: [16, 18], emitter: [7, 8], firenode: [11, 12], coolant: [12, 13], terracegun: [15, 16.5], coupling: [15, 16], forge: [22, 24], root: [8, 9], lampgun: [6.4, 7.2], breech: [11, 12], recoilram: [9, 10], keellens: [10, 11], linewinch: [13, 14], sterngate: [20, 21], hornpeak: [12, 13], sterndrive: [15, 16], sheathfin: [24, 25], sheathgun: [11, 12], sheathpoint: [16, 17], sheathpeak: [9, 10], sheathengine: [25, 26], station: [44, 48],
    dropship: [21, 23], burner: [8, 9.5],
  });
  for (const role of ROLES) for (let seed = 0; seed < 30; seed++) {
    const p = planShip(createRng(seed), role);
    const [lo, hi] = ROLE_RADIUS[role];
    assert.ok(p.radius >= lo && p.radius <= hi, `${role} radius ${p.radius}`);
  }
});

test('every part fits inside the stated radius', () => { // but what is on a warship, hit in the ball of its radius and drawn past it, and a Ghost, by its corners (ghosthull.test.js)
  for (const role of ROLES.filter((r) => ['ironmaw', 'dreadnought', 'arsenal', 'stormfort', 'organ'].includes(r) || !DRAWN_WHOLE.includes(r))) for (let seed = 0; seed < 30; seed++) {
    const p = planShip(createRng(seed), role);
    for (const part of p.parts) {
      const reach = part.path ? Math.max(...part.path.map((v) => Math.hypot(...v.map((x, i) => x + part.pos[i])))) + part.girth / 2 // a tube, by its line
        : Math.hypot(...part.pos) + Math.max(...part.size) / 2;
      assert.ok(reach <= p.radius + 1e-9, `${role} part ${part.kind} reaches ${reach} > ${p.radius}`);
    }
  }
});

test('gunned roles have engines and at least two guns', () => {
  for (const role of SHIPS) for (let seed = 0; seed < 20; seed++) {
    const p = planShip(createRng(seed), role);
    assert.ok(p.engines.length >= 1, `${role} has no engine`);
    assert.ok(p.guns.length >= 2, `${role} has ${p.guns.length} guns`);
  }
});

test('mirrored parts sit off the centre line', () => {
  for (const role of ROLES) for (let seed = 0; seed < 20; seed++) {
    for (const part of planShip(createRng(seed), role).parts) {
      if (part.mirror) assert.ok(part.pos[0] > 0, `${role} mirrored ${part.kind} at x=${part.pos[0]}`);
    }
  }
});

test('noses point forward (-Z): guns sit ahead of engines', () => {
  for (const role of SHIPS) for (let seed = 0; seed < 20; seed++) {
    const p = planShip(createRng(seed), role);
    const gunZ = Math.min(...p.guns.map((g) => g[2]));
    const engineZ = Math.max(...p.engines.map((e) => e[2]));
    assert.ok(gunZ < engineZ, `${role} guns behind engines`);
  }
});

test('the creatures are soft and alive: flesh palettes, no guns or engines, round shapes; a mimic is shards round a glowing core', () => {
  for (let seed = 0; seed < 20; seed++) {
    assert.equal(pickPalette(createRng(seed), 'creature').finish, 'flesh');
    for (const role of CREATURES) {
      const p = planShip(createRng(seed), role);
      assert.equal(p.guns.length, 0, `${role}: guns`);
      assert.equal(p.engines.length, 0, `${role}: engines`);
      for (const x of p.parts) assert.ok(!['chamfer', 'plate', 'box'].includes(x.shape) || x.kind === 'eye', `${role} ${p.design}: a ${x.shape} ${x.kind}`);
    }
    const mimic = planShip(createRng(seed), 'mimic');
    const shards = mimic.parts.filter((x) => x.kind === 'shard');
    const drawn = shards.reduce((n, s) => n + (s.mirror ? 2 : 1), 0);
    assert.ok(drawn >= 2, `${mimic.design}: ${drawn} shards`);
    assert.ok(mimic.parts.some((x) => x.kind === 'core' && x.material === 'glow'), 'a core inside');
  }
});

test('pickPalette returns four colours per faction', () => {
  for (const [faction, pal] of [...WORN_SIDES.map((side) => [`worn ${side}`, wornPalette(createRng(1), side)]), ...['raider', 'creature'].map((f) => [f, pickPalette(createRng(1), f)])]) {
    for (const k of ['body', 'accent', 'glow', 'dark']) {
      assert.ok(Number.isInteger(pal[k]) && pal[k] >= 0 && pal[k] <= 0xffffff, `${faction}.${k}`);
    }
  }
});

// The spec's groups: what each enemy's lights say it does.
const GROUPS = {
  red: ['dart', 'strafer', 'grazer', 'gunboat', 'warden', 'scavenger'], amber: ['rammer', 'mimic', 'buzzsaw'], violet: ['sniper'], orange: ['frigate', 'minelayer'],
  green: ['shielder'], gold: ['carrier', 'dreadnought', 'arsenal', 'devilfish'], lime: ['leech', 'rider'], pink: ['jelly', 'spore', 'pulsedrone'],
};
const rgb = (hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
const apart = (a, b) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i]));

test('every enemy type wears its group colour; ground targets, parts and your ships wear none', () => {
  assert.deepEqual(Object.keys(TYPE_COLORS).sort(), Object.keys(GROUPS).sort());
  for (const [group, roles] of Object.entries(GROUPS)) for (const role of roles) assert.equal(typeColor(role), TYPE_COLORS[group], role);
  for (const role of ['flak', 'generator', 'hive', 'turret', 'hangar', 'vent', 'raytail', ...SHIPS]) assert.equal(typeColor(role), null, role);
  for (const c of Object.values(TYPE_COLORS)) assert.ok(c.name && c.meaning, 'a colour with no name or meaning');
});

test("the type colours are far apart, and far from your own ship's lights", () => {
  const hexes = Object.values(TYPE_COLORS).map((c) => c.hex);
  for (let i = 0; i < hexes.length; i++) for (let j = i + 1; j < hexes.length; j++) assert.ok(apart(hexes[i], hexes[j]) >= 60, `${hexes[i].toString(16)} near ${hexes[j].toString(16)}`);
  for (const side of WORN_SIDES) for (let s = 0; s < 12; s++) {
    const own = wornPalette(createRng(s), side).glow;
    for (const h of hexes) assert.ok(apart(h, own) >= 60, `${h.toString(16)} near the ${side} player's ${own.toString(16)}`);
  }
});

test("a ground target's lights are far from every type colour, the ally colour and your own ship's lights", () => {
  const taken = [...Object.values(TYPE_COLORS).map((c) => c.hex), ALLY_COLOR];
  for (const side of WORN_SIDES) for (let s = 0; s < 12; s++) taken.push(wornPalette(createRng(s), side).glow);
  const ground = { raider: ['generator', 'flak', 'battery', 'beamtower', 'mortar', 'pointdef', 'radar', 'popup', 'flakbattery', 'rocketcarrier', 'repairrig', 'smokegun'], creature: ['hive'] };
  for (const [faction, roles] of Object.entries(ground)) {
    for (const role of roles) {
      for (let s = 0; s < 40; s++) {
        const { glow } = pickPalette(createRng(s), faction, role);
        for (const h of taken) assert.ok(apart(h, glow) >= 60, `a ${role}'s ${glow.toString(16)} near ${h.toString(16)}`);
      }
    }
  }
});

test("a role's colour sets the glow and the rim, and leaves the paint the seed picked", () => {
  for (let s = 0; s < 20; s++) {
    const plain = pickPalette(createRng(s), 'raider'), dart = pickPalette(createRng(s), 'raider', 'dart');
    assert.equal(dart.glow, TYPE_COLORS.red.hex);
    assert.equal(dart.rim, TYPE_COLORS.red.hex);
    for (const k of ['body', 'accent', 'dark', 'finish']) assert.equal(dart[k], plain[k], `seed ${s} ${k}`);
    assert.equal(plain.rim, undefined);
    assert.equal(pickPalette(createRng(s), 'creature', 'hive').rim, undefined, 'a ground target got a rim');
  }
});

test('the three ships keep their sizes apart: the Interceptor smaller than the Wayfarer, the Gunship larger', () => {
  assert.ok(ROLE_RADIUS.interceptor[1] <= ROLE_RADIUS.wayfarer[0] + 0.2);
  assert.ok(ROLE_RADIUS.gunship[0] >= ROLE_RADIUS.wayfarer[1]);
});

test('the ships look different: the Interceptor long and narrow with one engine, the Gunship broad with four guns', () => {
  const aspect = (p) => {
    const hull = p.parts.find((x) => x.kind === 'hull');
    return hull.size[2] / hull.size[0]; // length over width, whatever the scale
  };
  for (let seed = 0; seed < 20; seed++) {
    const [w, i, g] = SHIPS.map((role) => planShip(createRng(seed), role));
    assert.ok(aspect(g) < aspect(w) && aspect(w) < aspect(i), `seed ${seed}: ${aspect(g)} ${aspect(w)} ${aspect(i)}`);
    assert.equal(i.engines.length, 1);
    assert.equal(g.guns.length, 4);
  }
});

test('the new ships read apart: the Nightjar flat, the Tender tall, the Mattock the longest hull of all', () => {
  const hull = (role, seed) => {
    const h = planShip(createRng(seed), role).parts.find((x) => x.kind === 'hull');
    return { tall: h.size[1] / h.size[0], len: h.size[2] };
  };
  for (let seed = 0; seed < 40; seed++) {
    const [w, t, n, m] = ['wayfarer', 'tendership', 'nightjar', 'mattock'].map((role) => hull(role, seed));
    assert.ok(n.tall < w.tall && w.tall < t.tall, `seed ${seed}: height over width ${n.tall} ${w.tall} ${t.tall}`);
    for (const role of ['wayfarer', 'interceptor', 'gunship', 'tendership', 'nightjar']) assert.ok(m.len > hull(role, seed).len, `seed ${seed}: the ${role} is longer`);
  }
});

const SHAPES = new Set(['box', 'cone', 'cylinder', 'sphere', 'chamfer', 'plate', 'ring', 'disc', 'rock', 'tube', 'shell']);
const MATERIALS = new Set(['body', 'accent', 'dark', 'patch', 'glass', 'glow', 'rock', 'drone', 'heat', 'chitin']);

test('every enemy role comes in several designs', () => {
  for (const role of ENEMIES) {
    const designs = new Set();
    for (let seed = 0; seed < 40; seed++) designs.add(planShip(createRng(seed), role).design);
    assert.ok(designs.size >= 2, `${role}: only ${[...designs]}`);
  }
});

test('your ships are worn and lopsided: one-sided parts, a patch of other paint, a glass canopy, glow only in the nozzles', () => {
  for (const role of SHIPS) for (let seed = 0; seed < 20; seed++) {
    const p = planShip(createRng(seed), role);
    assert.ok(p.parts.some((x) => !x.mirror && Math.abs(x.pos[0]) > 0.05 * p.radius), `${role} ${seed}: nothing one-sided`);
    assert.ok(p.parts.some((x) => x.material === 'patch'), `${role} ${seed}: no patch`);
    assert.ok(p.parts.some((x) => x.kind === 'cockpit' && x.material === 'glass'), `${role} ${seed}: no glass canopy`);
    // The one exception: the muzzles of a lit mount (the Ironclad's turrets), which the view lights for a loaded flank.
    const lit = (x) => x.kind === 'turret' && p.pivots?.[x.pivot]?.lit;
    for (const x of p.parts) if (x.material === 'glow' && !lit(x)) assert.equal(x.kind, 'nozzle', `${role} ${seed}: a glowing ${x.kind}`);
  }
});

test("the enemies' ships are built clean: every part mirrored, on the centre line or listed with its twin, no patches, and an eye", () => {
  // A twin: the same part at -x (a gunboat's two domes, each on a gun mount of its own, are listed side by side).
  const twinned = (x, parts) => parts.some((y) => y !== x && y.kind === x.kind && y.shape === x.shape && Math.abs(y.pos[0] + x.pos[0]) < 1e-9
    && Math.abs(y.pos[1] - x.pos[1]) < 1e-9 && Math.abs(y.pos[2] - x.pos[2]) < 1e-9 && y.size.every((v, i) => Math.abs(v - x.size[i]) < 1e-9));
  for (const role of ENEMIES) for (let seed = 0; seed < 30; seed++) {
    const p = planShip(createRng(seed), role);
    for (const x of p.parts) {
      if (!x.mirror) assert.ok(Math.abs(x.pos[0]) < 1e-9 || twinned(x, p.parts), `${role} ${p.design}: one-sided ${x.kind} at x=${x.pos[0]}`);
      assert.notEqual(x.material, 'patch', `${role} ${p.design}: patched`);
    }
    assert.ok(p.parts.some((x) => (x.kind === 'eye' || x.kind === 'core') && x.material === 'glow'), `${role} ${p.design}: no eye`);
  }
});

test('every part is a shape and material the renderer knows, and plates carry their outline inside their size', () => {
  for (const role of ROLES) for (let seed = 0; seed < 30; seed++) {
    for (const x of planShip(createRng(seed), role).parts) {
      assert.ok(SHAPES.has(x.shape), `${role}: shape ${x.shape}`);
      assert.ok(MATERIALS.has(x.material), `${role}: material ${x.material}`);
      for (const v of [...x.size, ...x.pos, ...x.rot]) assert.ok(Number.isFinite(v), `${role} ${x.kind}: ${v}`);
      if (x.shape !== 'plate') continue;
      assert.ok(x.outline.length >= 3, `${role}: a plate with ${x.outline.length} points`);
      for (const [px, pz] of x.outline) {
        assert.ok(Math.abs(px) <= x.size[0] / 2 + 1e-9 && Math.abs(pz) <= x.size[2] / 2 + 1e-9, `${role} ${x.kind}: outline point outside its size`);
      }
    }
  }
});

test('player palettes are worn paint with a dim engine glare; raider palettes are clean', () => {
  for (const side of WORN_SIDES) for (let seed = 0; seed < 10; seed++) {
    const mine = wornPalette(createRng(seed), side);
    const theirs = pickPalette(createRng(seed), 'raider');
    assert.equal(mine.finish, 'worn');
    assert.equal(theirs.finish, 'clean');
    assert.ok(Number.isInteger(mine.patch));
    assert.ok(mine.glare < theirs.glare, 'your own engines glare less');
  }
});

test('every plate outline is a simple polygon: no edge crosses another', async () => {
  const { isSimplePolygon } = await import('./shipkit.js');
  for (const role of ROLES) for (let seed = 0; seed < 40; seed++) {
    const p = planShip(createRng(seed), role);
    for (const x of p.parts) if (x.shape === 'plate') assert.ok(isSimplePolygon(x.outline), `${role}/${p.design} ${x.kind}: its outline crosses itself`);
  }
});

test('isSimplePolygon tells a crossed outline from a clean one', async () => {
  const { isSimplePolygon } = await import('./shipkit.js');
  assert.equal(isSimplePolygon([[0, 0], [1, 0], [1, 1], [0, 1]]), true);
  assert.equal(isSimplePolygon([[0, 0], [1, 1], [1, 0], [0, 1]]), false, 'a bow tie');
  assert.equal(isSimplePolygon([[0, 0], [2, 0], [2, 1], [1, 0], [0, 1]]), false, 'a point touching an edge');
  assert.equal(isSimplePolygon([[0, 0], [1, 0], [2, 0], [2, 1], [0, 1]]), true, 'collinear neighbours are fine');
});
