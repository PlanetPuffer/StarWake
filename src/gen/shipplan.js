// Parts-based ship designs as plain data. Each design (the player's three ships
// and the enemy roles) has its own silhouette rules; proportions come from the rng, then the whole design is scaled so its
// bounding radius lands inside the role's range.
// Axes: forward = -Z, up = +Y, right = +X. Mirrored parts are listed once (x > 0).

export const ROLE_RADIUS = {
  wayfarer: [2.6, 3.2], interceptor: [2.3, 2.8], gunship: [3.3, 3.9], dart: [1.5, 2.5], strafer: [3, 4.5], rammer: [2, 3],
};

const part = (kind, shape, size, pos, { rot = [0, 0, 0], mirror = false, material = 'body' } = {}) =>
  ({ kind, shape, size, pos, rot, mirror, material });

const pair = (x, y, z) => [[x, y, z], [-x, y, z]];

/** The starter ship: an all-round wedge with swept wings, twin engines and a gun on each wing. */
function wayfarerDesign(r) {
  const len = r.range(3.6, 4.6), w = r.range(0.9, 1.3), h = r.range(0.55, 0.8);
  const span = r.range(1.6, 2.4), chord = r.range(1.0, 1.5), sweep = r.range(0.2, 0.55);
  const wingX = w * 0.5 + span * 0.45, wingZ = len * 0.12;
  const gunX = w * 0.5 + span * 0.25, gunZ = wingZ - chord * 0.55;
  const engX = w * 0.32;
  const parts = [
    part('hull', 'wedge', [w, h, len], [0, 0, 0]),
    part('cockpit', 'sphere', [w * 0.55, h * 0.75, len * 0.28], [0, h * 0.42, -len * 0.16], { material: 'glow' }),
    part('wing', 'box', [span, 0.12, chord], [wingX, -h * 0.12, wingZ], { rot: [0, -sweep, 0], mirror: true }),
    part('engine', 'cylinder', [0.38, 0.38, 0.9], [engX, 0, len * 0.46], { mirror: true, material: 'dark' }),
    part('gun', 'cylinder', [0.12, 0.12, 1.0], [gunX, -h * 0.12, gunZ], { mirror: true, material: 'dark' }),
    part('fin', 'box', [0.1, r.range(0.6, 1.0), 0.9], [0, h * 0.5 + 0.3, len * 0.33], { material: 'accent' }),
  ];
  if (r.chance(0.6)) parts.push(part('hull', 'box', [w * 1.02, 0.08, len * 0.5], [0, h * 0.28, len * 0.05], { material: 'accent' }));
  return { parts, engines: pair(engX, 0, len * 0.46 + 0.45), guns: pair(gunX, -h * 0.12, gunZ - 0.5) };
}

/** Long and narrow: thin, steeply swept wings, one big engine, twin nose guns and canted fins. */
function interceptorDesign(r) {
  const len = r.range(4.6, 5.6), w = r.range(0.6, 0.8), h = r.range(0.45, 0.6);
  const span = r.range(1.8, 2.6), chord = r.range(0.7, 1.0), sweep = r.range(0.6, 0.9);
  const wingX = w * 0.5 + span * 0.42, wingZ = len * 0.22;
  const gunX = w * 0.5 + 0.15, gunZ = -len * 0.2;
  const parts = [
    part('hull', 'wedge', [w, h, len], [0, 0, 0]),
    part('cockpit', 'sphere', [w * 0.6, h * 0.8, len * 0.22], [0, h * 0.4, -len * 0.12], { material: 'glow' }),
    part('wing', 'wedge', [span, 0.08, chord], [wingX, 0, wingZ], { rot: [0, -sweep, 0], mirror: true }),
    part('engine', 'cylinder', [0.5, 0.5, 1.1], [0, 0, len * 0.47], { material: 'dark' }),
    part('gun', 'cylinder', [0.1, 0.1, 1.2], [gunX, -h * 0.2, gunZ], { mirror: true, material: 'dark' }),
    part('fin', 'box', [0.08, r.range(0.5, 0.8), 0.8], [w * 0.35, h * 0.5 + 0.25, len * 0.36], { rot: [0, 0, -0.35], mirror: true, material: 'accent' }),
  ];
  if (r.chance(0.5)) parts.push(part('wing', 'box', [r.range(0.5, 0.8), 0.06, 0.35], [w * 0.5 + 0.2, 0, -len * 0.3], { rot: [0, -0.4, 0], mirror: true, material: 'accent' }));
  return { parts, engines: [[0, 0, len * 0.47 + 0.55]], guns: pair(gunX, -h * 0.2, gunZ - 0.6) };
}

/** Broad and bulky: a boxy hull, short thick wings carrying engine pods, twin rear engines and four guns. */
function gunshipDesign(r) {
  const len = r.range(3.2, 3.8), w = r.range(1.6, 2.1), h = r.range(0.8, 1.1);
  const podR = r.range(0.4, 0.55), podL = r.range(2.2, 2.8), podX = w * 0.5 + podR + r.range(0.3, 0.6);
  const chord = r.range(1.2, 1.6), podY = -h * 0.1, podZ = len * 0.1;
  const podGunZ = podZ - podL * 0.5 - 0.3, chinGunX = w * 0.3, chinGunY = -h * 0.45, chinGunZ = -len * 0.5;
  const parts = [
    part('hull', 'box', [w, h, len], [0, 0, 0]),
    part('cockpit', 'box', [w * 0.5, h * 0.4, len * 0.25], [0, h * 0.55, -len * 0.22], { material: 'glow' }),
    part('wing', 'box', [podX, 0.25, chord], [podX * 0.5, podY, podZ], { mirror: true }),
    part('engine', 'cylinder', [podR * 2, podR * 2, podL], [podX, podY, podZ], { mirror: true, material: 'accent' }),
    part('engine', 'cylinder', [0.45, 0.45, 0.8], [w * 0.28, 0, len * 0.5], { mirror: true, material: 'dark' }),
    part('gun', 'cylinder', [0.16, 0.16, 1.0], [podX, podY - podR * 0.2, podGunZ], { mirror: true, material: 'dark' }),
    part('gun', 'cylinder', [0.14, 0.14, 0.9], [chinGunX, chinGunY, chinGunZ], { mirror: true, material: 'dark' }),
    part('hull', 'box', [w * 1.04, 0.12, len * 0.6], [0, h * 0.5, len * 0.05], { material: 'accent' }),
  ];
  if (r.chance(0.5)) parts.push(part('fin', 'box', [0.14, r.range(0.5, 0.8), len * 0.35], [w * 0.38, h * 0.5 + 0.25, len * 0.3], { mirror: true, material: 'accent' }));
  return {
    parts,
    engines: [...pair(w * 0.28, 0, len * 0.5 + 0.4), ...pair(podX, podY, podZ + podL * 0.5)],
    guns: [...pair(podX, podY - podR * 0.2, podGunZ - 0.5), ...pair(chinGunX, chinGunY, chinGunZ - 0.45)],
  };
}

function dartDesign(r) {
  const L = r.range(2.4, 3.4), d = r.range(0.7, 1.2);
  const span = r.range(1.2, 2.2), chord = r.range(0.8, 1.4), sweep = r.range(0.5, 1.0);
  const wingZ = L * r.range(0.05, 0.25);
  const twin = r.chance(0.5);
  const parts = [
    part('hull', 'cone', [d, d * r.range(0.6, 1), L], [0, 0, 0]),
    part('wing', r.pick(['box', 'wedge']), [span, 0.1, chord], [span * 0.45, 0, wingZ], { rot: [0, -sweep, r.range(-0.25, 0.15)], mirror: true }),
    part('gun', 'cylinder', [0.1, 0.1, 0.8], [d * 0.45, -0.05, wingZ - chord * 0.3], { mirror: true, material: 'dark' }),
  ];
  let engines;
  if (twin) {
    parts.push(part('engine', 'cylinder', [0.3, 0.3, 0.6], [d * 0.35, 0, L * 0.45], { mirror: true, material: 'dark' }));
    engines = pair(d * 0.35, 0, L * 0.45 + 0.3);
  } else {
    parts.push(part('engine', 'cylinder', [0.42, 0.42, 0.6], [0, 0, L * 0.45], { material: 'dark' }));
    engines = [[0, 0, L * 0.45 + 0.3]];
  }
  if (r.chance(0.5)) parts.push(part('fin', 'box', [0.07, r.range(0.4, 0.8), 0.6], [span * 0.2, 0.3, L * 0.3], { rot: [0, 0, -r.range(0.1, 0.5)], mirror: true, material: 'accent' }));
  if (r.chance(0.4)) parts.push(part('wing', 'box', [r.range(0.5, 0.9), 0.07, 0.35], [d * 0.5, 0, -L * 0.25], { rot: [0, -0.3, 0], mirror: true, material: 'accent' }));
  if (r.chance(0.5)) parts.push(part('wing', 'box', [0.25, 0.12, chord * 0.6], [span * 0.85, 0, wingZ + 0.2], { mirror: true, material: 'accent' }));
  return { parts, engines, guns: pair(d * 0.45, -0.05, wingZ - chord * 0.3 - 0.4) };
}

function straferDesign(r) {
  const w = r.range(1.6, 2.2), h = r.range(0.9, 1.3), l = r.range(2.2, 3.0);
  const podR = r.range(0.35, 0.55), podL = r.range(1.8, 2.8), podX = w * 0.5 + podR + r.range(0.1, 0.5);
  const parts = [
    part('hull', r.pick(['sphere', 'box', 'wedge']), [w, h, l], [0, 0, 0]),
    part('wing', 'box', [podX, 0.15, l * 0.4], [podX * 0.5, 0, 0], { mirror: true }),
    part('engine', 'cylinder', [podR * 2, podR * 2, podL], [podX, 0, 0.2], { mirror: true, material: 'accent' }),
    part('gun', 'cylinder', [0.14, 0.14, 0.9], [podX, -podR * 0.2, -podL * 0.5 + 0.2], { mirror: true, material: 'dark' }),
    part('cockpit', 'box', [w * 0.6, 0.18, 0.3], [0, h * 0.18, -l * 0.42], { material: 'glow' }),
    part('fin', 'box', [0.12, r.range(0.6, 1.1), l * 0.5], [0, h * 0.5 + 0.3, l * 0.2], { material: 'accent' }),
  ];
  const guns = pair(podX, -podR * 0.2, -podL * 0.5 - 0.25);
  if (r.chance(0.5)) {
    parts.push(part('gun', 'cylinder', [0.12, 0.12, 0.8], [w * 0.22, -h * 0.4, -l * 0.42], { mirror: true, material: 'dark' }));
    guns.push(...pair(w * 0.22, -h * 0.4, -l * 0.42 - 0.4));
  }
  if (r.chance(0.4)) parts.push(part('fin', 'box', [0.04, 0.9, 0.04], [w * 0.3, h * 0.6, 0], { mirror: true, material: 'dark' }));
  return { parts, engines: pair(podX, 0, 0.2 + podL * 0.5), guns };
}

function rammerDesign(r) {
  const w = r.range(1.4, 1.9), h = r.range(1.2, 1.6), l = r.range(1.8, 2.4);
  const spikeD = r.range(0.6, 0.9), spikeL = r.range(1.8, 2.8);
  const engineCount = r.int(1, 3);
  const parts = [
    part('hull', r.pick(['sphere', 'box']), [w, h, l], [0, 0, 0]),
    part('spike', 'cone', [spikeD, spikeD, spikeL], [0, 0, -(l * 0.5 + spikeL * 0.45)], { material: 'accent' }),
    part('core', 'sphere', [h * 0.7, h * 0.7, h * 0.7], [0, 0, -l * 0.3], { material: 'glow' }),
  ];
  const engines = [];
  if (engineCount === 2) {
    parts.push(part('engine', 'cylinder', [0.5, 0.5, 0.7], [w * 0.28, 0, l * 0.5], { mirror: true, material: 'dark' }));
    engines.push(...pair(w * 0.28, 0, l * 0.5 + 0.35));
  } else {
    parts.push(part('engine', 'cylinder', [0.7, 0.7, 0.8], [0, 0, l * 0.5], { material: 'dark' }));
    engines.push([0, 0, l * 0.5 + 0.4]);
    if (engineCount === 3) {
      parts.push(part('engine', 'cylinder', [0.35, 0.35, 0.6], [w * 0.4, h * 0.2, l * 0.45], { mirror: true, material: 'dark' }));
      engines.push(...pair(w * 0.4, h * 0.2, l * 0.45 + 0.3));
    }
  }
  if (r.chance(0.6)) parts.push(part('hull', 'box', [0.2, h * 0.8, l * 0.7], [w * 0.5, 0, 0], { mirror: true, material: 'accent' }));
  if (r.chance(0.5)) parts.push(part('spike', 'cone', [0.3, 0.3, r.range(0.6, 1.1)], [w * 0.45, 0, -l * 0.4], { rot: [0, 0.4, 0], mirror: true, material: 'dark' }));
  return { parts, engines, guns: [] };
}

const DESIGNS = {
  wayfarer: wayfarerDesign, interceptor: interceptorDesign, gunship: gunshipDesign,
  dart: dartDesign, strafer: straferDesign, rammer: rammerDesign,
};

const scale3 = (v, s) => [v[0] * s, v[1] * s, v[2] * s];

export function planShip(rng, role) {
  const { parts, engines, guns } = DESIGNS[role](rng);
  const natural = Math.max(...parts.map((p) => Math.hypot(...p.pos) + Math.max(...p.size) / 2));
  const [lo, hi] = ROLE_RADIUS[role];
  const radius = rng.range(lo, hi);
  const s = radius / natural;
  return {
    role,
    radius,
    parts: parts.map((p) => ({ ...p, size: scale3(p.size, s), pos: scale3(p.pos, s) })),
    engines: engines.map((e) => scale3(e, s)),
    guns: guns.map((g) => scale3(g, s)),
  };
}
