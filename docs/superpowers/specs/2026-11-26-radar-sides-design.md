# Radar sides: whose ship it is, at a glance

Designed 2026-11-26. **Approved by the owner on 2026-11-26.** Each rule is marked *(Owner)* when the owner made it and
*(My call)* when the builder did. One small PR.

## Intent

Starwake has sides now (`src/sim/sides.js`): you fly for the Meridian Compact or the Corvane Hegemony, and the other
human side, the Bloom (creatures) and rogues can all share a sector, fighting each other as well as you, beside your
own wingmen. The radar and the HUD still say only "enemy" (a blip in its type colour, an amber edge arrow) or "ally"
(the azure). In a border sector or a rogue raid you cannot tell who is fighting whom. This change makes every ship's
marker say whose it is, while its lights keep saying what it does.

## The rules *(Owner)*

- Every ship's radar blip and HUD marker takes its side's colour: the ally blue you have now for your side, each rival
  side its own colour, rogues yellow, the Bloom its aqua.
- The enemy type colours on a ship's lights stay as they are, so the light still says what it does and the marker says
  whose it is.
- Off-screen arrows follow the same colours.
- A small legend on the radar shows which sides are in the sector.

This supersedes the radar design's "each blip in its flame's colour" (2026-11-24) for ships that carry a side mark.

## The side marks *(My call)*

One table, `SIDE_MARKS` in `src/ui/sidemarks.js`, used by the radar's blips, the HUD's target bracket and scan rings,
the edge arrows and the legend. Your side is always `ally` whichever side you fly for: a Compact pilot sees the
Hegemony in its colour, a Hegemony pilot sees the Compact in its colour. An unaligned pilot (side `null`: tests, the
title backdrop) sees every NPC side in its own colour; their own wingmen (side `null` too) are still the ally.

| Mark | Colour | L\* | Radar shape | Why |
|---|---|---|---|---|
| Your side (`ally`) | `#3d8bff`, `ALLY_COLOR` | 59 | a dot (circle) | the wingmen's dot and azure, as today |
| Compact | `#eef3ff`, ice white | 96 | a triangle, point up (`delta`) | its ivory hulls; the brightest mark |
| Hegemony | `#d89880`, pale bronze | 68 | a triangle, point down (`nabla`) | its polished bronze; its forward prongs |
| The Bloom | `#00d0b0`, aqua | 75 | a tall narrow diamond (`lozenge`) | its aqua veins, darker than the creature glow so it differs in lightness |
| Rogues | `#fff020`, hazard yellow | 93 | a saltire, × (`cross`) | hazard yellow, lemon enough to stand off the credit chip's gold |

**How the colours were checked** *(My call)*: CIEDE2000 (ΔE₀₀) and CIELAB lightness and chroma, computed from the sRGB
hexes by a script (the builder's scratchpad, not shipped). Each mark against each `TYPE_COLORS` entry, the pickup
colours, the missile flame, the HUD's danger red, cyan, gate cyan and amber, and every other mark:

- Nearest type colour to each mark (and, where nearer, the nearest pickup colour): ally → violet 22.2 (the
  consumable's violet 20.3); Compact → pale gold 27.0; Hegemony → orange 16.5 (its chroma
  31 against orange's 90: a dusty bronze beside a hot orange); the Bloom → green 21.2 (the hull patch's green 17.6); rogues → pale gold 14.3 (and the
  credit chip's gold 11.6, the closest pair of all; the × beside the drop's + and the boss's large diamond keeps them
  apart by shape).
- Between the marks, every pair is at least ΔE₀₀ 29.9 apart, and none depends on hue alone: every pair but one
  differs by at least 10 in lightness or at least 20 in chroma (the nearest in lightness, Compact and rogues, 2.5
  apart, differ by 83 in chroma: white against saturated yellow). The one short of both, the Hegemony and the Bloom,
  differs by 6.5 in lightness and 19.8 in chroma, is ΔE₀₀ 46.8 apart, and is a triangle against a narrow diamond.
- Hazard yellow as the rogues' paint draws it (`#ffd23a`) was 3.1 from the credit chip's gold: too close on a radar of
  drops, so the mark is the lemon `#fff020`. The Bloom's mark is darker than the creature glow (`#40ffd8`, lightness
  91) so it sits apart from the Compact's white and the rogues' yellow in lightness too.

**Shapes** *(My call)*: every side has its own radar shape, so a colour-blind player tells them apart by shape; the
legend pairs each shape with its name. An elite or an ace keeps its ring, now round its side's shape (the shape drawn a
little smaller inside the ring). The edge arrows keep one arrow shape, coloured by side: an arrow points, so it rotates,
and a rotated triangle or diamond no longer reads as its side; the radar and its legend carry the shapes.

## Rulings on the special cases *(My call)*

- **The boss** keeps what it has: its gold diamond on the radar, its red edge arrow outlined in ink, the red bracket.
  It is the sector's one boss and fights only you; its gold says "a boss" better than its side would. Its free parts
  and a split Prism's shards are the boss's too: a dot in the boss's gold, as today.
- **Capital ships** keep what they have: no blip, no arrow; the status line's capital readout already names each one's
  side, and the bay bracket is yours.
- **The distress freighter** keeps its ally square and ally arrow: it is your side's, so it already wears the ally
  blue; the square tells it from your wingmen.
- **Objectives and every ground target** keep their square in their own glow on the radar, the amber target marker and
  arrow, and the red bracket: the square says "on the ground, a task", and they fight only you.
- **Hostile satellites** (a relay, a mine tender) take their side's mark. A side colour clearly helps: among
  side-coloured blips a green or orange dot would read as a side that is not in the legend, and the dot is your side's
  shape. Their lights in the scene still wear their type colour.
- **A thrown decoy** stays a ring in the ally colour (it is yours, not a ship of a side).
- **Wingmen** stay a dot in the ally colour (now from the table), and their markers and arrows stay as they are.
- **Danger on an arrow**: an enemy charging, aiming or lunging was a red arrow. Now its arrow keeps its side's fill and
  gains a thick danger-red outline, so it says whose it is and that it is about to hurt you.
- **The HUD markers on a ship in view** that take the side colour: the target bracket and a scan's ring. The ace's red
  diamond, the lock chevron and the missile diamonds stay red: they are warnings, not allegiance.

## The legend *(My call)*

- A small column beside the radar's disc, bottom-aligned with it: one row per side present, its radar shape and its
  short name (`COMPACT`, `HEGEMONY`, `BLOOM`, `ROGUES`, and for your side its short name, or `ALLIES` unaligned), in
  its mark's colour.
- **Present** means a live ship anywhere in the sector (not only in the radar's range) that wears that side's mark: an
  enemy that is not the boss, its part or a ground target; your wingmen or the freighter for your side. You alone do
  not make your side present. A hidden ship (a veiled veilwing, a dormant mimic) does not count unless a scan runs, so
  the legend never gives it away; nothing while your ship is destroyed.
- The rows come in a fixed order (yours, Compact, Hegemony, the Bloom, rogues) and are rewritten only when the set
  changes: a raid jumping in, a relay's reinforcements, the last of a side going down.

## Built

- **The table** is `SIDE_MARKS` in `src/ui/sidemarks.js` (each mark's hex, its CSS string and its radar shape), with
  `markOf(ship, sim)` (null for the boss, any part with the boss as its host, including a split Prism's shards, and
  a ground target; a part on any other ship wears its host's mark), `sidesPresent(sim)` (a bitmask over `MARK_ORDER`,
  cheap enough for each frame) and `legendRows(mask, yours)`. The player's side is read from `sim.player.side`.
- **The radar model** takes every ship's shape and colour from `markOf`; a kit's ring is now a `ring` flag on the
  blip, drawn round the side's shape at 0.7 of its size, so the old `ring` shape is gone. A thrown decoy is a ringed
  dot in the ally colour, as before. An unknown side is not given a fallback look: `markOf` returns no mark for it and
  the radar fails loudly, so a side missing from the table is caught by the tests.
- **The radar drawing** wraps the disc and the legend in `.radar-box` (a flex row, the legend bottom-aligned beside the
  disc). The legend is a small SVG of five prebuilt rows (glyph and label, in the mark's colour), rewritten only when
  the mask or your side changes; nothing is created per frame.
- **The HUD** (`hud.js`, three one-line hooks): each enemy's edge arrow, a scan's ring and the target bracket take
  `markOf`'s colour through `color`/`currentColor`, written only when the mark changes (a `WeakMap` per element).
  Where there is no mark the CSS colour stands: the amber arrow, the danger-red bracket, the cyan scan ring.
  A dangerous arrow keeps its side's fill with a 2.5 px danger-red outline; the boss's arrow keeps its red fill and
  ink outline (its class wins over the danger outline).
- **The role tests** that asserted "a dot in its glow" on the radar (buzzsaw, scavenger, pulse drone) now assert the
  ship's side mark: the owner's new rule supersedes the radar design's flame colour for ships.
- **From the review** (a fresh reviewer read the branch against this document):
  - **The legend sits above the disc on a narrow window** (under 580 px wide). Beside the disc it overflowed the
    gauges' column (`min(300px, 40vw)`): at 375 px wide the box was about 225 px in a 150 px column, reaching the
    bay. Above 580 px the column holds the disc (at most 140 px), the gap and the 84 px legend.
  - **A part riding a ground target keeps its host's own look** (`markOf` asks whether the owner is grounded, not
    only the ship), as the ruling on ground targets says; no role does this today.
  - **The legend's bit comes from the mark `markOf` returns**, so the two cannot drift apart.
  - **Rulings made explicit:** a boss's free part, a Prism shard or a scanned ground gun has no mark, so its edge
    arrow is the amber one and, about to hurt you, now outlined red rather than filled red (the boss's own arrow is
    unchanged). A boss's fighters and a relay's pack are ships of the holder's side flying in the sector: they wear
    its mark and count in the legend, though fenced to fight only you; the boss ruling is for the one boss.
- **Not checked in a browser:** the legend's place beside the disc (and above it on a narrow window), the glyph sizes,
  and how the red outline reads on each side's arrow. A backlog line asks the owner to look on the bench build.
