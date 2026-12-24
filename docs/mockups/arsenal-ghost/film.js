// The two films, shot by shot: `{ sky, bearing, seconds, setup(w), frame(w, t, dt) }`, `w` being `window.warships`. A shot's
// frame puts everything where it is `t` seconds in, moves the game on by `dt` and returns the camera ([eye, look, fov]).
const OUT = [0.83, 0.56, 0], PIT = [[2.9, 1.3, -6.1], [2.9, 1.3, -1.15], [2.9, 1.3, 3.8]];
const ramp = (t, a, b) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
/** Runs `f` the once, when `t` first passes `when`. */
const once = (S, key, t, when, f) => { if (t >= when && !S.done?.has(key)) { (S.done ??= new Set()).add(key); f(); } };
/** Your shots from `me` to `to` (stage): `n` of them on their way, each gone as it lands. */
const shots = (w, t, me, to, { from = 0, until = 99, every = 0.16, speed = 330 } = {}) => {
  const a = new w.THREE.Vector3(...me), way = new w.THREE.Vector3(...to).sub(a), far = way.length(); way.divideScalar(far);
  for (let born = from; born <= Math.min(t, until); born += every) {
    const d = 16 + (t - born) * speed; if (d > far) continue;
    const p = a.clone().addScaledVector(way, d); p.x += (Math.round(born / every) % 2 ? 1 : -1) * 1.6;
    w.line(w.at(p.toArray()), w.at(p.clone().addScaledVector(way, 9).toArray()), 0.6, 0x5fe8d0, 0.9);
  }
};
const A = 'arsenal-a', G = 'ghost-b';
const FIRE = (k) => ({ key: k, wind: [0.35, 0.45, 0.8] });

const arsenal = [
  { // the doors open
    sky: 'rose', bearing: 1.0, seconds: 3.3,
    setup: (w) => w.put(A),
    frame(w, t, dt) {
      w.setBank(A, 1, [ramp(t, 0.5, 2.1), 0, 0.6 + 0.6 * ramp(t, 0.5, 2.1), 0]); w.setBank(A, 0, [ramp(t, 1.9, 3.5), 0, 1, 0]);
      const me = mix([112, 44, -100], [104, 38, -66], t / 3.3);
      w.you(me, [14, 6, -8], 1, dt);
      return [mix([140, 72, -136], [128, 60, -96], t / 3.3), [6, 5, -6], 42];
    },
  },
  { // the wave, and you across its path
    sky: 'rose', bearing: 1.0, seconds: 4.3,
    setup: (w) => { w.put(A); for (const b of [0, 1, 2]) w.setBank(A, b, [1, 0, 1, 0]); w.you([330, 34, 60], [0, 0, 0], 10); },
    frame(w, t, dt) {
      const me = [330 - 20 * t, 34 + 6 * t, 60 - 24 * t - 40 * Math.max(0, t - 2.2) ** 1.6];
      for (const [i, b] of [1, 0, 2].entries()) once(w.S, `launch ${b}`, t, 0.15 + i * 0.5, () => { w.launch(A, b, 8, { seed: 2 + 3 * i, spread: 0.9, turnRate: 0.8 }); w.setBank(A, b, [1, 0, 1, 1]); });
      w.you(me, [me[0] - 60, me[1], me[2] - 90 - 60 * Math.max(0, t - 2)], 1, dt);
      return [[me[0] + 44, me[1] + 26, me[2] + 44], mix(me, [40, 10, -4], 0.5), 62];
    },
  },
  { // a full bank, open, and you put your fire into it
    sky: 'rose', bearing: 1.0, seconds: 3.7,
    setup: (w) => { w.put(A); w.setBank(A, 0, [1, 0, 1, 0]); },
    frame(w, t, dt) {
      const me = mix([196, 42, -30], [180, 38, -70], t / 3.7), k = A;
      w.setBank(k, 1, t < 1.25 ? [ramp(t, -0.6, 0.6), 0, 1.1, 0] : [1, 1, 0, 1]);
      once(w.S, 'blow', t, 1.25, () => { w.hurt(k, [[24, 11, -9, 19], [19, 20, -14, 10]]); w.boom(k, PIT[1], 3.4, { plates: 18, out: OUT, seed: 3 }); w.launch(k, 1, 5, { seed: 11, spread: 1.6, turnRate: 0.05, speed: 120 }); });
      once(w.S, 'b2', t, 1.33, () => w.boom(k, [3.5, 1.9, -2.7], 1.5, { plates: 6, out: OUT, seed: 9 }));
      once(w.S, 'b3', t, 1.45, () => w.boom(k, [3.4, 0.4, 0.3], 1.3, { plates: 6, out: OUT, seed: 10 }));
      once(w.S, 'b4', t, 2.1, () => w.boom(k, [3.1, 1.9, -0.2], 0.7, { plates: 3, out: OUT, seed: 12 }));
      if (t > 1.3) { const f = 1 + 1.6 * (1 - ramp(t, 1.3, 2.6)); w.burn([{ ...FIRE(k), k: 2 * Math.sqrt(f), tongues: [[...PIT[1], 34 * f, OUT], [2.8, 1, -2.2, 24 * f, OUT], [2.8, 1, 0.1, 27 * f, OUT]], trails: [[2.9, 1.6, -1, 40 + 90 * (t - 1.3)]] }]); }
      shots(w, t, me, [24, 11, -9], { until: 1.0 });
      w.you(me, [24, 11, -9], 1, dt);
      return [mix([246, 66, -92], [222, 60, -124], t / 3.7), mix([44, 12, -8], [18, 13, -10], ramp(t, 0, 2)), 40];
    },
  },
  { // its magazines go, bow to stern
    sky: 'rose', bearing: 1.0, seconds: 3.6,
    setup(w) { for (const k of ['fore', 'aft']) { w.put(A, [0, 0, 0], [0, 0, 0], k); for (const b of [0, 1, 3, 4]) w.setBank(k, b, [1, 1, 0, 1]); w.setBank(k, 2, [0.9, 0, 1, 1]); w.hurt(k, [[24, 11, -9, 20], [24, 11, -49, 19], [14, 14, 78, 15], [12, 10, -100, 13]]); } },
    frame(w, t, dt) {
      const go = Math.max(0, t - 1.0), me = mix([250, 58, -120], [270, 62, -132], t / 3.6), all = [[...PIT[0], 28, OUT], [...PIT[1], 32, OUT], [1.6, 3, 9.8, 22], [1.3, 2, -12.6, 14]];
      [[0, -5.4], [0.32, -2.6], [0.62, 0.2], [0.9, 2.8]].forEach(([when, z], i) => once(w.S, `run ${i}`, t, when, () => w.boom(z < -1 ? 'fore' : 'aft', [3, 1.4, z], 1.5, { plates: 5, out: OUT, seed: i })));
      once(w.S, 'end', t, 1.0, () => { w.boom('aft', [0, 0.6, -1], 5, { plates: 20, out: [0.4, 1, 0] }); w.boom('fore', [1, 0, -1], 3, { plates: 12, out: OUT, seed: 8 }); });
      once(w.S, 'end2', t, 1.5, () => w.boom('aft', [2, 1, 4], 1.8, { plates: 6, out: OUT, seed: 4 }));
      const fires = [];
      for (const [k, keep, way, turn] of [['fore', [-1e3, -8], [13, 9, -25], [0.13, 0.13, 0.2]], ['aft', [-8, 1e3], [-6, -8, 17], [-0.13, 0.07, -0.17]]]) {
        w.put(A, way.map((v) => v * go), turn.map((v) => v * go), k); const { u, flame } = w.ship(k), dim = ramp(t, 1, 2);
        u.uKeep.value.set(...(t < 1 ? (k === 'fore' ? [-1e3, 1e3] : [900, 901]) : keep), 0, 0); u.uDead.value = 0.45 * dim; u.uWindow.value = 0.9 * (1 - dim); u.uFire.value = 1.1 - 0.9 * dim; flame.visible = t < 1 && k === 'aft';
        const mine = all.filter((q) => (k === 'fore') === q[2] < -1), grow = Math.min(1, go * 2);
        fires.push({ key: k, wind: [0.2, 0.45, 0.8], k: 2.4, tongues: t < 1 ? mine : [[1, 1, -1, 44 * grow], [-1, 0, -1, 36 * grow], [2, -1, -1, 34 * grow], ...mine], trails: t < 1 ? [] : [[0, 1.5, -1, 60 + 120 * go]] });
      }
      w.burn(fires);
      w.you(me, [0, 0, 0], 1, dt);
      return [mix([252, 78, -146], [282, 92, -168], t / 3.6), [6, 2, -6], 46];
    },
  },
];

const PASS = [[-60, -14, 300], [-10, -6, 130], [0, 0, 0], [-20, 4, -150], [-90, 10, -300]];
const ROUND = [[-330, 40, 260], [-260, 30, 40], [-60, 6, -60], [120, -8, 10], [230, -4, 160], [260, 0, 320]];
const ghost = [
  { // in the open; its masts rise; the veil runs aft along it
    sky: 'blue', bearing: 1.0, seconds: 3.8,
    setup(w) { w.put(G); w.fly(G, PASS, 3, { t1: 0.42, me: [150, 26, -170] }); },
    frame(w, t, dt) {
      const me = [150, 26, -170], up = ramp(t, 0.6, 1.5);
      for (const b of [0, 1, 2, 3]) w.setBank(G, b, [up, 0, 0, 0]);
      w.setVeil(G, t < 1.4 ? [-200, 0, 0] : [-130 + 270 * ramp(t, 1.4, 3.5), 1, 0.15 * (1 - ramp(t, 3, 3.8))]);
      w.fly(G, PASS, dt, { t0: 0.42 + 0.05 * t, t1: 0.42 + 0.05 * (t + dt), me, dt });
      return [[212, 60, -210], [-4, 0, -26 - 10 * t], 46];
    },
  },
  { // dark: its three lines, and your fire ahead of them
    sky: 'blue', bearing: 1.0, seconds: 4.2,
    setup(w) { w.put(G); w.setVeil(G, [400, 1, 0]); w.fly(G, ROUND, 3, { t1: 0.3, me: [0, 0, 330], look: () => [-120, 0, 0] }); },
    frame(w, t, dt) {
      const s = 0.3 + 0.118 * t, me = [6 * t, 0, 330 - 16 * t], g = () => w.S.ships[G].position.clone().sub(w.S.origin).applyQuaternion(w.S.turn.clone().invert()).toArray();
      const near = t > 1.7 ? 0.35 * (0.5 + 0.5 * Math.sin(t * 9)) : 0;
      w.setVeil(G, [400, 1, near]);
      w.fly(G, ROUND, dt, { t0: s, t1: s + 0.118 * dt, me, look: g, dt });
      const at = g();
      shots(w, t, me, at, { from: 1.2, until: 3.7, every: 0.2, speed: 420 });
      for (let i = 0; i < 11; i++) once(w.S, `spark ${i}`, t, 1.8 + i * 0.2, () => starwake.view.effects.hullHit(w.onShip(G, [i % 2 ? 1.3 : -0.9, 0.6, -5 + (i * 3.1) % 11])));
      const aim = new w.THREE.Vector3(...at).sub(new w.THREE.Vector3(...me)).normalize(), eye = new w.THREE.Vector3(...me).addScaledVector(aim, -46); eye.y += 17;
      return [eye.toArray(), mix(me, at, 0.6), 62];
    },
  },
  { // it strikes from the new side
    sky: 'teal', bearing: 0.5, seconds: 3.3,
    setup(w) { w.put(G); w.setVeil(G, [400, 1, 0.1]); w.fly(G, [[-220, -10, 230], [-60, -4, 120], [0, 0, 0], [30, 2, -90]], 3, { t1: 0.6, me: [130, 34, -92] }); },
    frame(w, t, dt) {
      const me = mix([130, 34, -92], [118, 52, -132], ramp(t, 1.3, 3)), s = 0.6 + 0.06 * t;
      w.setVeil(G, [140 - 290 * ramp(t, 0.3, 1.7), t < 1.75 ? 1 : 0, 0.15]);
      for (const b of [0, 1, 2, 3]) w.setBank(G, b, [1 - ramp(t, 1.5, 2.4), 0, 0, 0]);
      w.setBank(G, 4, [ramp(t, 0.5, 1.3), 0, 1.4, 0]);
      w.fly(G, [[-220, -10, 230], [-60, -4, 120], [0, 0, 0], [30, 2, -90]], dt, { t0: s, t1: s + 0.06 * dt, me, dt });
      for (let i = 0; i < 4; i++) if (t > 1.5 + i * 0.32) w.volley(G, 0, [132, 28, -84], { ahead: (t - 1.5 - i * 0.32) * 190, seed: 1 + 3 * i, spread: 0.05 });
      return [[132, 74, -222], [66, -6, -6], 52];
    },
  },
  { // and you hit it while it shows
    sky: 'blue', bearing: 1.0, seconds: 3.4,
    setup(w) { w.put(G); w.fly(G, [[-220, -10, 230], [-60, -4, 120], [0, 0, 0], [40, 2, -100]], 3, { t1: 0.62, me: [175, 24, -70] }); },
    frame(w, t, dt) {
      const me = [175, 24, -70], s = 0.62 + 0.05 * t, k = G, hits = [[0.5, [1.8, 0.8, -6.4], 1.2, [12, 9, -52, 14]], [0.95, [6.9, 0.2, 5.4], 2.4, [56, -2, 40, 17]], [1.7, [1.4, 1.6, 7.8], 1.3, [10, 12, 62, 12]]];
      hits.forEach(([when, p, size], i) => once(w.S, `hit ${i}`, t, when, () => w.boom(k, p, size, { plates: 9, out: [1, 0.7, 0], seed: 3 + i })));
      w.hurt(k, hits.filter(([when]) => t > when).map((q) => q[3]));
      w.setBank(k, 4, [1 - ramp(t, 2, 2.6), 0, 1.2, 0]); w.setBank(k, 2, [t > 0.95 ? 0 : ramp(t, 0, 0.8), t > 0.95 ? 1 : 0, 0, 0]);
      for (const b of [0, 1, 3]) w.setBank(k, b, [ramp(t, 0, 0.8), 0, 0, 0]);
      const flick = t > 2.1 && Math.sin(t * 31) * Math.sin(t * 13) > 0.1; // it tries to go dark, and cannot hold it
      w.setVeil(k, flick ? [-60 + 170 * ramp(t, 2.1, 2.9), 1, 0.3] : [-200, 0, 0], [[56, -1, 40, 34]]);
      w.fly(k, [[-220, -10, 230], [-60, -4, 120], [0, 0, 0], [40, 2, -100]], dt, { t0: s, t1: s + 0.05 * dt, me, dt });
      shots(w, t, me, w.S.ships[k].position.clone().sub(w.S.origin).applyQuaternion(w.S.turn.clone().invert()).add(new w.THREE.Vector3(30, 4, 10)).toArray(), { until: 2.6, every: 0.13 });
      const g = Math.min(1, Math.max(0, t - 0.95) * 2), b = [];
      if (t > 0.5) b.push([1.5, 1, -6.5, 26, [0.9, 0.6, 0]]);
      if (g) b.push([6.8, -0.2, 5, 46 * g, [0.8, 0.7, 0]], [6.7, 0, 6.4, 34 * g, [0.6, 1, 0]]);
      if (t > 1.7) b.push([1.2, 1.6, 7.8, 24, [0.4, 1, 0]]);
      w.burn([{ key: k, wind: [0.1, 0.35, 1], k: 2.4, tongues: b, trails: g ? [[6.7, 0.2, 5.4, 40 + 110 * (t - 0.95)]] : [] }]);
      return [[238, 54, -112], [6, 0, -4], 46];
    },
  },
];
export const FILMS = { arsenal, ghost };
