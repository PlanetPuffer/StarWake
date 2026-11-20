// Weapon matchups: each player weapon deals a kind of damage, each enemy and breakable structure has a class, and
// one table multiplies a hit by its kind against the layer it lands on (the target's shield while it has one, then
// its class). Untyped damage (a null kind: crashes, the ground, enemy fire) is never multiplied.
import { ITEMS } from './arsenal.js';
import { ROLE_STATS } from './ai.js';
import { STRUCTURES } from '../gen/sites.js';

export const KINDS = Object.freeze(['energy', 'kinetic', 'explosive']);
export const CLASSES = Object.freeze(['light', 'armoured', 'creature', 'structure']);

const TABLE = Object.freeze({
  energy: { shield: 1.5, light: 1.25, armoured: 1, creature: 1, structure: 1 },
  kinetic: { shield: 0.75, light: 1, armoured: 1.25, creature: 1.5, structure: 1 },
  explosive: { shield: 1, light: 0.75, armoured: 1.5, creature: 1, structure: 1.5 },
});

/** The multiplier for damage of `kind` landing on `layer` ('shield' or a class); 1 when either is null. */
export function multiplier(kind, layer) {
  if (!kind || !layer) return 1;
  return TABLE[kind][layer];
}

/** How a hit at multiplier `m` reads: 'strong' above 1, 'weak' below, else null. */
export const effectOf = (m) => (m > 1 ? 'strong' : m < 1 ? 'weak' : null);

/** The kind of damage item `id` deals, or null for one that deals none. */
export const kindOf = (id) => ITEMS[id]?.damageKind ?? null;

/** The class of an enemy of `role`. */
export const classOf = (role) => ROLE_STATS[role].class;

/** The class of a structure of `kind`, or null for one that never breaks. */
export const structureClass = (kind) => STRUCTURES[kind].class ?? null;
