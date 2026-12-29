// The page's graphics without a page, for tests that make the whole base (src/render/base.js buildBase).
import * as THREE from 'three';

/** The page's renderer as far as the base asks of it. */
export function stubGfx() {
  const passes = [], baked = new Set();
  const renderer = { capabilities: { maxTextureSize: 4096 }, shadowMap: {}, target: null, domElement: { height: 800 }, getRenderTarget() { return this.target; }, setRenderTarget(t) { this.target = t; }, render() { passes.push(this.target); } };
  return { gfx: { scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), quality: 'high', renderer, bake(draw) { baked.add(draw); draw(renderer); return () => baked.delete(draw); }, compile() {}, render() {} }, passes, lose() { for (const draw of baked) draw(renderer); } };
}
