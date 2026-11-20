// Parts-based ship designs as plain data, built from a kit of parts: bevelled hulls, outline plates (wings,
// fins), tapered fuselages, gun barrels with shrouds and cooling rings, engine nacelles with glowing nozzles.
// The player's three ships are worn and lopsided (a radiator on one side, an antenna on the other, patch
// panels, bolt-on boxes); the enemies are clean and mirrored, with glowing sensor eyes, and each enemy role
// has several designs. Proportions come from the rng, then the whole design is scaled so its bounding
// radius lands inside the role's range.
// Axes: forward = -Z, up = +Y, right = +X. Mirrored parts are listed once (x > 0).

export const ROLE_RADIUS = {
  wayfarer: [2.6, 3.2], interceptor: [2.3, 2.8], gunship: [3.3, 3.9], dart: [1.5, 2.5], strafer: [3, 4.5], rammer: [2, 3],
};

/**
 * One part. `shape` is box, wedge, cone, cylinder, sphere, chamfer (a bevelled box), plate (a flat
 * `outline` of [x, z] points around the part's centre), ring (a torus around Z: `size` is its outer width,
 * height and tube thickness) or disc (a face looking back along +Z). `taper` [x, y] narrows the part toward
 * its nose end (-Z) to that share of its width and height.
 */
const part = (kind, shape, size, pos, { rot = [0, 0, 0], mirror = false, material = 'body', taper = null, outline = null } = {}) => {
  const p = { kind, shape, size, pos, rot, mirror, material };
  if (taper) p.taper = taper;
  if (outline) p.outline = outline;
  return p;
};

const pair = (x, y, z) => [[x, y, z], [-x, y, z]];

/** A plate from an outline of [x, z] points (x right, z back) at height `y`, `t` thick; its centre is the outline's. */
function plate(kind, points, t, y, opts = {}) {
  const xs = points.map((p) => p[0]), zs = points.map((p) => p[1]);
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  return part(kind, 'plate', [x1 - x0, t, z1 - z0], [cx, y, cz], { ...opts, outline: points.map(([x, z]) => [x - cx, z - cz]) });
}

/** A strip of paint or armour `w` wide along the line from (x0, z0) to (x1, z1) at height `y`. */
function strip(kind, [x0, z0], [x1, z1], y, w, opts) {
  const dx = x1 - x0, dz = z1 - z0;
  return part(kind, 'chamfer', [Math.hypot(dx, dz), 0.03, w], [(x0 + x1) / 2, y, (z0 + z1) / 2], { ...opts, rot: [0, -Math.atan2(dz, dx), 0] });
}

/** A gun: a shroud at the back, cooling rings, the barrel and a muzzle. Returns the muzzle point (the gun mount). */
function cannon(parts, [x, y, z], len, r, { mirror = x > 0, rings = 3 } = {}) {
  const o = { mirror, material: 'dark' };
  parts.push(part('gun', 'cylinder', [r * 2.2, r * 2.2, len * 0.4], [x, y, z + len * 0.3], o));
  for (let k = 0; k < rings; k++) parts.push(part('gun', 'ring', [r * 2, r * 2, r * 0.45], [x, y, z + len * 0.02 - k * len * 0.12], o));
  parts.push(part('gun', 'cylinder', [r, r, len], [x, y, z], o));
  parts.push(part('gun', 'cylinder', [r * 1.45, r * 1.45, len * 0.08], [x, y, z - len * 0.48], o));
  return [x, y, z - len * 0.52];
}

/** An engine nacelle: a tapered can, an intake ring, a dark nozzle and a glowing face. Returns the exhaust point. */
function nacelle(parts, [x, y, z], rad, len, { mirror = x > 0, material = 'body', ring = 'accent', glow = true } = {}) {
  parts.push(part('engine', 'cylinder', [rad * 2, rad * 2, len], [x, y, z], { mirror, material, taper: [0.82, 0.82] }));
  parts.push(part('engine', 'ring', [rad * 1.95, rad * 1.95, rad * 0.28], [x, y, z - len * 0.45], { mirror, material: ring }));
  parts.push(part('engine', 'cylinder', [rad * 1.8, rad * 1.8, len * 0.12], [x, y, z + len * 0.52], { mirror, material: 'dark' }));
  if (glow) parts.push(part('nozzle', 'disc', [rad * 1.4, rad * 1.4, 0.01], [x, y, z + len * 0.585], { mirror, material: 'glow' }));
  return [x, y, z + len * 0.6];
}

/** `n` bolt-on boxes and cans ("greebles"), each placed by `place(r)` → [x, y, z]; on one side only unless `mirror`. */
function greebles(r, parts, n, place, { material = 'dark', mirror = false } = {}) {
  for (let i = 0; i < n; i++) {
    const [x, y, z] = place(r);
    const w = r.range(0.06, 0.22), h = r.range(0.04, 0.12), d = r.range(0.1, 0.45);
    const can = r.chance(0.25);
    parts.push(part('greeble', can ? 'cylinder' : 'chamfer', can ? [w, w, d] : [w, h, d], [x, y + (can ? w : h) * 0.5, z], { material, mirror }));
  }
}

/** A worn ship's one-sided kit: a radiator fin on side `s`, an antenna on the other, and patch panels. */
function lopsided(r, parts, s, { finAt, antennaAt, patches }) {
  const [fx, fy, fz] = finAt;
  parts.push(part('fin', 'chamfer', [0.06, r.range(0.55, 0.85), r.range(1.1, 1.6)], [s * fx, fy, fz], { rot: [0, 0, -s * 0.28], material: 'accent' }));
  const [ax, ay, az] = antennaAt, mast = r.range(0.6, 1.0);
  parts.push(part('antenna', 'cylinder', [0.05, 0.05, mast], [-s * ax, ay + mast / 2, az], { rot: [Math.PI / 2, 0, 0], material: 'dark' }));
  parts.push(part('antenna', 'sphere', [0.1, 0.1, 0.1], [-s * ax, ay + mast, az], { material: 'dark' }));
  for (const [x, y, z, w, h, d] of patches) parts.push(part('patch', 'chamfer', [w, h, d], [x, y, z], { material: 'patch' }));
}

// ---------- your ships ----------

/** The starter ship: a bevelled wedge with intakes, a low swept wing with wingtip cannons, twin nacelles. */
function wayfarerDesign(r) {
  const len = r.range(5.6, 6.6), w = r.range(1.25, 1.5), h = r.range(0.85, 1.05);
  const span = r.range(2.5, 3.1), sweep = r.range(0.35, 0.6);
  const parts = [
    part('hull', 'chamfer', [w, h, len], [0, 0, 0], { taper: [0.32, 0.45] }),
    part('keel', 'chamfer', [w * 0.65, h * 0.36, len * 0.7], [0, -h * 0.55, len * 0.1], { material: 'dark', taper: [0.4, 0.4] }),
    part('cockpit', 'sphere', [w * 0.7, h * 0.72, len * 0.34], [0, h * 0.42, -len * 0.2], { material: 'glass' }),
    part('cockpit', 'chamfer', [0.05, 0.05, len * 0.3], [0, h * 0.78, -len * 0.2], { material: 'dark' }),
    part('cockpit', 'chamfer', [0.05, 0.05, len * 0.28], [w * 0.17, h * 0.68, -len * 0.2], { mirror: true, material: 'dark' }),
    part('intake', 'chamfer', [0.38, 0.46, 1.2], [w * 0.6, h * 0.08, -len * 0.06], { mirror: true, material: 'accent' }),
    part('intake', 'box', [0.26, 0.32, 0.05], [w * 0.6, h * 0.08, -len * 0.06 - 0.61], { mirror: true, material: 'dark' }),
  ];
  const root = w * 0.4, lead = [root, -0.4], tipLead = [root + span * 0.92, -0.4 + span * sweep];
  const tipTrail = [root + span, tipLead[1] + 0.7], trail = [root, len * 0.33];
  parts.push(plate('wing', [lead, tipLead, tipTrail, trail], 0.12, -h * 0.22, { mirror: true }));
  parts.push(part('fin', 'chamfer', [0.08, 0.6, 0.75], [tipTrail[0] - 0.06, -h * 0.45, (tipLead[1] + tipTrail[1]) / 2], { rot: [0, 0, 0.35], mirror: true, material: 'accent' }));
  if (r.chance(0.7)) parts.push(strip('wing', [lead[0] + 0.15, lead[1] + 0.1], [tipLead[0] - 0.1, tipLead[1] + 0.1], -h * 0.22 + 0.08, 0.18, { mirror: true, material: 'accent' }));
  const gun = cannon(parts, [tipLead[0] - 0.25, -h * 0.12, tipLead[1] - 0.5], 1.9, 0.065);
  const ex = w * 0.8, ez = len * 0.3;
  parts.push(part('pylon', 'chamfer', [0.5, 0.18, 1.4], [w * 0.55, 0.02, ez], { mirror: true }));
  const engine = nacelle(parts, [ex, 0.06, ez], 0.44, 2.4);
  const s = r.chance(0.5) ? 1 : -1;
  lopsided(r, parts, s, {
    finAt: [w * 0.3, h * 0.78, len * 0.27],
    antennaAt: [w * 0.26, h * 0.45, len * 0.16],
    patches: [
      [-s * (w * 0.5 + 0.02), h * 0.05, r.range(0, len * 0.22), 0.05, h * 0.5, r.range(0.7, 1.1)],
      [r.range(-0.2, 0.2), h * 0.5, r.range(len * 0.26, len * 0.38), r.range(0.4, 0.6), 0.05, 0.6],
    ],
  });
  greebles(r, parts, r.int(10, 16), (q) => [q.range(-w * 0.28, w * 0.28), h * 0.46, q.range(len * 0.1, len * 0.45)]);
  greebles(r, parts, r.int(3, 6), (q) => [(q.chance(0.5) ? 1 : -1) * q.range(ex - 0.2, ex + 0.2), 0.48, q.range(ez - 0.8, ez + 0.9)], { material: 'body' });
  return { design: 'wayfarer', parts, engines: pair(...engine), guns: pair(...gun) };
}

/** Long and narrow: a needle fuselage, a long low canopy, steep delta wings, one big engine, twin chin guns, canted fins. */
function interceptorDesign(r) {
  const len = r.range(6.8, 7.8), w = r.range(0.85, 1.05), h = r.range(0.62, 0.78);
  const span = r.range(2.1, 2.7), sweep = r.range(1.1, 1.5);
  const parts = [
    part('hull', 'chamfer', [w, h, len], [0, 0, 0], { taper: [0.18, 0.3] }),
    part('cockpit', 'sphere', [w * 0.62, h * 0.7, len * 0.3], [0, h * 0.4, -len * 0.18], { material: 'glass' }),
    part('cockpit', 'chamfer', [0.05, 0.05, len * 0.26], [0, h * 0.74, -len * 0.18], { material: 'dark' }),
    part('spine', 'chamfer', [w * 0.4, h * 0.3, len * 0.42], [0, h * 0.55, len * 0.18], { material: 'accent', taper: [0.5, 0.6] }),
  ];
  const root = w * 0.42, lead = [root, -len * 0.06], tip = [root + span, lead[1] + span * sweep];
  parts.push(plate('wing', [lead, tip, [tip[0], tip[1] + 0.45], [root, len * 0.42]], 0.09, -h * 0.1, { mirror: true }));
  parts.push(plate('fin', [[0, 0], [0.12, 0.9], [0.06, 1.25], [-0.06, 1.05]], 0.05, h * 0.5 + 0.35, { mirror: true, material: 'accent', rot: [0, 0, -0.45] }));
  parts[parts.length - 1].pos[0] = w * 0.32;
  parts[parts.length - 1].pos[2] = len * 0.3;
  if (r.chance(0.6)) parts.push(plate('canard', [[root, -len * 0.32], [root + 0.55, -len * 0.26], [root + 0.55, -len * 0.22], [root, -len * 0.2]], 0.05, 0, { mirror: true, material: 'accent' }));
  const gun = cannon(parts, [w * 0.42, -h * 0.32, -len * 0.26], 1.5, 0.055, { rings: 2 });
  const engine = nacelle(parts, [0, 0, len * 0.47], 0.52, 1.4, { material: 'dark' });
  const s = r.chance(0.5) ? 1 : -1;
  lopsided(r, parts, s, {
    finAt: [w * 0.12, h * 0.75, len * 0.12],
    antennaAt: [w * 0.22, h * 0.4, -len * 0.02],
    patches: [[s * r.range(root + 0.5, root + span * 0.6), -h * 0.1 + 0.06, r.range(len * 0.1, len * 0.28), r.range(0.35, 0.6), 0.04, r.range(0.4, 0.7)]],
  });
  parts.push(part('pod', 'cylinder', [0.22, 0.22, 1.1], [-s * (root + span * 0.55), -h * 0.1 - 0.12, len * 0.18], { material: 'dark' }));
  greebles(r, parts, r.int(8, 12), (q) => [q.range(-w * 0.3, w * 0.3), h * 0.45, q.range(len * 0.0, len * 0.4)]);
  return { design: 'interceptor', parts, engines: [engine], guns: pair(...gun) };
}

/** Broad and bulky: an armoured box hull, a framed canopy, stub wings carrying engine pods with guns, chin guns, twin rear engines. */
function gunshipDesign(r) {
  const len = r.range(4.6, 5.4), w = r.range(2.2, 2.7), h = r.range(1.1, 1.4);
  const podR = r.range(0.5, 0.62), podL = r.range(2.8, 3.4), podX = w * 0.5 + podR + r.range(0.6, 0.9);
  const podY = -h * 0.1, podZ = len * 0.08;
  const parts = [
    part('hull', 'chamfer', [w, h, len], [0, 0, 0], { taper: [0.7, 0.75] }),
    part('cockpit', 'chamfer', [w * 0.46, h * 0.36, len * 0.24], [0, h * 0.56, -len * 0.24], { material: 'glass', taper: [0.8, 0.6] }),
    part('cockpit', 'chamfer', [w * 0.5, 0.06, 0.06], [0, h * 0.75, -len * 0.18], { material: 'dark' }),
    part('cockpit', 'chamfer', [0.06, h * 0.36, 0.06], [w * 0.22, h * 0.58, -len * 0.3], { mirror: true, material: 'dark' }),
    part('armour', 'chamfer', [w * 1.04, 0.14, len * 0.55], [0, h * 0.5, len * 0.12], { material: 'accent' }),
    part('wing', 'chamfer', [podX - w * 0.45, 0.28, r.range(1.3, 1.7)], [(podX + w * 0.45) / 2, podY, podZ], { mirror: true }),
  ];
  const pod = nacelle(parts, [podX, podY, podZ], podR, podL, { material: 'accent', ring: 'dark' });
  const podGun = cannon(parts, [podX, podY - podR * 0.3, podZ - podL * 0.5 - 0.45], 1.3, 0.09, { rings: 2 });
  const chin = cannon(parts, [w * 0.3, -h * 0.48, -len * 0.48], 1.2, 0.08, { rings: 2 });
  const rear = nacelle(parts, [w * 0.28, 0, len * 0.5], 0.42, 0.9, { material: 'dark', ring: 'accent' });
  const s = r.chance(0.5) ? 1 : -1;
  lopsided(r, parts, s, {
    finAt: [w * 0.36, h * 0.82, len * 0.26],
    antennaAt: [w * 0.3, h * 0.57, -len * 0.04],
    patches: [
      [-s * (w * 0.5 + 0.02), r.range(-h * 0.2, h * 0.15), r.range(-len * 0.2, len * 0.2), 0.05, h * 0.45, r.range(0.8, 1.3)],
      [s * r.range(w * 0.1, w * 0.35), h * 0.58, r.range(len * 0.05, len * 0.3), r.range(0.4, 0.7), 0.05, r.range(0.5, 0.8)],
    ],
  });
  if (r.chance(0.5)) parts.push(part('radiator', 'chamfer', [0.05, 0.5, 1.0], [-s * (podX - 0.2), podY + podR + 0.25, podZ + 0.4], { material: 'dark' }));
  greebles(r, parts, r.int(12, 18), (q) => [q.range(-w * 0.4, w * 0.4), h * 0.57, q.range(-len * 0.1, len * 0.4)]);
  return {
    design: 'gunship', parts,
    engines: [...pair(...rear), ...pair(...pod)],
    guns: [...pair(...podGun), ...pair(...chin)],
  };
}

// ---------- the enemies' ships ----------

/** A sensor eye: a glowing slit `w` wide. */
const eye = (w, pos, opts = {}) => part('eye', 'box', [w, w * 0.2, 0.04], pos, { material: 'glow', ...opts });

/** A flat engine slit: a glowing face with no can, for flat hulls. Returns the exhaust point. */
function slit(parts, [x, y, z], w, h) {
  parts.push(part('nozzle', 'box', [w, h, 0.04], [x, y, z], { mirror: x > 0, material: 'glow' }));
  return [x, y, z + 0.06];
}

/** A flat arrowhead split into two prongs at the front, with one eye in the notch. */
function arrowheadDart(r) {
  const L = r.range(3.6, 4.4), W = r.range(1.3, 1.8);
  const parts = [plate('hull', [[0.25, -L * 0.38], [0.8, -L * 0.52], [W, L * 0.12], [W * 0.5, L * 0.5], [-W * 0.5, L * 0.5], [-W, L * 0.12], [-0.8, -L * 0.52], [-0.25, -L * 0.38]], 0.34, 0)];
  parts.push(part('prong', 'chamfer', [0.3, 0.26, 1.9], [0.62, 0, -L * 0.72], { mirror: true, material: 'accent', taper: [0.25, 0.25] }));
  parts.push(part('spine', 'chamfer', [0.55, 0.32, L * 0.7], [0, 0.28, L * 0.05], { material: 'dark', taper: [0.45, 0.45] }));
  parts.push(part('brow', 'chamfer', [0.5, 0.18, 0.3], [0, 0.05, -L * 0.36], { material: 'dark' }));
  parts.push(eye(0.36, [0, 0.05, -L * 0.36 - 0.17]));
  parts.push(plate('fin', [[0, 0], [0.12, 0.9], [0.06, 1.2], [-0.06, 1.0]], 0.05, 0.3, { mirror: true, material: 'accent', rot: [0, 0, -0.55] }));
  parts[parts.length - 1].pos[0] = 0.55;
  parts[parts.length - 1].pos[2] = L * 0.18;
  for (let i = 0; i < r.int(1, 3); i++) parts.push(part('panel', 'chamfer', [r.range(0.2, 0.4), 0.04, r.range(0.3, 0.7)], [r.range(0.45, W * 0.6), 0.19, r.range(-L * 0.1, L * 0.3)], { mirror: true, material: 'accent' }));
  const gun = [0.62, -0.04, -L * 0.72 - 1.0];
  parts.push(part('gun', 'cylinder', [0.1, 0.1, 0.4], [gun[0], gun[1], gun[2] + 0.2], { mirror: true, material: 'dark' }));
  const engine = slit(parts, [0.36, 0, L * 0.5], 0.38, 0.09);
  return { design: 'arrowhead', parts, engines: pair(...engine), guns: pair(...gun) };
}

/** A needle: a long tapered can with a ring of sensors at its tip, cruciform fins and one engine. */
function needleDart(r) {
  const L = r.range(4.2, 5.2), d = r.range(0.55, 0.75);
  const parts = [
    part('hull', 'cylinder', [d, d, L], [0, 0, 0], { taper: [0.25, 0.25] }),
    part('collar', 'ring', [d * 1.05, d * 1.05, 0.08], [0, 0, -L * 0.1], { material: 'accent' }),
    part('collar', 'ring', [d * 1.08, d * 1.08, 0.08], [0, 0, L * 0.2], { material: 'accent' }),
    eye(0.18, [0, 0.07, -L * 0.48]),
  ];
  const fin = [[0, 0], [r.range(0.7, 1.0), r.range(0.5, 0.8)], [r.range(0.7, 1.0), r.range(0.9, 1.2)], [0, 1.0]];
  const fz = L * 0.32;
  parts.push(plate('fin', fin.map(([x, z]) => [x + d * 0.4, z]), 0.05, 0, { mirror: true, material: 'accent' }));
  parts[parts.length - 1].pos[2] += fz - 0.5;
  parts.push(plate('fin', [[-0.025, 0], [0.025, 0], [0.025, 1.0], [-0.025, 1.0]], r.range(0.6, 0.9), d * 0.4 + 0.35, { material: 'accent' }));
  parts[parts.length - 1].pos[2] += fz - 0.5;
  parts.push(part('gun', 'cylinder', [0.09, 0.09, 1.1], [d * 0.45, -d * 0.2, -L * 0.18], { mirror: true, material: 'dark' }));
  const engine = nacelle(parts, [0, 0, L * 0.5 + 0.2], d * 0.45, 0.6, { material: 'dark', ring: 'accent' });
  return { design: 'needle', parts, engines: [engine], guns: pair(d * 0.45, -d * 0.2, -L * 0.18 - 0.6) };
}

/** A crescent: a wing curving forward to two gun tips, a pod in its middle with the eye, twin slits. */
function crescentDart(r) {
  const S = r.range(1.8, 2.3), D = r.range(1.0, 1.4);
  const curve = [];
  for (let i = 0; i <= 5; i++) {
    const a = (i / 5) * (Math.PI / 2);
    curve.push([Math.sin(a) * S, -Math.cos(a) * D * 0.2 + (1 - Math.cos(a)) * -D + D * 0.6]);
  }
  const outer = curve.map(([x, z]) => [x, z]);
  const inner = curve.slice().reverse().map(([x, z]) => [x * 0.7, z + 0.55]);
  const half = [...outer, ...inner].filter(([x]) => x > 0.01);
  const parts = [plate('wing', half, 0.16, 0, { mirror: true })];
  parts.push(part('hull', 'chamfer', [0.7, 0.45, 1.8], [0, 0.05, 0.2], { material: 'dark', taper: [0.5, 0.6] }));
  parts.push(part('canopy', 'chamfer', [0.45, 0.2, 0.7], [0, 0.32, -0.2], { material: 'accent' }));
  parts.push(eye(0.3, [0, 0.08, -0.72]));
  const tip = half.reduce((a, b) => (b[1] < a[1] ? b : a));
  const gun = [tip[0] - 0.05, 0, tip[1] - 0.25];
  parts.push(part('gun', 'cylinder', [0.1, 0.1, 0.6], [gun[0], 0, gun[2] + 0.3], { mirror: true, material: 'dark' }));
  const engine = slit(parts, [0.18, 0.05, 1.12], 0.22, 0.1);
  return { design: 'crescent', parts, engines: pair(...engine), guns: pair(...gun) };
}

/** A broad blade of a wing behind an armoured pod with three stacked eyes, gun pods at the tips. */
function bladeStrafer(r) {
  const S = r.range(3.4, 4.0), C = r.range(1.6, 2.0);
  const parts = [plate('wing', [[0, -0.9], [S, C * 0.55], [S * 0.95, C * 0.85], [0.95, C * 0.5], [0, C * 0.8], [-0.95, C * 0.5], [-S * 0.95, C * 0.85], [-S, C * 0.55]], 0.22, 0)];
  parts.push(part('hull', 'chamfer', [1.15, 0.85, 3.2], [0, 0.22, 0], { material: 'accent', taper: [0.5, 0.7] }));
  parts.push(part('spine', 'chamfer', [0.8, 0.4, 2.4], [0, 0.72, 0.4], { material: 'dark', taper: [0.5, 0.5] }));
  for (let k = 0; k < 3; k++) parts.push(eye(0.22, [0, 0.42 - k * 0.12, -1.6 + k * 0.02]));
  parts.push(part('gun', 'cylinder', [0.32, 0.32, 1.7], [S * 0.88, 0, C * 0.3], { mirror: true, material: 'dark', taper: [0.6, 0.6] }));
  parts.push(plate('fin', [[0, 0], [0.1, 0.4], [0.05, 1.3], [-0.05, 1.1]], 0.05, 0.35, { mirror: true, material: 'accent', rot: [0, 0, Math.PI / 2] }));
  parts[parts.length - 1].pos[0] = 1.6;
  for (let i = 0; i < r.int(2, 4); i++) parts.push(part('panel', 'chamfer', [r.range(0.25, 0.5), 0.04, r.range(0.2, 0.4)], [r.range(0.9, S * 0.75), 0.13, r.range(0.3, C * 0.55)], { mirror: true, material: 'dark', rot: [0, -0.5, 0] }));
  const engine = slit(parts, [0.32, 0.25, 1.62], 0.5, 0.06);
  const gun = [S * 0.88, 0, C * 0.3 - 0.9];
  return { design: 'blade', parts, engines: pair(...engine), guns: pair(...gun) };
}

/** Twin booms joined by a wing, a pod between them with a visor of eyes, guns in the boom fronts. */
function twinBoomStrafer(r) {
  const bx = r.range(1.5, 1.9), bl = r.range(3.6, 4.4), pl = r.range(2.2, 2.8);
  const parts = [
    part('hull', 'chamfer', [1.0, 0.8, pl], [0, 0, -0.3], { material: 'accent', taper: [0.55, 0.6] }),
    part('visor', 'chamfer', [0.8, 0.22, 0.1], [0, 0.12, -0.3 - pl * 0.5 + 0.05], { material: 'dark' }),
    eye(0.18, [0.22, 0.12, -0.3 - pl * 0.5 - 0.01], { mirror: true }),
    eye(0.18, [0, 0.12, -0.3 - pl * 0.5 - 0.01]),
    part('boom', 'chamfer', [0.55, 0.55, bl], [bx, 0, 0.2], { mirror: true, taper: [0.7, 0.7] }),
    part('wing', 'chamfer', [bx * 2 - 0.4, 0.14, 1.3], [0, -0.05, 0.6], {}),
    part('fin', 'chamfer', [0.06, 0.9, 1.0], [bx, 0.65, bl * 0.35], { mirror: true, material: 'accent' }),
  ];
  const gun = cannon(parts, [bx, 0, 0.2 - bl * 0.5 - 0.5], 1.1, 0.08, { rings: 2 });
  const engine = nacelle(parts, [bx, 0, 0.2 + bl * 0.5 + 0.25], 0.3, 0.55, { material: 'dark' });
  if (r.chance(0.5)) parts.push(part('panel', 'chamfer', [0.5, 0.04, 0.6], [bx * 0.5, 0.04, 0.6], { mirror: true, material: 'dark' }));
  return { design: 'twinboom', parts, engines: pair(...engine), guns: pair(...gun) };
}

/** A pod inside a ring of wing, guns where the ring crosses its sides, a ring of eyes around the pod's face. */
function ringWingStrafer(r) {
  const R = r.range(2.2, 2.7), pl = r.range(2.4, 3.0);
  const parts = [
    part('hull', 'chamfer', [1.1, 1.1, pl], [0, 0, 0], { material: 'accent', taper: [0.55, 0.55] }),
    part('wing', 'ring', [R * 2, R * 2, 0.34], [0, 0, 0.3]),
    part('strut', 'chamfer', [R - 0.5, 0.16, 0.5], [(R + 0.5) / 2, 0, 0.3], { mirror: true, material: 'dark' }),
    part('strut', 'chamfer', [0.16, R - 0.5, 0.5], [0, (R + 0.5) / 2, 0.3], { material: 'dark' }),
    part('strut', 'chamfer', [0.16, R - 0.5, 0.5], [0, -(R + 0.5) / 2, 0.3], { material: 'dark' }),
    part('face', 'ring', [0.7, 0.7, 0.08], [0, 0, -pl * 0.5 - 0.02], { material: 'dark' }),
    eye(0.16, [0, 0, -pl * 0.5 - 0.04]),
  ];
  const gun = [R, 0, 0.3 - 1.0];
  parts.push(part('gun', 'cylinder', [0.26, 0.26, 1.2], [R, 0, 0.3 - 0.4], { mirror: true, material: 'dark', taper: [0.6, 0.6] }));
  const engine = nacelle(parts, [0, 0, pl * 0.5 + 0.2], 0.4, 0.6, { material: 'dark' });
  if (r.chance(0.5)) parts.push(part('fin', 'chamfer', [0.06, 0.6, 0.8], [0, R + 0.25, 0.4], { material: 'accent' }));
  return { design: 'ringwing', parts, engines: [engine], guns: pair(...gun) };
}

/** A spiked ball: an armoured core with its heart glowing through, a spike ahead, side horns. */
function spikeBallRammer(r) {
  const w = r.range(1.4, 1.9), h = r.range(1.2, 1.6), l = r.range(1.8, 2.4);
  const spikeD = r.range(0.6, 0.9), spikeL = r.range(1.8, 2.8);
  const parts = [
    part('hull', 'sphere', [w, h, l], [0, 0, 0]),
    part('spike', 'cone', [spikeD, spikeD, spikeL], [0, 0, -(l * 0.5 + spikeL * 0.45)], { material: 'accent' }),
    part('core', 'sphere', [h * 0.62, h * 0.62, h * 0.62], [0, 0, -l * 0.32], { material: 'glow' }),
    part('armour', 'chamfer', [0.2, h * 0.8, l * 0.7], [w * 0.5, 0, 0], { mirror: true, material: 'accent' }),
    part('armour', 'chamfer', [w * 0.7, 0.18, l * 0.6], [0, h * 0.5, 0.05], { material: 'dark' }),
    part('spike', 'cone', [0.3, 0.3, r.range(0.6, 1.1)], [w * 0.45, 0, -l * 0.4], { rot: [0, 0.4, 0], mirror: true, material: 'dark' }),
  ];
  const engine = nacelle(parts, [0, 0, l * 0.5 + 0.2], 0.55, 0.7, { material: 'dark' });
  return { design: 'spikeball', parts, engines: [engine], guns: [] };
}

/** A wedge ram: a heavy tapered hull with a ram plate at its nose, the core glowing in a slot, twin engines. */
function wedgeRammer(r) {
  const w = r.range(1.8, 2.3), h = r.range(0.9, 1.2), l = r.range(3.0, 3.6);
  const parts = [
    part('hull', 'chamfer', [w, h, l], [0, 0, 0], { taper: [0.55, 0.5] }),
    part('spike', 'chamfer', [w * 0.75, h * 0.7, 0.5], [0, 0, -l * 0.5 - 0.2], { material: 'accent', taper: [0.4, 0.3] }),
    part('spike', 'cone', [0.25, 0.25, 0.9], [w * 0.3, -h * 0.15, -l * 0.5 - 0.5], { mirror: true, material: 'dark' }),
    part('slot', 'chamfer', [w * 0.5, 0.16, l * 0.35], [0, h * 0.45, -l * 0.05], { material: 'dark' }),
    part('core', 'box', [w * 0.36, 0.06, l * 0.28], [0, h * 0.54, -l * 0.05], { material: 'glow' }),
    part('armour', 'chamfer', [0.16, h * 0.7, l * 0.6], [w * 0.47, 0, 0.1], { mirror: true, material: 'accent' }),
  ];
  const engine = nacelle(parts, [w * 0.28, 0, l * 0.5 + 0.2], 0.38, 0.6, { material: 'dark' });
  return { design: 'wedge', parts, engines: pair(...engine), guns: [] };
}

const DESIGNS = {
  wayfarer: [wayfarerDesign], interceptor: [interceptorDesign], gunship: [gunshipDesign],
  dart: [arrowheadDart, needleDart, crescentDart],
  strafer: [bladeStrafer, twinBoomStrafer, ringWingStrafer],
  rammer: [spikeBallRammer, wedgeRammer],
};

const scale3 = (v, s) => [v[0] * s, v[1] * s, v[2] * s];

export function planShip(rng, role) {
  const { design, parts, engines, guns } = rng.pick(DESIGNS[role])(rng);
  const natural = Math.max(...parts.map((p) => Math.hypot(...p.pos) + Math.max(...p.size) / 2));
  const [lo, hi] = ROLE_RADIUS[role];
  const radius = rng.range(lo, hi);
  const s = radius / natural;
  return {
    role,
    design,
    radius,
    parts: parts.map((p) => {
      const scaled = { ...p, size: scale3(p.size, s), pos: scale3(p.pos, s) };
      if (p.outline) scaled.outline = p.outline.map(([x, z]) => [x * s, z * s]);
      return scaled;
    }),
    engines: engines.map((e) => scale3(e, s)),
    guns: guns.map((g) => scale3(g, s)),
  };
}
