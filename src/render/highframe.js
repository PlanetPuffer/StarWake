// A frame at High quality: the scene drawn once into a multisampled buffer and resolved once, its bloom worked out from
// that, and the two put together, tone mapped, on the canvas. Only the scene's own buffer is multisampled: everything
// after it draws whole screens, which have no edges to smooth.
import * as THREE from 'three';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// Three eighths of a High frame's time on a MacBook went on moving its buffers about, not on what is drawn in them (`node
// tests/tools/framesplit.mjs`), so they hold 4 bytes a pixel, not the 8 of half floats: as wide a range, no alpha, and
// steps of a 64th (blue a 32nd), at most one or two of the screen's own 255.
const SMALL = { format: THREE.RGBFormat, internalFormat: 'R11F_G11F_B10F' }, WHOLE = { format: THREE.RGBAFormat, internalFormat: null };

// The GPU cuts a number down to the step under it as it writes one. Half a step more first (6 bits are kept, of blue 5, of
// a float's 23) makes that the nearest: cut down, your base's rails fell under what glows, and light lost a tenth on its
// way through the bloom. Zero stays zero.
const toNearest = (rgb) => `uintBitsToFloat( floatBitsToUint( ${rgb} ) + uvec3( 0x10000u, 0x10000u, 0x20000u ) )`;
// What the scene is drawn with ends in three's change to its target's colours (colorspace_fragment), and only this frame's
// are linear: Low's, the canvas's and the previews' are the screen's (three's output pass, in the
// older GLSL without these functions, takes the chunk in too). The glows that leave it out are cut down: too little to see.
THREE.ShaderChunk.colorspace_pars_fragment = patch(THREE.ShaderChunk.colorspace_pars_fragment,
  'vec4 LinearTransferOETF( in vec4 value ) {\n\treturn value;', `vec4 LinearTransferOETF( in vec4 value ) {\n#if __VERSION__ >= 300\n\tvalue.rgb = ${toNearest('value.rgb')};\n#endif\n\treturn value;`, 'colour space');

/** `material`, a whole screen's, writing the nearest step. */
function nearest(material) {
  const end = material.fragmentShader.lastIndexOf('}');
  material.fragmentShader = `${material.fragmentShader.slice(0, end)}\tgl_FragColor.rgb = ${toNearest('gl_FragColor.rgb')};\n}`;
  return material;
}

/** The bloom's luminance threshold: light above it glows over its surroundings (see UnrealBloomPass). */
export const BLOOM_THRESHOLD = 0.72;

/** `source` with `anchor` replaced by `text`; throws when it is missing, so a three upgrade fails loudly. */
function patch(source, anchor, text, what) {
  if (!source.includes(anchor)) throw new Error(`three's ${what} no longer reads as expected`);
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
    nearest(this.materialHighPassFilter);
    nearest(this.compositeMaterial);
  }

  /** three's constructor makes its blurs with this, by this name; the shader divides by the weights' sum. */
  getSeperableBlurMaterial(radius) {
    const weights = radius < WIDE ? null : blurWeights(radius), blur = super.getSeperableBlurMaterial(weights?.length ?? radius);
    if (weights) blur.uniforms.gaussianCoefficients.value = weights;
    return nearest(blur);
  }

  get light() { return this.renderTargetsHorizontal[0].texture; }

  /** How much of `light` the frame takes: the alpha three's composite would give it, its mips' weights summed (they come to 3 at any radius). */
  get weight() { return this.strength * this.compositeMaterial.uniforms.bloomFactors.value.reduce((sum, f) => sum + f + (1.2 - 2 * f) * this.radius, 0); }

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
/** Whether the frame must keep the alpha a front marks: set by organsound.js as its fort comes and once the last front is gone, as the change makes the buffer anew. */
export const MARKS = { kept: false };
// The scene's alpha is 1 but where a front has taken from it, as much as it covers there: the thin of it bends, its firm edge
// does not. Read as the frame is put on the screen, it costs next to nothing; the frame copied half drawn cost 7 ms.
const BENT_READ = `vec4 seen = texture2D( tDiffuse, vUv );
			float over = 1.0 - clamp(seen.a, 0.0, 1.0);
			if (uBend * over > 0.0) {
				vec4 bent = texture2D( tDiffuse, vUv + 0.0095 * over * (1.0 - smoothstep(0.5, 0.75, over)) * vec2(sin(vUv.y * 90.0 - uBendTime * 19.0), cos(vUv.x * 140.0 + uBendTime * 19.0)) );
				if (bent.a < 0.99) seen = bent; // never what stands before the front, or beside it
			}
			gl_FragColor = vec4(seen.rgb, 1.0);`; // the canvas is laid on the page by its alpha
const ADD_LIGHT = 'gl_FragColor.rgb += texture2D( tLight, vUv ).rgb * uLight;';

/** three's output pass (tone mapping, then the screen's colour space) adding `bloom`'s light to what it reads, bent as BEND says. */
function createOutput(bloom) {
  const output = new OutputPass();
  Object.assign(output.uniforms, { tLight: { value: bloom.light }, uLight: { value: bloom.weight }, ...BEND });
  output.material.fragmentShader = patch(output.material.fragmentShader, OUTPUT_READ, `${BENT_READ}\n\t\t\t${ADD_LIGHT}`, 'output')
    .replace('uniform sampler2D tDiffuse;', 'uniform sampler2D tDiffuse;\n\t\tuniform sampler2D tLight;\n\t\tuniform float uLight;\n\t\tuniform float uBend;\n\t\tuniform float uBendTime;');
  output.renderToScreen = true;
  return output;
}

/** The High frame: `target` is the buffer the scene is drawn into, `setSize(width, height)` is in device pixels. */
export function createHighFrame() {
  // It smooths its own edges, as the canvas does none. Nothing reads its depth, so that is dropped, not resolved.
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4, resolveDepthBuffer: false, ...SMALL });
  const bloom = createBloom();
  const output = createOutput(bloom);
  return {
    target,
    setSize(width, height) {
      target.setSize(width, height);
      bloom.setSize(width, height);
    },
    render(renderer, scene, camera) {
      const kind = MARKS.kept ? WHOLE : SMALL;
      if (target.texture.format !== kind.format) {
        target.dispose();
        Object.assign(target.texture, kind);
      }
      renderer.setRenderTarget(target);
      renderer.render(scene, camera); // resolved as it ends
      bloom.render(renderer, target.texture);
      output.render(renderer, null, target); // leaves the canvas as the render target
    },
  };
}
