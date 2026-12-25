// What each picture of the fighter Ghost is of. A scene is `(p, save) => …`: `p` the page (stage.js on `window.ghost`).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { seedFor } from '../../../src/gen/scene.js';

const SKY = { dark: seedFor('belt', 4248), blue: 6562, teal: 5920, rose: 5290 };
export const empty = (p, { sky = 'blue', bearing = 0.9 } = {}) => p.evaluate(({ seed, bearing }) => {
  starwake.jumpToSector(9, { planet: false, twist: null, battle: null, boss: null, capital: null, territory: { kind: 'rival', sides: ['hegemony'] }, mix: { kind: 'solo', wing: 0 }, sectorSeed: seed });
  starwake.loop.setPaused(true); starwake.sim.invincible = true;
  ghost.clear(); ghost.rocks(false); ghost.stand({ bearing });
}, { seed: SKY[sky], bearing });
const snap = (p, v) => p.evaluate((v) => ghost.snap(v), { size: 52, ...v });

/** Each view: the camera, where your ship is and what it looks at, how the Ghost lies and how its pieces stand. */
const VIEWS = {
  front: { eye: [50, 26, -80], look: [4, -9, -6], me: [48, 2, -26], to: [48, 2, -100], bearing: 0.7, rot: [0, 0, 0], state: { boost: 0.2 }, nose: 1 },
  behind: { eye: [-34, 26, 88], look: [2, -9, 0], me: [-34, 2, 34], to: [-34, 2, -100], bearing: -2.4, rot: [0, 0, 0], state: { boost: 0.8 } },
  turn: { eye: [10, 44, 124], look: [2, -13, 0], me: [40, -4, 36], to: [10, 6, -60], bearing: -2.4, rot: [0.2, 0.55, 1.05], state: { pitch: 1, roll: 0.9, yaw: 0.5, boost: 0.5 } },
};
const SAYS = { A: { front: 'A: closer to the old shape', behind: 'A, from behind', turn: 'A, in a hard turn' }, B: { front: 'B: bolder (my pick)', behind: 'B, from behind', turn: 'B, in a hard turn' } };
const looks = (name) => async (p, save) => {
  for (const [view, { bearing, ...v }] of Object.entries(VIEWS)) {
    await empty(p, { sky: 'rose', bearing });
    const made = await p.evaluate(({ name, v }) => { const g = ghost, m = g.put(name, [0, 0, 0], v.rot, v.state); g.setBank(name, g.BANK.nose, [v.nose ? 1 : 0, 0, 1.4, 0]); g.you(v.me, v.to, 20); return m; }, { name, v });
    if (view === 'front') console.log(name, JSON.stringify(made));
    save(`look-${name.toLowerCase()}-${view}`, await snap(p, { eye: v.eye, look: v.look, fov: 36, words: SAYS[name][view] }));
  }
};
export const SCENES = { 'look-A': looks('A'), 'look-B': looks('B') };

/** Side by side at one scale: your ship, a gunboat, the Ghost and the Dreadnought, all side on. */
SCENES.sizes = async (p, save) => {
  await empty(p, { sky: 'rose', bearing: 1.1 });
  await p.evaluate(() => {
    const g = ghost, { sim } = starwake;
    g.put('B', [0, 40, 20]); g.you([0, 40, -72], [0, 40, -400], 20);
    const hold = [];
    const stay = (e, at) => { e.arrival = 0; for (const q of e.parts ?? []) q.arrival = 0; e.flight.position.copy(g.at(at)); e.flight.quaternion.copy(g.S.turn); e.flight.velocity.set(0, 0, 0); };
    hold.push([sim.spawnBoss(g.at([0, -50, 0]), 'dreadnought'), [0, -50, 0]], [sim.spawnEnemy('gunboat', g.at([0, 40, 104])), [0, 40, 104]]);
    for (let i = 0; i < 4; i++) { for (const [e, at] of hold) stay(e, at); g.you([0, 40, -72], [0, 40, -400], 1, 1 / 60, { keep: true }); }
  });
  save('sizes', await snap(p, { eye: [420, 0, -20], look: [0, -14, -20], fov: 42, words: 'Over the Dreadnought: gunboat, Ghost, your ship' }));
};
/** The three small ones, near enough to see: a gunboat, the Ghost, your ship. */
SCENES.near = async (p, save) => {
  await empty(p, { sky: 'rose', bearing: 1.1 });
  await p.evaluate(() => {
    const g = ghost, { sim } = starwake;
    g.put('B', [0, 0, 12]); g.you([0, 0, -52], [0, 0, -400], 20);
    const boat = sim.spawnEnemy('gunboat', g.at([0, 0, 84]));
    for (let i = 0; i < 4; i++) {
      boat.arrival = 0; boat.flight.position.copy(g.at([0, 0, 84])); boat.flight.quaternion.copy(g.S.turn); boat.flight.velocity.set(0, 0, 0);
      g.you([0, 0, -52], [0, 0, -400], 1, 1 / 60, { keep: true });
    }
  });
  save('near', await snap(p, { eye: [92, 46, 14], look: [0, -8, 14], fov: 52, words: 'Nearer: a gunboat, the Ghost, your ship' }));
};
/** Close on your tail, its nose guns lit: over your shoulder, looking back. */
SCENES.tail = async (p, save) => {
  await empty(p, { sky: 'rose', bearing: 2.2 });
  await p.evaluate(() => {
    const g = ghost;
    g.put('B', [6, 17, 88], [-0.12, 0.05, 0.22], { yaw: 0.4, roll: 0.5, pitch: 0.2, boost: 1 });
    g.setBank('B', g.BANK.nose, [1, 0, 2.2, 0]);
    g.you([0, 0, 0], [0, 0, -100], 20, 1 / 60, { vel: [0, 0, -60] });
    g.you([0, 0, 0], [0, 0, -100], 1);
    for (const m of [[0, -0.34, -9.4], [0.66, -1.02, -7.5], [-0.66, -1.02, -7.5]]) g.glow(g.onShip('B', 'hull', m), 5, 0xffa060, 1.1);
  });
  save('tail', await snap(p, { eye: [-9, 4.5, -23], look: [3, 5, 40], fov: 48, words: 'On your tail, its nose guns lit' }));
};

const RATE = 30;
/** The film's shots: what of the flight (seconds in it), from where, and the words under it. `chase`: over your shoulder as the game flies; `back`: ahead of you, looking back. */
const SHOTS = [
  { from: 0.4, to: 2.6, cam: 'chase', words: 'The Ghost: a boss that dogfights' },
  { from: 2.8, to: 6.3, cam: 'back', words: 'On your tail. Its nose guns light before they fire' },
  { from: 6.3, to: 8.3, cam: 'chase', words: 'It overshoots: your shot' },
  { from: 8.3, to: 9.5, cam: 'chase', words: 'It fades, and drops four torpedoes' },
  { from: 9.5, to: 12.5, cam: 'chase', words: 'Dark: read its three lines' },
  { from: 13.9, to: 15.6, cam: 'turned', words: 'It drops out behind you: twelve shells, one gap' },
  { from: 15.6, to: 18.5, cam: 'back', words: 'And it is on your tail again' },
];
/** The flight of flight.json, flown by the throwaway build in the real sim, drawn with look B: `<out>/ghost-dogfight.mp4`, or every `every`th frame as pictures. */
export async function film(p, out, every = 0) {
  await empty(p, { sky: 'rose', bearing: 2.0 });
  const flight = JSON.parse(readFileSync(join(import.meta.dirname, 'flight.json')));
  await p.evaluate((flight) => {
    const g = ghost, T = g.THREE, mid = flight.frames[240].me, K = 'B', V = (a) => new T.Vector3(...a), Q = (a) => new T.Quaternion(...a);
    const off = (a) => [a[0] - mid[0], a[1] - mid[1], a[2] - mid[2]], smooth = { spin: new T.Vector3(), boost: 0, brake: 0, eye: null, q: null };
    const ramp = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));
    /** Everything as frame `i` has it; the camera as `cam` says. */
    window.stand = (i, cam, words, draw) => {
      const f = flight.frames[i], was = flight.frames[Math.max(0, i - 1)], t = i / 30;
      g.unline();
      // How it turns, for what moves on it: its spin in its own frame.
      const d = Q(was.iq).invert().multiply(Q(f.iq)); if (d.w < 0) d.set(-d.x, -d.y, -d.z, -d.w);
      const spin = new T.Vector3(d.x, d.y, d.z).multiplyScalar(2 * 30), k = 0.16;
      smooth.spin.lerp(spin, k); smooth.boost += (ramp(f.ib, 75, 115) - smooth.boost) * k; smooth.brake += (ramp((was.ib - f.ib) * 30, 12, 45) - smooth.brake) * k;
      const c = (x) => Math.max(-1, Math.min(1, x));
      g.put(K, off(f.it), f.iq, { pitch: c(smooth.spin.x / 1.1), yaw: c(-smooth.spin.y / 1.1), roll: c(-smooth.spin.z / 1.1), boost: smooth.boost, brake: smooth.brake });
      const gone = f.mode === 'dark', up = f.mode === 'fade' ? ramp(f.mt, 0, 0.5) : gone ? 1 : f.mode === 'strike' ? 1 - ramp(f.mt, 0.7, 1.2) : 0;
      f.masts.forEach((alive, m) => g.setBank(K, m, [up, alive ? 0 : 1, 0, 0]));
      const lit = f.lay > 0 ? 1 - f.lay / 0.8 : f.burst > 0 || f.mode === 'strike' ? 1 : 0;
      g.setBank(K, g.BANK.nose, [lit ? 1 : 0, 0, 2.4 * lit, 0]);
      smooth.tail = (smooth.tail ?? 0) + ((f.tail ? 1 : 0) - (smooth.tail ?? 0)) * 0.3; g.setBank(K, g.BANK.tail, [smooth.tail, 0, 2, 0]);
      g.setBank(K, g.BANK.torp, [f.mode === 'fade' ? ramp(f.mt, 0, 0.3) : 0, 0, 0, 0]); g.setBank(K, g.BANK.brake, [smooth.brake, 0, 0, 0]);
      const far = V(f.it).distanceTo(V(f.me)), near = 0.35 * ramp(far, 120, 60);
      g.setVeil(K, f.mode === 'fade' ? [-62 + 125 * ramp(f.mt, 0.15, 1), 1, 0.1] : gone ? [400, 1, near] : f.mode === 'strike' ? [62 - 125 * ramp(f.mt, 0, 0.8), f.mt < 0.85 ? 1 : 0, 0.2] : [-200, 0, 0]);
      if (lit) for (const m of [[0, -0.34, -9.4], [0.66, -1.02, -7.5], [-0.66, -1.02, -7.5]]) g.glow(g.onShip(K, 'hull', m), (f.mode === 'strike' ? 9 : 5) * lit, 0xffa060, f.mode === 'strike' ? 1.6 : 1.1);
      g.layTrail(K);
      g.you(off(f.me), null, 1, 1 / 30, { q: f.mq, vel: f.mv, controls: { boosting: Boolean(f.mb) } });
      if (!draw) return null;
      for (const [kind, x, y, z, vx, vy, vz] of f.fire) {
        const a = off([x, y, z]), v = V([vx, vy, vz]).normalize();
        if (kind === 2) { g.glow(a, 11, 0xff7a3c, 1.4); g.glow(a, 4.5, 0xfff0d8, 1.8); } else g.line(a, V(a).addScaledVector(v, -8).toArray(), kind ? 0.7 : 0.6, kind ? 0xff6a34 : 0x5fe8d0, 1.6);
      }
      for (const [kind, x, y, z, vx, vy, vz] of f.ord) { const a = off([x, y, z]), v = V([vx, vy, vz]).normalize(); if (kind === 't') { g.line(a, V(a).addScaledVector(v, -5).toArray(), 1.3, 0xffd2b0, 1.5); g.line(V(a).addScaledVector(v, -5).toArray(), V(a).addScaledVector(v, -26).toArray(), 0.9, 0xff5040, 0.7); g.glow(a, 7, 0xff5a40, 1); } }
      const me = V(off(f.me)), q = Q(f.mq); smooth.q ??= q.clone(); smooth.cam ??= cam;
      if (smooth.cam !== cam) { smooth.q.copy(q); smooth.cam = cam; } else smooth.q.slerp(q, 0.22);
      const it = V(off(f.it)), way = (x, y, z) => new T.Vector3(x, y, z).applyQuaternion(smooth.q).add(me);
      if (cam === 'chase') return { eye: way(0, 4.4, 15).toArray(), look: way(0, 2.4, -30).toArray(), up: new T.Vector3(0, 1, 0).applyQuaternion(smooth.q).toArray(), fov: 68, words };
      // looking back past your ship to it, wherever it is
      const line = me.clone().sub(it).normalize(), eye = me.clone().addScaledVector(line, cam === 'turned' ? 26 : 22).add(new T.Vector3(cam === 'turned' ? 9 : -7, 6, 0).applyQuaternion(smooth.q));
      return { eye: eye.toArray(), look: me.clone().lerp(it, 0.45).toArray(), up: new T.Vector3(0, 1, 0).applyQuaternion(smooth.q).toArray(), fov: cam === 'turned' ? 58 : 52, words };
    };
    for (const h of flight.hits) (flight.at ??= {})[Math.round(h.t * 30)] = off(h.p);
    window.sparks = (i) => { if (flight.at?.[i]) g.spark(flight.at[i]); };
  }, flight);
  const encoder = every ? null : spawn('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(RATE), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', '28', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', join(out, 'ghost-dogfight.mp4')], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = encoder && new Promise((ok, no) => encoder.on('exit', (code) => (code ? no(new Error(`ffmpeg ${code}`)) : ok())));
  const { writeFileSync } = await import('node:fs');
  let n = 0;
  for (let i = 0; i < flight.frames.length && i / RATE < SHOTS.at(-1).to; i++) {
    const shot = SHOTS.find((s) => i / RATE >= s.from && i / RATE < s.to), want = shot && (!every || n % every === 0);
    const url = await p.evaluate(([i, cam, words, want]) => { sparks(i); const v = stand(i, cam, words, want); return v && ghost.snap(v); }, [i, shot?.cam, shot?.words, Boolean(want)]);
    if (shot) n++;
    if (!url) continue;
    const bytes = Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
    if (every) writeFileSync(join(out, `film-${String(n).padStart(3, '0')}.jpg`), bytes);
    else if (!encoder.stdin.write(bytes)) await new Promise((ok) => encoder.stdin.once('drain', ok));
  }
  encoder?.stdin.end();
  await done;
  console.log('film', `${(n / RATE).toFixed(1)} s`);
}
