// A frame at High quality: the scene drawn once into a multisampled buffer and resolved once, its bloom worked out from
// that, and the two put together, tone mapped, on the canvas. Only the scene's own buffer is multisampled: everything
// after it draws whole screens, which have no edges to smooth.
import * as THREE from 'three';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

/** The bloom's luminance threshold: light above it glows over its surroundings (see UnrealBloomPass). */
export const BLOOM_THRESHOLD = 0.72;

/** `source` with `anchor` replaced by `text`; throws when it is missing, so a three upgrade fails loudly. */
function patch(source, anchor, text, what) {
  if (!source.includes(anchor)) throw new Error(`three's ${what} no longer reads its texel as expected`);
  return source.replace(anchor, text);
}

// The bloom's high pass reads every pixel of the frame; there a texel that is not a finite number (NaN or an infinity:
// all its exponent bits set, tested on the bits so no compiler's fast maths can drop it) counts as black. Unguarded,
// one such pixel from anywhere in the scene is blurred down the bloom's mips into a block, and the tone mapping turns
// the block black: a black square over the view.
const HIGH_PASS_READ = 'vec4 texel = texture2D( tDiffuse, vUv );';
const FINITE_GUARD = 'if (any(equal(floatBitsToUint(texel) & uvec4(0x7f800000u), uvec4(0x7f800000u)))) texel = vec4(0.0);';

/** `bloom` (an UnrealBloomPass) guarded against pixels that are not finite numbers, as above. Returns it. */
export function guardBloom(bloom) {
  const material = bloom.materialHighPassFilter;
  material.fragmentShader = patch(material.fragmentShader, HIGH_PASS_READ, `${HIGH_PASS_READ}\n\t\t\t${FINITE_GUARD}`, 'bloom high pass');
  material.needsUpdate = true;
  return bloom;
}

const WIDE = 7;    // three's blurs of this many texels or more: its narrower ones are left alone, so a shot or an engine glows as it did…
const TAILS = 1.6; // …and these have this many times as many, so that each has all but died away at its end

/**
 * A wide blur's weights, from its middle out, that spread light as far as three's own of `radius` texels do on the whole.
 * Three's are a bell cut off short of one sigma, where it still has two thirds of its height: done across and then
 * down, that leaves a very bright light a square glow with an edge. These run on down to nothing.
 */
export function blurWeights(radius) {
  let all = 0, spread = 0; // three's own, both sides
  for (let i = 1 - radius; i < radius; i++) {
    const w = Math.exp((-0.5 * i * i) / radius ** 2);
    all += w;
    spread += w * i * i;
  }
  return Array.from({ length: Math.ceil(radius * TAILS) }, (_, i) => Math.exp((-0.5 * i * i * all) / spread));
}

// The bloom's own buffers hold 4 bytes a pixel, not the 8 of half floats: as wide a range, no alpha, 6 bits of each number kept
// (of blue 5). Only what whole, solid screens write may be so small: the GPU cuts a number down to the step under it at
// every write, so where layer on layer is blended, as in the scene's own buffer, faint ones would add nothing.
const SMALL = { format: THREE.RGBFormat, internalFormat: 'R11F_G11F_B10F' };
// Half a step more first, of a float's 23 bits, makes the step written the nearest: cut down pass after pass, the glow would
// come out dimmer. Zero stays zero, and no light goes past the most these hold (it would be an infinity).
const TO_NEAREST = 'gl_FragColor.rgb = uintBitsToFloat( floatBitsToUint( min( gl_FragColor.rgb, vec3( 64512.0 ) ) ) + uvec3( 0x10000u, 0x10000u, 0x20000u ) );';

/** `material`, a whole screen's, ending with `text`. */
function ending(material, text) {
  const end = material.fragmentShader.lastIndexOf('}');
  material.fragmentShader = `${material.fragmentShader.slice(0, end)}\t${text}\n}`;
  return material;
}

/**
 * three's bloom, its wide blurs whole bells (see blurWeights), with its own last step left out: it blends its light over
 * the buffer it read, which for the scene's multisampled one means writing every sample again and resolving them all a
 * second time. This one leaves the light in `light` (single-sampled, half the frame's size) for the output to add as it
 * reads the frame.
 */
class Bloom extends UnrealBloomPass {
  constructor(...args) {
    super(...args);
    for (const target of [this.renderTargetBright, ...this.renderTargetsHorizontal, ...this.renderTargetsVertical]) {
      target.depthBuffer = false; // whole screens, nothing to hide
      Object.assign(target.texture, SMALL);
    }
    ending(this.materialHighPassFilter, TO_NEAREST);
    // Weighted by its alpha, as three's additive blend of it was: its mips' weights summed, not 1.
    ending(this.compositeMaterial, `gl_FragColor.rgb *= gl_FragColor.a;\n\t${TO_NEAREST}`);
  }

  /** three's constructor makes its blurs with this, by this name; the shader divides by the weights' sum. */
  getSeperableBlurMaterial(radius) {
    const weights = radius < WIDE ? null : blurWeights(radius), blur = super.getSeperableBlurMaterial(weights?.length ?? radius);
    if (weights) blur.uniforms.gaussianCoefficients.value = weights;
    return ending(blur, TO_NEAREST);
  }

  get light() { return this.renderTargetsHorizontal[0].texture; }

  render(renderer, texture) {
    const draw = (material, target) => {
      this.fsQuad.material = material;
      renderer.setRenderTarget(target);
      this.fsQuad.render(renderer); // clears it first (the renderer's autoClear), so a tiled GPU never loads the last frame's
    };
    this.highPassUniforms.tDiffuse.value = texture;
    this.highPassUniforms.luminosityThreshold.value = this.threshold;
    draw(this.materialHighPassFilter, this.renderTargetBright);
    let input = this.renderTargetBright.texture;
    for (let i = 0; i < this.nMips; i++) {
      const blur = this.separableBlurMaterials[i], across = this.renderTargetsHorizontal[i], down = this.renderTargetsVertical[i];
      blur.uniforms.colorTexture.value = input;
      blur.uniforms.direction.value = UnrealBloomPass.BlurDirectionX;
      draw(blur, across);
      blur.uniforms.colorTexture.value = across.texture;
      blur.uniforms.direction.value = UnrealBloomPass.BlurDirectionY;
      draw(blur, down);
      input = down.texture;
    }
    this.compositeMaterial.uniforms.bloomStrength.value = this.strength;
    this.compositeMaterial.uniforms.bloomRadius.value = this.radius;
    draw(this.compositeMaterial, this.renderTargetsHorizontal[0]);
  }
}

/** The view's bloom: its strength, radius and threshold, guarded (see guardBloom). */
export function createBloom() {
  return guardBloom(new Bloom(new THREE.Vector2(256, 256), 0.85, 0.55, BLOOM_THRESHOLD));
}

const OUTPUT_READ = 'gl_FragColor = texture2D( tDiffuse, vUv );';
/** While `uBend` is 1, what is seen through a front of sound (organsound.js) is bent: `uBendTime`, its seconds. */
export const BEND = { uBend: { value: 0 }, uBendTime: { value: 0 } };
// The scene's alpha is 1 but where a front has taken from it, as much as it covers there: the thin of it bends, its firm edge
// does not. Read as the frame is put on the screen, it costs next to nothing; the frame copied half drawn cost 7 ms.
const BENT_READ = `vec2 at = vUv;
			vec4 seen = texture2D( tDiffuse, at );
			float over = 1.0 - clamp(seen.a, 0.0, 1.0);
			if (uBend * over > 0.0) {
				vec2 leant = vUv + 0.0095 * over * (1.0 - smoothstep(0.5, 0.75, over)) * vec2(sin(vUv.y * 90.0 - uBendTime * 19.0), cos(vUv.x * 140.0 + uBendTime * 19.0));
				vec4 bent = texture2D( tDiffuse, leant );
				if (bent.a < 0.99) { seen = bent; at = leant; } // never what stands before the front, or beside it
			}
			gl_FragColor = vec4(seen.rgb, 1.0);`; // the canvas is laid on the page by its alpha
const ADD_LIGHT = 'gl_FragColor.rgb += texture2D( tLight, vUv ).rgb;';
// Drawn with fewer pixels than the display has, the picture is stretched over them by the browser, which softens it a little:
// each pixel is set off from the four beside it by as much. What they hold is light, which may be a thousand times
// brighter at one than at the next: it is weighed as the tone mapping shows it, near enough, and never set off past the
// darkest and the lightest of the five, so no light gets a ring and no edge a rim.
const SHARPEN = /* glsl */ `
			if (uSharp.z > 0.0) {
				vec2 t = uSharp.xy; // a pixel
				vec3 c = shown(gl_FragColor.rgb), n = shown(texture2D(tDiffuse, at + vec2(0.0, t.y)).rgb), s = shown(texture2D(tDiffuse, at - vec2(0.0, t.y)).rgb);
				vec3 e = shown(texture2D(tDiffuse, at + vec2(t.x, 0.0)).rgb), w = shown(texture2D(tDiffuse, at - vec2(t.x, 0.0)).rgb);
				vec3 least = min(c, min(min(n, s), min(e, w))), most = max(c, max(max(n, s), max(e, w)));
				c = clamp(c + uSharp.z * (4.0 * c - n - s - e - w), least, most);
				gl_FragColor.rgb = c * c / max(1.0 - c * c, 1e-4);
			}`;

const SHARP = 0.2; // as much of what a point of the window shows stands out as with 2 pixels to a point (tests/tools/lookpairs.mjs), or a little less

/** three's output pass (tone mapping, then the screen's colour space) adding `light`, the bloom's, to what it reads, bent as BEND says. */
function createOutput(light) {
  const output = new OutputPass();
  Object.assign(output.uniforms, { tLight: { value: light }, uSharp: { value: new THREE.Vector3() }, ...BEND });
  output.material.fragmentShader = patch(output.material.fragmentShader, OUTPUT_READ, `${BENT_READ}${SHARPEN}\n\t\t\t${ADD_LIGHT}`, 'output')
    .replace('uniform sampler2D tDiffuse;', 'uniform sampler2D tDiffuse;\n\t\tuniform sampler2D tLight;\n\t\tuniform float uBend;\n\t\tuniform float uBendTime;\n\t\tuniform vec3 uSharp;\n\t\tvec3 shown(vec3 light) { light = clamp(light, 0.0, 65504.0); return sqrt(light / (1.0 + light)); }');
  output.renderToScreen = true;
  return output;
}

/**
 * The High frame: `target` is the buffer the scene is drawn into. `setSize(width, height, ratio, shown)`: the canvas's size
 * and how many of its pixels, and of the display's, go to a point each way. The glow is as wide as the display's pixels make
 * it, however many are drawn.
 */
export function createHighFrame() {
  // It smooths its own edges, as the canvas does none. Nothing reads its depth, so that is dropped, not resolved.
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4, resolveDepthBuffer: false });
  const bloom = createBloom();
  const output = createOutput(bloom.light);
  return {
    target,
    setSize(width, height, ratio = 1, shown = ratio) {
      const glow = shown / ratio, samples = glow > 1 ? 2 : 4; // so dense a display shows no finer steps along an edge
      if (samples !== target.samples) target.dispose(); // or, at the same size, it would keep the samples it was made with
      target.samples = samples;
      target.setSize(width, height);
      bloom.setSize(Math.round(width * glow), Math.round(height * glow));
      output.uniforms.uSharp.value.set(1 / width, 1 / height, SHARP * Math.min(1, (glow - 1) * 7)); // all of it at 2 for 1.75
    },
    render(renderer, scene, camera) {
      renderer.setRenderTarget(target);
      renderer.render(scene, camera); // resolved as it ends
      bloom.render(renderer, target.texture);
      output.render(renderer, null, target); // leaves the canvas as the render target
    },
  };
}
