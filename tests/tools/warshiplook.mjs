// The warships of src/gen/warships in the real game, on the GPU, though no run meets one yet (warshipstage.js stands them):
//   node tests/tools/warshiplook.mjs <out dir> [views] [doors] [hurt] [fort] [ghost] [film] [tones] [ovarch] [maelstrom] [prism] [organ] [organsound] [organloose] [organguards] [organfilm] [--of prism,lancer]
// `views` it from three sides, `doors` its launch frames shut, opening and open, its guns turned and its last hatch, `hurt`
// with frames blown out, `fort` the Storm Fort from outside, over it, inside and hurt, `ghost` the Ghost from in front and behind, fading, in the dark, striking and hurt, `film` a short film of its parts moving (needs ffmpeg), `tones` how light it reads: CIE L* of
// its own pixels from four sides under three skies (half of them over 32 under the first two, over 25 under the dimmest;
// docs/superpowers/specs/2026-12-24-arsenal-boss-design.md §1). `ovarch` the Ovarch from three sides, about to burst, its
// maw lit, a plate off and hurt. `maelstrom` the Maelstrom as a run meets it, from three sides, beside your ship, hurt
// and ending. `prism` the Prism locked from three sides, charged and hurt, and each of its three ships
// alone, the Lancer unfolded. `organ` the Organ in both sides' paint from in front, beside and above, close on a turret lifted, hurt, and
// as it falls to your own shot; `organsound` its horns filling, a chord leaving and on its way, close by and from your seat, and its jets answering, from in front; `organloose` a berth open
// and shut, a satellite on its way, the six out, and one taking its aim close by and from your seat; `organguards` its keel shut and open, a wave on its rails, a Fork, an Anvil and one ringing; `organfilm` a film of it as a run would meet it, turning after you, its turrets on you, its side jets firing, and its fall. All but the films with none named; `--of` whose tones, the Arsenal's with none given. What a
// frame of one costs: `npm run gpuframe -- --stage`.
import { mkdirSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome } from '../../scripts/shot-lib.mjs';
import { SKIES, STAGE, openGame, setScene, stagePage } from './gamepage.mjs';

const RATE = 30, SECONDS = 11;
const { values: { of }, positionals: [out, ...asked] } = parseArgs({ allowPositionals: true, options: { of: { type: 'string', default: 'arsenal' } } });
if (!out) throw new Error('node tests/tools/warshiplook.mjs <out dir> [views] [doors] [hurt] [fort] [ghost] [film] [tones] [ovarch] [maelstrom] [prism] [organ] [organsound] [organloose] [organguards] [organfilm]');
const want = (name) => (asked.length ? asked.includes(name) : !name.endsWith('film'));
mkdirSync(out, { recursive: true });

const bytes = (url) => Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
const browser = await chromium.launch({ executablePath: findChrome(), args: chromeArgs({ gpu: true }) });
try {
  const tab = await openGame(browser, await stagePage(), { size: [1280, 720], ratio: 1 });
  const stage = (sky, bearing) => setScene(tab, STAGE(SKIES[sky], bearing));
  const save = async (name, from) => { writeFileSync(join(out, `${name}.jpg`), bytes(await tab.evaluate((v) => warships.snap(v), from))); console.log(name); };

  if (want('views')) for (const [name, bearing, me, look, from] of [
    ['front', 0.9, [104, 42, -158], [0, 0, 0], { eye: [150, 72, -215], look: [-4, 0, -8], fov: 34 }],
    ['side', 1.1, [150, -34, 24], [0, -20, -60], { eye: [252, 34, 0], look: [0, 4, 0], fov: 34 }],
    ['behind', -2.5, [-98, 46, 142], [0, 0, 0], { eye: [-140, 84, 208], look: [6, 0, 10], fov: 34 }],
  ]) {
    await stage('rose', bearing);
    await tab.evaluate(([me, look]) => { warships.put('arsenal'); warships.hold(me, look, 20); }, [me, look]);
    await save(name, from);
  }
  if (want('doors')) {
    const near = { eye: [128, 66, -118], look: [6, 5, -6], fov: 42 };
    await stage('rose', 1.0);
    await tab.evaluate(() => { warships.put('arsenal'); warships.hold([100, 40, -84], [14, 6, -8], 20); });
    await save('frames-shut', near);
    await tab.evaluate(() => { warships.set('frame-1', { open: 0.3, heat: 1 }); warships.set('frame-2', { open: 1, heat: 1 }); warships.set('turret-1', { yaw: -1, pitch: 0.3, heat: 1 }); });
    await save('frames-open', near);
    await stage('rose', -2.5);
    await tab.evaluate(() => { warships.put('arsenal'); warships.set('reload', { open: 1, heat: 1 }); warships.set(['frame-4', 'frame-5', 'frame-6'], { open: 1, heat: 1, spent: 0.6 }); warships.hold([-98, 46, 142], [0, 0, 0], 20); });
    await save('stern-hatch', { eye: [-90, 74, 190], look: [2, 4, 60], fov: 34 });
  }
  if (want('hurt')) {
    await stage('rose', 1.0);
    await tab.evaluate(() => {
      const ship = warships.put('arsenal', 0.1);
      for (const name of ['frame-1', 'frame-2', 'hatch-1', 'rockets-1', 'bow', 'stern', 'belt']) ship.hurt(name);
      warships.set('frame-3', { open: 0.9, heat: 1, spent: 0.5 });
      warships.hold([196, 30, -96], [10, 0, 0], 40, 0.1);
    });
    await save('hurt', { eye: [240, 58, -150], look: [6, 6, 0], fov: 44 });
    await save('hurt-near', { eye: [120, 44, -84], look: [16, 8, -30], fov: 42 });
  }
  if (want('fort')) {
    const lit = { open: 0, heat: 0.16 }, charged = { heat: 1 };
    const fort = async (sky, bearing, names, hurt = []) => {
      await stage(sky, bearing);
      await tab.evaluate(([lit, charged, names, hurt]) => {
        const ship = warships.put('stormfort'), all = ship.design.fittings.filter((f) => /^(coil|furnace|rim)/.test(f.name)).map((f) => f.name);
        warships.set(all, lit);
        warships.set(names, charged);
        for (const name of hurt) ship.hurt(name);
        ship.update(hurt.length ? 9 : 0);
        warships.hold([0, 0, -900], [0, 0, 0], 20);
      }, [lit, charged, names, hurt]);
    };
    await fort('rose', 1.0, ['coil-1']);
    await save('fort', { eye: [330, 150, -430], look: [0, 0, 0], fov: 42 });
    await save('fort-level', { eye: [90, 40, -520], look: [0, 0, 0], fov: 42 });
    await save('fort-bastion', { eye: [70, 60, -330], look: [0, 6, -170], fov: 42 });
    await save('fort-lane', { eye: [-96, 26, -84], look: [0, 6, 30], fov: 62 });
    await save('fort-over', { eye: [40, 470, -300], look: [0, 0, 0], fov: 42 });
    await fort('blue', 1.0, [], ['coil-1', 'coil-3', 'gun-1', 'gun-4', 'wall-1', 'bastion-2', 'keep', 'wall-3']);
    await save('fort-hurt', { eye: [330, 150, -430], look: [0, 0, 0], fov: 42 });
  }
  if (want('ovarch')) {
    const shot = async (name, bearing, me, from, sets = [], hurt = []) => {
      await stage('rose', bearing);
      await tab.evaluate(([me, sets, hurt]) => {
        const ship = warships.put('ovarch');
        warships.set(['gland-1', 'gland-2', 'gland-3', 'gland-4'], { heat: 0.8 });
        warships.set('maw', { heat: 0.16 });
        for (const [names, to] of sets) warships.set(names, to);
        for (const part of hurt) ship.hurt(part);
        warships.hold(me, [0, 0, 0], hurt.length ? 60 : 20);
      }, [me, sets, hurt]);
      await save(`ovarch-${name}`, from);
    };
    await shot('front', 1.0, [62, 8, -80], { eye: [150, 52, -205], look: [0, -4, -4], fov: 34 });
    await shot('side', 1.1, [70, -22, -30], { eye: [262, 20, 0], look: [0, -2, -2], fov: 34 });
    await shot('behind', -2.2, [-60, 30, 84], { eye: [-125, 105, 195], look: [0, -4, 2], fov: 34 });
    await shot('birth', 1.0, [74, -30, -60], { eye: [150, -105, -170], look: [0, -12, 0], fov: 36 }, [['doors', { open: 1 }], ['bays', { open: 0.45, heat: 0.35 }]]);
    await shot('burst', 1.0, [74, -20, -60], { eye: [180, -20, -175], look: [0, -8, -4], fov: 34 }, [['doors', { open: 0.6 }], ['bays', { open: 1, heat: 1 }]]);
    await shot('maw', 0.9, [24, 26, -92], { eye: [40, 46, -132], look: [0, -2, -40], fov: 34 }, [['maw', { heat: 1 }]]);
    await shot('plate-gone', 0.9, [50, 62, -50], { eye: [82, 112, -110], look: [0, 12, -8], fov: 34 }, [], ['plate-1', 'plate-3']);
    await shot('hurt', 1.0, [62, 8, -80], { eye: [160, 66, -170], look: [0, 0, 0], fov: 36 }, [['gland-1', { heat: 0 }]], ['plate-1', 'gland-1', 'flank', 'flank-left', 'bow', 'stern']);
  }
  if (want('prism')) {
    const lamps = ['lance', 'lens', 'drum', 'mirror-1', 'mirror-2'];
    const shot = async (name, id, bearing, me, from, { heat = 0.3, sets = [], hurt = [], sky = 'rose' } = {}) => {
      await stage(sky, bearing);
      await tab.evaluate(([id, me, lamps, heat, sets, hurt]) => {
        const ship = warships.put(id);
        warships.set(lamps.filter((n) => ship.fittings[n]), { heat });
        for (const [names, to] of sets) warships.set(names, to);
        for (const part of hurt) ship.hurt(part);
        warships.hold(me, [0, 0, 0], hurt.length ? 60 : 20);
      }, [id, me, lamps, heat, sets, hurt]);
      await save(`prism-${name}`, from);
    };
    const bare = { hurt: ['mirror-1', 'mirror-2'] }, out = { sets: [[['radiators', 'pods', 'bridge'], { open: 1 }]] };
    await shot('front', 'prism', 0.8, [110, 26, -230], { eye: [190, 70, -330], look: [0, 0, -20], fov: 40 });
    await shot('side', 'prism', 1.1, [150, -30, -30], { eye: [440, 40, 0], look: [0, 0, -30], fov: 40 });
    await shot('behind', 'prism', -2.4, [-110, 50, 170], { eye: [-190, 120, 300], look: [0, 0, 0], fov: 40 });
    await shot('mirror', 'prism', 0.6, [90, 14, -120], { eye: [130, 30, -170], look: [40, 0, -30], fov: 42 });
    await shot('charged', 'prism', 0.8, [60, 26, -230], { eye: [120, 50, -330], look: [0, 0, -40], fov: 40 }, { heat: 1 });
    await shot('hurt', 'prism', 1.0, [110, 26, -230], { eye: [220, 110, -260], look: [0, 0, -10], fov: 40 }, { hurt: ['mirror-1', 'shoulder', 'wing', 'spine', 'flank', 'root'] });
    await shot('lancer', 'lancer', 0.9, [90, 26, -150], { eye: [200, 90, -210], look: [0, 0, -5], fov: 42 }, out);
    await shot('lancer-behind', 'lancer', -2.4, [-70, 26, 150], { eye: [-130, 80, 230], look: [0, 0, 0], fov: 42 }, out);
    await shot('guard', 'guard', 0.9, [70, 26, -110], { eye: [120, 60, -180], look: [0, 0, 0], fov: 42 }, bare);
    await shot('guard-behind', 'guard', -2.4, [-70, 26, 110], { eye: [-110, 80, 180], look: [0, 0, 0], fov: 42 }, bare);
    await shot('splinter', 'splinter', 0.9, [70, 26, -110], { eye: [110, 70, -190], look: [0, 0, 0], fov: 42 });
    await shot('splinter-behind', 'splinter', -2.4, [-70, 26, 110], { eye: [-110, 80, 180], look: [0, 0, 0], fov: 42 });
  }
  if (want('ghost')) {
    // It flies 60 a second along the stage's -z, leaning as it turns, to stand at the middle.
    const ghost = async (name, sky, bearing, { mind, secs = 1.6, lean = [0.1, 0.3, 0.7], me = [40, 6, -30], look = [40, 6, -400], hurt = [] }, from) => {
      await stage(sky, bearing);
      await tab.evaluate(([mind, secs, lean, me, look, hurt]) => {
        const way = new warships.THREE.Vector3(0, 0, -60).applyEuler(new warships.THREE.Euler(lean[0], lean[1], 0, 'YXZ')).toArray();
        const path = (t) => ({ at: way.map((v) => v * t), turn: lean }), { sim } = starwake;
        if (sim.boss) sim.boss.alive = false;
        const run = (s, during = () => {}) => { let step = 0; warships.ghost((t) => { during(step++); return { ...mind, t: mind.t + t }; }, path, s, me, look); };
        run(0.1);
        run(secs, (step) => { // its parts shot off as it comes
          if (step === 3) for (const p of hurt.map((i) => sim.boss.parts[i])) {
            p.dmg.hull = 1;
            sim.projectiles.spawn({ pos: p.flight.position.clone(), vel: sim.boss.flight.velocity.clone(), damage: 5, owner: 'player', life: 1, radius: 1 });
          }
        });
      }, [mind, secs, lean, me, look, hurt]);
      await save(name, from);
    };
    const hunt = { mode: 'hunt', t: 3, lay: 0, up: 0, tailLit: 0, kick: 0 };
    await ghost('ghost-front', 'rose', 0.7, { mind: { ...hunt, lay: 0.2 } }, { eye: [34, 20, -62], look: [0, 0, 0], fov: 45 });
    await ghost('ghost-behind', 'blue', -2.4, { mind: hunt }, { eye: [-26, 24, 72], look: [0, 0, 0], fov: 45 });
    await ghost('ghost-fading', 'blue', 0.9, { mind: { mode: 'fade', t: 0.55 }, secs: 0.5 }, { eye: [70, 20, -40], look: [0, 0, 0], fov: 45 });
    await ghost('ghost-striking', 'blue', 0.9, { mind: { mode: 'strike', t: 0.45 }, secs: 0.4 }, { eye: [34, 20, -62], look: [0, 0, 0], fov: 45 });
    await ghost('ghost-dark-near', 'blue', 0.9, { mind: { mode: 'dark', t: 2, kick: 0 }, me: [48, 14, -14], look: [0, 0, 0] }, { eye: [38, 11, -11], look: [0, 0, 0], fov: 60 });
    await ghost('ghost-dark-far', 'blue', 0.9, { mind: { mode: 'dark', t: 2, kick: 0.2 }, me: [100, 20, 60], look: [0, 0, 0] }, { eye: [90, 18, 54], look: [0, 0, 0], fov: 45 });
    await ghost('ghost-hurt', 'rose', 0.9, { mind: hunt, hurt: [1, 0, 7] }, { eye: [-44, 30, 56], look: [0, 0, 0], fov: 45 });
  }
  if (want('maelstrom')) {
    // As a run meets it (its turrets and ball the game's own): three sides, beside your ship, hurt, and its end.
    const shot = async (name, bearing, me, from, todo = 'whole') => {
      await stage('rose', bearing);
      await tab.evaluate(([me, todo]) => {
        const { sim } = starwake;
        sim.boss && (sim.boss.alive = false);
        warships.boss('maelstrom');
        sim.invincible = true;
        warships.hold(me, [0, 0, 0], 90);
        const b = sim.boss;
        if (todo === 'hurt') {
          for (const p of b.parts.filter((p) => p.role === 'clamp').slice(0, 1).concat(b.parts.filter((p) => p.role === 'turret').slice(0, 3))) p.alive = false;
          b.dmg.hull = 0.2 * b.dmg.hullMax;
          warships.hold(me, [0, 0, 0], 120);
        }
      }, [me, todo]);
      await save(`maelstrom-${name}`, from);
    };
    await shot('front', 0.9, [420, 60, -420], { eye: [170, 80, -330], look: [0, 0, -10], fov: 40 });
    await shot('side', 1.1, [520, -60, 80], { eye: [420, 40, -5], look: [0, 0, -5], fov: 36 });
    await shot('behind', -2.5, [-360, 80, 480], { eye: [-170, 120, 310], look: [0, 0, 0], fov: 40 });
    await shot('beside-ship', 0.9, [150, 34, -230], { eye: [165, 43, -251], look: [30, -16, -70], fov: 62 });
    await shot('hurt', 1.0, [420, 120, -360], { eye: [200, 110, -300], look: [0, 0, -5], fov: 40 }, 'hurt');
    // Killed by your own shot, at moments into its fall.
    await shot('ending-0', 0.9, [130, 60, -200], { eye: [200, 90, -300], look: [0, 0, -30], fov: 46 }, 'hurt');
    await tab.evaluate(() => {
      const { sim } = starwake, b = sim.boss;
      for (const p of b.parts) p.alive = false;
      b.dmg.hull = 1;
      b.dmg.shield = 0;
      const from = b.flight.position.clone().add({ x: 0, y: 100, z: 0 });
      sim.projectiles.spawn({ pos: from, vel: b.flight.position.clone().sub(from).setLength(800), damage: 1e7, owner: 'player', life: 1, radius: 0.6, pierce: 1 });
      warships.hold([130, 60, -200], [0, 0, 0], 36);
      if (b.alive) throw new Error('not killed');
    });
    const from = { eye: [200, 90, -300], look: [0, 0, -30], fov: 46 };
    await save('maelstrom-ending-1', from);
    for (const [name, frames] of [['ending-2', 50], ['ending-3', 24], ['ending-4', 90]]) {
      await tab.evaluate((n) => warships.hold([130, 60, -200], [0, 0, 0], n), frames);
      await save(`maelstrom-${name}`, from);
    }
  }
  // The Organ met as a run would meet it, killed by your own shot from in front.
  const meet = async (bearing) => { await stage('rose', bearing); await tab.evaluate(() => { warships.boss('organ'); starwake.sim.invincible = true; }); };
  const fell = () => tab.evaluate(() => {
    const { sim } = starwake, b = sim.boss, way = sim.player.flight.position.clone().sub(b.flight.position).normalize();
    b.dmg.hull = 1;
    Object.assign(b.dmg.staying, { marks: [], seal: 0 });
    sim.projectiles.spawn({ pos: b.flight.position.clone().addScaledVector(way, 340), vel: way.multiplyScalar(-900), damage: 1e6, owner: 'player', life: 1, radius: 2 });
  });
  if (want('organ')) {
    for (const side of ['compact', 'hegemony']) for (const [name, bearing, from] of [
      ['front', 0.9, { eye: [120, 60, -760], look: [15, 0, 0], fov: 42 }], ['side', 1.6, { eye: [760, 90, -60], look: [0, 0, 10], fov: 42 }],
      ['above', 0.9, { eye: [260, 620, -360], look: [15, 0, 10], fov: 42 }], ['turret', 0.9, { eye: [-80, 236, -10], look: [11, 200, 101], fov: 40 }],
    ]) {
      await stage('rose', bearing);
      await tab.evaluate((side) => {
        const ship = warships.put('organ', 0, warships.PAINTS.organ[side]), named = (s) => ship.design.fittings.filter((f) => f.name.startsWith(s)).map((f) => f.name);
        warships.set(['horns', ...named('sat-')], { heat: 0.4 });
        warships.set(named('gun-'), { yaw: 0.5, pitch: 0.75 });
        warships.hold([0, 0, -1400], [0, 0, 0], 20);
      }, side);
      await save(`organ-${side}-${name}`, from);
    }
    await meet(0.9);
    const from = { eye: [260, 130, -720], look: [15, 0, 0], fov: 46 }, held = (n) => tab.evaluate((n) => warships.hold([0, 0, -700], [0, 0, 0], n), n);
    await held(30);
    await tab.evaluate(() => { const { dmg } = starwake.sim.boss; dmg.hull = 0.3 * dmg.hullMax; });
    await held(150);
    await save('organ-hurt', from);
    await fell();
    for (const [i, n] of [60, 60, 45, 90].entries()) { await held(n); await save(`organ-ending-${i + 1}`, from); }
  }
  if (want('organsound')) {
    const at = [0, 0, -560], hold = (n) => tab.evaluate(([at, n]) => warships.hold(at, [0, 0, 0], n), [at, n]);
    /** On till its next sound is `t` seconds in (0: as it leaves). */
    const until = (t) => tab.evaluate(([at, t]) => { const { ai } = starwake.sim.boss, was = ai.sounded; for (let n = 0; n < 900 && (ai.sounded === was || starwake.sim.time - ai.sounded < t) && !(t < 0 && ai.song && ai.song.t >= t); n++) warships.hold(at, [0, 0, 0], 1); }, [at, t]);
    const front = { eye: [150, 70, -760], look: [15, 0, 0], fov: 44 };
    await meet(0.9);
    await hold(60);
    await until(-0.15);
    await save('organ-sound-filling', front);
    await until(0.5);
    await save('organ-sound-jets', front);
    await save('organ-sound-jets-above', { eye: [330, 420, -560], look: [15, 0, 0], fov: 46 });
    await until(1.6);
    await save('organ-sound-chord', { eye: [430, 190, -620], look: [0, 0, -230], fov: 50 });
    await until(2.1);
    await save('organ-sound-close', { eye: [70, 34, -505], look: [0, 0, -400], fov: 60 });
    await until(2.2);
    await save('organ-sound-seat', { eye: [0, 5, -575], look: [0, 0, 0], fov: 70 });
    await stage('blue', 1.0);
    await tab.evaluate(() => { warships.boss('organ'); starwake.sim.invincible = true; });
    await hold(60);
    await until(1.6);
    await save('organ-sound-chord-blue', { eye: [430, 190, -620], look: [0, 0, -230], fov: 50 });
  }
  if (want('organloose')) {
    const at = [0, 0, -560], hold = (n) => tab.evaluate(([at, n]) => warships.hold(at, [0, 0, 0], n), [at, n]), phase = (n) => tab.evaluate((n) => { starwake.sim.boss.phase = n; }, n);
    /** The camera `off` satellite `i` of the fort, in the fort's own frame, looking at it (`i` null: at the one that sings). */
    const by = (i, off, fov, on = [0, 0, 0]) => tab.evaluate(([i, off, fov, on]) => {
      const b = starwake.sim.boss, s = i === null ? b.ai.solo.sat : b.parts.filter((p) => p.role === 'organsat')[i], back = warships.S.turn.clone().invert(), V = warships.THREE.Vector3;
      const to = (p) => new V(...p).applyQuaternion(b.flight.quaternion).add(s.flight.position).applyQuaternion(back).toArray();
      return { eye: to(off), look: to(on), fov };
    }, [i, off, fov, on]);
    /** On till a satellite's shudder is at `t` (-1 as it starts, 0 as it sings). */
    const shudder = (t) => tab.evaluate(([at, t]) => { const { ai } = starwake.sim.boss; for (let n = 0; n < 900 && !(ai.solo && ai.solo.t >= t && ai.solo.t < t + 0.1); n++) warships.hold(at, [0, 0, 0], 1); }, [at, t]);
    await meet(0.9);
    await hold(60);
    const berth = await by(1, [60, 60, -210], 40);
    await save('organ-loose-docked', berth);
    await phase(2);
    await hold(66);
    await save('organ-loose-leaving', await by(1, [70, 45, -110], 45));
    await hold(130);
    await save('organ-loose-shut', berth);
    await save('organ-loose-six', { eye: [330, 190, -760], look: [0, 10, -60], fov: 52 });
    await shudder(-0.55);
    await save('organ-loose-seeks', await by(null, [55, 30, -95], 40));
    await shudder(-0.3);
    await save('organ-loose-aims', await by(null, [55, 30, -95], 40));
    await save('organ-loose-seat', { eye: [0, 5, -575], look: [0, 0, 0], fov: 75 });
    await shudder(-0.02);
    await hold(30);
    await save('organ-loose-sings', { eye: [180, 90, -700], look: [0, 0, -150], fov: 60 });
  }
  if (want('organguards')) {
    const at = [0, -120, -520], hold = (n) => tab.evaluate(([at, n]) => warships.hold(at, [0, 0, 0], n), [at, n]);
    /** A picture `off` the first guard of `role` in the air, in its own frame, you there too: how far you are is how its engines glow. */
    const close = async (name, role, off, fov) => save(name, await tab.evaluate(([role, off, fov]) => {
      const b = starwake.sim.boss, g = b.ai.bay.guards.find((e) => e.alive && e.role === role), back = warships.S.turn.clone().invert(), V = warships.THREE.Vector3;
      const view = () => { const [eye, look] = [off, [0, 0, 0]].map((p) => new V(...p).applyQuaternion(g.flight.quaternion).add(g.flight.position).applyQuaternion(back).toArray()); return { eye, look, fov }; };
      const behind = view(), { look } = behind;
      warships.hold(behind.eye.map((v, i) => look[i] + 2.4 * (v - look[i])), look, 1); // behind the camera
      return view();
    }, [role, off, fov]));
    const keel = { eye: [120, -330, -230], look: [0, -110, 10], fov: 48 }, racks = { eye: [30, -230, -120], look: [0, -80, 20], fov: 55 };
    await meet(0.9);
    await hold(60);
    await save('organ-guards-shut', keel);
    await tab.evaluate(() => { const b = starwake.sim.boss; b.phase = 3; b.dmg.hull = 0.5 * b.dmg.hullMax; b.ai.wait = 1e9; for (const p of b.parts) if (p.role === 'organsat') p.alive = false; });
    await hold(150);
    await save('organ-guards-open', keel);
    await save('organ-guards-racks', racks);
    await hold(66);
    await save('organ-guards-riding', keel);
    await hold(120);
    await save('organ-guards-wave', { eye: [200, -240, -480], look: [0, -110, -60], fov: 55 });
    await close('organ-guards-fork', 'fork', [14, 5, -20], 40);
    await close('organ-guards-anvil', 'anvil', [18, -4, -24], 40);
    await tab.evaluate(() => { for (const g of starwake.sim.boss.ai.bay.guards) g.ai.rings = 3.5; });
    await hold(12);
    await close('organ-guards-ringing', 'fork', [14, 5, -20], 40);
    await close('organ-guards-ringing-anvil', 'anvil', [18, 5, -24], 40);
  }
  if (want('organfilm')) {
    await meet(0.9);
    const ease = (t, a, b) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); }, LONG = 27, FALLS_AT = 19;
    const film = spawn('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(RATE), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', '23', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', join(out, 'organ.mp4')], { stdio: ['pipe', 'inherit', 'inherit'] });
    const done = new Promise((ok, no) => film.on('exit', (code) => (code ? no(new Error(`ffmpeg ${code}`)) : ok())));
    for (let f = 0; f < LONG * RATE; f++) {
      const t = f / RATE, round = 2.2 * ease(t, 3, 12) - 1.1 * ease(t, 12, 19), me = [Math.sin(round) * 540, 60 + 300 * ease(t, 11, 16) - 240 * ease(t, 16, 19), -Math.cos(round) * 540];
      if (f === FALLS_AT * RATE) await fell();
      const from = t < 4 ? { eye: [420 - 40 * t, 160, -700], look: [10, 0, 0], fov: 46 } // whole
        : t < 11 ? { eye: [t < 7.5 ? -330 : 280, 250 + 6 * t, 520], look: [0, 0, 0], fov: 50 } // from behind, one side and then the other: it turns after you, its banks firing
          : t < 17 ? 'turret' // over the shoulder of its tower turret, on you
            : { eye: [480, 200, -640], look: [0, -10, 0], fov: 52 }; // and it falls
      const url = await tab.evaluate(([me, from, dt]) => {
        const w = warships, b = starwake.sim.boss;
        w.hold(me, [0, 0, 0], 1, dt);
        if (from === 'turret' && b) { // rides with the fort: behind and over gun-1, looking the way its barrels do
          const back = w.S.turn.clone().invert(), of = (p) => new w.THREE.Vector3(...p).applyQuaternion(b.flight.quaternion).applyQuaternion(back).toArray();
          from = { eye: of([-190, 225, 215]), look: of([-60, 165, 105]), fov: 50 };
        }
        return w.snap(from);
      }, [me, from, 1 / RATE]);
      if (!film.stdin.write(bytes(url))) await new Promise((ok) => film.stdin.once('drain', ok));
    }
    film.stdin.end();
    await done;
    console.log('organ.mp4');
  }
  if (want('film')) {
    await stage('rose', 1.0);
    await tab.evaluate(() => { warships.put('arsenal'); warships.hold([104, 38, -90], [14, 6, -8], 10); });
    const film = spawn('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(RATE), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', '21', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', join(out, 'parts-moving.mp4')], { stdio: ['pipe', 'inherit', 'inherit'] });
    const done = new Promise((ok, no) => film.on('exit', (code) => (code ? no(new Error(`ffmpeg ${code}`)) : ok())));
    for (let f = 0; f < SECONDS * RATE; f++) {
      const url = await tab.evaluate(([t, dt]) => {
        const w = warships, ramp = (a, b) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); }, mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
        const cycle = (at) => ({ open: ramp(at, at + 1.6) - ramp(at + 3.2, at + 4.2), heat: ramp(at, at + 1) - ramp(at + 3.2, at + 4.2), spent: t < at + 1.8 ? 0 : Math.min(1, Math.ceil((t - at - 1.8) / 0.15) / 8) });
        w.set('frame-2', cycle(0.4)); // one frame's cycle: open, eight away, shut
        w.set('frame-1', cycle(1.6));
        w.set(['hatch-1', 'hatch-2'], { open: ramp(2.6, 3.6), heat: ramp(2.6, 3.6) });
        for (const [i, name] of ['turret-1', 'turret-2'].entries()) w.set(name, { yaw: -1.1 * ramp(0.2 + i, 1.8 + i) + 0.7 * ramp(3.4, 5), pitch: (i ? -0.35 : 0.35) * ramp(0.6, 2), heat: ramp(2, 2.4), kick: t > 2.5 && t < 5.5 ? Math.max(0, 1 - ((t - 2.5 + i * 0.2) % 0.4) * 5) : 0 });
        w.set('frame-3', { open: ramp(5.4, 7), heat: ramp(5.4, 6.4) });
        if (t >= 7.4) w.S.ship.hurt('frame-3'); // blown out while it is open, and it stays so
        if (t >= 8.4) w.S.ship.hurt('stern');
        w.hold(mix([112, 44, -100], [120, 30, -20], t / 11), [14, 6, -8], 1, dt);
        return w.snap({ eye: mix([150, 72, -140], [180, 62, 10], ramp(4.6, 7)), look: mix([6, 6, -14], [8, 6, 16], ramp(4.6, 7)), fov: 42 });
      }, [f / RATE, 1 / RATE]);
      if (!film.stdin.write(bytes(url))) await new Promise((ok) => film.stdin.once('drain', ok));
    }
    film.stdin.end();
    await done;
    console.log('parts-moving.mp4');
  }
  if (want('tones')) for (const id of of.split(',')) for (const sky of ['rose', 'blue', 'dark']) {
    const all = [];
    for (const [eye, bearing] of [[[190, 60, -170], 0.9], [[250, 30, 0], 1.1], [[-190, 60, 170], -2.5], [[-60, -110, -190], 0.9]].map(([e, b]) => [id === 'organ' ? e.map((v) => v * 3) : e, b])) { // the Organ is three times as big
      await stage(sky, bearing);
      all.push(...await tab.evaluate(async ([id, eye]) => {
        const w = warships, from = { eye, look: [0, 0, 0], fov: 45 }, read = async (url) => { const b = await createImageBitmap(await (await fetch(url)).blob()), g = new OffscreenCanvas(b.width, b.height).getContext('2d'); g.drawImage(b, 0, 0); return g.getImageData(0, 0, b.width, b.height).data; };
        const { hull, flame } = w.put(id), own = hull.material;
        w.hold([900, 900, 900], [0, 2000, 0], 3);
        flame.visible = false;
        hull.material = new w.THREE.MeshBasicMaterial({ color: 0x00a000, toneMapped: false, fog: false }); // cut out by drawing it green, without the wrecks it does not show
        hull.material.onBeforeCompile = (s) => { s.vertexShader = `attribute vec4 act;\n${s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = act.y > 1.5 ? vec3(0.0) : position;')}`; };
        const cut = await read(w.snap(from));
        hull.material = own;
        const full = await read(w.snap(from)), found = [], linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
        for (let k = 0; k < full.length; k += 4 * 7) {
          if (cut[k + 1] < 140 || cut[k + 1] - Math.max(cut[k], cut[k + 2]) < 100) continue;
          const y = 0.2126 * linear(full[k] / 255) + 0.7152 * linear(full[k + 1] / 255) + 0.0722 * linear(full[k + 2] / 255);
          found.push(y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y);
        }
        return found;
      }, [id, eye]));
    }
    all.sort((a, b) => a - b);
    console.log(`the ${id} under the ${sky} sky: half over L* ${all[all.length >> 1].toFixed(0)}, nine in ten over ${all[Math.floor(all.length * 0.1)].toFixed(0)}, black (under 10) ${(100 * all.filter((l) => l < 10).length / all.length).toFixed(0)}%`);
  }
} finally {
  await browser.close();
}
