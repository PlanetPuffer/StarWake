// Weapon matchups: each player weapon deals a kind of damage, each enemy and breakable structure has a class, and
// one table multiplies a hit by its kind against the layer it lands on (the target's shield while it has one, then
// its class). Untyped damage (a null kind: crashes, the ground, contact) is never multiplied.
import { ITEMS } from './arsenal.js';
import { STRUCTURES } from '../gen/sites.js';

export const KINDS = Object.freeze(['energy', 'kinetic', 'explosive', 'acid']);
export const CLASSES = Object.freeze(['light', 'armoured', 'creature', 'structure']);

const TABLE = Object.freeze({
  energy: { shield: 1.5, light: 1.25, armoured: 1, creature: 1, structure: 1 },
  kinetic: { shield: 0.75, light: 1, armoured: 1.25, creature: 1.5, structure: 1 },
  explosive: { shield: 1, light: 0.75, armoured: 1.5, creature: 1, structure: 1.5 },
  acid: { shield: 1.5, light: 1, armoured: 0.75, creature: 0.75, structure: 1 }, // the Bloom's fire (see sides.js)
});

/** The kinds some weapon of yours deals, in KINDS order: what a weakness can tell you to bring. */
export const WEAPON_KINDS = Object.freeze(KINDS.filter((kind) => Object.values(ITEMS).some((item) => item.damageKind === kind)));

/** The multiplier for damage of `kind` landing on `layer` ('shield' or a class); 1 when either is null. */
export function multiplier(kind, layer) {
  if (!kind || !layer) return 1;
  return TABLE[kind][layer];
}

/** How a hit at multiplier `m` reads: 'strong' above 1, 'weak' below, else null. */
export const effectOf = (m) => (m > 1 ? 'strong' : m < 1 ? 'weak' : null);

/** How each kind of damage your weapons deal fares against `layer` ('shield' or a class), in WEAPON_KINDS order. */
export const layerHits = (layer) => WEAPON_KINDS.map((kind) => ({ kind, multiplier: TABLE[kind][layer], effect: effectOf(TABLE[kind][layer]) }));

/**
 * The kind a spore pod's cloud deals a ship (the Bloom's gear, the creature expansion PR 5), by whether its shield
 * holds: acid while it does (the cloud eats shields as acid does), untyped once it is down (its spores rot any hull
 * alike). So the pod itself names no one kind.
 */
export const sporeKind = (shieldUp) => (shieldUp ? 'acid' : null);

/** The kind of damage item `id` deals, or null for one that deals none. */
export const kindOf = (id) => ITEMS[id]?.damageKind ?? null;

/** The class of a structure of `kind`, or null for one that never breaks. */
export const structureClass = (kind) => STRUCTURES[kind].class ?? null;

const LAYER_NAMES = { shield: 'shields', light: 'light ships', armoured: 'armour', creature: 'creatures', structure: 'structures' };

/** What damage of `kind` is strong and weak against, in one line ("Strong vs … · Weak vs …"); null for none. */
export function matchupLine(kind) {
  if (!kind) return null;
  const layers = Object.keys(LAYER_NAMES);
  const named = (keep) => layers.filter((l) => keep(TABLE[kind][l])).map((l) => LAYER_NAMES[l]).join(', ');
  const strong = named((m) => m > 1), weak = named((m) => m < 1);
  return [strong && `Strong vs ${strong}`, weak && `Weak vs ${weak}`].filter(Boolean).join(' · ');
}
