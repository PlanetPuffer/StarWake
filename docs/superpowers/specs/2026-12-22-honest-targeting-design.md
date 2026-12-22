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

- **Can it be hurt**: targetable (which holds the raid's `open`) and not a jammed gear (`sound`, your wing's
  question), and not under a standing dome (`hurtable`, the pick's, and so your locks', and the swarm's). Bombers bomb
  only capitals, and ask `open`.
- **Can the gun reach it** (sight): a bolt from you at its middle, or at its outer face, meets it before a capital's
  hull, a boss's body or ring, a planet or moon, the ground, or what never breaks (a hulk, a building). The line you
  are pointing along counts too, so a part you plainly aim at in the open is never refused. A bomber, which flies to
  its mark, and your wing, which flies round, only prefer a part whose face is toward them.
- **Reach**: among big enemies' parts and ground targets, one within the gun's reach comes before one past it. Ships in
  flight are picked by angle as before.

**No flicker.** A pick out of sight is held for 0.8 seconds before it is let go; a new one must have been seen lately. A
ship in flight you hold is not lost to a closed thing your aim crosses (you aim ahead of it), and a part you hold gives
way to one only once your aim has rested on it for a quarter second. Sight is asked at most twice a step, and once more
along your aim, and remembered between.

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
| Behind a boss's body, or another hull | `BEHIND THE HULL` |
| Behind ground, a building or a planet | `BEHIND COVER` |

On a pick itself: `SEALED` (a boss's hull at a phase mark; it stays picked, the seal is short) and `TOO FAR` (past the
gun and the chosen weapon). A part a raid already marks says it in the mark alone: never two labels on one part.

A reason behind a hull shows only when nothing you could hit is picked, so brackets do not come back onto the far side.

Not here: the fleet war's own marks and ripple (its build 1 extends these words), how fire lands, new weapons.

## Built

`src/sim/targeting.js`; `world.js` creates it, hands it the pick and filters the swarm's paint through it (the lines the
other builds beside this one may meet: `aimAtTarget`, `stepSecondaries`, `swarmCandidates`). `ai.js` gains `markable`,
`wing.js` asks `sound` and weighs a part facing away 3 times as far, `battle.js` bombers do the same, `ui/hud.js` draws
the dashed bracket and the word. Checks: `tests/targeting.test.js`, `node tests/tools/picks.mjs`, `npm run shot --
targeting --side hegemony --sector 9`.

Measured after, the share of picks behind a hull: bosses 0 to 9% (7 to 47), capitals 0 to 8% (50 to 71); immune over
ground sites 0% (12 to 40). No part in the open under the aim was refused. Past the gun's flight the capitals' share is
higher, 28 to 44% (17 to 34): the hidden near parts are no longer taken, so what is left in view is often a far one, and
in about 9 in 10 of those nothing within reach was in the cone. A fleet battle's step takes 0.02 looks and no more hull
tests than before; a raid flown round its capital takes about 0.5 looks a step and about 0.005 ms.

Rulings:

- **Reach orders by the gun**, not by the chosen secondary: a seeker reaches 840, so ordering by it would order nothing.
  `TOO FAR` shows only past both.
- **A sealed boss stays picked**: the seal is a few seconds, and leaving it and coming back would be flicker.
- **A shut bay door** says `DOOR SHUT` from its mouth's side, though the door itself is what stands in the way.
- **A silenced gun** takes no word: it is dead, not protected.
- A far-side reason shows only with nothing to pick, so a boss (itself always a candidate) seldom shows one.
