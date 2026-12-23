# The Bloom's home ground: a Bloom pilot's descent, and the alien world's look

Designed 2026-12-07 with the owner. Builds the part of `2026-11-26-creature-expansion-design.md` §6 that its "Built:
the alien world" left out ("The Bloom pilot's descent (home ground, friendly defences, a human landing force) is not
built: it waits for the playable Bloom"), on the descent of `2026-11-20-planet-descent-design.md`. Uses the Bloom
pilot's home sector from `2026-12-07-hive-ark-design.md` §4. **Approved by the owner on 2026-12-07** ("I like all
of them, spec it out").

Choices are marked *(Owner)* when the owner made them and *(My call)* when the designer did and the owner approved
them in outline. Numbers are the builder's unless given.

## Intent

For a Bloom pilot the alien world should be home: its spitters and sacs fight for you, and the planet fight is a human
landing force invading it, which you beat back. And the alien world itself should look as §6 describes, which today
it does not (below).

## 1. The look fix (for every pilot)

Seen in the browser on 2026-12-07 (debug key L, main at 8bcf647), the first time anyone looked:

- **The veins overwhelm the ground.** They glow so bright and so densely that the whole surface reads as a white-aqua
  electric mesh; the violet and deep green ground beneath (`render/bodies.js`, "violet flesh and deep green growth,
  veined with a faint aqua glow"; the veins in `render/grounddetail.js`) does not show. §6 asks for a faint glow.
- **The sky is a flat grey fog**, with no colour of the Bloom in it.

The fix *(My call)*:

- Veins **narrower and far dimmer** (a faint aqua at rest, the slow breathing `pulse 0.35` kept but its peak well
  below today's), and **sparser**, so they run as lines through the ground rather than covering it. The base violet
  and deep green read first; the veins are an accent.
- The **fog and sky tinted** a dusky violet-green, thinner than today's so the stalk groves read at distance.
- The builder checks it in a browser before and after, with screenshots in the PR, at default quality and on the
  Hive-ark's colours so the two match.

### Built: the look fix (PR 1)

Built 2026-12-07 on `alien-look`. Seen in the browser before and after (debug key L, High quality, seed 2231911459
for the same ground both times, and seeds 1000 and 1002 for the other two skies): `docs/mockups/alien-look/`.

- **The veins** (`render/grounddetail.js`, the alien entry's `crust`): scale 34 → 56, width 0.035 → 0.015, glow 1.3 →
  0.35, the breath's `pulse 0.35` kept, colour kept. Measured by a JS mirror of the shader's vein term over rolling
  ground (`tests/grounddetail.test.js`): they cover about 1.9% of the ground near the camera (was 7.5%), add about 7%
  of the light they did, and the light a vein's heart adds at the breath's peak is 0.39 luminance (was 1.44): with the dark ground under it
  (darkened further under a vein) well under the bloom's threshold (0.72, now `renderer.js BLOOM_THRESHOLD`; the test
  holds the vein's own light under 0.6 of it), so a vein glows but never blooms white.
- **Sparser** *(ruling)*: a new optional crust part, `gaps` (0.5 for the alien world): over the low stretches of a
  broad noise five vein scales across the veins thin out to nothing, so they run in stretches. It is gated by its
  uniform as the breath is: lava's cracks run no new noise, and lava's crust entry and uniforms are pinned by a test.
  Its cost was measured in the browser by toggling it on the live alien surface: no difference within noise
  (about 8.6 ms a frame either way, sim step included, at 2048×1536).
- **The sky and fog** (`gen/terrain.js` alien skies, `render/surface.js surfaceFog`) *(ruling on the colours)*: the
  three skies are now violet over violet (`0x221a46` / `0x7e5a9a`), deep green over green (`0x183622` / `0x4e8a6c`) and
  deep green over violet (`0x183428` / `0x7e5c9c`): each horizon, the fog's colour, at HSL saturation 0.26 to 0.28 (was
  0.09 to 0.14). Still three, so the seed's draw is unchanged. The fog starts at 800 on the alien world (450
  elsewhere) and closes at 1600 as everywhere, where the chunks stream to: at 1000 off a grove is 16% fogged (three's fog is a
  smoothstep from start to end; was 47%). The fog thickens over 800 units rather than 1150, so its far edge is a
  little firmer (on the verify checklist). The zenith colour also tints the hemisphere light (`surface.js`), so the
  ground, props and ruins are lit a touch violet or green from above rather than blue.
- Not changed *(ruling)*: the planet seen from space (`render/bodies.js`), the spores, and the ruins' overgrowth; the
  brief was the surface's veins and sky. The spec's "on the Hive-ark's colours so the two match" cannot be checked
  yet: the Hive-ark is not built, so its PR should match these veins (glow 0.35, the same aqua).

## 2. A Bloom pilot's descent

### Where

- In a Bloom pilot's **home sector** (the Hive-ark spec's §4: a navy invading the Bloom's space), a planet sector's
  planet is the alien world, as `territory.js bloomIn` already makes it wherever the Bloom is.
- A Bloom pilot's descents in the navies' space and open space stay as they are: you are the invader there, and the
  biomes and their navy ground targets are already hostile to you.

### The fight: the landing force

- *(Owner)* **A human landing force** of the invading navy, in its paint and kind of fire:
  - **Dropships** *(My call: a new role on the freighter's hull and flight, armoured, with a few guns)* come down in
    waves through the sector's surface time, each **setting down a beachhead** where it lands.
  - **Beachheads** *(My call)*: a ground installation the navy builds: a flak gun (the existing one, in the navy's
    paint) beside a **burner**, a rig that sears the living ground round it. A burner standing **burns the nearest
    nest** (a friendly hatching sac) after a while.
  - The invader's **fliers** are the navy's usual surface fliers, coming down as fliers do.
- *(Owner)* **Friendly defences**: the alien world's **rooted spitters** fire on the invaders' fliers and dropships,
  and its **hatching sacs** are the nests you guard, each hatching a friendly spore or skimmer now and then. Both are
  on your side (the sides machinery: their side the Bloom's), wear the ally mark, and can be destroyed by the invaders.
  Your brood flies down with you.

### Winning and losing

- *(My call, on the defend sector's frame)* **The objective**: destroy every dropship and beachhead before the
  invaders burn all the nests. All invaders down: the surface is held, and it pays the surface bonus as clearing the
  ground targets does elsewhere. All nests burned: the objective is lost (its bonus gone), and you climb out to the
  sector's boss as usual. Leaving early is allowed, as on any surface ("OBJECTIVE UNFINISHED · CLIMB TO LEAVE
  ANYWAY"), and forfeits what is left.
- The HUD's phase line reads "DEFEND THE NESTS · DOWN THE LANDING FORCE"; the nests and beachheads have markers in
  the ally and enemy colours, and the radar shows them by side.

### For a navy pilot

Unchanged: a navy pilot on the alien world still meets its spitters and sacs as enemy ground targets.

## Left to the builder

Every number not given: dropship toughness and guns, how many waves and beachheads, the burner's time to burn a nest,
nest count, the hatch rate, the friendly spitters' reach, the surface bonus, the dropship's look on the freighter's
hull, the burner's look and sound, the sector's odds of holding a planet.

## The harness

The surface leg's model for a Bloom pilot in a home sector (friendly defences and the landing force), inside the main
bands, with each brood size and ability, as the other surfaces are measured. Never loosen a band; stop and report if
one cannot hold.

## PR order

1. **The look fix** (small, any time; screenshots before and after). Could go first, on its own.
2. **The Bloom pilot's descent**: dropships, beachheads and burners, friendly spitters and nests, the objective, the
   HUD and radar, the harness. After the Hive-ark's PR 2 (the home sector), or with it.

Semver: patch for 1, minor for 2.

## Calls for the owner to check

- The dropship as a new role on the freighter's hull.
- Burners burning nests as the clock, and losing the objective (not the sector) when every nest burns.

## Built: PR 2 (2026-12-23)

A Bloom pilot's own ground. The rules are `src/sim/landingforce.js`; the world stands and flies the ships.

### What had gone stale, and what was built instead

| The spec said (§2) | Now | Built |
|---|---|---|
| A planet in a Bloom pilot's home sector is the alien world, as `bloomIn` already makes it | `bloomIn` is false of a home sector (its attackers are a navy), and home cards were never a planet's | `territory.js` `homeGround` and `alienWorld`. Two in five of the planet cards a Bloom pilot's route draws from sector 3 are their home, never a rank's extra card (`sectormix.js` `HOME_GROUND`), on the home cards' own stream. Never with a capital |
| Dropships in waves through the surface time | A surface has no clock | Two to sector 5, then three. One alone first, then up to two together, 50 s after the last wave or 5 s after it is gone. 20 s of glide, 5 s down, 5 s unloading, 4 s up; then it fights over its beachhead |
| A burner burns the nearest nest after a while | — | Its fire spreads over the ground at 6 units a second for as long as it stands. A nest it reaches burns down in 15 s. It is the clock, and it is drawn on the ground. A downed burner's fire stops and cools |
| The navy's usual surface fliers | They come every 6 to 10 s | Every 16 to 24 s, since the landing force is most of the fight, and more often with a brood by what it adds to space's waves (`broodWave`) |
| Friendly spitters and nests | A ground target fought only you | Four nests on two sites, two spitters at each. The spitters take the nearest flier or dropship within 520. Each nest has one young out at a time, 20 to 30 s apart |
| Destroy every dropship and beachhead | — | Each counts one. A dropship downed before it unloads takes its beachhead with it, and counts two |
| Markers for the nests and beachheads | — | One mark to a beachhead, on its burner while that stands. Under the phase line: `NESTS 3 OF 4`, `LANDING FORCE 2 OF 6 DOWN` |

### The harness

What the spitters and nests' young land is measured, not assumed (`tests/tools/groundlanded.mjs`, eight seeds, sectors 4,
8 and 12): 10.2 a second on the Compact, 8.9 on the Hegemony, drawing fire as 0.96 of a ship beside you. Left
undefended, the first nest burns at about 70 s and the ground is lost at about 155 s, in all 48 runs.

`tests/groundbands-*.test.js` hold the surface leg alone, as a sector's waves, with no brood and all 34 mixes of one to
four, in every ship, ability, gear and primary. No limit moved. The closest of any of them:

| Attacker | Gunned, sector 12 (floor 0.9) | Stock, sector 8 (floor 3) | Attrition ceiling | Kill time ceiling |
|---|---|---|---|---|
| Compact | 0.935 | 3.05 | 93.1% | 89.7% |
| Hegemony | 0.993 | 3.20 | 94.9% | 95.8% |

Both floors are the acid sprayer's. The planet sector as a whole (its space waves and then its ground) is not banded,
as no planet sector is.

A frame with every burner's fire over the view: 8.5 ms on High and 2.5 on Low (`gpuframe` `homeground`), where the alien
world alone takes 6.8 and 1.6.

### Rulings

- The beachheads fight only you and only you can hurt them, as every ground site's guns; a dropship fights, and is
  fought by, everyone. So the ground cannot be held without you.
- What the defenders down pays no credits or score, as your capital's guns pay none, but counts toward the objective.
- A beachhead lands near the nest it is after, further out where the ground is rough, and only then near another site's.
  About one ground in forty has every landing at one site; its other nests burn later, not never.
- A Rider cannot take a dropship: it would never be downed, and the ground never held.
- Once the ground is held or lost, its nests and what is left of the landing force are marked no more.
- No convoy and no mimics on your own ground.
