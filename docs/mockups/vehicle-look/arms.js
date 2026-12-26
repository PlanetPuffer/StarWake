// What the three vehicles fight with, in each navy's make: a gun low in the hull, a long lobbing barrel, a rack of flak
// barrels. Every direction (twin.js, lift.js, splay.js) carries these, each its own way. `act` 0 is packed as in the
// dropship, 1 is out on the ground; `kick` the recoil; `charge` the siege barrel lit before it lobs. Units are the game's.

/** `draw(1)` on moving part `id` and `draw(-1)` on its mirror image: for pieces the kit does not mirror by itself. */
export const pair = (k, id, draw) => { draw(1); k.ride(id, true, () => draw(-1)); };

/** A telescoping prop from the pin `from` to what it lifts, `eye` as drawn, `to(s)` in state s: both in one plane across x. */
function prop(k, from, eye, to, both = false) {
  const way = (p) => [Math.hypot(p[1] - from[1], p[2] - from[2]), Math.atan2(p[1] - from[1], -(p[2] - from[2]))], [long, rest] = way(eye), on = (t) => from.map((v, i) => v + (eye[i] - v) * t), dir = on(1).map((v, i) => (v - from[i]) / long);
  k.move(from, (s) => ({ turn: [way(to(s))[1] - rest, 0, 0] }), () => {
    k.rod(from, on(0.85), 0.2, { paint: 'dark', both, seg: 8 });
    k.move(from, (s) => { const d = way(to(s))[0] - long; return { slide: dir.map((v) => v * d) }; }, () => k.rod(on(0.1), eye, 0.12, { paint: 'metal', both, seg: 6 }));
  });
}

/** The tank's gun along the middle line: its housing's face at `z`, its muzzle `long` ahead of it. */
export function hullGun(k, side, y, z, long = 4) {
  const slide = (draw) => k.move([0, y, z], (s) => ({ slide: [0, 0, 0.7 * s.kick] }), draw);
  if (side === 'compact') { // one slim barrel, deeper than it is wide, out of a smooth cowl
    k.hull([[z - 0.9, 0.42, 0.42, 0.42, 0, y], [z + 0.1, 0.72, 0.66, 0.62, 0, y], [z + 1.6, 0.8, 0.74, 0.7, 0, y]], { section: 'fold', smooth: true, steps: 2, ends: ['dark', 'dark'] });
    slide(() => {
      k.hull([[z - long, 0.3, 0.34, 0.34, 0, y], [z - long + 1.3, 0.36, 0.42, 0.4, 0, y], [z - 0.6, 0.42, 0.44, 0.42, 0, y]], { section: 'facet', paint: 'metal', ends: ['soot', 'dark'] });
      k.hull([[z - long - 0.02, 0.4, 0.44, 0.44, 0, y], [z - long + 0.9, 0.45, 0.5, 0.48, 0, y]], { section: 'facet', paint: 'accent', ends: ['soot', 'dark'] });
    });
  } else { // two square bores in one heavy block, short
    k.box([2.0, 1.25, 2.2], [0, y, z + 0.5], { both: false, nose: [0.8, 0.8], cut: 0.24 });
    slide(() => {
      k.box([0.52, 0.62, long - 0.7], [0.36, y, z - long / 2 + 0.35], { paint: 'metal', cut: 0.1 });
      k.box([1.5, 0.92, 0.85], [0, y, z - long + 0.7], { both: false, paint: 'accent', cut: 0.16 });
      k.box([0.34, 0.42, 0.1], [0.36, y, z - long + 0.26], { paint: 'soot', cut: 0 });
    });
  }
}

/** The siege gun's barrel, hinged at `[0, y, z]` near its tail and lying forward `long` from there; raised by `up` radians when it is out, and run out by `more`. */
export function lobber(k, side, y, z, long = 9, up = 0.52, foot = y - 1, more = 2.4) {
  k.move([0, y, z], (s) => ({ turn: [up * s.act, 0, 0] }), () => {
    const m = z - long;
    if (side === 'compact') { // two long blades with a lit gap between them, no tube
      k.hull([[z - 2.4, 0.62, 0.55, 0.5, 0, y + 0.15], [z - 0.6, 0.85, 0.72, 0.6, 0, y + 0.1], [z + 1.3, 0.5, 0.5, 0.4, 0, y + 0.1]], { section: 'fold', smooth: true, steps: 2, ends: ['dark', 'dark'] });
      k.move([0, y, z - 1], (s) => ({ slide: [0, 0, 1.1 * s.kick - more * s.act] }), () => {
        k.hull([[m, 0.1, 0.2, 0.42, 0.36, y + 0.2], [m + 2.2, 0.14, 0.4, 0.42, 0.34, y + 0.2], [z + 0.6, 0.17, 0.5, 0.44, 0.36, y + 0.15]], { section: 'block', both: true, cuts: [m + 1.1], paint: (t) => (t < m + 1.1 ? 'accent' : 'body') });
        k.box([0.52, 0.16, long - 3.4], [0, y + 0.05, (m + z - 1.4) / 2 + 0.2], { both: false, paint: 'lamp', cut: 0 });
        for (const t of [0.3, 0.62]) k.box([0.62, 0.5, 0.42], [0, y - 0.02, m + long * t], { both: false, paint: 'dark', cut: 0.08 });
      });
    } else { // a heavy eight-sided barrel under a square cradle, a weight behind the hinge
      k.box([1.7, 1.3, 3.2], [0, y, z - 0.6], { both: false, nose: [0.8, 0.85], cut: 0.22 });
      k.box([2.0, 1.1, 0.9], [0, y + 0.05, z + 1.25], { both: false, paint: 'dark', cut: 0.2 });
      k.box([0.3, 0.32, long * 0.42], [0.62, y - 0.3, z - 2.2 - long * 0.13], { paint: 'dark', cut: 0.06 });
      k.move([0, y, z - 1], (s) => ({ slide: [0, 0, 1.1 * s.kick - more * s.act] }), () => {
        k.hull([[m + 0.9, 0.42, 0.42, 0.42, 0, y + 0.12], [z - 4.6, 0.5, 0.5, 0.5, 0, y + 0.12], [z - 4.5, 0.62, 0.62, 0.62, 0, y + 0.12], [z - 0.9, 0.62, 0.62, 0.62, 0, y + 0.12]], { section: 'block', paint: 'metal', ends: ['dark', 'dark'] });
        k.box([1.5, 1.05, 1.2], [0, y + 0.12, m + 0.6], { both: false, paint: 'accent', cut: 0.2 });
        k.box([0.6, 0.6, 0.08], [0, y + 0.12, m], { both: false, paint: 'soot', cut: 0 });
      });
    }
  }, { far: true });
  // What lifts it, from low ahead of the hinge.
  const from = [0, foot, z - 3.4], at = [0, y - 0.45, z - 2.1], to = (s) => { const a = up * s.act, [dy, dz] = [at[1] - y, at[2] - z]; return [0, y + dy * Math.cos(a) - dz * Math.sin(a), z + dy * Math.sin(a) + dz * Math.cos(a)]; };
  prop(k, from, at, to);
}

const LEAN = 0.3; // how far the rack's bed, and the tray packed on it, slope up ahead
/** The flak rack on a flat turning plate whose top is at `y`: a tray of barrels hinged at the plate's back edge, lying on a sloped bed and tipped up from it like a lid. Packed, it lies along the hull; out, it swings across it. */
export function rack(k, side, y, z, wide = 7.2, up = 0.35) {
  k.move([0, y, z], (s) => ({ turn: [0, s.turrets[0].yaw + (Math.PI / 2) * (1 - s.act), 0] }), () => {
    const c = side === 'compact', hy = y + 0.5, hz = z + 1.4, w = wide / 2;
    if (c) k.hull([[z - 1.6, 0.8, 0.95, 0.4, 0, y], [z, 1.35, 0.75, 0.4, 0, y], [z + 1.6, 1.0, 0.4, 0.4, 0, y]], { section: 'belt', paint: 'dark' });
    else k.hull([[z - 1.7, 1.45, 1.0, 0.4, 0, y], [z + 1.6, 1.45, 0.4, 0.4, 0, y]], { section: 'block', paint: 'dark' });
    k.move([0, hy, hz], (s) => ({ turn: [up * s.act, 0, 0] }), () => k.turned(([px, py, pz]) => [px, hy + py * Math.cos(LEAN) - pz * Math.sin(LEAN), hz + py * Math.sin(LEAN) + pz * Math.cos(LEAN)], () => {
      k.rod([-1.1, 0, 0], [1.1, 0, 0], 0.26, { seg: 6 }); // its hinge
      if (c) { // six barrels side by side, spreading a little, let into one smooth shell as wide as the vehicle
        k.sheet([[-w, -1.5], [-w * 0.6, -2.35], [0, -2.6], [w * 0.6, -2.35], [w, -1.5], [w * 0.8, -0.35], [w * 0.4, 0.3], [-w * 0.4, 0.3], [-w * 0.8, -0.35]], 0.55, 1.0, { cut: 0.38 });
        k.sheet([[-w * 0.5, -1.75], [0, -2.0], [w * 0.5, -1.75], [w * 0.36, -0.3], [-w * 0.36, -0.3]], 1.12, 0.36, { cut: 0.15, paint: 'accent' });
        for (let i = 0; i < 6; i++) {
          const f = (i - 2.5) / 2.5, turn = -0.14 * f, x = f * w * 0.72, front = -2.5 + 0.75 * f * f;
          k.box([0.5, 0.52, 2.4], [x + 0.08 * f, 0.55, front - 0.55], { both: false, paint: 'metal', rot: [0, turn, 0], cut: 0.12, nose: [0.86, 0.86] });
          k.box([0.32, 0.32, 0.1], [x + 0.24 * f, 0.55, front - 1.74], { both: false, paint: 'soot', rot: [0, turn, 0], cut: 0 });
        }
      } else { // two rows of square barrels in one block, a box of shells at each end
        k.box([wide - 1.5, 1.5, 2.6], [0, 0.65, -1.3], { both: false, cut: 0.22 });
        k.box([0.85, 1.8, 2.0], [w - 0.43, 0.62, -1.2], { paint: 'dark', cut: 0.2 });
        k.box([0.91, 0.4, 2.06], [w - 0.43, 1.15, -1.2], { paint: 'accent', cut: 0.1 });
        for (const row of [0.3, 1.0]) for (const i of [0, 1]) k.box([0.5, 0.44, 2.6], [(i + 0.5) * (wide - 2) / 4, row, -3.2], { paint: 'metal', cut: 0.08 });
        k.box([wide - 1.8, 1.3, 0.35], [0, 0.65, -3.3], { both: false, paint: 'dark', cut: 0.1 });
      }
    }), { far: true });
    // The two rams that tip it.
    const lean = (a, [x, py, pz]) => [x, hy + py * Math.cos(a) - pz * Math.sin(a), hz + py * Math.sin(a) + pz * Math.cos(a)], foot = [1.0, y + 0.45, z - 0.2], eye = [1.0, 0.1, -2.2];
    prop(k, foot, lean(LEAN, eye), (s) => lean(LEAN + up * s.act, eye), true);
  }, { far: true });
}
