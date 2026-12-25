// What each picture is of. `c-…` today beside new on its ship, `f-…` one of the family alone, `counts` the triangles,
// `film` the guns following a ship.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** Today and new of one ship, from the same place. `kind` what builds it; `frame` what the camera looks at. */
const pair = (name, spec) => async (p, save) => {
  for (const fresh of [false, true]) {
    const url = await p.evaluate(({ spec, fresh }) => {
      const G = guns, lay = { yaw: spec.yaw ?? 0.6, pitch: spec.pitch ?? 0.3, kick: 0 };
      let look = [0, 0, 0], radius = spec.radius;
      if (spec.raider) {
        const ship = G.raider(spec.raider, spec.side, fresh);
        ship.set([lay, lay, { ...lay, pitch: 0.2 }]);
        G.stage(ship.object);
        look = spec.look ?? look;
      } else if (spec.carrier) {
        const ship = G.carrier(spec.side, fresh);
        for (const g of ship.guns) g.set([lay]);
        G.stage(ship.object);
        look = ship.spots[spec.spot].position.toArray().map((v, i) => v * spec.near + (spec.look?.[i] ?? 0));
      } else {
        const ship = G.capital(spec.capital, fresh);
        for (const g of [...ship.spots.pd, ...ship.spots.terrace]) g.set([lay]);
        for (const g of ship.spots.main) g.set([{ yaw: 0, pitch: 0, kick: 0 }]); // at rest, as today's are drawn
        G.stage(ship.object);
        const spot = ship.spots[spec.on][spec.spot];
        look = spot.object.position.toArray().map((v, i) => v + (spec.look?.[i] ?? 0));
      }
      return G.snap({ look, radius, dir: spec.dir });
    }, { spec, fresh });
    save(`c-${name}-${fresh ? 'new' : 'today'}`, url);
  }
};

const PAIRS = {
  'gunboat-compact': { raider: 'gunboat', side: 'compact', radius: 2.7, dir: [-0.75, 0.62, -0.55], look: [0, 1.1, -1.1] },
  'gunboat-hegemony': { raider: 'gunboat', side: 'hegemony', radius: 2.7, dir: [-0.75, 0.62, -0.55], look: [0, 1.0, -1.1] },
  'gunboat-rogue': { raider: 'gunboat', side: 'rogue', radius: 2.7, dir: [-0.75, 0.62, -0.55], look: [0, 1.1, -1.1] },
  dropship: { raider: 'dropship', side: 'hegemony', radius: 5.2, dir: [-0.85, 0.5, -0.6], look: [0, 2, -5] },
  reaver: { raider: 'reaver', side: 'rogue', radius: 2.6, dir: [-0.75, 0.6, -0.6], look: [0, 1.3, -0.5] },
  carrier: { carrier: true, side: 'hegemony', spot: 0, near: 1, radius: 11, dir: [0.8, 0.75, -0.6] },
  'meridian-pd': { capital: 'meridian', on: 'pd', spot: 1, radius: 14, dir: [0.75, 0.65, -0.65], look: [0, 3, -2] },
  'meridian-main': { capital: 'meridian', on: 'main', spot: 0, radius: 50, dir: [0.75, 0.55, -0.6], look: [0, 8, -22] },
  'bastion-pd': { capital: 'bastion', on: 'pd', spot: 0, radius: 14, dir: [-0.75, 0.65, -0.65], look: [0, 3, -2] },
  'bastion-terrace': { capital: 'bastion', on: 'terrace', spot: 0, radius: 30, dir: [0.75, 0.6, -0.65], look: [0, 7, -5] },
  'bastion-main': { capital: 'bastion', on: 'main', spot: 0, radius: 50, dir: [0.75, 0.55, -0.6], look: [0, 8, -22] },
};

/** The family alone, each on a plate, turned and raised a little. */
const FAMILY = {
  'light-compact': ['light', 'compact'], 'light-hegemony': ['light', 'hegemony'], 'light-rogue': ['light', 'rogue'], 'pd-compact': ['pd', 'compact'], 'pd-hegemony': ['pd', 'hegemony'],
  'medium-compact': ['medium', 'compact'], 'medium-hegemony': ['medium', 'hegemony'], 'heavy-compact': ['heavy', 'compact'], 'heavy-hegemony': ['heavy', 'hegemony'],
};
const alone = (name, [size, side]) => async (p, save) => {
  save(`f-${name}`, await p.evaluate(({ size, side }) => {
    const G = guns, lay = { yaw: 0, pitch: 0.3, kick: 0 };
    const draw = { light: (k) => G.F.lightAlone(k, side), pd: (k) => G.F.pointDefence(k, side, { axis: 0.4, quad: true }), medium: (k) => G.F.medium(k, side, { axis: 0.4, long: 2.2, xs: [0.35] }), heavy: (k) => G.F.heavy(k, side, { axis: 0.6, long: 4.4, xs: [-0.42, 0, 0.42] }) }[size];
    const gun = G.kitShip(draw, G.paints(G.PAINT[side]));
    gun.set([lay]);
    G.stage(gun.object);
    const [radius, look] = { light: [1.45, [0, 0.25, -0.15]], pd: [1.9, [0, 0.5, -0.2]], medium: [2.3, [0, 0.6, -0.4]], heavy: [3.1, [0, 0.7, -1.1]] }[size];
    return G.snap({ look, radius, dir: [-0.75, 0.6, -0.62] });
  }, { size, side }));
};

/** One of each size at its true size on a ship: the light (a dropship's), a carrier's, a terrace gun, a main battery. */
const sizes = async (p, save) => {
  save('f-sizes', await p.evaluate(() => {
    const G = guns, lay = { yaw: 0.5, pitch: 0.2, kick: 0 }, look = G.paints(G.PAINT.hegemony);
    const small = G.kitShip((k) => G.F.lightAlone(k, 'hegemony'), look);
    small.object.scale.setScalar(1.9);
    const carrier = G.carrier('hegemony', false), medium = G.fitted('medium', 'hegemony', carrier.triangles, look);
    const bastion = G.capital('bastion', false), terrace = G.fitted('heavy', 'hegemony', bastion.spots.terrace[0].object.userData.plan, look);
    const main = G.battery('hegemony', { pos: [0, 0, 0], up: [0, 1, 0], aim: [0, 0, -1] }, look);
    const row = [[small, -62], [medium, -48], [terrace, -20], [main, 30]];
    for (const [gun, x] of row) { gun.set([{ ...lay, yaw: 1.1 }]); gun.object.position.set(x, 0, 0); }
    G.stage(...row.map(([g]) => g.object));
    return G.snap({ look: [-6, 4, -14], radius: 36, dir: [0.05, 0.85, -0.52], w: 1200, h: 520 });
  }));
};

/** Triangles: today's gun and the family's, near and far. */
const counts = async (p) => {
  const table = await p.evaluate(() => {
    const G = guns, grey = G.paints(G.PAINT.hegemony), rows = [];
    const lone = (draw, fine) => G.kitShip(draw, grey, { fine }).triangles;
    const meshTris = (o) => { let n = 0; o.traverse((m) => { if (m.isMesh && m.geometry.attributes.position) n += (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3; }); return n; };
    for (const side of ['compact', 'hegemony', 'rogue']) for (const fine of [true, false]) {
      rows.push([`light ${side} ${fine ? 'near' : 'far'}`, lone((k) => { globalThis.__turretToday(k, side, [0, 0, 0], 0, { u: 1.3 }); }, fine), lone((k) => G.F.light(k, side, [0, 0, 0], 0, { u: 1.3 }), fine)]);
    }
    for (const side of ['compact', 'hegemony']) {
      const c = G.carrier(side, false), plan = c.triangles;
      const today = meshTris(c.spots[0]);
      for (const fine of [true, false]) rows.push([`medium ${side} ${fine ? 'near' : 'far'} (carrier)`, today, G.fitted('medium', side, plan, grey, { fine }).triangles]);
    }
    for (const design of ['meridian', 'bastion']) {
      const c = G.capital(design, false), side = c.plan.side;
      for (const [kind, size] of [['pd', 'pd'], ['terrace', 'heavy']]) {
        const set = c.spots[kind];
        if (!set.length) continue;
        const mesh = set[0].object, today = meshTris(mesh);
        for (const fine of [true, false]) rows.push([`${kind} ${side} ${fine ? 'near' : 'far'} x${set.length}`, today, G.fitted(size, side, mesh.userData.plan, grey, { fine }).triangles]);
      }
      const hull = (fresh) => { const v = G.capital(design, fresh); let n = 0; v.object.traverse((m) => { if (m.isMesh && m.material?.name !== undefined && !m.parent?.userData.setPivot && m.geometry.attributes.aGun) n += (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3; }); return n; };
      const today = (hull(false) - hull(true)) / c.spots.main.length;
      for (const fine of [true, false]) rows.push([`main ${side} ${fine ? 'near' : 'far'} x${c.spots.main.length}`, today, G.battery(side, c.plan.mounts.find((m) => m.kind === 'main'), grey, { fine }).triangles]);
    }
    return rows;
  });
  console.log(table.map((r) => r.map((v) => (typeof v === 'number' ? Math.round(v) : v)).join(' | ')).join('\n'));
};

const film = async (p, save, out) => {
  const dir = mkdtempSync(join(tmpdir(), 'guns-')), FPS = 20, SHOTS = ['gunboat', 'carrier', 'bastion'];
  for (const [n, which] of SHOTS.entries()) {
    await p.evaluate((which) => {
      const G = guns;
      let set, centre, radius, dirn, size, path;
      if (which === 'gunboat') {
        const ship = G.raider('gunboat', 'compact', true);
        set = (target) => {
          const at = ship.mounts.map((m) => ({ m, out: m[1] > 0 ? 1 : -1 }));
          ship.set(at.map(({ m, out }) => { const d = target.map((v, i) => v - m[i]); return { yaw: out * Math.atan2(-d[0], -d[2]), pitch: Math.max(0, Math.atan2(out * d[1], Math.hypot(d[0], d[2]))), kick: 0 }; }));
        };
        G.stage(ship.object);
        [centre, radius, dirn, size] = [[0, 0.3, -0.5], 5.2, [-0.8, 0.45, -0.55], 0.4];
        path = (u) => [-4.2, 1.6 + 1.8 * Math.sin(u * Math.PI), -6 + 9 * u];
      } else {
        const ship = which === 'carrier' ? G.carrier('hegemony', true) : G.capital('bastion', true);
        const all = which === 'carrier' ? ship.guns.map((g, i) => ({ g, object: ship.spots[i] })) : [...ship.spots.pd, ...ship.spots.terrace, ...ship.spots.main].map((g) => ({ g, object: g.object }));
        set = (target) => { for (const { g, object } of all) g.set([G.lay(object, target, which === 'carrier' ? 1 : 6)]); };
        G.stage(ship.object);
        if (which === 'carrier') {
          centre = ship.spots[0].position.toArray().map((v) => v * 0.6);
          [radius, dirn, size] = [19, [0.85, 0.65, -0.55], 1.6];
          path = (u) => [18, 9 + 9 * Math.sin(u * Math.PI), -30 + 44 * u];
        } else {
          centre = ship.spots.terrace[0].object.position.toArray().map((v, i) => v + [-40, 10, -10][i]);
          [radius, dirn, size] = [120, [0.8, 0.55, -0.65], 9];
          path = (u) => [centre[0] + 60, centre[1] + 35 + 45 * Math.sin(u * Math.PI), centre[2] - 110 + 210 * u];
        }
      }
      const prey = G.dart(size);
      G.add(prey);
      globalThis.shot = (u) => {
        const at = path(u), next = path(u + 0.01);
        set(at);
        prey.position.set(...at);
        prey.lookAt(...at.map((v, i) => 2 * v - next[i]));
        return { look: centre, radius, dir: dirn, w: 800, h: 800 };
      };
    }, which);
    for (let f = 0; f < 4 * FPS; f++) {
      const url = await p.evaluate(({ u }) => { const v = shot(u); return guns.snap(v); }, { u: f / (4 * FPS) });
      writeFileSync(join(dir, `${String(n * 4 * FPS + f).padStart(4, '0')}.jpg`), Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
      if (f === 30) save(`film-${which}`, url);
    }
  }
  const made = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', join(dir, '%04d.jpg'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '24', '-movflags', '+faststart', join(out, 'guns-following.mp4')]);
  rmSync(dir, { recursive: true, force: true });
  if (made.status) throw new Error(made.stderr.toString());
};

export const SCENES = {
  ...Object.fromEntries(Object.entries(PAIRS).map(([n, spec]) => [`c-${n}`, pair(n, spec)])),
  ...Object.fromEntries(Object.entries(FAMILY).map(([n, v]) => [`f-${n}`, alone(n, v)])),
  counts, 'f-sizes': sizes, film,
};
