// The Hive-ark's own rules (see docs/superpowers/specs/2026-12-07-hive-ark-design.md "Built: PR 1"): a sac burst
// lays its root bare, and only a root burned keeps the sacs gone; one left to withdraw grows them back. Its hurt
// skimmers mend in its maw. Everything else it shares with the other capitals (see capitalraid.js).
import { createRng } from '../core/rng.js';
import { planHivePart } from '../gen/hiveparts.js';
import { mountOn } from './bossparts.js';
import { toughenPart } from './parthold.js';

export const ROOT = 'root';
/** A root stays bare this long after its sac bursts (seconds)… */
export const ROOT_TIME = 8;
/** …and left unburned, the pair grows back this long after the burst, at this share of its toughness. */
export const REGROW_TIME = 20;
export const REGROW_TOUGH = 0.5;

/** The maw of a capital planned as `plan`, as a place a hurt fighter of its makes for (see world.js dockFighter), or null. */
export const mendPlace = (plan) => (plan.maw ? { slot: plan.maw } : null);

/**
 * The sacs of living capital `cap`, from here on. `world` is what it grows with: `{ emit, addPart(host, plan, mount,
 * place), withdraw(part) (gone, unbroken), regrown(old, part) (the new part takes its place in the fleet) }`. `down(part)`
 * as any part of its goes down, before its sections are settled; `step(dt)` each step it lives.
 */
export function createHive(cap, world) {
  const broods = new Map(); // a sac pair's (its twin group's) name → { t: since it burst, root: its bare root or null }
  const look = createRng(cap.look).fork('roots');
  const sacs = (twin) => cap.parts.filter((p) => p.mount.twin === twin);

  function expose(sac) {
    const { offset, normal, section, twin } = sac.mount;
    const plan = planHivePart(createRng(look.int(0, 0xffffffff)), ROOT);
    const root = world.addPart(cap, plan, mountOn({ kind: ROOT, pos: offset.toArray(), normal: normal.toArray(), section }, []));
    broods.set(twin, { t: 0, root });
    world.emit({ type: 'rootExposed', capital: cap.id, id: root.id, pos: root.flight.position.clone() });
  }

  function regrow(twin) {
    const pair = sacs(twin), { place } = pair.find((p) => !p.burnt); // the one you broke: the pair pays as one, once
    for (const old of pair) {
      const { kind, offset, normal, section, bay } = old.mount;
      const mount = mountOn({ kind, pos: offset.toArray(), normal: normal.toArray(), section, bay, twin }, []);
      const part = world.addPart(cap, old.plan, mount, place);
      toughenPart(part.dmg, REGROW_TOUGH);
      part.dmg.shieldMax *= REGROW_TOUGH;
      part.dmg.shield = part.dmg.shieldMax;
      cap.parts.splice(cap.parts.indexOf(old), 1); // the new one is on them already
      old.regrownAs = part; // what watches it goes on with the new one (see breach.js)
      world.regrown(old, part);
      world.emit({ type: 'sacRegrown', capital: cap.id, id: part.id, pos: part.flight.position.clone() });
    }
  }

  return {
    down(part) {
      if (part.role === 'bay') {
        part.growing = true;
        if (!part.burnt) expose(part); // the one you broke: its twin burst with it, and they share the one root
        return;
      }
      if (part.role !== ROOT) return;
      for (const [twin, b] of broods) {
        if (b.root !== part) continue;
        for (const sac of sacs(twin)) sac.growing = false;
        broods.delete(twin);
        world.emit({ type: 'rootBurned', capital: cap.id, pos: part.flight.position.clone() });
        return;
      }
    },
    /** Every pair that could still grow back does so now (the debug skip, which then breaks them: see world.js). */
    regrowAll() {
      for (const [twin, b] of broods) {
        if (b.root) continue; // bared: the skip burns it
        regrow(twin);
        broods.delete(twin);
      }
    },
    step(dt) {
      if (cap.crippled) return;
      for (const [twin, b] of broods) {
        b.t += dt;
        if (b.root && b.t >= ROOT_TIME) { // it draws back under the plates
          cap.parts.splice(cap.parts.indexOf(b.root), 1);
          world.withdraw(b.root);
          b.root = null;
        }
        if (b.t < REGROW_TIME) continue;
        regrow(twin);
        broods.delete(twin);
      }
    },
  };
}
