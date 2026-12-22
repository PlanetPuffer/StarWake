# Honest targeting on big enemies

The owner approved it on 2026-12-08: the auto-target picks a boss's or capital's part by angle alone, so it brackets
parts behind the hull and parts immune by rule. It picks only what your weapon can reach and hurt, and says why when the
thing you point at can't be hurt. No cards, no new keys, short plain words.

## Measured on main (`node tests/tools/picks.mjs`)

Views round each host, pointing at one of its parts give or take 4 degrees. Share of picks behind a hull: the bosses 7
to 47%, the capitals 50 to 71%. Out of the gun's flight: capitals 17 to 34%. Immune: none on a boss or a capital (the
raid's `open` answers it), but 12 to 40% of picks over ground sites with a standing dome.

## The rule

One module, `src/sim/targeting.js`, answers for everyone:

- **Can it be hurt** (`hurtable`): targetable (which holds the raid's `open`), its gear not jammed, not under a
  standing dome. Asked by the pick (so by locks), the swarm's paint, your wing and bombers.
- **Can the gun reach it** (sight): a bolt from you at its middle, or at its outer face, meets it before a capital's
  hull, its own boss's body or ring, the ground, or what never breaks (a hulk, a building). The line you are pointing
  along counts too, so a part you plainly aim at in the open is never refused. A bomber, which flies to its mark,
  prefers one whose face is toward it.
- **Reach**: among big enemies' parts and ground targets, one within the gun's or the chosen weapon's reach comes before
  one past it. Fighters are picked by angle as before.

**No flicker.** A pick out of sight is held for 0.8 seconds before it is let go; a new one must have been seen. Sight
is asked at most twice a step and remembered between.

## What the player sees

The pick as before, on things that can be hit. When what you point at cannot be, a dashed bracket sits on it with one
word under it and nothing is locked or led:

| Why | Word |
|---|---|
| Its ring's emitters stand | `SHIELDED` |
| A bay behind its door | `DOOR SHUT` |
| A jammed gear | `JAMMED` |
| Under a shield dome | `DOMED` |
| Behind a capital's own hull | the raid mark's words: `FAR SIDE`, `AT THE BOW`, `ON TOP` and so on |
| Behind a boss's body | `BEHIND THE HULL` |
| Behind ground or a building | `BEHIND COVER` |

On a pick itself: `SEALED` (a boss's hull at a phase mark; it stays picked, the seal is short) and `TOO FAR`. A part a
raid already marks says it in the mark alone: never two labels on one part.

A reason behind a hull shows only when nothing you could hit is picked, so brackets do not come back onto the far side.

Not here: the fleet war's own marks and ripple (its build 1 extends these words), how fire lands, new weapons.
