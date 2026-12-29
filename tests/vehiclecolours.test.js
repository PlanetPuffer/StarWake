// What a ground vehicle is painted (the ground war's design, section 7e): a hull that says little, a weapon in its kind's own paint whoever's it is, and
// its side's colour in two bands across the hull; and its shadow on the ground. (Its hulk: wararound.test.js.)
import test from 'node:test';
import assert from 'node:assert/strict';
import { Color } from 'three';
import { createRng } from '../src/core/rng.js';
import { vehiclePaint, VEHICLE_PAINTS } from '../src/gen/palettes.js';
import { planVehicle } from '../src/gen/shipplan.js';
import { SLOTS, createKit } from '../src/gen/shipkit/kit.js';
import { ATTACKERS, MOUNT, onField } from '../src/gen/shipkit/vehicles.js';
import { buildShipMesh } from '../src/render/ships.js';
import { FEET } from '../src/render/wararound.js';

const SIDES = ['compact', 'hegemony'], KINDS = ['flaktank', 'tank', 'rack', 'siegegun', 'shield', 'greatrockets', 'arcgun'];
const FORMS = SIDES.flatMap((side) => KINDS.flatMap((kind) => [...new Set([kind, onField(side, kind)])].map((form) => ({ side, kind, form, id: `${side} ${form}` }))));
const rgb = (hex) => [hex >> 16, (hex >> 8) & 255, hex & 255], apart = (a, b) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i]));
const hue = (hex) => { const [r, g, b] = rgb(hex), hi = Math.max(r, g, b), d = hi - Math.min(r, g, b); return d < 60 ? null : 60 * (hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4); }; // (null: no colour to speak of)
const hullOf = (mesh) => { let hull = null; mesh.traverse((m) => { if (m.userData.paintOf) hull ??= m; }); return hull; };
const drawn = (id) => { const k = createKit(); ATTACKERS[id].draw(k); return k.finish().attributes; };

test('each kind has a weapon in paint of its own, the same in both navies, and none of it could be taken for a side\'s colour', () => {
  const tips = new Set();
  for (const kind of KINDS) {
    const [c, h] = SIDES.map((side) => vehiclePaint(side, kind));
    assert.ok(apart(c.band.color, h.band.color) > 200, 'two sides, two bands');
    assert.ok(apart(c.hull.body, h.hull.body) > 40, `${kind}: the Compact's hull is the paler`);
    if (kind === 'tank') { for (const p of [c, h]) assert.deepEqual([p.weapon.body, p.weapon.accent], [p.hull.body, p.band.color]); continue; } // the plain one: all its navy's
    for (const part of ['patch', 'accent', 'vein', 'shine']) assert.equal(c.weapon[part], h.weapon[part], `${kind} ${part}`);
    if (kind === 'flaktank') assert.deepEqual([c.weapon.body, h.weapon.body], [c.band.color, h.band.color]); // hardly any hull to show it
    else assert.equal(c.weapon.body, h.weapon.body);
    tips.add(`${c.weapon.body} ${c.weapon.accent}`);
    for (const part of ['patch', 'accent', 'vein', ...(kind === 'flaktank' ? [] : ['body'])]) {
      const at = c.weapon[part] === undefined ? null : hue(c.weapon[part]);
      assert.ok(at === null || !((at > 195 && at < 240) || (at > 10 && at < 45)), `${kind} ${part}: ${at}`);
    }
  }
  assert.equal(tips.size, KINDS.length - 1);
  for (const side of SIDES) for (const kind of ['stalker', 'crawler', 'bunker']) assert.equal(vehiclePaint(side, kind), null);
});

test('what stands on a hull is drawn in its own paint, at a base and in a battle, and the hull in none of it', () => {
  for (const { id } of FORMS) {
    const { slot } = drawn(id), used = new Set(slot.array);
    for (const own of ['body', 'accent']) assert.ok(used.has(SLOTS.indexOf(MOUNT[own])), `${id}: nothing of its mount in ${own}`);
    assert.ok(used.has(SLOTS.indexOf('body')) && used.has(SLOTS.indexOf('patch')), `${id}: no hull`);
  }
  for (const id of ['compact crawler', 'hegemony crawler', 'compact stalker', 'hegemony stalker']) for (const slot of Object.values(MOUNT)) assert.ok(!new Set(drawn(id).slot.array).has(SLOTS.indexOf(slot)), `${id}: ${slot}`);
});

// The forms on a small hull: at a base the siege gun stands on the tank's, in a battle on one as long as the heavy.
const SMALL = new Set(['tank', 'flaktank', 'rack', 'siegegun', 'field-flaktank', 'field-rack']);
/** What is seen of `id` from the `[across, up, depth, which end]` of its drawing: the shares of it that are `of(slot, z)` 1 and 2. */
function seen(id, [u, v, d, near], of) {
  const { position, slot } = drawn(id), pixels = new Map(), S = 0.2;
  for (let i = 0; i < slot.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((j) => [position.getX(i + j), position.getY(i + j), position.getZ(i + j)]), det = (b[u] - a[u]) * (c[v] - a[v]) - (c[u] - a[u]) * (b[v] - a[v]);
    if (Math.abs(det) < 1e-9) continue;
    for (let x = Math.ceil(Math.min(a[u], b[u], c[u]) / S); x <= Math.max(a[u], b[u], c[u]) / S; x++) for (let y = Math.ceil(Math.min(a[v], b[v], c[v]) / S); y <= Math.max(a[v], b[v], c[v]) / S; y++) {
      const l = ((x * S - a[u]) * (c[v] - a[v]) - (c[u] - a[u]) * (y * S - a[v])) / det, m = ((b[u] - a[u]) * (y * S - a[v]) - (x * S - a[u]) * (b[v] - a[v])) / det;
      if (l < 0 || m < 0 || l + m > 1) continue;
      const at = (n) => a[n] + l * (b[n] - a[n]) + m * (c[n] - a[n]), depth = near * at(d), key = `${x},${y}`;
      if (!(pixels.get(key)?.[0] >= depth)) pixels.set(key, [depth, of(slot.getX(i), at(2))]);
    }
  }
  return [1, 2].map((k) => [...pixels.values()].filter((p) => p[1] === k).length / pixels.size);
}
const FRONT = [0, 1, 2, -1], STERN = [0, 1, 2, 1], SIDE = [2, 1, 0, 1], ABOVE = [0, 2, 1, 1];

test("a small hull is plainly its navy's grey or white: from the front, a side and above its side's colour in bands is a quarter of what is seen of it at the most", () => {
  for (const { side, kind, form, id } of FORMS.filter((f) => SMALL.has(f.form))) {
    const { weapon, band } = vehiclePaint(side, kind), theirs = new Set(Object.entries(MOUNT).filter(([own]) => weapon[own] === band.color).map(([, s]) => SLOTS.indexOf(s)));
    const [stern, wide, bow, thin] = ATTACKERS[id].bands, of = (n, z) => (theirs.has(n) ? 2 : n <= SLOTS.indexOf('patch') && (Math.abs(z - stern) < wide || Math.abs(z - bow) < thin) ? 1 : 0);
    for (const [name, view] of Object.entries({ FRONT, STERN, SIDE, ABOVE })) {
      const [banded, mounted] = seen(id, view, of), shown = `${side} ${form} from ${name}: ${banded.toFixed(2)} in bands, ${mounted.toFixed(2)} on its mount`;
      assert.ok(banded < 0.25, shown);
      if (name !== 'STERN') assert.ok(banded + mounted < 0.35, shown); // (a flak tank's mount is in the colour too, and from behind it is the most of it)
      if (name === 'ABOVE') assert.ok(banded > 0.05, shown);
    }
  }
});

test("it is painted as its kind is, and its side's colour lies across it twice, over the stern and over the bow", () => {
  let moving = 0;
  for (const { side, kind, form, id } of FORMS) {
    const mesh = buildShipMesh(planVehicle(createRng(1), side, form), { ...VEHICLE_PAINTS[side] }, { ground: true }), found = [];
    mesh.traverse((m) => { if (m.material?.userData?.u?.uBand) found.push(m.material.userData.u); });
    assert.ok(found.length >= 1, id);
    const [{ uBand, uMark, uWhole }] = found, [stern, wide, bow, thin] = uBand.value.toArray();
    assert.ok(stern > 0 && bow < 0 && wide > thin && thin > 0 && uWhole.value === 1, `${id}: ${uBand.value.toArray()}`);
    assert.ok(side === 'compact' ? uMark.value.b > 2 * uMark.value.r : uMark.value.r > 2 * uMark.value.b, `${id}: whose it is`);
    // What it is told to paint them: its own hull, its own weapon, and the light they give off.
    const [{ uPaint, uShare }] = found, { hull: own, weapon, band: { color, lit, give } } = vehiclePaint(side, kind, SMALL.has(form)), at = (name) => SLOTS.indexOf(name), is = (name, hex) => assert.equal(uPaint.value[at(name)].getHex(), hex, `${id} ${name}`);
    assert.ok(uMark.value.equals(new Color(color).multiplyScalar(lit)), `${id}: its band's light`); // narrow or broad, as its hull is
    is('body', own.body); is('patch', own.patch); is('accent', own.accent);
    for (const part of ['body', 'patch', 'accent']) is(MOUNT[part], weapon[part]);
    if (weapon.vein) is(MOUNT.vein, weapon.vein);
    if (weapon.shine) assert.equal(uShare.value[at(MOUNT.accent)], weapon.shine);
    for (const name of ['body', 'patch', MOUNT.body, MOUNT.patch]) assert.equal(uShare.value[at(name)], give, `${id}: the light of its own on ${name}`);
    // Pieces of its fans and tracks keep the band as it breaks up (wreckage.js).
    const { geometry, userData: { paintOf } } = hullOf(mesh), out = new Color(), { part, position: q, slot: slots } = geometry.attributes;
    let kept = 0;
    for (let t = 0; t < slots.count / 3; t++) {
      const z = (q.getZ(3 * t) + q.getZ(3 * t + 1) + q.getZ(3 * t + 2)) / 3;
      if (part.getX(3 * t) < 0 || slots.getX(3 * t) > at('patch') || Math.abs(z - stern) >= wide || !paintOf(t, out)) continue;
      assert.ok(out.equals(uMark.value), `${id}: a moving piece without its band`);
      kept++;
    }
    moving += kept;
    const { position: p, slot } = drawn(id), over = [0, 0];
    let all = 0;
    for (let v = 0; v < slot.count; v += 3) {
      if (slot.getX(v) > SLOTS.indexOf('patch')) continue;
      const [a, b, c] = [0, 1, 2].map((i) => [p.getX(v + i), p.getZ(v + i)]), area = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2, [lo, hi] = [Math.min(a[1], b[1], c[1]), Math.max(a[1], b[1], c[1])]; // as it is seen from above
      all += area;
      [[stern, wide], [bow, thin]].forEach(([at, half], i) => { const in_ = Math.min(hi, at + half) - Math.max(lo, at - half); if (in_ > 0) over[i] += area * Math.min(1, in_ / Math.max(1e-6, hi - lo)); });
    }
    assert.ok(over[0] / all > (SMALL.has(form) ? 0.03 : 0.1) && over[1] / all > (SMALL.has(form) ? 0.015 : 0.03), `${id}: ${over.map((x) => (x / all).toFixed(3))}`);
    mesh.userData.dispose?.();
  }
  assert.ok(moving > 50, `${moving} pieces of fans and tracks in a band`);
});

test('the shadow under a vehicle is as large as its hull', () => {
  for (const side of SIDES) for (const kind of KINDS) {
    const { position: p, part } = drawn(`${side} ${onField(side, kind)}`), [wide, long, back] = FEET[side][kind] ?? FEET[side].heavy;
    let [x, low, high] = [0, 0, 0];
    for (let v = 0; v < p.count; v++) if (part.getX(v) < 0 && p.getY(v) < 4) { x = Math.max(x, p.getX(v)); low = Math.min(low, p.getZ(v)); high = Math.max(high, p.getZ(v)); }
    assert.ok(Math.abs(x - wide) < 1.3 && Math.abs(low - (back - long)) < 2.6 && Math.abs(high - (back + long)) < 2.2, `${side} ${kind}: ${[x, low, high].map((q) => q.toFixed(1))} for ${[wide, back - long, back + long].map((q) => q.toFixed(1))}`);
  }
});
