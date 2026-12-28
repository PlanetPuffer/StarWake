// The custom shaders never make a pixel that is not a number. One NaN (or infinity) in the frame is blurred by the
// bloom into a black square (the owner's report: a black square whenever an enemy missile lands, from the shield
// bubble's rim). `pow` of a negative base is NaN on real GPUs (GLSL leaves it undefined), and a term like
// `1.0 - abs(dot(a, b))` of two unit vectors goes a hair under 0 where they line up, by rounding.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const RENDER = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'render');
/** `text` without its comments (JS's and GLSL's are alike), which are not shader code. */
const uncommented = (text) => text.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/.*$/gm, '');
const sources = readdirSync(RENDER, { recursive: true }).filter((f) => f.endsWith('.js'))
  .map((f) => ({ file: f, text: uncommented(readFileSync(join(RENDER, f), 'utf8')) }));

// Bases that cannot go negative by their own arithmetic, checked by eye: `file` and the base exactly as written.
const ALLOWED = [
  { file: 'warptunnel.js', base: '1.0 - t', why: 't is a fract(), in [0, 1)' },
  { file: 'warptunnel.js', base: `1.0 - abs(fract(vUv.x * \${COLUMNS}.0) - 0.5) * 2.0`, why: 'abs(fract(x) - 0.5) is at most 0.5' },
];

/** The text inside the parentheses opening at `open` (the index of '('), and the index of its closing one. */
function inside(text, open) {
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === '(') depth++;
    else if (text[i] === ')' && --depth === 0) return { body: text.slice(open + 1, i), close: i };
  }
  throw new Error(`unbalanced parentheses at ${open}`);
}

/** `body` split at its top-level commas. */
function args(body) {
  const out = [];
  let depth = 0, from = 0;
  for (let i = 0; i < body.length; i++) {
    if (body[i] === '(') depth++;
    else if (body[i] === ')') depth--;
    else if (body[i] === ',' && depth === 0) {
      out.push(body.slice(from, i).trim());
      from = i + 1;
    }
  }
  out.push(body.slice(from).trim());
  return out;
}

const literal = (s) => (/^\d+(\.\d*)?$/.test(s) ? Number(s) : null);

/** `expr` as a single call `name(...)` and nothing after it, or null. */
function call(expr) {
  const m = /^(\w+)\s*\(/.exec(expr);
  if (!m) return null;
  const { body, close } = inside(expr, m[0].length - 1);
  return close === expr.length - 1 ? { name: m[1], args: args(body) } : null;
}

/** Whether `expr` is in [0, 1] by its form: saturate(...), or clamp(x, lo, hi) with literal bounds within it. */
function unit(expr) {
  const c = call(expr);
  if (!c) return false;
  if (c.name === 'saturate') return true;
  return c.name === 'clamp' && bounded(c.args) && literal(c.args[2]) <= 1;
}

/** Whether a clamp's `args` have literal bounds, the low one at least 0 and no higher than the high one. */
function bounded(args) {
  const lo = literal(args[1]), hi = literal(args[2]);
  return lo !== null && hi !== null && lo >= 0 && lo <= hi;
}

/** Whether `expr` cannot be negative by its form; a bare name is looked up in `text`, where it is declared. */
function nonNegative(expr, text, depth = 0) {
  const c = call(expr);
  if (c?.name === 'max') return c.args.some((a) => literal(a) !== null);
  if (c?.name === 'clamp') return bounded(c.args);
  if (c?.name === 'saturate') return true;
  const minus = /^1\.0\s*-\s*/.exec(expr);
  if (minus) return unit(expr.slice(minus[0].length));
  if (/^\w+$/.test(expr) && depth === 0) {
    // Declared once in the file (a parameter or a second declaration of the name could be another value), from a safe
    // value, and never assigned again.
    if (text.match(new RegExp(`\\b(?:float|vec[234])\\s+${expr}\\b`, 'g'))?.length !== 1) return false;
    if (text.match(new RegExp(`\\b${expr}\\s*[-+*/]?=(?!=)`, 'g'))?.length !== 1) return false;
    const decl = new RegExp(`\\b(?:float|vec[234])\\s+${expr}\\s*=\\s*([^;]+);`).exec(text);
    return decl !== null && nonNegative(decl[1].trim(), text, 1);
  }
  return false;
}

/** Every GLSL pow() call in `text`: its base, as written. */
function powBases(text) {
  const out = [];
  const code = uncommented(text);
  const re = /(?<![\w.])pow\s*\(/g;
  for (let m; (m = re.exec(code));) out.push(args(inside(code, m.index + m[0].length - 1).body)[0]);
  return out;
}

test('every pow() in the shaders takes a base that cannot go negative', () => {
  const bad = [];
  let seen = 0;
  for (const { file, text } of sources) {
    for (const base of powBases(text)) {
      seen++;
      if (nonNegative(base, text)) continue;
      if (ALLOWED.some((a) => a.file === file && a.base === base)) continue;
      bad.push(`${file}: pow(${base}, ...)`);
    }
  }
  assert.ok(seen >= 15, `the scan finds the shaders' pow() calls (${seen})`);
  assert.deepEqual(bad, [], 'a negative base is NaN on the GPU: wrap it in max(), clamp() or saturate()');
});

test('no facing term of two unit vectors stands unclamped', () => {
  const bad = [];
  for (const { file, text } of sources) {
    for (const m of text.matchAll(/1\.0\s*-\s*(?:abs|max)\s*\(\s*dot\s*\(/g)) bad.push(`${file}: ${m[0]}`);
  }
  assert.deepEqual(bad, [], 'abs(dot()) of two unit vectors can round past 1: clamp it to [0, 1] first');
});

test("the scan's own rules", () => {
  assert.ok(nonNegative('max(dot(n, v), 0.0)', ''));
  assert.ok(nonNegative('1.0 - clamp(abs(dot(a, b)), 0.0, 1.0)', ''));
  assert.ok(nonNegative('1.0 - saturate( dot( normal, v ) )', ''));
  assert.ok(nonNegative('s', 'float s = max(dot(d, u), 0.0);'));
  assert.ok(!nonNegative('1.0 - abs(dot(a, b))', ''));
  assert.ok(!nonNegative('1.0 - max(dot(a, b), 0.0)', ''));
  assert.ok(!nonNegative('max(dot(a, b), 0.0) - 1.0', ''));
  assert.ok(!nonNegative('dir.y * 3.2', ''));
  assert.ok(!nonNegative('edge', 'float edge = 1.0 - abs(dot(a, b));'));
  assert.deepEqual(powBases('x = pow(1.0 - t, 6.0) + Math.pow(2, 3) + pow(max(a, 0.0), b);'), ['1.0 - t', 'max(a, 0.0)']);
  // A name passes only when declared once, from a safe value, and never assigned again.
  assert.ok(!nonNegative('s', 'float s = max(x, 0.0); s -= 2.0;'));
  assert.ok(!nonNegative('s', 'float s = max(x, 0.0); s = y;'));
  assert.ok(!nonNegative('rim', 'float rim = max(a, 0.0); float rim = 1.0 - abs(dot(a, b));'));
  assert.ok(!nonNegative('p', 'float f(float p) { return pow(p, 2.0); } float p = max(q, 1.0);'));
  assert.ok(nonNegative('s', 'float s = max(x, 0.0); float t = s * 2.0; bool b = s == 1.0;'));
  // A clamp's bounds are literals, low no higher than high.
  assert.ok(!nonNegative('1.0 - clamp(x, lo, 1.0)', ''));
  assert.ok(!nonNegative('1.0 - clamp(x, 2.0, 1.0)', ''));
  assert.ok(!nonNegative('clamp(x, lo, 1.0)', ''));
  // Comments are not shader code.
  assert.deepEqual(powBases('// pow(a - b, 2.0)\n/* pow(c, 2.0) */ x = pow(max(a, 0.0), b);'), ['max(a, 0.0)']);
});

test("the bloom takes a pixel that is not a finite number as black, so one can never grow into a square", async () => {
  const { createBloom, guardBloom, BLOOM_THRESHOLD } = await import('../src/render/highframe.js');
  const bloom = createBloom();
  const fs = bloom.materialHighPassFilter.fragmentShader;
  const read = fs.indexOf('vec4 texel = texture2D( tDiffuse, vUv );');
  const guard = fs.indexOf('floatBitsToUint(texel)');
  assert.ok(read >= 0 && guard > read, 'the guard runs on the texel the high pass reads, before it is used');
  assert.ok(guard < fs.indexOf('luminance( texel.xyz )'), 'and before its brightness is taken');
  assert.match(fs, /if \(any\(equal\(floatBitsToUint\(texel\) & uvec4\(0x7f800000u\), uvec4\(0x7f800000u\)\)\)\) texel = vec4\(0\.0\);/);
  assert.equal(fs.split('floatBitsToUint(texel)').length, 2, 'guarded once');
  assert.deepEqual([bloom.strength, bloom.radius, bloom.threshold], [0.85, 0.55, BLOOM_THRESHOLD], "the bloom's look is unchanged");
  // A three whose high pass reads its texel otherwise would leave the frame unguarded: that fails loudly.
  bloom.materialHighPassFilter.fragmentShader = 'void main() { gl_FragColor = vec4(1.0); }';
  assert.throws(() => guardBloom(bloom), /high pass/);
});
