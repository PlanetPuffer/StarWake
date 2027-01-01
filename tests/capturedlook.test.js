// How a captured ship reads (render/raiderlook.js, gen/shipkit/captured.js): nothing of it adrift, its struts not the
// sky's black, and its paints as light as the Bloom's own flyers'. The last is reckoned from the paints and the share of
// each the game gives off; the pictures themselves are scripts/modelcheck.mjs's.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { checkModel } from '../scripts/studio/check.js';
import { MODELS } from '../scripts/studio/kitmodels.js';
import { CAPTURED_PALETTE } from '../src/gen/fusion.js';
import { createKit, SLOTS } from '../src/gen/shipkit/kit.js';
import { drawRaider } from '../src/gen/shipkit/raiders.js';
import { drawCaptured, hullsHeld, lostOf } from '../src/gen/shipkit/captured.js';
import { buildSlices, middleOf, pending, wantRaiders } from '../src/render/kitbuild.js';
import { raiderLook } from '../src/render/raiderlook.js';

const captured = MODELS.filter((m) => m.name.startsWith('captured '));
const ADRIFT = 0.1; // how far off a lump may stand before it is seen to
const MENDED = /^captured (warden|buzzsaw hegemony|courier rogue)/;

test('no lump of a mended one stands further off than its builder’s own ship has one', () => {
  const seen = new Map(); // (a builder's own ship stands beside several)
  const most = (m) => {
    if (!seen.has(m.name)) seen.set(m.name, Math.max(0, ...checkModel(m, { cuts: false }).findings.filter((f) => f.kind === 'loose').map((f) => f.by)));
    return seen.get(m.name);
  };
  const looked = captured.filter((m) => MENDED.test(m.name));
  assert.ok(looked.length >= 5, `${looked.length} looked at`);
  for (const m of looked) {
    const own = MODELS.find((o) => o.name === m.name.slice('captured '.length, m.name.lastIndexOf(' ')));
    assert.ok(own, `${m.name}: no ship of its builder’s to set it beside`);
    const by = most(m), allowed = Math.max(ADRIFT, most(own) + 0.01);
    assert.ok(by <= allowed, `${m.name}: ${by.toFixed(2)} off, ${allowed.toFixed(2)} at most`);
  }
});

test('its struts are not the black of the sky', () => {
  for (const slot of ['dark', 'metal']) {
    const { r, g, b } = new THREE.Color(CAPTURED_PALETTE[slot]), y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    assert.ok(116 * Math.cbrt(y) - 16 >= 20, `${slot}: L* ${(116 * Math.cbrt(y) - 16).toFixed(1)}`);
  }
});

/** How light (CIE L*) each paint of `look` reads with `sky` of the star's light on it: what the shaders add of it (uShare, uFill) counted with that. */
function lightness(look, sky) {
  const u = { uFill: { value: 0 }, uShare: { value: SLOTS.map(() => 0) } };
  look.dress({ hull: { material: { userData: { u } } }, moves: { hide() {} } });
  return (...slots) => slots.reduce((sum, slot) => {
    const { r, g, b } = look.paints[slot], y = (0.2126 * r + 0.7152 * g + 0.0722 * b) * (sky + u.uFill.value + u.uShare.value[SLOTS.indexOf(slot)]);
    return sum + 116 * Math.cbrt(y) - 16;
  }, 0) / slots.length;
}

// The captured lightness as a share of the Bloom flyer's. Its old hull's bone lies open, about as light as the Bloom's
// shell; the shell grown on it and its plum struts lie among lumps and in the hull's shadow, so they are painted lighter
// than the Bloom's to read the same in the picture.
const BANDS = { bone: [0.92, 1.15], shell: [1.25, 1.75], plum: [1.5, 5] };

test('its bone, shell and plum are as light beside the Bloom’s striker and gunner as the picture needs', () => {
  const ours = raiderLook({ captured: 'nose', parts: [] }, { ...CAPTURED_PALETTE }, 'courier');
  for (const role of ['striker', 'gunner']) for (const sky of [0.25, 1]) { // a dim star and a bright one
    const mine = lightness(ours, sky), theirs = lightness(raiderLook({ parts: [] }, {}, role), sky), shell = theirs('body', 'patch');
    const got = { bone: mine('primer', 'iron') / shell, shell: mine('body', 'patch') / shell, plum: mine('dark') / theirs('dark') };
    for (const [name, [low, high]] of Object.entries(BANDS)) assert.ok(got[name] >= low && got[name] <= high, `${role}, sky ${sky}: ${name} ${got[name].toFixed(2)}, ${low} to ${high}`);
  }
});

/** What `draw` fills, drawn `fine` or for far off: its three least and three greatest, in radii `r`. */
function outline(draw, fine, r) {
  const k = createKit({ fine });
  draw(k);
  const g = k.finish({ shade: false });
  g.computeBoundingBox();
  const { min, max } = g.boundingBox;
  return [...min.toArray(), ...max.toArray()].map((x) => x / r);
}

// A builder's own ship may differ near and far: where the longer of the two is that ship's own furthest point, or the
// two differ by no more than its do, it is not the Bloom's doing.
test('far off each captured ship reaches as far as it does near, on every side', () => {
  const NEAR = 0.02, short = [];
  for (const m of captured) {
    const { role, side, alt } = m.show, r = middleOf(role), plain = (k) => drawRaider(k, { role, side, alt });
    const [near, far] = [true, false].map((fine) => outline(m.draw, fine, r)), [ownNear, ownFar] = [true, false].map((fine) => outline(plain, fine, r));
    near.forEach((n, i) => {
      const f = far[i], nearer = Math.abs(n) > Math.abs(f), own = nearer ? ownNear[i] : ownFar[i];
      if (Math.abs(n - f) > Math.max(NEAR, Math.abs(ownNear[i] - ownFar[i]) + NEAR) && Math.abs((nearer ? n : f) - own) > 0.002) short.push(`${m.name} ${'xyzXYZ'[i]}: ${n.toFixed(3)} near, ${f.toFixed(3)} far`);
    });
  }
  assert.deepEqual(short, []);
});

test('the hulls surveyed to lay the Bloom on are freed once the ships wanted are built', () => {
  wantRaiders([{ role: 'dart', side: 'bloom', host: 'compact' }]);
  let most = 0;
  while (pending() > 0) { buildSlices(0); most = Math.max(most, hullsHeld()); }
  assert.ok(most > 0, 'none was surveyed');
  assert.equal(hullsHeld(), 0);
});

test('a grown wing’s dark core stays within its shell, seen from above', () => {
  for (const fine of [true, false]) {
    const k = createKit({ fine });
    drawCaptured(k, { role: 'sniper', side: 'compact', alt: false, captured: 'wing' }, 'wing', middleOf('sniper'));
    const g = k.finish(), p = g.attributes.position.array, slot = g.attributes.slot.array, part = g.attributes.part.array;
    const faces = Array.from({ length: slot.length / 3 }, (_, i) => ({ dark: SLOTS[slot[3 * i]] === 'dark', still: part[3 * i] < 0, at: [0, 1, 2].map((v) => [p[9 * i + 3 * v], p[9 * i + 3 * v + 2]]) }));
    const side = ([ax, az], [bx, bz], [x, z]) => (bx - ax) * (z - az) - (bz - az) * (x - ax);
    const covered = (q) => faces.some(({ dark, at: [a, b, c] }) => { if (dark) return false; const s = [side(a, b, q), side(b, c, q), side(c, a, q)]; return s.every((v) => v >= 0) || s.every((v) => v <= 0); });
    const far = Math.max(...faces.flatMap((f) => f.at.map(([x]) => x)));
    let bare = 0, looked = 0;
    for (const { dark, still, at: [a, b, c] } of faces) {
      if (!dark || !still) continue;
      for (let i = 0; i <= 8; i++) for (let j = 0; i + j <= 8; j++) {
        const q = [0, 1].map((n) => a[n] + (b[n] - a[n]) * i / 8 + (c[n] - a[n]) * j / 8);
        if (q[0] < 0.4 * far) continue; // (out on the wing: nearer in it is the old hull's)
        looked++;
        if (!covered(q)) bare++;
      }
    }
    assert.ok(looked > 20, `${looked} points of the core looked at`);
    assert.ok(bare <= 0.02 * looked, `${fine ? 'near' : 'far'}: ${bare} of ${looked} points of the core stand out past the wing`);
  }
});

// Where a grown part is looked at from: its sides, above, below, and four quarters. Not from straight ahead,
// where a nose's lit bore is what there is to see; nor a back from behind, where its drive's throat is.
const SIGHTS = Object.entries({ right: [1, 0, 0], left: [-1, 0, 0], above: [0, 1, 0], below: [0, -1, 0], 'ahead and above': [0.5, 0.5, -0.7], 'ahead and below': [0.5, -0.5, -0.7], 'behind and above': [0.5, 0.6, 0.6], 'behind and below': [0.5, -0.6, 0.6] });
const DOTS = 110; // a ship's longest side in the picture
const faceOf = (p, o) => Array.from(p.subarray(o, o + 9), (x) => x.toFixed(4)).join();
/** The share of light in what is seen of `g` where `there(x, y, z)`, less the faces `old` has (they only hide), from `from`, and how many dots that is. */
function lit(g, there, old, from) {
  const p = g.attributes.position.array, slot = g.attributes.slot.array, unit = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const w = unit(from), u = unit(cross(Math.abs(w[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0], w)), v = cross(w, u), r = Math.max(...Array.from(p, Math.abs)), wide = 2 * DOTS, dots = (x) => (x / r / 1.75 + 1) * DOTS;
  const near = new Float32Array(wide * wide).fill(-Infinity), face = new Int32Array(wide * wide).fill(-1);
  const q = new Float32Array(p.length);
  for (let i = 0; i < p.length; i += 3) [u, v, w].forEach((e, c) => { const x = p[i] * e[0] + p[i + 1] * e[1] + p[i + 2] * e[2]; q[i + c] = c < 2 ? dots(x) : x; });
  const sweep = (o, each) => {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = q.subarray(o, o + 9), area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    if (area < 1e-6) return; // (its back: not drawn)
    for (let y = Math.ceil(Math.min(ay, by, cy)); y <= Math.max(ay, by, cy); y++) for (let x = Math.ceil(Math.min(ax, bx, cx)); x <= Math.max(ax, bx, cx); x++) {
      const b = ((x - ax) * (cy - ay) - (y - ay) * (cx - ax)) / area, c = ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / area;
      if (b >= 0 && c >= 0 && b + c <= 1) each(y * wide + x, az + b * (bz - az) + c * (cz - az), b, c);
    }
  };
  for (let o = 0; o < p.length; o += 9) sweep(o, (i, d) => { if (d > near[i]) { near[i] = d; face[i] = o; } });
  let all = 0, light = 0;
  for (let o = 0; o < p.length; o += 9) if (!old.has(faceOf(p, o))) sweep(o, (i, d, b, c) => {
    if (face[i] !== o || !there(...[0, 1, 2].map((n) => p[o + n] * (1 - b - c) + p[o + 3 + n] * b + p[o + 6 + n] * c))) return;
    all++;
    if (SLOTS[slot[o / 3]] === 'vein') light++;
  });
  return { all, share: light / all };
}

test('a part grown again is shell, its light in the seams only: every role, side and loss, near and far', () => {
  const MOST = 0.08, LEAST = 120, over = [];
  let looked = 0;
  for (const m of captured) {
    const { captured: lost, ...spec } = m.show;
    if (lost === 'none') continue;
    const there = lostOf(spec, lost);
    for (const fine of [true, false]) {
      const [g, whole] = [lost, 'none'].map((part) => { const k = createKit({ fine }); drawCaptured(k, spec, part, middleOf(spec.role)); return k.finish({ shade: false }); });
      const p = whole.attributes.position.array, old = new Set(Array.from({ length: p.length / 9 }, (_, i) => faceOf(p, 9 * i)));
      for (const [name, from] of SIGHTS) {
        if (lost === 'back' && name.startsWith('behind')) continue;
        const { all, share } = lit(g, there, old, from);
        if (all < LEAST) continue; // (the rest of the ship hides it)
        looked++;
        if (share > MOST) over.push(`${m.name}, ${fine ? 'near' : 'far'}, from ${name}: ${(100 * share).toFixed(0)} in 100`);
      }
    }
  }
  assert.ok(looked > 300, `${looked} looked at`);
  assert.ok(!over.length, `${over.length} of ${looked}:\n${over.join('\n')}`);
});

// (A wing: a nose has its lit bore and a back its drive, which would hide a seam gone dark.)
test('the light along the seams of a grown wing is there far off as well as near', () => {
  const dark = [];
  let looked = 0;
  for (const m of captured) {
    const { captured: lost, ...spec } = m.show;
    if (lost !== 'wing') continue;
    const there = lostOf(spec, lost), [near, far] = [true, false].map((fine) => {
      const [g, whole] = [lost, 'none'].map((part) => { const k = createKit({ fine }); drawCaptured(k, spec, part, middleOf(spec.role)); return k.finish({ shade: false }); });
      const p = whole.attributes.position.array, old = new Set(Array.from({ length: p.length / 9 }, (_, i) => faceOf(p, 9 * i)));
      const seen = ['above', 'below', 'right'].map((name) => lit(g, there, old, Object.fromEntries(SIGHTS)[name]));
      return seen.reduce((n, { all, share }) => n + all * (share || 0), 0) / seen.reduce((n, { all }) => n + all, 0);
    });
    looked++;
    if (far < 0.6 * near) dark.push(`${m.name}: ${(100 * near).toFixed(1)} in 100 near, ${(100 * far).toFixed(1)} far`);
  }
  assert.ok(looked >= 3, `${looked} wings`);
  assert.ok(!dark.length, `${dark.length} of ${looked}:\n${dark.join('\n')}`);
});
