// Scratch: the Snare's plan (its open claws along -Z, the tear held between them): three claws a third of a turn apart
// on a yoke at the head of a long spine. Its solids, its parts, and the points its picture is lofted through.
import { Quaternion, Vector3, Matrix4 } from 'three';

/** A claw's joints in its own plane, (out from the axis, along z): hinge, shoulder, elbow, forearm, wrist, tip. */
export const CLAW = Object.freeze({ hinge: [34, 6], shoulder: [78, -14], elbow: [138, -84], fore: [140, -146], wrist: [104, -204], tip: [58, -236] });
export const CLAW_ANGLES = Object.freeze([90, 212, 328].map((d) => (d * Math.PI) / 180));
export const TEAR_Z = -232;
export const clawPoint = (angle, [r, z], side = 0) => new Vector3(Math.cos(angle) * r - Math.sin(angle) * side, Math.sin(angle) * r + Math.cos(angle) * side, z);

function bar(part, a, b, w, h) {
  const d = b.clone().sub(a), z = d.clone().normalize(), x = new Vector3().crossVectors(new Vector3(-b.y, b.x, 0).normalize(), z).normalize(), y = new Vector3().crossVectors(z, x);
  return { type: 'box', part, center: a.clone().add(b).multiplyScalar(0.5).toArray(), half: [w / 2, h / 2, d.length() / 2], turn: new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z)) };
}
const box = (part, center, half) => ({ type: 'box', part, center, half, turn: null });

export function snareSolids() {
  const s = [box('spine', [0, 0, 120], [13, 13, 120]), box('reactor', [0, 0, 262], [34, 28, 40]), box('cab', [0, 28, 78], [11, 13, 22]), box('yoke', [0, 0, 4], [36, 36, 20])];
  for (const a of CLAW_ANGLES) {
    const p = Object.fromEntries(Object.entries(CLAW).map(([k, v]) => [k, clawPoint(a, v)]));
    s.push(bar('arm', p.hinge, p.shoulder, 26, 26), bar('arm', p.shoulder, p.elbow, 28, 24), bar('talon', p.elbow, p.fore, 30, 26), bar('talon', p.fore, p.wrist, 26, 22), bar('talon', p.wrist, p.tip, 16, 14));
  }
  return s;
}
/** What breaks: the joint of each claw, on its elbow. */
export const snareMounts = () => CLAW_ANGLES.map((a) => ({ kind: 'firenode', section: 0, pos: clawPoint(a, [150, -92]).toArray(), normal: [Math.cos(a), Math.sin(a), 0] }));

/** As a capital's plan (scratch: the world's own capital code flies it), so its solids, its parts and the gate's room all work. */
export const SNARE = {
  design: 'snare', side: 'hegemony', name: 'Snare', length: 560, solids: snareSolids(), bays: [], doors: [], rings: [], terraces: [], engines: [], mounts: [], partMounts: snareMounts(),
  sections: [{ name: 'CLAWS', z: -92 }], fireEvery: {}, guns: [], core: [0, 0, 0],
  colors: { hull: 0x868d96, stripe: 0xc98f3e, engine: 0xffc860, bay: 0x15171b, bayGlow: 0x3a2a14, trim: 0x565d66, gun: 0x86684a, panel: 0x1c1f24, window: 0xffd89a, port: 0xff4636, starboard: 0x3cff78, marker: 0xffb050 },
  fill: 0.18, partColors: { body: 0xd8a04c, accent: 0x7a2420, dark: 0x1c1d20, glow: 0xffa21e, rim: 0xffa21e },
};
