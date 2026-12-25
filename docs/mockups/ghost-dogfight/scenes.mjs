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
  front: { eye: [30, 20, -66], look: [2, -5, -4], me: [31, 1, -26], to: [31, 1, -100], bearing: 0.7, rot: [0, 0, 0], state: { boost: 0.2 }, nose: 1 },
  behind: { eye: [-24, 22, 68], look: [1, -5, 0], me: [-27, 1, 24], to: [-27, 1, -100], bearing: -2.4, rot: [0, 0, 0], state: { boost: 0.8 } },
  turn: { eye: [8, 36, 88], look: [2, -8, 0], me: [30, -4, 26], to: [10, 6, -60], bearing: -2.4, rot: [0.2, 0.55, 1.05], state: { pitch: 1, roll: 0.9, yaw: 0.5, boost: 0.5 } },
  headon: { eye: [0, 1.5, -86], look: [0, -1, 0], me: [24, 0, -10], to: [24, 0, -100], bearing: 0.7, rot: [0, 0, 0], state: {}, nose: 1 },
  side: { eye: [92, 6, 0], look: [0, 0, 0], me: [0, 14, -10], to: [0, 14, -100], bearing: 1.1, rot: [0, 0, 0], state: { boost: 0.4 } },
  top: { eye: [1, 92, 6], look: [0, 0, 0], me: [26, 0, -10], to: [26, 0, -100], bearing: 1.1, rot: [0, 0, 0], state: { boost: 0.4 } },
};
const looks = (name) => async (p, save) => {
  for (const [view, { bearing, ...v }] of Object.entries(VIEWS)) {
    await empty(p, { sky: 'rose', bearing });
    await p.evaluate(([name, v]) => { const g = ghost; g.put(name, [0, 0, 0], v.rot, v.state); if (v.nose) g.setBank(name, g.BANK.nose, [1, 0, 1.6, 0]); g.you(v.me, v.to, 20); }, [name, v]);
    save(`look-${view}`, await snap(p, { eye: v.eye, look: v.look, fov: 45 }));
  }
};
export const SCENES = { look: looks('ghost') };

/** Side by side at one scale: your ship, a gunboat, the Ghost and the Dreadnought, all side on. */
SCENES.sizes = async (p, save) => {
  await empty(p, { sky: 'rose', bearing: 1.1 });
  await p.evaluate(() => {
    const g = ghost, { sim } = starwake;
    g.put('ghost', [0, 40, 20]); g.you([0, 40, -72], [0, 40, -400], 20);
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
    g.put('ghost', [0, 0, 12]); g.you([0, 0, -52], [0, 0, -400], 20);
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
    g.put('ghost', [6, 12, 60], [-0.12, 0.05, 0.22], { yaw: 0.4, roll: 0.5, pitch: 0.2, boost: 1 });
    g.setBank('ghost', g.BANK.nose, [1, 0, 2.2, 0]);
    g.you([0, 0, 0], [0, 0, -100], 20, 1 / 60, { vel: [0, 0, -60] });
    g.you([0, 0, 0], [0, 0, -100], 1);
    for (const m of [[0, -0.24, -9.5], [0.4, -0.58, -6.9], [-0.4, -0.58, -6.9]]) g.glow(g.onShip('ghost', 'hull', m), 2.6, 0xffa060, 1);
  });
  save('tail', await snap(p, { eye: [-9, 4.5, -23], look: [3, 5, 40], fov: 48, words: 'On your tail, its nose guns lit' }));
};

const RATE = 30;
/** The film's shots: what of the flight (seconds in it), from where, and the words under it. `seat`: over your shoulder as the game flies; `back`: ahead of you, looking back; `end`: standing off as it goes. */
const SHOTS = [
  { from: 0.8, to: 2.9, cam: 'seat', words: 'The new Ghost: small, slim and quick' },
  { from: 2.9, to: 6.3, cam: 'back', words: 'On your tail. Its nose guns light before they fire' },
  { from: 6.3, to: 7.5, cam: 'seat', words: 'You cut the throttle: it overshoots' },
  { from: 7.5, to: 9.1, cam: 'seat', words: 'Your turn to chase' },
  { from: 9.1, to: 10.1, cam: 'seat', words: 'It fades, and leaves four torpedoes' },
  { from: 10.1, to: 12.95, cam: 'seat', words: 'Dark, engines cold. Where is it?' },
  { from: 12.95, to: 14.0, cam: 'seat', words: 'A shot finds it: sparks' },
  { from: 14.0, to: 15.2, cam: 'seat', words: 'Lost again. One faint wisp when it turns' },
  { from: 15.2, to: 17.0, cam: 'seat', words: 'It drops out: twelve shells, one gap' },
  { from: 17.0, to: 18.9, cam: 'seat', words: 'Through the gap, and round after it' },
  { from: 18.9, to: 21.7, cam: 'seat', words: 'Its lines are short and dim now' },
  { from: 21.7, to: 22.7, cam: 'seat', words: 'Second phase: it fades again' },
  { from: 22.7, to: 27.7, cam: 'seat', words: 'Now it leaves mines. Search, and shoot' },
  { from: 27.7, to: 30.2, cam: 'seat', words: 'Out again, shells first' },
  { from: 32.0, to: 36.5, cam: 'seat', words: 'It runs, dropping mines in its wake' },
  { from: 36.5, to: 39.6, cam: 'seat', words: 'It turns on you' },
  { from: 39.6, to: 40.6, cam: 'seat', words: 'Last phase: short darks, one after another' },
  { from: 40.6, to: 43.6, cam: 'seat', words: 'Dark: three seconds' },
  { from: 43.6, to: 46.0, cam: 'seat', words: 'Two rings of shells, each with its gap' },
  { from: 47.4, to: 53.2, cam: 'seat', words: 'Back on its tail' },
  { from: 53.2, to: 54.2, cam: 'seat', words: 'It fades once more' },
  { from: 54.2, to: 56.7, cam: 'seat', words: 'This time you keep hitting it' },
  { from: 56.7, to: 57.4, cam: 'seat', words: 'Forced out of the dark' },
  { from: 57.4, to: 60.4, cam: 'end', words: 'And that is its end' },
];
/** The flight of flight.json, flown by the throwaway build in the real sim: `<out>/ghost-dogfight.mp4`, or every `every`th frame as pictures, those `within` [from, to] seconds of the flight alone. */
export async function film(p, out, every = 0, within = [0, 99]) {
  await empty(p, { sky: 'rose', bearing: 2.0 });
  const flight = JSON.parse(readFileSync(join(import.meta.dirname, 'flight.json')));
  await p.evaluate((flight) => {
    const g = ghost, T = g.THREE, F = flight.frames, mid = F[240].me, K = 'ghost', V = (a) => new T.Vector3(...a), Q = (a) => new T.Quaternion(...a);
    const off = (a) => [a[0] - mid[0], a[1] - mid[1], a[2] - mid[2]], smooth = { spin: new T.Vector3(), boost: 0, brake: 0, q: null, hit: 9 }, bangs = [], blasts = [];
    const ramp = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a))), NOSE = [[0, -0.24, -9.5], [0.4, -0.58, -6.9], [-0.4, -0.58, -6.9]];
    const over = F.length - 1, last = F[over], tumble = new T.Quaternion();
    const at = (i) => { // past the flight's end it flies on by itself, turning over, and you break off
      if (i <= over) return F[i];
      const s = (i - over) / 30, to = (a, v, k) => a.map((x, j) => x + v[j] * k); tumble.setFromAxisAngle(new T.Vector3(0.45, 0.2, 0.87).normalize(), 0.5 * s * s + 0.4 * s);
      return { ...last, w: 0, mode: 'end', mt: s, it: to(last.it, last.iv, s * (1 - 0.12 * s)), iq: Q(last.iq).multiply(tumble).toArray(), me: to(last.me, last.mv, s), tail: 0, burst: 0, lay: 0, ord: [], hull: 0 };
    };
    for (const h of flight.hits) (flight.at ??= {})[Math.round(h.t * 30)] = off(h.p);
    /** Everything as frame `i` has it; the camera as `cam` says. */
    window.stand = (i, cam, words, draw) => {
      const f = at(i), was = at(Math.max(0, i - 1));
      g.unline();
      if (flight.at?.[i]) { g.spark(flight.at[i]); smooth.hit = 0; } else smooth.hit += 1 / 30;
      // How it turns, for what moves on it: its spin in its own frame.
      const d = Q(was.iq).invert().multiply(Q(f.iq)); if (d.w < 0) d.set(-d.x, -d.y, -d.z, -d.w);
      const spin = new T.Vector3(d.x, d.y, d.z).multiplyScalar(2 * 30), k = 0.16;
      smooth.spin.lerp(spin, k); smooth.boost += (ramp(f.ib, 75, 115) - smooth.boost) * k; smooth.brake += (ramp((was.ib - f.ib) * 30, 12, 45) - smooth.brake) * k;
      const c = (x) => Math.max(-1, Math.min(1, x)), far = V(f.it).distanceTo(V(f.me)), end = f.mode === 'end';
      g.put(K, off(f.it), f.iq, { pitch: c(smooth.spin.x / 1.1), yaw: c(-smooth.spin.y / 1.1), roll: c(-smooth.spin.z / 1.1), boost: smooth.boost, brake: smooth.brake });
      const gone = f.mode === 'dark', up = f.mode === 'fade' ? ramp(f.mt, 0, 0.5) : gone ? 1 : f.mode === 'strike' ? 1 - ramp(f.mt, 0.7, 1.2) : 0;
      f.masts.forEach((alive, m) => g.setBank(K, m, [up, alive ? 0 : 1, 0, 0]));
      const lit = f.lay > 0 ? 1 - f.lay / 0.8 : f.burst > 0 || f.mode === 'strike' ? 1 : 0;
      g.setBank(K, g.BANK.nose, [lit ? 1 : 0, 0, 2.4 * lit, 0]);
      smooth.tail = (smooth.tail ?? 0) + ((f.tail ? 1 : 0) - (smooth.tail ?? 0)) * 0.3; g.setBank(K, g.BANK.tail, [smooth.tail, 0, 2, 0]);
      g.setBank(K, g.BANK.torp, [f.mode === 'fade' ? ramp(f.mt, 0, 0.3) : 0, 0, 0, 0]); g.setBank(K, g.BANK.brake, [smooth.brake, 0, 0, 0]);
      // In the dark nothing of it is left but a faint edge when it is very near, or for a moment where a shot lands.
      const show = Math.max(0.25 * ramp(far, 70, 50), 0.18 * (1 - ramp(smooth.hit, 0.03, 0.3)));
      const flicker = end && (f.mt < 0.12 || (f.mt > 0.3 && f.mt < 0.42)) ? 1 : 0;
      g.setVeil(K, f.mode === 'fade' ? [-45 + 90 * ramp(f.mt, 0.15, 1), 1, 0, ramp(f.mt, 0.82, 1)] : gone ? [300, 1, 0.25, 1 - show] : f.mode === 'strike' ? [45 - 90 * ramp(f.mt, 0, 0.8), f.mt < 0.85 ? 1 : 0, 0.1] : flicker ? [6, 1, 0.3] : [-200, 0, 0]);
      if (lit) for (const m of NOSE) g.glow(g.onShip(K, 'hull', m), (f.mode === 'strike' ? 7 : 4) * lit, 0xffa060, f.mode === 'strike' ? 1.6 : 1.1);
      g.layTrail(K, !gone && !end && !(f.mode === 'fade' && f.mt > 0.55), Boolean(f.w));
      const me = V(off(f.me)), q = Q(f.mq); smooth.q ??= q.clone(); smooth.cam ??= cam;
      if (smooth.cam !== cam && cam) { smooth.q.copy(q); smooth.cam = cam; } else smooth.q.slerp(q, 0.22);
      if (end) { // it comes apart: one side hull tears loose, its engines go out, then the rest
        const s = f.mt, all = g.ship(K).pieces, loose = Math.max(0, s - 0.5), rest = Math.max(0, s - 1.8);
        g.ship(K).u.uDead.value = ramp(s, 0.2, 1.4); g.ship(K).u.uTime.value = 0;
        all.right.joint.position.x += 5 * loose ** 1.5; all.right.joint.position.y -= 3 * loose ** 1.5; all.right.joint.rotation.z = -1.1 * loose; all.right.joint.rotation.x = 0.7 * loose;
        for (const [name, way] of [['left', [-9, -4, 2]], ['middle engine', [2, 5, 14]], ['hull', [1, 4, -12]]]) if (rest && all[name]) { const j = all[name].joint; way.forEach((v, n) => { j.position.setComponent(n, j.position.getComponent(n) + v * rest); }); j.rotation.x += 0.9 * rest; j.rotation.y += way[0] * 0.08 * rest; }
        for (const x of Object.values(all)) if (x.flame) x.flame.visible = s < 0.25 || (s < 0.7 && Math.sin(60 * s) > 0.2);
        for (const [when, p, size] of [[0.05, [0, 0, 2], 7], [0.5, [2.4, -0.5, 1], 12], [1, [-1, 0, 5], 9], [1.45, [0, 0, -2], 10], [1.8, [0, 0, 1], 44], [1.9, [-2, -0.5, 3], 22], [2.0, [0, 0, -5], 20]]) if (s >= when && s - 1 / 30 < when) { const at = g.onShip(K, 'hull', p); blasts.push([s, at, size]); g.spark(at); starwake.view.effects.sparks(g.at(at), false, 'strong'); if (size > 11 && size < 15) starwake.view.effects.debris(g.at(at), size * 0.3); }
        for (const [when, at, size] of blasts) { const age = s - when, big = size > 40 ? 1.25 : 0.6; if (age < big) { const k = 1 - age / big; g.glow(at, size * (0.6 + 0.6 * age / big), 0xff9450, 0.85 * k ** 2.5); g.glow(at, size * 0.45 * (0.6 + age), 0xfff0d8, 0.9 * k * k); } }
      }
      const wayTo = (x, y, z) => new T.Vector3(x, y, z).applyQuaternion(smooth.q).add(me);
      g.you(off(f.me), null, 1, 1 / 30, { q: f.mq, vel: f.mv, controls: { boosting: Boolean(f.mb) } });
      // what a shell or a mine leaves where it goes off near you
      for (const o of was.ord) if (!end && !f.ord.some((n) => n[0] === o[0] && Math.hypot(n[1] - o[1], n[2] - o[2], n[3] - o[3]) < 14) && Math.hypot(o[1] - f.me[0], o[2] - f.me[1], o[3] - f.me[2]) < 160) bangs.push([i, off(o.slice(1, 4))]);
      if (!draw) return null;
      for (const [when, p] of bangs) if (i - when < 10 && V(p).distanceTo(me) > 20) g.glow(p, 5 + 0.8 * (i - when), 0xff8a50, 1.6 * (1 - (i - when) / 10));
      for (const [kind, a, z, x, y, zz, vx, vy, vz] of flight.fire) {
        if (i < a || i > z) continue; const s = (i - a) / 30, o = off([x + vx * s, y + vy * s, zz + vz * s]), v = V([vx, vy, vz]).normalize();
        const gap = V(o).distanceTo(me); if (gap > 420 || (kind === 0 && gap < 26)) continue; // your own leave the muzzle too near the eye to be drawn as lines
        if (kind === 2) { g.glow(o, 11, 0xff7a3c, 1.4); g.glow(o, 4.5, 0xfff0d8, 1.8); } else g.line(o, V(o).addScaledVector(v, -8).toArray(), kind ? 0.7 : 0.4, kind ? 0xff6a34 : 0x5fe8d0, kind ? 1.6 : 1);
      }
      const torps = [];
      for (const [kind, x, y, z, vx, vy, vz] of f.ord) {
        const a = off([x, y, z]), v = V([vx, vy, vz]).normalize(), gap = V(a).distanceTo(me);
        if (kind === 'm') { g.mine(a, 0.5 + 0.5 * Math.sin(i / 30 * 7 + x)); continue; }
        if (gap < 22) { g.glow(a, 2.5, 0xff5a40, 0.9); torps.push(a); continue; }
        g.line(a, V(a).addScaledVector(v, -4).toArray(), 1, 0xffd2b0, 1.5); g.line(V(a).addScaledVector(v, -4).toArray(), V(a).addScaledVector(v, -18).toArray(), 0.7, 0xff5040, 0.6); g.glow(a, 5, 0xff5a40, 0.9);
        if (gap < 170 && V([vx, vy, vz]).sub(V(f.mv)).dot(me.clone().sub(V(a))) > 0) torps.push(a);
      }
      const it = V(off(f.it)), up1 = new T.Vector3(0, 1, 0).applyQuaternion(smooth.q).toArray();
      const seat = { aim: new T.Vector3(0, 0, -300).applyQuaternion(q).add(me).toArray(), it: it.toArray(), seen: !gone && !end, hull: f.hull, torps };
      let shot;
      if (cam === 'seat') shot = { eye: wayTo(0, 3.2, 11).toArray(), look: wayTo(0, 0, -40).toArray(), up: up1, fov: 70, seat };
      else if (cam === 'end') { smooth.look ??= it.clone(); smooth.look.lerp(it, 0.3); smooth.eye ??= wayTo(0, 3.2, 11).lerp(it, 0.3); shot = { eye: smooth.eye.addScaledVector(V(last.iv), 0.75 / 30).toArray(), look: smooth.look.toArray(), up: up1, fov: 55 }; }
      else { // looking back past your ship to it, wherever it is
        const line = me.clone().sub(it).normalize(), eye = me.clone().addScaledVector(line, 20).add(new T.Vector3(-6, 5, 0).applyQuaternion(smooth.q));
        shot = { eye: eye.toArray(), look: me.clone().lerp(it, 0.45).toArray(), up: up1, fov: 50 };
      }
      g.bendStars(gone && show < 0.05 ? off(f.it) : null, shot.eye);
      return { ...shot, words };
    };
  }, flight);
  const encoder = every ? null : spawn('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(RATE), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', '29', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', join(out, 'ghost-dogfight.mp4')], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = encoder && new Promise((ok, no) => encoder.on('exit', (code) => (code ? no(new Error(`ffmpeg ${code}`)) : ok())));
  const { writeFileSync } = await import('node:fs');
  let n = 0;
  for (let i = 0; i / RATE < Math.min(within[1], SHOTS.at(-1).to); i++) {
    const s = i / RATE, shot = SHOTS.find((x) => s >= x.from && s < x.to), want = shot && s >= within[0] && (!every || i % every === 0);
    const url = await p.evaluate(([i, cam, words, want]) => { const v = stand(i, cam, words, want); return v && ghost.snap({ ...v, quality: 0.95 }); }, [i, shot?.cam, shot?.words, Boolean(want)]);
    if (shot) n++;
    if (!url) continue;
    const bytes = Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
    if (every) writeFileSync(join(out, `film-${s.toFixed(1).padStart(4, '0')}.jpg`), bytes);
    else if (!encoder.stdin.write(bytes)) await new Promise((ok) => encoder.stdin.once('drain', ok));
  }
  encoder?.stdin.end();
  await done;
  console.log('film', `${(n / RATE).toFixed(1)} s`);
}
