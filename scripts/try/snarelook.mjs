import { seedFor } from '../../src/gen/scene.js';
const HEG = `{ hull: 0x868d96, trim: 0x565d66, dark: 0x24282e, stripe: 0xc98f3e, window: 0xffd89a }`;
export default async ({ page, launch, shot }) => {
  await launch('compact', 8, `{ planet: false, twist: null, battle: null, capital: null, mix: { kind: 'solo', wing: 0 }, sectorSeed: ${seedFor('belt', 4242)} }`);
  await page.evaluate(`(() => {
    const sw = starwake, { THREE, createSnare, createTear } = sw.mock; document.getElementById('hud').style.visibility = 'hidden';
    const s = createSnare(${HEG}); s.add(createTear(150, 0.45)); console.log('tris', s.userData.triangles);
    const scene = sw.gfx.scene; scene.add(s); window.snare = s;
    const sun = scene.getObjectByProperty('isDirectionalLight', true); window.sunDir = sun.position.clone().normalize();
    window.view = (dir, dist, look = [0, 0, -40]) => {
      const c = sw.gfx.camera; s.position.set(0, 300, 0); s.updateMatrixWorld(true);
      c.position.copy(s.position).addScaledVector(new THREE.Vector3(...dir).normalize(), dist); c.up.set(0, 1, 0); c.fov = 50; c.updateProjectionMatrix();
      c.lookAt(s.position.clone().add(new THREE.Vector3(...look))); sw.gfx.render();
    };
    s.rotation.y = Math.atan2(-window.sunDir.x, -window.sunDir.z) + 0.6;
  })()`);
  for (const [n, d, r] of [['front', [-0.55, 0.25, -1], 620], ['side', [-1, 0.2, -0.1], 680], ['close', [-0.7, 0.35, -0.75], 330]]) { await page.evaluate(`(() => { const v = new starwake.mock.THREE.Vector3(...${JSON.stringify(d)}).applyQuaternion(snare.quaternion); view(v.toArray(), ${r}); })()`); await shot(`snare-${n}`); }
};
