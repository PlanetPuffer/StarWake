// The skin of the Swarm's warship (its places: sim/droneship.js; what flies it: sim/droneswarm.js): a sheet of armour that
// four drones hold out between them, for every four that stand in their places. It runs in from its edges as the last of the four comes,
// and back as one of them is shot away or steps aside: so the hull closes, tears and parts as the drones do. One mesh, its
// corners moved with the drones each frame.
import * as THREE from 'three';

const MOST = 260;              // sheets at once
const SPREADS = 0.45, TEARS = 0.16; // how long one takes to run in, and to go (s)
const NEAR = 9;                // a drone this near its place holds its corner
const TELL = new THREE.Color(0xff7a22);

const PARS = `attribute vec2 corner; attribute vec3 sheet; varying vec2 vCorner; varying vec3 vSheet;`;
const FRAG = `uniform vec3 uEdge, uTell; varying vec2 vCorner; varying vec3 vSheet;`;

function material(paints) {
  const m = new THREE.MeshStandardMaterial({ color: paints.patch, metalness: 0.35, roughness: 0.55, side: THREE.DoubleSide });
  const u = m.userData.u = { uEdge: { value: new THREE.Color(paints.fire) }, uTell: { value: TELL.clone() } };
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader.replace('void main() {', `${PARS}\nvoid main() {\n  vCorner = corner; vSheet = sheet;`);
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', `${FRAG}\nvoid main() {`)
      .replace('#include <color_fragment>', `
        vec2 in2 = min(vCorner, 1.0 - vCorner);
        float rim = min(in2.x, in2.y), front = vSheet.x * 0.52;
        if (rim > front) discard; // it runs in from its edges
        float seam = min(abs(fract(vCorner.x * 2.0) - 0.5), abs(fract(vCorner.y * 3.0) - 0.5) * 0.7), fine = fwidth(rim) + 0.012;
        diffuseColor.rgb *= 0.62 + 0.38 * vSheet.z;
        diffuseColor.rgb *= mix(0.5, 1.0, smoothstep(0.0, 0.03 + fine, seam)) * mix(1.25, 1.0, smoothstep(0.03, 0.03 + fine, rim));`)
      .replace('#include <emissivemap_fragment>', `
        float line = 1.0 - smoothstep(0.012, 0.02 + fine, rim), run = (1.0 - smoothstep(0.0, 0.07, front - rim)) * step(vSheet.x, 0.97);
        totalEmissiveRadiance += diffuseColor.rgb * 0.16 + uEdge * (0.32 * line + 1.6 * run);
        totalEmissiveRadiance += uTell * vSheet.y * (0.10 + 0.9 * pow(1.0 - min(1.0, rim * 2.4), 3.0));`);
  };
  m.customProgramCacheKey = () => 'swarm sheet';
  return m;
}

/** The sheets of one swarm flown in `paints`, drawn into `group`: `update(s, alpha, dt)` a frame, `s` the sim's swarm. */
export function createDroneShipView(group, paints) {
  const geometry = new THREE.BufferGeometry(), at = new Float32Array(12 * MOST), normal = new Float32Array(12 * MOST), sheet = new Float32Array(12 * MOST);
  const corner = new Float32Array(8 * MOST), index = new Uint16Array(6 * MOST);
  for (let p = 0; p < MOST; p++) {
    corner.set([0, 0, 1, 0, 1, 1, 0, 1], 8 * p);
    index.set([0, 1, 2, 0, 2, 3].map((k) => 4 * p + k), 6 * p);
  }
  const attribute = (name, array, size) => geometry.setAttribute(name, new THREE.BufferAttribute(array, size).setUsage(name === 'corner' ? THREE.StaticDrawUsage : THREE.DynamicDrawUsage));
  attribute('position', at, 3); attribute('normal', normal, 3); attribute('sheet', sheet, 3); attribute('corner', corner, 2);
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  geometry.boundingSphere = new THREE.Sphere();
  const mesh = new THREE.Mesh(geometry, material(paints));
  mesh.name = 'swarm hull';
  mesh.visible = false;
  group.add(mesh);
  const held = new Float32Array(MOST), slot = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = [0, 1, 2, 3].map(() => new THREE.Vector3());
  const stands = new Uint8Array(512);
  let plates = null;
  return {
    mesh,
    update(s, alpha, dt) {
      const ship = s?.ship;
      if (!ship || s.shape === 'gone') { // it comes apart with its last order
        if (mesh.visible && s) for (let p = 0; p < MOST; p++) held[p] = 0;
        mesh.visible = false;
        return;
      }
      if (plates !== ship.plates) { // laid again: every sheet runs in afresh
        plates = ship.plates;
        held.fill(0);
      }
      const { px, py, pz, ox, oy, oz } = s;
      for (let j = 0; j < ship.slots.length; j++) {
        const i = ship.manned[j];
        s.slotAt(j, slot);
        stands[j] = i >= 0 && s.state[i] === 1 && s.thrown[i] <= 0 && (px[i] - slot.x) ** 2 + (py[i] - slot.y) ** 2 + (pz[i] - slot.z) ** 2 < NEAR * NEAR ? 1 : 0;
      }
      let n = 0;
      for (let p = 0; p < plates.length && p < MOST; p++) {
        const four = plates[p], part = ship.parted(four);
        const whole = !part && stands[four[0]] && stands[four[1]] && stands[four[2]] && stands[four[3]];
        held[p] = Math.min(1, Math.max(0, held[p] + (whole ? dt / SPREADS : -dt / TEARS)));
        if (held[p] <= 0) continue;
        let lit = 0;
        for (let k = 0; k < 4; k++) {
          const i = ship.manned[four[k]];
          if (i < 0) s.slotAt(four[k], c[k]); // it is gone: the sheet goes from where it was
          else {
            c[k].set(ox[i] + (px[i] - ox[i]) * alpha, oy[i] + (py[i] - oy[i]) * alpha, oz[i] + (pz[i] - oz[i]) * alpha);
            lit += s.tell[i] / 4;
          }
        }
        a.subVectors(c[2], c[0]);
        b.subVectors(c[3], c[1]);
        a.cross(b).normalize();
        const shade = ((p * 7) % 5) / 4;
        for (let k = 0; k < 4; k++) {
          const v = 12 * n + 3 * k;
          at[v] = c[k].x; at[v + 1] = c[k].y; at[v + 2] = c[k].z;
          normal[v] = a.x; normal[v + 1] = a.y; normal[v + 2] = a.z;
          sheet[v] = held[p]; sheet[v + 1] = lit; sheet[v + 2] = shade;
        }
        n++;
      }
      mesh.visible = n > 0;
      geometry.setDrawRange(0, 6 * n);
      for (const name of ['position', 'normal', 'sheet']) geometry.attributes[name].needsUpdate = true;
      geometry.boundingSphere.center.copy(s.bound);
      geometry.boundingSphere.radius = s.reach + 20;
    },
    dispose() {
      group.remove(mesh);
      geometry.dispose();
      mesh.material.dispose();
    },
  };
}
