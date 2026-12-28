// The Devilfish (src/gen/warships/devilfish.js) in the Bloom's colours: three looks for the owner to pick from, its shape, parts and
// joints untouched. A is paint alone; B and C lay a living skin over the game's ship material (`SKIN`), tried here and not in the game.
//
//   npm run round -- docs/mockups/devilfish-paint/devilfish-paint.js <out folder>
import * as THREE from 'three';
import { SLOTS, createKit } from '../../../src/gen/shipkit/kit.js';
import { DEVILFISH } from '../../../src/gen/warships/devilfish.js';
import { wingAt } from '../../../src/gen/warships/devilfishrig.js';

const slot = (name) => SLOTS.indexOf(name);
const clamp1 = (v) => Math.max(-1, Math.min(1, v));

// ---------- its feathers and tail fins as membranes ----------

/** `keys` of a hull ([z, half width, up, down, x, y]) at `z`. */
function rowAt(keys, z) {
  let i = 0;
  while (i < keys.length - 2 && z > keys[i + 1][0]) i++;
  const [a, b] = [keys[i], keys[i + 1]], t = Math.max(0, Math.min(1, (z - a[0]) / (b[0] - a[0])));
  return a.map((v, n) => v + (b[n] - v) * t);
}
/** What `draw` puts in a kit of its own, handed to `k` in `paint`, `where` saying how far along and across the membrane each point lies. */
function membrane(k, draw, paint, where) {
  const own = createKit({ fine: false });
  draw(own);
  const g = own.finish(), p = g.attributes.position.array, uv = new Float32Array((p.length / 3) * 2);
  for (let i = 0; i < p.length / 3; i++) uv.set(where(p[3 * i], p[3 * i + 1], p[3 * i + 2]), 2 * i);
  k.other(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p, 3)).setAttribute('uv', new THREE.BufferAttribute(uv, 2)), paint);
}
/** Kit `k` drawing the same shapes, its feathers in 'skin' and 'fibre' by turns and its fins in 'keen', each with its own length and width to be shaded by. */
const grown = (k) => ({
  ...k,
  get fine() { return k.fine; },
  hull(keys, o = {}) {
    const thin = o.both === false && (o.paint === 'mark' || o.paint === 'accent') && keys.length <= 5;
    if (!thin) return k.hull(keys, o);
    const blade = o.steps === 3, a = keys[0][0], b = keys.at(-1)[0];
    membrane(k, (own) => own.hull(keys, o), blade ? 'keen' : o.paint === 'mark' ? 'fibre' : 'skin', (x, y, z) => { const r = rowAt(keys, z); return [(z - a) / (b - a), clamp1((x - r[4]) / Math.max(0.03, r[1]))]; });
    return undefined;
  },
  fin(outline, thick, at, lean, o = {}) {
    if (o.paint !== 'accent') return k.fin(outline, thick, at, lean, o);
    const high = Math.max(...outline.map(([y]) => y)), long = outline.map(([, z]) => z), a = Math.min(...long), b = Math.max(...long);
    membrane(k, (own) => own.fin(outline, thick, at, lean, o), 'keen', (x, y, z) => [Math.max(0, Math.min(1, Math.hypot(x - at[0], y - at[1]) / high)), clamp1((2 * (z - at[2] - a)) / (b - a) - 1)]);
    return undefined;
  },
});
/** Kit `k` with the rear half of each wing's armour, above and below, and the cheeks in plum: paint alone, no shape of its own. */
const plummed = (k) => ({ ...k, get fine() { return k.fine; }, other(g, paint) {
  const p = g.attributes.position, mean = (i) => { let sum = 0; for (let n = 0; n < p.count; n++) sum += p.array[3 * n + i]; return sum / p.count; };
  const x = Math.abs(mean(0)), z = mean(2), rear = x > 3.9 && z > wingAt(Math.min(20, x))[2] + 3.2 - 0.08 * x;
  k.other(g, paint === 'body' && rear ? 'patch' : paint);
} });
const drawPlum = function* (k, rig) { yield* DEVILFISH.draw(plummed(k), rig); };
const drawGrown = function* (k, rig) { yield* DEVILFISH.draw(grown(k), rig); };

// ---------- a living skin, over the ship material (render/warship.js) ----------

const SKIN_HEAD = 'varying float vKind, vTop; varying vec2 vOn;\nuniform vec3 uVeinTone, uFar, uRoot, uTip, uLip, uBack, uSpot, uSheen; uniform vec4 uAlive; uniform float uBeat;\n'; // uAlive: its veins, its membranes' light, its markings, its membranes' own veins (dark -1 to lit 1)
/** Before its paint is laid: markings, veins and membranes. `skinLight` is what they give off. */
const SKIN = `
      vec3 skinLight = vec3(0.0), q = vAt * 0.1;
      if (vKind > ${slot('skin') - 0.5} && vKind < ${slot('keen') + 0.5}) { // a membrane: light at its root dying to its tip, a rib down its middle and veins off it
        float u = vOn.x, w = abs(vOn.y), odd = step(${slot('fibre') - 0.5}, vKind) * step(vKind, ${slot('fibre') + 0.5});
        float thick = 1.0 - 0.75 * w * w, rib = exp(-w * w * 160.0) * (1.0 - 0.7 * u);
        float branch = abs(fract(u * 7.0 - w * 1.5 + 0.25 * noise3(q * 2.0)) - 0.5), veins = max(rib, (1.0 - smoothstep(0.03, 0.12, branch)) * (1.0 - 0.6 * w) * 0.85);
        float cloud = noise3(q * vec3(1.6, 1.6, 0.9));
        vec3 tone = mix(uRoot, uTip, smoothstep(0.05, 0.95, u + 0.25 * (cloud - 0.5)));
        float lip = smoothstep(0.72, 0.98, max(w, smoothstep(0.8, 1.0, u)));
        paint = tone * (0.3 + 0.35 * cloud);
        paint = mix(paint, uLip, 0.7 * lip);
        skinLight = tone * uAlive.y * (0.16 + 0.95 * pow(1.0 - u, 1.3)) * thick * (1.0 - 0.35 * odd) * (0.7 + 0.6 * cloud);
        skinLight *= 1.0 + min(uAlive.w, 0.0) * 0.8 * veins;
        skinLight += max(uAlive.w, 0.0) * uVeinTone * veins * (1.0 - 0.6 * u) + uLip * lip * 0.16;
      } else if (vGlow < 0.5 && vGlow > -0.5 && reach > 0.0) {
        float ax = abs(q.x), out_ = length(vec2(ax - 2.0, q.z + 0.5)), hide = vKind < 2.5 || vKind > 8.5 ? 1.0 : 0.0;
        bool wing = ax > 3.7 && q.z > -7.5;
        float ang = atan(q.z + 0.5, ax - 2.0);
        // Lines run out from each wing's root, and along the rest, each splitting in two further out: a line's middle is where 'one' is 0.5.
        bool tail = q.z > 9.6, horn = q.z < -7.5;
        float along = wing ? out_ : horn ? -q.z - 7.5 : tail ? q.z - 9.6 : abs(q.z), far_ = smoothstep(3.0, 19.0, wing ? out_ : along * 1.4 + 2.0), under = step(vTop, 0.0);
        float bend_ = noise3(vec3(ang * 1.6, along * 0.24, under * 9.0 + (wing ? 0.0 : 20.0))), kink = noise3(q * vec3(0.9, 0.0, 0.9) + 5.0);
        float turn_ = (wing ? ang * 2.3 : horn ? ax * 0.9 - 0.12 * along + 0.1 : ax * 0.8) + 0.9 * (bend_ - 0.5) + 0.16 * (kink - 0.5);
        float fork = smoothstep(3.0, 8.0, along), forks = smoothstep(8.0, 14.0, along), wide = 0.036 * (1.3 - far_);
        float one = abs(fract(turn_) - 0.5), two = abs(fract(turn_ * 2.0 + 0.5 + 0.5 * fork + 0.2 * (kink - 0.5)) - 0.5), three = abs(fract(turn_ * 4.0 + 0.5 + 0.5 * forks + 0.5 * (kink - 0.5)) - 0.5);
        float vein = max(smoothstep(0.5 - 1.1 * wide, 0.5 - 0.35 * wide, one), max(0.7 * fork * smoothstep(0.5 - 1.5 * wide, 0.5 - 0.5 * wide, two), 0.4 * forks * smoothstep(0.5 - 2.6 * wide, 0.5 - 1.0 * wide, three)));
        float round_ = max(smoothstep(0.34, 0.5, one), 0.6 * fork * smoothstep(0.3, 0.5, two));
        if (uAlive.z > 0.0) { // a hide dark at its roots, run out along its veins over bone
          float reach_ = along * (wing ? 0.066 : horn ? 0.12 : tail ? 0.075 : 0.03) + 0.35 * (bend_ - 0.5) - 0.18 * round_ + 0.3 * under;
          float laid = (1.0 - smoothstep(0.5, 1.0, reach_)) * hide;
          paint = mix(paint, uBack * (0.75 + 0.5 * kink), uAlive.z * laid);
          paint = mix(paint, uSpot, 0.8 * uAlive.z * hide * vein);
        }
        if (uAlive.x > 0.0) {
          paint *= 1.0 - 0.4 * round_ * hide;
          skinLight = mix(uVeinTone, uFar, far_) * uAlive.x * hide * (vein * (0.66 + 0.34 * sin(out_ * 0.55 - uBeat)) + 0.09 * round_ * round_) * (0.45 + 0.55 * vLit);
        }
      }
      skinLight += uSheen * pow(1.0 - saturate(dot(normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0), normalize(vViewPosition))), 2.6) * step(-0.5, vGlow) * step(vGlow, 0.5) * vLit;
      if (reach < 6.0) skinLight *= smoothstep(-2.0, 6.0, reach); // out where it is burnt
      `;
/** `ship` (render/warship.js) wearing the skin `s`. */
function wear(ship, s) {
  const c = (hex) => ({ value: new THREE.Color(hex) });
  ship.object.traverse((o) => {
    const m = o.material;
    if (!m?.userData?.u || m.userData.skinned) return;
    m.userData.skinned = true;
    const own = { uVeinTone: c(s.vein), uRoot: c(s.root), uTip: c(s.tip), uLip: c(s.lip), uFar: c(s.far ?? s.vein), uBack: c(s.back ?? 0), uSpot: c(s.spot ?? 0), uSheen: c(s.sheen), uAlive: { value: new THREE.Vector4(s.veins, s.glow, s.spots ?? 0, s.ribs) }, uBeat: { value: 1.2 } };
    const patch = m.onBeforeCompile;
    m.onBeforeCompile = function (shader) {
      patch.call(this, shader);
      Object.assign(shader.uniforms, own);
      const into = (key, at, put) => { if (!shader[key].includes(at)) throw new Error(`the ship material has no "${at}"`); shader[key] = shader[key].replace(at, () => put); };
      into('vertexShader', 'vGlow = uGlow[k];', 'vGlow = uGlow[k]; vKind = slot; vOn = uv; vTop = normal.y;');
      into('fragmentShader', 'diffuseColor.rgb = vGlow > 0.5', `${SKIN}diffuseColor.rgb = vGlow > 0.5`);
      into('fragmentShader', 'if (vGlow < 0.5) { reflectedLight.indirectDiffuse', 'totalEmissiveRadiance += skinLight; if (vGlow < 0.5) { reflectedLight.indirectDiffuse');
      shader.vertexShader = `varying float vKind, vTop; varying vec2 vOn;\n${shader.vertexShader}`;
      shader.fragmentShader = SKIN_HEAD + shader.fragmentShader;
    };
    m.customProgramCacheKey = () => 'warship skin';
    m.needsUpdate = true;
  });
}

// ---------- the three ----------

const BODY = Object.keys(DEVILFISH.rest);
/** The Devilfish as `look` has it; `fire` what it shoots looks like. */
const version = (name, { paints, skin = null, draw = skin ? drawGrown : DEVILFISH.draw, flame, ...look }) => ({
  name, warship: { ...DEVILFISH, id: name, draw, look: { ...DEVILFISH.look, ...look, paints: { ...DEVILFISH.look.paints, ...paints }, flame: { ...DEVILFISH.look.flame, ...flame } } },
  dress(ship, state) {
    if (skin) wear(ship, skin);
    for (const dial of BODY) ship.flying[dial] = state.body?.[dial] ?? DEVILFISH.rest[dial];
  },
});
/** What it fires, one round: `tone` round a white heart, as effects.js draws a quill. */
const round = (name, tone) => ({ name, draw(k) { k.rod([0, 0, -11], [0, 0, 11], 2.4, { r1: 1.2, seg: 10, paint: 'lamp', both: false }); k.rod([0, 0, -12], [0, 0, 8], 1.5, { r1: 0.8, seg: 8, paint: 'fire', both: false }); }, paints: { lamp: tone, fire: tone }, unit: 1 });

const FIRE = { now: 0xff6a3a, A: 0xb6f258, B: 0xff9a3c, C: 0xd8ff4a };
export const MODELS = [
  version('now', {}),
  version('A', {
    draw: drawPlum, paints: { body: 0xa89c82, patch: 0x5e4056, accent: 0x86305f, mark: 0x562442, dark: 0x3a2238, metal: 0x8c7f66, glass: 0x0a1118, flesh: 0x7a3158, fire: 0x9cf040, lamp: 0xb6f258, vein: 0xb6f258, heat: 0xb6f258 },
    fill: 0.8, lamp: 2.2, lines: 0.3, edges: 1, worn: 0.8, flame: { color: 0x8fe060 },
  }),
  version('B', {
    paints: { body: 0x2e1c44, patch: 0x241738, accent: 0x5a2470, mark: 0x5a2470, dark: 0x140d1e, metal: 0x4a3a5c, glass: 0x0a0612, flesh: 0x5a2470, fire: 0xff5ac8, lamp: 0xffa63c, vein: 0xff9a3c, heat: 0xffa63c },
    fill: 1, lamp: 2.6, lines: 0.25, edges: 0.3, flame: { color: 0xe05ad8 },
    skin: { vein: 0xff4ab0, far: 0x8a3cf0, veins: 1.0, root: 0xf0309c, tip: 0x3a1c94, lip: 0x9a6cff, glow: 0.68, ribs: -1, sheen: 0x4a2c86 },
  }),
  version('C', {
    paints: { body: 0xc2b08e, patch: 0x9a7c78, accent: 0x742c62, mark: 0x742c62, dark: 0x26142c, metal: 0x8c7f66, glass: 0x140818, flesh: 0x7a3158, fire: 0xb8f050, lamp: 0xc4ff4a, vein: 0xc4ff4a, heat: 0xc4ff4a },
    fill: 0.92, lamp: 2.4, lines: 0.25, edges: 0.4, flame: { color: 0x9ce850 },
    skin: { vein: 0xff7428, far: 0xb03a50, veins: 0.55, root: 0xff9430, tip: 0xa02458, lip: 0xe8b078, glow: 0.72, ribs: -1, back: 0x5e2c54, spot: 0x32142c, spots: 1, sheen: 0x5a2c40 },
  }),
  ...Object.entries(FIRE).map(([name, tone]) => round(`round ${name}`, tone)),
  { name: 'you', show: { kind: 'ship', role: 'starwake' } },
];

// ---------- the pictures ----------

const all = (parts, heat = 1) => Object.fromEntries(parts.map((p) => [`heat ${p}`, heat]));
const LEFT = [1, 2, 3, 4, 5, 6, 7].map((n) => `port left ${n}`), RIGHT = LEFT.map((n) => n.replace('left', 'right')), EDGES = ['edge left', 'edge right'], TIPS = ['burner left', 'burner right'];
const POSE = {
  flying: { ...all([...EDGES, ...TIPS], 0.45), ...all(['eye'], 0.6), body: { flap: 0.3, beat: 0.9, open: 0.25, cock: 0.12, spread: 0.3 } },
  wide: { ...all([...LEFT, ...RIGHT, ...EDGES, ...TIPS], 0.7), ...all(['eye'], 0.6), body: { open: 0.7, bend: 0.5, lift: 0.12, spread: 0.6, flap: 0 } },
  behind: { ...all([...TIPS, 'eye', 'joints']), body: { flap: 0.2, beat: 2.2, open: 0.2, cock: 0.4, spread: 1 } },
  firing: { ...all([...LEFT, ...RIGHT, ...EDGES, ...TIPS]), 'heat port left 4': 0, body: { open: 0.55, bend: 0.4, lift: 0.12, flap: 0.1, cock: 0.35, spread: 0.6 } }, // one gun of its wings dark: the way through
};
const quarter = (model, more = {}) => ({ model, state: POSE.flying, eye: [-265, 225, -330], look: [6, -14, 0], fov: 49, ...more });
const below = (model, more = {}) => ({ model, state: POSE.wide, eye: [60, -430, -170], look: [0, 0, -14], fov: 56, ...more });
const behind = (model, more = {}) => ({ model, state: POSE.behind, eye: [190, 190, 420], look: [-8, 6, 40], fov: 46, ...more });
/** From your seat, the star behind you: it comes at you, the first rounds of its fire on their way. */
const TURNED = -1.9, about = ([x, y, z]) => [x * Math.cos(TURNED) + z * Math.sin(TURNED), y, z * Math.cos(TURNED) - x * Math.sin(TURNED)];
const seat = (model, more = {}) => ({
  things: [{ model, at: [0, 0, 0], state: POSE.firing, yaw: TURNED, pitch: -0.2 }, { model: 'you', at: about([0, -22, -335]), yaw: TURNED + Math.PI, state: {} },
    ...[[-150, 24, -150], [-88, 8, -205], [-46, 0, -160], [60, 2, -190], [104, 10, -140], [165, 24, -200]].map((at) => ({ model: `round ${model}`, at: about(at), yaw: TURNED }))],
  eye: about([0, -4, -385]), look: [0, -14, 0], fov: 56, ...more,
});
const VERSIONS = [['now', 'Now'], ['A', "A. The Bloom's own: bone, plum, acid green"], ['B', 'B. Dark and alive: lit veins, glowing wings'], ['C', 'C. Brood: bone horns, plum hide, wings lit amber like its eggs']];
export const ROUND = {
  place: 'space', wide: 1800,
  rows: VERSIONS.map(([model, title]) => ({ title, height: 370, shots: [quarter(model), below(model), behind(model), seat(model)] })),
  alone: Object.fromEntries(VERSIONS.slice(1).map(([model, title]) => [model.toLowerCase(), [{ height: 900, shots: [quarter(model, { fov: 42, label: title, font: 44 })] }, { height: 900, shots: [seat(model, { fov: 54, label: 'From your seat, about to fire: one gun is dark', font: 44 })] }]])),
};
