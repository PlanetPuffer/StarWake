# Readable enemies, and flares against creatures

Decided 2026-11-23 in the conversation; a small change, so a short design.

## Intent

The user's words:
- "we also need to address issue where enemy ships cant be distinguished at all. Very hard to see in space. Whats the
  solution to this? Should we unify the flames to each specify type of ship? So at least we can see it from that side?"
- "Make it so the flares can target leeches and small creatures too."

Today an enemy ship is a near-black hull (`raider` palettes in `src/gen/palettes.js`) against black space, and its
engine and light colour is picked at random per ship, so the colour says nothing about what it is. Flares lure only
enemy missiles and stop enemy shots; creatures ignore them.

## Approaches (chosen in the conversation)

- **Seeing enemies:**
  - **A. A type colour plus a hull rim, picked.** One light colour per enemy type on its engine flames, glow parts and
    sensor eyes, so it reads from the front as well as behind, and a faint rim of that colour round the hull so the
    silhouette shows against black.
  - B. The engine flames per type only. Cheapest, but it reads only from behind or the side, and the hulls stay dark.
  - C. A coloured mark on every enemy on the HUD. Readable at any distance, but more on the HUD.
- **Flares and creatures:**
  - A. Lure and burn.
  - **B. Lure, burn and shake off, picked.**
  - C. Lure only.

## Readable enemies

- **A colour per type, grouped by what it does** *(my call: the groups and colours)*:

  | Colour | Types | What it means |
  |---|---|---|
  | Red | dart, strafer, gunboat | shoots bolts at you |
  | Amber | rammer, mimic | hurts on contact |
  | Violet | sniper | aims a beam |
  | Orange | frigate, minelayer | missiles and mines, which flares answer |
  | Green | shielder | shelters the others: kill it first |
  | Pale gold | carrier, dreadnought and their parts, the leviathan and its parts | a boss |
  | Lime | leech | latches on |
  | Pink | jelly, spore | pulses and spores |
  | — | ground targets (flak, generator, hive) | unchanged: they have their own markers |

  The colours stay clear of the player's light blue.
- **Where the colour shows:** the engine sprites and flames, the glow parts (sensor eyes, running lights) and a rim.
  The hull's body and accent paint stay picked per ship, so ships of one type still differ.
- **The rim:** enemy hulls get a fresnel rim in their type colour, brightest where the hull turns away from the view,
  faint enough to read as an edge light rather than a glow. It shows in fog and against a nebula as well as black.
  Its strength is one constant, tuned in the browser.
- **The Encounters tab** shows each entry's colour, so the mapping can be learnt there.
- **Not changed:** enemy bolts stay red, the HUD's markers stay as they are.

## Flares against creatures

- **Lure:** a leech that is not latched, or a spore, within a flare's lure radius turns for the nearest flare instead
  of you, as a missile does.
- **Shake off:** throwing flares pulls every latched leech off the hull; each then chases a flare.
- **Burn:** a lured creature that reaches its flare dies (it scores as a kill of yours), and the flare goes: one flare
  per creature, as one flare stops one shot.
- **Its flare gone first:** a lured creature whose flare burns out comes back for you, and a later flare can lure it
  again.
- **Unchanged:** flares still never stop beams, a rammer's blast, a jelly's pulse, a mimic's lunge or ramming. Other
  creatures (jelly, mimic, the leviathan) ignore flares.
- **Text:** the flares' blurb, the Encounters entries for leeches and spores, the CHANGELOG and README say so.

## Delivery

Two PRs, before the routes work *(my call: both are small and fix things you hit in every run)*:
1. Readable enemies.
2. Flares against creatures.

## Left to the builder

- The exact colour values and the rim's strength, tuned in the browser.
- How a lured creature's AI follows its flare.
