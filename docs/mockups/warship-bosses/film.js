// The two short films: each a list of shots, a shot a length and what stands where `t` seconds into it. Runs in the page
// (stage.js); scenes.mjs draws it frame by frame.
const DT = 1 / 30;
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), ease = (t) => t * t * (3 - 2 * t), clamp = (t) => Math.min(1, Math.max(0, t));
/** Where a way through `keys` (`[time, x, y, z]`) is at `t`, smooth through each. */
function along(keys, t) {
  let i = 0;
  while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
  const p = [keys[Math.max(0, i - 1)], keys[i], keys[i + 1], keys[Math.min(keys.length - 1, i + 2)]], u = clamp((t - p[1][0]) / (p[2][0] - p[1][0]));
  return [1, 2, 3].map((c) => 0.5 * (2 * p[1][c] + (p[2][c] - p[0][c]) * u + (2 * p[0][c] - 5 * p[1][c] + 4 * p[2][c] - p[3][c]) * u * u + (3 * p[1][c] - p[0][c] - 3 * p[2][c] + p[3][c]) * u ** 3));
}
const once = {}; // what a shot has set up or let off already
const at = (key, due, fn) => { if (due && !once[key]) { once[key] = true; fn(); } };
/** Your guns: a pair of bolts every tenth of a second from `me` to `mark`. */
function fire(w, me, mark, t) { for (let k = 0; k < 4; k++) { const u = ((t * 2.2 + k / 4) % 1); for (const x of [-2.4, 2.4]) w.bolt([me[0] + x, me[1] - 0.6, me[2]], mark, u, { long: 9, wide: 0.42, color: 0x30c8c0, core: 0x58f0e0 }); } }
/** Their guns: bolts from `gun` at `me`, one every `every` seconds. */
function shots(w, gun, me, t, every = 0.45, o = {}) { const u = (t % every) / every; for (let k = 0; k < 2; k++) w.bolt(gun, [me[0] + 7 * Math.sin(k * 9 + Math.floor(t / every) * 5), me[1] + 5, me[2]], Math.min(1.05, (u + k) / 2), { long: 14, wide: 0.8, ...o }); }

const TORN = [[-20, 20, -92, 14], [26, 18, -92, 12], [46, 18, -20, 13], [-44, 18, 88, 12], [-10, 2, -150, 16], [30, -10, -30, 13]];
const FILMS = {
  carrier: [
    { long: 5.6, draw(w, t) { // up the deck as a strike rolls
      at('c1', true, () => { w.clear(); w.S.cast = null; w.put('carrier'); w.dial('carrier', { uLamp: 0.8 }); for (let i = 0; i < 4; i++) w.cast('strafer', [i % 2 ? 19 : -19, 28, 60 - i * 40]); });
      const me = along([[0, -8, 74, 250], [1.6, -10, 48, 150], [3.4, -4, 42, 10], [5.6, 6, 46, -190]], t), look = along([[0, 0, 26, 0], [2, 4, 30, -40], [4, 18, 26, -150], [5.6, 24, 40, -400]], t);
      for (let i = 0; i < 4; i++) { const s = Math.max(0, t - 0.7 - i * 0.55), z = 60 - i * 40 - 26 * s * s; w.move(i, i === 1 && t > 3.1 ? null : [(i % 2 ? 19 : -19) * (z < -210 ? 1 + (-210 - z) / 140 : 1), 28 + (z < -205 ? (-205 - z) * 0.2 : 0), z], [0, 0, z < -210 ? (i % 2 ? -0.6 : 0.6) : 0]); }
      w.dial('carrier', { uLamp: 0.6 + 0.9 * (0.5 + 0.5 * Math.sin(t * 9)) });
      if (t > 1) shots(w, [50, 27, -20], me, t); if (t < 3.8) shots(w, [-48, 27, -20], me, t + 0.2);
      if (t > 1.8 && t < 3.1) fire(w, me, [19, 28, 20 - 26 * (t - 1.25) ** 2], t); else if (t > 3.1 && t < 4.3) fire(w, me, [48, 27, -95], t);
      at('c1b', t > 3.1, () => { w.boom([19, 30, -70], 0.8); });
      at('c1c', t > 4.3, () => { w.boom([48, 28, -95], 1); w.hide('carrier', 'gun4'); w.hurt('carrier', [[48, 20, -95, 12]]); });
      return { me, look, fov: 66 };
    } },
    { long: 4.4, draw(w, t) { // the fore deck goes; the bays open
      at('c2', true, () => { w.clear(); w.S.cast = null; w.put('carrier'); w.hide('carrier', 'gun0', 'gun1', 'gun4'); w.hurt('carrier', [[46, 18, -20, 13], [48, 20, -95, 12]]); for (let i = 0; i < 4; i++) w.cast('strafer', [0, -9000, 0]); });
      const me = along([[0, 270, 92, -190], [4.4, 285, 30, 20]], t), look = along([[0, 0, 10, -60], [1.4, 0, 10, -80], [3, 10, 0, 10], [4.4, 20, 0, 0]], t);
      at('c2a', t > 0.5, () => w.boom([20, 22, -110], 1.6)); at('c2b', t > 0.75, () => w.boom([-14, 24, -150], 1.3)); at('c2c', t > 1.0, () => {
        w.boom([10, 24, -96], 1.8); const keep = w.S.cast; w.put('carrier', [0, 0, 0], [0, 0, 0], { fore: false }); w.S.cast = keep; w.hurt('carrier', TORN); w.hide('carrier', 'gun0', 'gun1', 'gun2', 'gun3', 'gun4', 'gun5', 'gun6', 'gun7');
      });
      if (t > 1) w.burn([{ key: 'carrier', wind: [0.15, 0.35, 1], k: 2.2, tongues: [[-18, 22, -94, 24], [22, 20, -92, 20], [46, 22, -20, 18]], trails: [[0, 22, -92, 260 * clamp((t - 1) / 2) + 20], [46, 24, -18, 200]] }], t);
      at('c2d', t > 2, () => { w.hide('carrier', 'bay0', 'bay2'); w.show('carrier', 'bayopen0', 'bayopen2'); });
      for (let i = 0; i < 4; i++) { const s = t - 2.2 - Math.floor(i / 2) * 0.5; if (s > 0) w.move(i, [44 + 50 * s + 14 * s * s, -8 + 6 * s * s * (i % 2 ? 1 : 0.4), [52, 72, -72, -52][i] - 10 * s * s], [-Math.PI / 2 + 0.16 * s, 0, 0.5 * s]); }
      return { me, look, fov: 62 };
    } },
    { long: 4, draw(w, t) { // the bridge
      at('c3', true, () => { w.clear(); w.S.cast = null; w.put('carrier', [0, 0, 0], [0, 0, 0], { fore: false, bridge: 'bare' }); w.hurt('carrier', [...TORN, [44, -4, 62, 17], [44, -4, -62, 17]]); w.hide('carrier', 'gun0', 'gun1', 'gun2', 'gun3', 'gun4', 'gun5', 'gun6', 'gun7', 'bay0', 'bay1', 'bay2', 'bay3'); w.show('carrier', 'baydead0', 'baydead1', 'baydead2', 'baydead3'); });
      w.dial('carrier', { uWindow: 1.5 + 0.3 * Math.sin(t * 8) });
      const me = along([[0, 190, 140, -170], [2, 130, 104, -80], [4, 86, 74, 10]], t), look = along([[0, 30, 40, 20], [2, 40, 52, 58], [4, 42, 54, 58]], t);
      w.burn([{ key: 'carrier', wind: [0.15, 0.35, 1], k: 2.2, tongues: [[-18, 22, -94, 24], [46, 22, -20, 20], [50, 4, 62, 24], [50, 4, -62, 22]], trails: [[0, 22, -92, 300], [48, 6, 60, 320], [48, 6, -60, 260]] }], t);
      if (t > 0.8 && t < 3.7) fire(w, me, [40, 54, 50], t);
      for (const [k, s] of [[1.2, 0.35], [1.9, 0.4], [2.6, 0.45], [3.2, 0.5], [3.7, 0.7]]) at(`c3${k}`, t > k, () => w.boom([34 + 8 * Math.sin(k * 7), 54, 48], s));
      return { me, look, fov: 62 };
    } },
    { long: 5, draw(w, t) { // it breaks
      at('c4', true, () => {
        w.clear(); w.S.cast = null;
        [[-1e3, -34], [-34, 82], [82, 1e3]].forEach(([z0, z1], i) => { const key = `c${i}`; w.put('carrier', [0, 0, 0], [0, 0, 0], { fore: false, bridge: 'bare' }, key); for (const [n, m] of Object.entries(w.S.ships[key].userData.parts)) m.visible = m.visible && m.position.z > z0 + 14 && m.position.z < z1 - 14 && !/^(bay[0-9]|gun)/.test(n); w.hurt(key, [...TORN, [44, -4, 62, 20], [44, -4, -62, 20]]); });
      });
      const g = 1.7 * ease(clamp((t - 0.8) / 5.2)), fires = [];
      [[-1e3, -34, [26, -14, -66], [0.26, 0.24, 0.4]], [-34, 82, [-8, 8, 4], [-0.12, 0.07, -0.28]], [82, 1e3, [4, -20, 112], [0.26, -0.2, 0.36]]].forEach(([z0, z1, pos, rot], i) => {
        const key = `c${i}`, s = w.S.ships[key], open = clamp((t - 0.7) * 4);
        s.position.copy(w.at(pos.map((v) => v * g))); s.quaternion.copy(w.S.turn).multiply(new w.THREE.Quaternion().setFromEuler(new w.THREE.Euler(rot[0] * g, rot[1] * g, rot[2] * g, 'YXZ')));
        w.dial(key, { uKeep: open ? [z0, z1] : [-1e3, 1e3], uWindow: 0.9 * (1 - open), uLamp: 0.8 * (1 - open), uDead: 0.4 * open }); w.flame(key, i === 2 ? 0.4 * (1 - clamp(t / 3)) : 0);
        const cut = [z0, z1].filter((z) => Math.abs(z) < 900);
        if (open) fires.push({ key, wind: [0.2, 0.5, 0.7], k: 2.6, tongues: cut.flatMap((z) => [[12, 8, z, 26], [-16, -4, z, 22], [2, 16, z, 30]]), trails: cut.map((z) => [0, 14, z, 40 + 60 * t]) });
      });
      w.burn(fires, t);
      for (const [k, p, s] of [[0.2, [62, 10, 40], 1.0], [0.4, [62, 4, -60], 1.2], [0.6, [64, 10, -34], 2.4], [0.72, [64, 8, 82], 2.2], [1.5, [62, 24, -20], 1.4], [2.4, [60, 6, 70], 1.2]]) at(`c4${k}`, t > k, () => w.boom(p, s));
      return { me: along([[0, 270, 80, -120], [5, 372, 84, 24]], t), look: along([[0, 0, 14, -10], [5, 0, 0, 24]], t), fov: 60 };
    } },
  ],
  dreadnought: [
    { long: 6, draw(w, t) { // the broadside: the lamps, then gun by gun; under it
      at('d1', true, () => { w.clear(); w.S.cast = null; w.put('dreadnought'); });
      const me = along([[0, 330, 40, -140], [1.8, 316, 36, -70], [2.7, 300, 0, -30], [3.7, 268, -40, 20], [6, 236, 6, 60]], t), look = along([[0, 0, 16, -10], [2, 0, 12, 0], [4, 10, 8, 10], [6, 10, 0, 30]], t), mark = [316, 34, -28];
      [-92, -38, 16, 70, 122].forEach((z, i) => {
        const lit = clamp((t - 0.5 - i * 0.12) * 6) * (t < 1.7 + i * 0.3 ? 1 : 0), s = t - 1.7 - i * 0.3; // its lamp, then its shells
        if (lit) for (const d of [-6, 0, 6]) w.line([80, 28, z + d], [83, 28, z + d], 3, 0xffb060, 0.9 * lit);
        if (s > 0 && s < 0.12) for (const d of [-6, 0, 6]) w.line([82, 28, z + d], [96, 28, z + d], 5, 0xffc080, 0.8);
        if (s > 0 && s < 0.9) for (const d of [-6, 0, 6]) w.bolt([84, 28, z + d], [mark[0] + 60, mark[1] + 3, mark[2] + i * 17 + d], s / 0.62, { long: 22, wide: 1.2 });
      });
      if (t > 3.8) fire(w, me, [50, -12, 46], t);
      for (const [k, z] of [[4.5, 40], [5.0, 60], [5.4, 46]]) at(`d1${k}`, t > k, () => w.boom([50, -12, z], 0.5));
      at('d1z', t > 5.4, () => { w.hide('dreadnought', 'slab12'); w.boom([54, -12, 46], 1.1); });
      if (t > 5.4) { const s = t - 5.4; w.piece('dreadnought', 'slab12', [42 + 46 * s, -14 - 22 * s, 46 + 8 * s], [0.9 * s, 0.3 * s, 1.6 * s]); }
      return { me, look, fov: 62 };
    } },
    { long: 4.4, draw(w, t) { // over the top, at the racks
      at('d2', true, () => { w.clear(); w.S.cast = null; w.put('dreadnought'); w.hide('dreadnought', 'slab10', 'slab11', 'slab12', 'slab13', 'slab-10', 'slab-11', 'slab-12', 'slab-13', 'gun11', 'gun12'); w.hurt('dreadnought', [[44, 20, -38, 14], [44, 20, 16, 13], [32, -10, 40, 10]]); });
      w.S.ships.dreadnought.quaternion.copy(w.S.turn).multiply(new w.THREE.Quaternion().setFromEuler(new w.THREE.Euler(0, 0, 0.34 * ease(clamp(t / 3.4)), 'YXZ')));
      const me = along([[0, 190, 60, -210], [1.6, 90, 104, -150], [3, 20, 92, -96], [4.4, -30, 78, -10]], t), look = along([[0, 10, 20, -30], [1.6, 0, 36, -20], [3, -6, 34, 10], [4.4, -10, 40, 90]], t);
      w.burn([{ key: 'dreadnought', wind: [0.15, 0.4, 1], k: 2.2, tongues: [[44, 24, -38, 24], [44, 24, 16, 24], [36, -10, 40, 14]], trails: [[44, 26, -36, 300], [44, 26, 18, 260]] }], t);
      [-46, -16, 14].forEach((z, i) => { const s = t - 0.5 - i * 0.2; if (s > 0 && s < 2.2) { const h = 40 + 95 * s, x = 34 * s * s; w.line([x * 0.3, 40, z], [x, h, z - 12 * s], 2.2, 0x9a9088, 0.05); w.line([x - 3, h - 10, z - 12 * s], [x, h, z - 12 * s], 2, 0xffd8a0, 0.9); } });
      if (t > 1.6 && t < 3.6) fire(w, me, [-6, 38, -16], t);
      for (const [k, z] of [[2.2, -46], [2.9, -16], [3.6, 14]]) at(`d2${k}`, t > k, () => w.boom([-8, 40, z], 0.8));
      return { me, look, fov: 64 };
    } },
    { long: 4.8, draw(w, t) { // the cheeks fall; the beam
      at('d3', true, () => { w.clear(); w.S.cast = null; w.put('dreadnought', [0, 0, 0], [0, -0.1, 0], { bare: true }); w.hide('dreadnought', 'slab10', 'slab11', 'slab12', 'slab13', 'slab-10', 'slab-11', 'slab-12', 'slab-13', 'gun11', 'gun12', 'gun-10', 'gun-13'); w.hurt('dreadnought', [[44, 20, -38, 14], [44, 20, 16, 13], [-44, 20, -92, 14]]); w.boom([10, 0, -190], 1.4); w.boom([24, 8, -150], 1); });
      const me = along([[0, 120, 60, -420], [2, 110, 64, -372], [3.4, 60, 96, -330], [4.8, 20, 84, -270]], t), look = along([[0, 10, 4, -150], [3.4, 12, 6, -160], [4.8, 16, 0, -150]], t);
      const g = 0.2 + t * 0.9;
      w.piece('dreadnought', 'cheek1', [20 + 60 * g, -4 - 22 * g, -174 - 14 * g], [0.3 * g, -0.1 - 0.3 * g, 0.4 * g]); w.piece('dreadnought', 'cheek-1', [-20 - 60 * g, -4 + 12 * g, -170 - 22 * g], [-0.2 * g, -0.1 + 0.3 * g, -0.4 * g]);
      const charge = clamp((t - 0.6) / 1.6), on = t > 2.3 && t < 4.5;
      w.dial('dreadnought', { uLamp: 0.4 + 2 * charge + (on ? 0.6 : 0) });
      const sweep = -0.35 + 0.32 * (t - 2.3), end = [22 + 1300 * Math.sin(sweep + 0.4), 30, -220 - 1300 * Math.cos(sweep + 0.4)];
      if (charge > 0 && !on && t < 2.3) w.line([22, -3, -221], [22 + 1300 * Math.sin(0.05), 30, -1520], 1, 0xffb050, 0.4 * charge);
      if (on) w.beam([22, -3, -221], end, 9, 0xffb050, 0xfff0d0);
      w.burn([{ key: 'dreadnought', wind: [0.15, 0.4, 1], k: 2.2, tongues: [[44, 24, -38, 24], [44, 24, 16, 24], [-44, 24, -92, 22]], trails: [[44, 26, -36, 300], [-44, 26, -90, 260]] }], t);
      if (t > 3.3) fire(w, me, [18, -2, -160], t);
      return { me, look, fov: 64 };
    } },
    { long: 4.8, draw(w, t) { // it breaks
      at('d4', true, () => {
        w.clear(); w.S.cast = null;
        [[-1e3, -50], [-50, 60], [60, 1e3]].forEach(([z0, z1], i) => { const key = `d${i}`; w.put('dreadnought', [0, 0, 0], [0, 0, 0], { bare: true }, key); for (const [n, m] of Object.entries(w.S.ships[key].userData.parts)) m.visible = m.visible && m.position.z > z0 + 16 && m.position.z < z1 - 16 && !/^(slab|cheek|gun1[12])/.test(n); w.hurt(key, [[44, 20, -38, 18], [44, 20, 16, 17], [-44, 20, -92, 14], [30, -10, 60, 16]]); });
      });
      const g = 1.7 * ease(clamp((t - 0.8) / 5.2)), fires = [];
      [[-1e3, -50, [28, -14, -70], [0.3, 0.2, 0.5]], [-50, 60, [-6, 6, 0], [-0.1, 0.06, -0.26]], [60, 1e3, [2, 20, 116], [-0.28, -0.2, 0.32]]].forEach(([z0, z1, pos, rot], i) => {
        const key = `d${i}`, s = w.S.ships[key], open = clamp((t - 0.7) * 4);
        s.position.copy(w.at(pos.map((v) => v * g))); s.quaternion.copy(w.S.turn).multiply(new w.THREE.Quaternion().setFromEuler(new w.THREE.Euler(rot[0] * g, rot[1] * g, rot[2] * g, 'YXZ')));
        w.dial(key, { uKeep: open ? [z0, z1] : [-1e3, 1e3], uWindow: 0.9 * (1 - open), uLamp: 1.6 * (1 - open), uDead: 0.4 * open }); w.flame(key, i === 2 ? 0.4 * (1 - clamp(t / 3)) : 0);
        const cut = [z0, z1].filter((z) => Math.abs(z) < 900);
        if (open) fires.push({ key, wind: [0.2, 0.5, 0.7], k: 2.6, tongues: cut.flatMap((z) => [[12, 8, z, 26], [-16, -8, z, 22], [2, 20, z, 32]]), trails: cut.map((z) => [0, 16, z, 40 + 60 * t]) });
      });
      w.burn(fires, t);
      for (const [k, p, s] of [[0.15, [26, 0, -160], 1.1], [0.4, [58, 10, -90], 1.2], [0.6, [64, 6, -50], 2.4], [0.72, [64, 4, 60], 2.2], [1.5, [62, 24, 0], 1.4], [2.4, [60, 0, 90], 1.2]]) at(`d4${k}`, t > k, () => w.boom(p, s));
      return { me: along([[0, 260, 84, -160], [4.8, 380, 84, 10]], t), look: along([[0, 0, 10, -20], [4.8, 0, 0, 14]], t), fov: 60 };
    } },
  ],
};
export const filmLength = (name) => FILMS[name].reduce((n, s) => n + s.long, 0);
/** Frame `f` of film `name` at 30 a second: a jpeg. */
export function filmFrame(w, name, f) {
  let t = f * DT, i = 0;
  if (f === 0) for (const k of Object.keys(once)) delete once[k];
  while (t >= FILMS[name][i].long && i < FILMS[name].length - 1) t -= FILMS[name][i++].long;
  w.drop();
  const view = FILMS[name][i].draw(w, t);
  w.you(view.me, view.look, 2, 1 / 60);
  return w.seat(view);
}
