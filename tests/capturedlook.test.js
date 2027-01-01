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
import { drawCaptured, hullsHeld } from '../src/gen/shipkit/captured.js';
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
