// The game built three times over, for a film's `--html`: as it is, and with each of choices.js in it. Nothing in src/ is changed on disk.
//
//   node docs/mockups/ground-war/sizes/pages.mjs [B]   (shots/sizes-today.html, sizes-A.html, sizes-B.html)
//   npm run film -- docs/mockups/ground-war/sizes/scenes.mjs <out> --stills --pictures 2 --html shots/sizes-A.html
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { otherPage } from '../../../../tests/tools/gamepage.mjs';

const [CHOICES, COLOURS] = ['./choices.js', './colours.js'].map((file) => JSON.stringify(fileURLToPath(new URL(file, import.meta.url))));
/** The colours of colours.js, which the scene asks for, in each page: [file, what stands there, what stands there instead]. */
const PAINTED = {
  'render/groundlook.js': [["import { paintsOf } from './kitship.js';", `import { paintsOf } from './kitship.js';\nimport { recoloured } from ${COLOURS};`], ['return vehicleLook(palette, GROUND[id]);', 'return recoloured(vehicleLook, palette, GROUND[id]);']],
  'render/wararound.js': [
    ["import * as THREE from 'three';", `import * as THREE from 'three';\nimport { GROUND, footOf, groundOf } from ${COLOURS};`],
    ['varying vec3 vColor; void main() { vP', 'varying vec3 vColor; ${GROUND.vertex} vP'], ['varying vec3 vColor; void main() { float d', 'varying vec3 vColor; ${GROUND.fragment} float d'],
    ["fragmentShader: 'varying vec2 vP;", 'fragmentShader: `varying vec2 vP;'], ["#include <colorspace_fragment>\\n}',\n    transparent", '#include <colorspace_fragment>\\n}`,\n    uniforms: { uGround }, transparent'],
    ['blending: THREE.AdditiveBlending,\n  })), \'war lights\'', 'blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,\n  })), \'war lights\''],
    ['vec4(vColor * k, 1.0)', 'vec4(vColor * k, 0.0)'], ['  const pool = quads(', '  const uGround = { value: 0 }, pool = quads('], ['      lit = 0;', '      lit = 0; uGround.value = groundOf();'],
    ['light(e, e.side, POOL.post)', "light(e, e.side, POOL.post, e === p.gun ? 'gun' : 'bunker')"], ['function light(ship, side, size) {', 'function light(ship, side, size, kind) {'], ['c = LIT[side], n = lit++;', 'c = groundOf() ? footOf(side, kind) : LIT[side], n = lit++;'],
  ],
  'gen/shipkit/kit.js': [['const n = SLOTS.indexOf(name);', 'const n = SLOTS.indexOf(globalThis.vehicleSlots?.[name] ?? name);']],
  'render/kitship.js': [["part < -0.5 ? 1.0 : 0.0;", "(part < -0.5 || uBand.y > 1.0) ? 1.0 : 0.0;"], ['varying float vShare;', 'varying float vShare; uniform vec4 uBand;'], ['uniform vec3 uMark; uniform vec4 uBand;', 'uniform vec3 uMark;'], ['uniform float uFill,', 'uniform vec4 uBand; uniform float uFill,']],
  'gen/shipkit/vehicles.js': [["import { CRAWLERS }", `import { onHull } from ${COLOURS};\nimport { CRAWLERS }`], ['mount.draw(b); }', 'onHull(mount.draw)(b); }']],
  'render/warshots.js': [['export const NAVY = ', 'export const NAVY = globalThis.vehicleNavy = ']],
  'render/walls.js': [["import { NAVY } from './warshots.js';", `import { NAVY } from './warshots.js';\nimport { lessOf } from ${COLOURS};`], ['.multiplyScalar(BRIGHT);', ".multiplyScalar(lessOf('walls') ? 0 : BRIGHT);"]],
  'render/groundwar.js': [["import { PLACES }", `import { lessOf } from ${COLOURS};\nimport { PLACES }`], ['...(LIT[by] ?? DARK)', "...((!lessOf('masts') && LIT[by]) || DARK)"]],
  'main.js': [["surface: { biome: 'desert' }", "surface: { biome: globalThis.vehicleBiome ?? 'desert' }"]],
};
/** What is changed in which file on its way into the build: [what stands there, what stands there instead]. */
const changes = (choice) => ({
  'gen/shipkit/kit.js': [
    ['  /** `draw()` less every triangle', '  function stretched(map, by, draw) { const out = here, was = [even, grain]; if (!out) even = true; here = (p) => (out ? out(map(p)) : map(p)); grain *= by; draw(); here = out; [even, grain] = was; }\n  /** `draw()` less every triangle'],
    ['place, turned, mirrored,', 'place, stretched, turned, mirrored,'],
  ],
  'gen/shipkit/breakers.js': [
    ['  pods(b, { at: [-3.75, 3.85], X: 3.75 });', '  if (!bare) pods(b, { at: [-3.75, 3.85], X: 3.75 });'],
    ['  pods(b, { at: HEAVY.pods, X: HEAVY.out, u: 1.29, raised: 1 });', '  if (!bare) pods(b, { at: HEAVY.pods, X: HEAVY.out, u: 1.29, raised: 1 });'],
    ['const STERN = 6.4;', 'let bare = false;\nexport const podless = (draw) => (b) => { bare = true; draw(b); bare = false; };\nconst STERN = 6.4;'],
  ],
  'gen/shipkit/lances.js': [
    ['of SHOULDER.at)', 'of S.at ?? SHOULDER.at)'],
    ['const WALL = {', "export { body as fanned };\nexport { LIGHT, HEAVY as HEAVIER };\nconst WALL = {"],
  ],
  'gen/shipkit/vehicles.js': [
    ["import { BREAKERS } from './breakers.js';", `import { BREAKERS, podless, pods } from './breakers.js';\nimport { chosen } from ${CHOICES};`],
    ["import { LANCES } from './lances.js';", "import { HEAVIER, LANCES, LIGHT, fanned } from './lances.js';"],
    ['export const ATTACKERS = Object.freeze(Object.fromEntries([...makes(\'hegemony\', BREAKERS), ...makes(\'compact\', LANCES)]));',
      `export const ATTACKERS = chosen('${choice}', Object.fromEntries([...makes('hegemony', BREAKERS), ...makes('compact', LANCES)]), { BREAKERS, LANCES, podless, pods, fanned, LIGHT, HEAVIER });`],
  ],
  // (the light under each as large as it is, and under those the scene stands there)
  'render/wararound.js': [["const { list: driven } = a.driven;", 'const driven = [...a.driven.list, ...(globalThis.vehicleStands ?? []).filter(({ army }) => army === k)];'], ['light(ship, a.side, 1);', 'light(ship, a.side, globalThis.vehicleLights[a.side][kind] ?? 1, kind);']],
});
const plugin = (choice) => ({ name: 'sizes', setup(b) {
  const sized = changes(choice);
  for (const file of new Set([...Object.keys(sized), ...Object.keys(PAINTED)])) b.onLoad({ filter: new RegExp(`src/${file.replace('.', '\\.')}$`) }, ({ path }) => {
    let contents = readFileSync(path, 'utf8');
    for (const [was, now] of [...(sized[file] ?? []), ...(PAINTED[file] ?? [])]) { if (!contents.includes(was)) throw new Error(`${file} has no "${was}"`); contents = contents.replace(was, () => now); }
    return { contents };
  });
} });
for (const choice of process.argv[2]?.split(',') ?? ['today', 'A', 'B']) console.log(await otherPage(`sizes-${choice}`, { minify: true, plugins: [plugin(choice)] }));
