# Bolt-on armour: three ways to look at it

The Bastion's upgrade the owner approved on 24 December 2026: as you leave its bay your ship wears visible armour plates, and
they take the first hits. 10,000 credits, the Hegemony only.

**The owner picked A on 27 December, and it is in the game** (`src/gen/shipkit/boltplates.js`, `src/sim/boltarmour.js`; the rules as built are in
the capital tab's spec, PR 8). `ships.jpg` shows it on all eleven ships, as the game draws it. B and C below are kept as drawn.

- `bolt-on-armour.jpg`: the Wayfarer, the Interceptor and the Ironclad as they fly today, then in each way, from behind and from ahead.
- `breaking.jpg`: each way whole, with a plate coming away and half gone, as you see it when you fly; way A on the Shepherd and the Switchblade. As it
  was drawn for the choice: `breaking.js` draws B and C alone now, A being the game's.
- The film of it in the game: `npm run film -- bolt-on-armour <out folder>`.

Every ship is shown with all the racks and modules it can carry, so what is clear here is clear on any fit.

## The three ways

**A. Axe plates, clamped on.** Six great plates cut like axe heads (four on the Switchblade and the Shepherd), over the nose, the shoulders and the tail.
Dark clamps hold them, one is from another heap and still in primer, and a lost one leaves its clamp with a torn corner in it.

**B. A blade carried ahead.** One crescent axe blade on struts in front of the ship, in six pieces, low, and clear of the guns' lines: under them, beside them, or open where they fire through.
Pieces are knocked out of it one by one; the struts stay, reaching at nothing.

**C. Scales, lapped like tiles.** Twelve to fourteen small scales in rows along the nose and the tail, each over the head of the next.
It wears away by degrees; each lost scale leaves a stud.

## How it fits every ship

A and C lie on whatever the ship's own drawing has under them (`src/gen/shipkit/axeplates.js` `rest`), so a ship needs only a line or two saying where each plate
goes, and a redrawn ship moves its plates with it. B needs its struts' feet and its gaps set by hand for each ship.

- **Folding wings (Switchblade):** the plate is part of the wing and turns with it; drawn, and checked through the whole swing.
- **Carrier (Shepherd):** the plates go on the two side hulls, and the deck, the lift and the hangar's mouth stay clear; drawn.
- **Interceptor:** its outer wings bend at speed, and the tip plates ride on them.
- **Mattock:** its plates ride on its arms, which swing out.

## The pick

**A.** It is the most Hegemony of the three: the Bastion's own axe shapes, in its own iron. Its plates are tipped a little toward you, so you see their faces as you fly, and with only six you
see each one go. B is the boldest from ahead, but as you fly you see only its back and struts, and it is the hardest to fit: on the Interceptor it looks thin. C is
the neatest, but reads more as part of the ship than as something bolted on in a hurry.

## For the builder: what each costs to draw

| | Triangles added | Draw calls | Moving parts used (a ship may have 28) |
|---|---|---|---|
| A, as built | 3,000 to 5,100 | none on the ship | none more: each plate is hidden as a rack hides its spent rounds |
| B | 3,300 to 3,400 | none on the ship | 18 to 21 |
| C | 1,800 to 2,200 | none on the ship | 24 to 27: near the end of what there is |

The plates are in the ship's own mesh, so they add no draw call; a plate flying off is one more for the few seconds it is seen. The bare
ships as fitted here have 8,500 to 11,700 triangles. C would better hide its scales as A does.

## Drawing it again

```
node tests/tools/modelcheck.mjs --from docs/mockups/bolt-on-armour/ships.js
npm run round -- docs/mockups/bolt-on-armour/ships.js <out folder>
npm run round -- docs/mockups/bolt-on-armour/design.js <out folder>
npm run round -- docs/mockups/bolt-on-armour/breaking.js <out folder>
```

The check finds nothing in the armour. What it lists as meant is in the ships as they fly today. It also calls every one of these too dark, the bare ships
too: that measure is for enemies seen against space, and the Hegemony's own paint is under it.
