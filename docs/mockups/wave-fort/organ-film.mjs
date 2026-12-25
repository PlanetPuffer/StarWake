// The Organ's film (organ.mp4): the fort arriving, a blast and the jets that hold it, your seat, the satellites
// leaving, the turrets, the keel opening, and a last wide look. Drawn a frame at a time by the game's renderer.
//   node docs/mockups/wave-fort/organ-film.mjs <out.mp4>           the film
//   node docs/mockups/wave-fort/organ-film.mjs <dir> 3,12.5,40     stills at those seconds, to look at
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { openStudio } from '../../../scripts/studio/open.mjs';
import { PAGE } from './organ-page.mjs';

const FPS = 24, [out = 'dist/wave-fort/organ.mp4', stills] = process.argv.slice(2);

/** Page code: `film.shot(seconds)` sets the stage for that moment of the film and returns its picture. */
function install(fps) {
  const o = window.organ, w = window.waveFort, V = starwake.gfx.camera.position.constructor, { turn } = o;
  const back = turn.clone().invert(), Euler = o.ship([0, 0, 0], 0).rotation.constructor;
  const clamp = (x) => Math.min(1, Math.max(0, x)), ease = (x) => clamp(x) * clamp(x) * (3 - 2 * clamp(x));
  const out = (x) => 1 - (1 - clamp(x)) ** 3, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const { burst } = w;
  const BANKS = 9, ALL = [0, 1, 2, 3, 4, 5];
  /** The fort stood at `p`, turned and rocked. */
  const place = (f, p, yaw = 0, pitch = 0, roll = 0) => {
    f.root.position.set(...p).applyQuaternion(turn);
    f.root.quaternion.copy(turn).multiply(turn.clone().setFromEuler(new Euler(pitch, yaw, roll, 'YXZ')));
    f.root.updateMatrixWorld(true);
  };
  const stageOf = (f, local) => f.root.localToWorld(new V(...local)).applyQuaternion(back).toArray();
  const localOf = (f, p) => f.root.worldToLocal(new V(...p).applyQuaternion(turn)).toArray();
  const aim = (f, p, step, sats = false) => {
    const t = localOf(f, p);
    for (const g of f.guns) g.point(t, step);
    if (sats) for (const b of f.berths) b.gun.point(t, step);
  };
  /** Small puffs now and then, a bank at a time, correcting its drift. */
  const drift = (t) => Array.from({ length: BANKS }, (_, i) => 0.55 * burst(((t + i * 1.37) % 5.3) - 0.2 - (i % 3) * 0.9));
  const most = (...lists) => Array.from({ length: BANKS }, (_, i) => Math.max(...lists.map((l) => l[i] ?? 0)));
  /** A blast thrown at `t = fire` from the great horn: the horns' shudder, the shove it gives, the jets that catch it. */
  const sounding = (t, fire) => {
    const s = t - fire, swell = s < 0.25 ? clamp(1 + s / 1.2) : clamp(1 - (s - 0.25) / 0.3);
    const shove = s < 0 ? 0 : s < 0.45 ? out(s / 0.45) : 1 - ease((s - 0.45) / 1.4);
    return {
      shake: [swell, swell * 0.3, swell * 0.3], glow: [swell, swell * 0.35, swell * 0.3, swell * 0.3, swell * 0.3],
      shove, jets: Array(BANKS).fill(burst(s - 0.32)),
    };
  };
  /** The blast on its way from the great horn at `to`, or none. */
  const blast = (f, t, fire, to) => {
    const from = stageOf(f, [2.5, 0.5, -19]), u = ((t - fire) * 150) / Math.hypot(...to.map((v, i) => v - from[i]));
    return t < fire || u > 1.7 ? [] : [{ ...o.flight(from, to, u), strength: clamp((1.7 - u) / 0.35) }];
  };
  /** Your ship flying a circle round the fort, and the way it is heading. */
  const orbit = (a) => {
    const p = [Math.sin(a) * 440, 30 + Math.sin(a * 0.9) * 150, -Math.cos(a) * 440];
    return { p, yaw: Math.atan2(-Math.cos(a), -Math.sin(a)) };
  };

  const SHOTS = [
    { seconds: 8, words: 'The Organ', frame(time, f) {
      const t = time * 1.12;
      const come = out(t / 7.5), p = mix([-380, 30, 620], [0, 0, 0], come);
      place(f, p, -1.7 + 1.95 * ease(t / 8.5), 0.035 * Math.sin(Math.PI * clamp((t - 5.5) / 2.5)));
      f.pose({ drive: clamp((6.2 - t) / 1.2), jets: most(Array(BANKS).fill(burst(t - 6.3)), Array(BANKS).fill(0.6 * burst(t - 7.6))), t });
      aim(f, [0, -40, -900], 0.05);
      w.camera(mix([330, 130, -1050], [250, 110, -900], ease(t / 9)), mix([-90, 10, 180], [0, -5, 0], ease(t / 7)), 44);
      return {};
    } },
    { seconds: 9, words: 'Each blast shoves it back; its jets catch it', frame(t, f) {
      const a = sounding(t, 1.6), b = sounding(t, 5.6), shove = a.shove + b.shove;
      // Seen from over its side, the hull lying across the picture: the jets leave its after faces into open sky.
      const yaw = -1.25, ahead = [-Math.sin(yaw), 0, -Math.cos(yaw)];
      // Given back along its own length, and rocked: then its jets have it.
      place(f, ahead.map((v) => -v * shove * 38), yaw, shove * 0.045, shove * 0.025);
      f.pose({ shake: a.shake.map((v, i) => v + b.shake[i]), glow: a.glow.map((v, i) => v + b.glow[i]), jets: most(a.jets, b.jets), t });
      // Thrown at you, above the nose and a little to the camera's side, so its face shows as it goes.
      const you = [760, 400, -620];
      aim(f, you, 0.05);
      w.camera(mix([330, 850, -440], [240, 800, -480], ease(t / 9)), [40, -20, -20], 44);
      return { sound: [...blast(f, t, 1.6, you), ...blast(f, t, 5.6, you)] };
    } },
    { seconds: 7.5, words: 'From your seat: move', frame(t, f) {
      place(f, [0, 0, 0]);
      const fire = 1.6, s = sounding(t, fire);
      f.pose({ shake: s.shake, glow: s.glow, jets: s.jets, t });
      // Your ship, flown toward the fort, turning away once the horns have spoken.
      let p = [0, -20, -880], h = 0;
      for (let at = 0; at < t; at += 1 / fps) { h = -0.2 * ease((at - 2.4) / 0.7); p = [p[0] + (Math.sin(h) * 60) / fps, p[1], p[2] + (Math.cos(h) * 60) / fps]; }
      o.ship(p, Math.PI + h);
      o.seat(p, Math.PI + h);
      aim(f, p, 0.05);
      const warn = t > fire - 1.2 && t < 4.9;
      return { sound: blast(f, t, fire, [0, -20, -590]), hud: [['+', 0.5, 0.47, '#bfe6ff'], ...(warn ? [['SOUND: MOVE', 0.5, 0.93, '#ffb36b', 34]] : [])] };
    } },
    { seconds: 10, words: 'Its satellites leave the flanks and sing', frame(t, f) {
      place(f, [0, 0, 0]);
      const goes = f.berths.map((_, i) => 0.6 + i * 0.5);
      const puff = (ids) => 0.7 * Math.max(...ids.map((i) => burst(t - goes[i])));
      const left = puff([0, 1, 2]), right = puff([3, 4, 5]);
      f.pose({
        out: goes.map((g) => clamp((t - g) / 3.2)), shut: goes.map((g) => clamp((t - g - 1.3) / 1)),
        satJets: goes.map((g) => Math.max(burst(t - g - 0.85), burst(t - g - 2.9))),
        jets: most([left, left, right, left, right, left, right, left, right], drift(t)), t,
      });
      const you = [0, -70, -600];
      o.ship(you, Math.PI);
      aim(f, you, 0.05, true);
      w.camera(mix([330, 380, -980], [520, 270, -860], ease(t / 11)), [0, -20, -80], 46);
      const from = (i) => { const p = f.berths[i].sat.position; return stageOf(f, [p.x, p.y, p.z]); };
      return { sound: [[0, 6], [3, 6.7], [2, 7.4], [5, 8.1]].flatMap(([i, at]) => {
        const u = ((t - at) * 150) / Math.hypot(...you.map((v, j) => v - from(i)[j]));
        return t < at || u > 1.3 ? [] : [{ ...o.flight(from(i), you, u, 0.7), strength: clamp((1.3 - u) / 0.3) }];
      }) };
    } },
    { seconds: 9, words: 'Its turrets follow you all round', frame(t, f) {
      place(f, [0, 0, 0]);
      f.pose({ out: ALL.map(() => 1), shut: ALL.map(() => 1), jets: drift(t + 2), t });
      const a = 0.4 + t * 0.7, ship = orbit(a);
      o.ship(ship.p, ship.yaw);
      aim(f, ship.p, t < 0.05 ? 10 : 0.07, true);
      // The camera keeps to the lit side while you go all the way round.
      const c = -0.9 + 1.8 * ease(t / 9);
      w.camera([Math.sin(c) * 660, 230 - 320 * ease((t - 4.5) / 4), -Math.cos(c) * 660], [0, -10, 0], 46);
      return {};
    } },
    { seconds: 11, words: 'The keel opens: three Forks, two Anvils', frame(t, f) {
      place(f, [0, 0, 0]);
      const keel = Math.max(burst(t - 0.3), burst(t - 4.3));
      // The Anvils brake on their flank jets.
      for (const g of f.leaving) g.jets = g.kind === 'anvil' ? Math.max(burst(t - 6.9), burst(t - 7.9)) : 0;
      f.pose({ out: ALL.map(() => 1), shut: ALL.map(() => 1), bay: t / 1.8, rails: (t - 1.3) / 1.1, drop: (t - 2.3) / 1.8, fly: (t - 4.4) / 3.6,
        jets: most([0, 0, 0, 0, 0, 0, 0, keel, keel], drift(t)), t });
      // A blast from a satellite crosses the front Fork, which rings.
      const fork = f.leaving[4], at = 8.8, s = t - at, ring = s < 0 ? clamp(1 + s / 0.15) : clamp(1 - s / 1.5);
      f.root.updateMatrixWorld(true);
      const hit = fork.body.getWorldPosition(new V()).applyQuaternion(back).toArray();
      const sat = f.berths[3].sat.position, from = stageOf(f, [sat.x, sat.y, sat.z]), far = Math.hypot(...hit.map((v, i) => v - from[i]));
      fork.ringing(t, ring);
      const u = 1 + (s * 150) / far;
      // Close under the keel; out with the five; in on the Fork as it rings; and back.
      const out5 = ease((t - 4.2) / 2.6), on = ease((t - 7.2) / 1.1) * (1 - ease((t - 9.9) / 1.1));
      const eye = mix([135, -200, -105], [125, -108, -262], out5), look = mix([0, -130, 0], [0, -162, -68], out5);
      w.camera(mix(eye, [hit[0] + 20, hit[1] + 10, hit[2] - 28], on), mix(look, hit, on), 42);
      aim(f, [0, -120, -700], 0.05, true);
      return { sound: u < 0 || u > 1.6 ? [] : [{ ...o.flight(from, hit, u, 0.7), strength: clamp((1.6 - u) / 0.3) * 0.9 }] };
    } },
    { seconds: 6.5, words: '', frame(t, f) {
      const s = sounding(t, 2), you = [-200, -110, -640];
      place(f, [0, 0, s.shove * 34], 0, s.shove * 0.04, s.shove * 0.02);
      f.pose({ out: ALL.map(() => 1), shut: ALL.map(() => 1), bay: 1, rails: 1, drop: 1, fly: 1, shake: s.shake, glow: s.glow, jets: most(s.jets, drift(t + 1)), t });
      for (const g of f.leaving) g.jets = 0;
      o.ship(you, Math.PI - 0.4);
      aim(f, you, t < 0.05 ? 10 : 0.05, true);
      w.camera(mix([-540, 200, -800], [-740, 300, -990], ease(t / 6.5)), [-20, -50, -100], 46);
      return { sound: blast(f, t, 2, you) };
    } },
  ];

  let shown = -1, fort = null;
  window.film = {
    seconds: SHOTS.reduce((s, x) => s + x.seconds, 0),
    shot(time) {
      let i = 0, t = time;
      while (i < SHOTS.length - 1 && t >= SHOTS[i].seconds) t -= SHOTS[i++].seconds;
      if (i !== shown) { o.clear(); fort = o.fort(); shown = i; }
      const { sound = [], hud = [] } = SHOTS[i].frame(t, fort);
      w.redraw();
      w.blasts(sound, turn);
      return w.take([], 0, [...hud, [SHOTS[i].words, 0.02, 0.965, '#c8d2e0', 20, 'left']]);
    },
  };
  return window.film.seconds;
}

const studio = await openStudio('docs/mockups/wave-fort/design.js', { size: [1280, 720] });
try {
  await studio.sky('rose', 0.9);
  await studio.tab.evaluate(PAGE);
  const seconds = await studio.tab.evaluate(install, FPS);
  const picture = async (time) => Buffer.from((await studio.tab.evaluate((t) => window.film.shot(t), time)).split(',')[1], 'base64');
  if (stills) {
    mkdirSync(out, { recursive: true });
    for (const s of stills.split(',').map(Number)) writeFileSync(join(out, `still-${String(stills.split(',').map(Number).indexOf(s)).padStart(2, '0')}.png`), await picture(s));
  } else {
    const encoder = spawn('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'slow', '-crf', '23', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
    for (let i = 0; i < seconds * FPS; i++) {
      if (!encoder.stdin.write(await picture(i / FPS))) await once(encoder.stdin, 'drain');
      if (i % (FPS * 5) === 0) console.log(`${i / FPS} s of ${seconds}`);
    }
    encoder.stdin.end();
    const [code] = await once(encoder, 'close');
    if (code) throw new Error(`ffmpeg left with ${code}`);
    console.log(out);
  }
} finally { await studio.close(); }
