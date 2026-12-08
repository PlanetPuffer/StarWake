# Boss offence: the carrier, the leviathan, the ovarch, the ringfort, and bosses past sector 6

Designed 2026-12-08 from the owner's play. Builds on `2026-11-20-carrier-boss-design.md`,
`2026-11-24-bosses-rework-design.md` (the leviathan, the ringfort, the ovarch and the per-boss fight bands) and the
boss code in `src/sim/boss.js`, `ai.js` and `world.js`. The owner's decisions are marked *(Owner)*; the coordinating
session's proposals, for the owner to approve by approving this spec, are marked *(Proposal)*; everything else is a
ruling *(Ruling)*. Numbers marked *measure* are set by the builder in the fight tests (§6).

## Intent

*(Owner, 2026-12-08)*

- "Ovarch and Leviathon both feels very weak in terms of its attacks." "Right now ovarch just feels like a big bulb."
- "Carrier - once I down all the things marked on it, nothing happens? It just floats around letting me shoot it to
  death."
- "I feel the ringfort needs a small buff, when its on its last phase, make it throw out more mines that are also
  bigger and faster."

What was found (2026-12-08, on main after #237; read from the code and the existing fight tests, not from play):

- **The carrier's only weapons are its parts**: four turrets and two hangar bays. Stripped, it has no attack and no
  last phase; it circles at speed 16. Its bays are its armour, so with both down it takes 2.5 times the damage and
  has lost 24% of its hull to their tears. Phase 3 closes to 325 and announces "ALL GUNS" with no guns left. It is the
  only boss with no fight test.
- **The ovarch and the leviathan have no heavy hit.** The ovarch's largest is a 32 stream once in 6 s, in phase 3
  only; the leviathan's bite is 34 to 39. A stock shield starts refilling 3 s after its last hit, and most of their
  hits are further apart than that. Everything they throw is slow and can be shot down. Their parts (nodes, plates,
  glands) change nothing when they die.
- A pilot who does not dodge loses, a minute: about 500 hull to the Ironmaw, 215 to the dreadnought, 177 to the
  ovarch (27 in its first phase) and 69 to the leviathan. All pass their band, which only asks for 40.
- **Boss attack damage stops growing at sector 6** (`difficulty().damage` reaches 1.3 and holds) while boss hulls
  grow on to 2.5 times and the player's ship keeps upgrading: past sector 6 every boss is longer to kill and no more
  dangerous.

Goals: every boss dangerous for the whole fight, most of all when it is nearly dead; a clear tell on every heavy
hit, so a pilot who reads it is safe; parts that matter. Non-goals: more hull or armour on any boss (that moves the
owner's kill-time band), new bosses, any change to ordinary enemies. Anti-goal, from the carrier's own spec: "a
damage sponge".

## 1. The carrier

### A weapon of its own *(Owner: "Yeah give it a weapon"; the weapon is a proposal)*

**Hull flak.** Four flak mounts on the carrier's own hull, not parts and not destroyable, fire shells that burst
beside the player out to 600: a warning ring where the shell will burst, 0.8 s before it does, then a blast. One
shell every 2.5 s in phase 1, 2 s in phase 2, 1.5 s in phase 3, each about 30 at sector 1 (*measure*). A pilot who
keeps moving across the line takes none; one who sits still to shoot takes every shell.

### Side flares *(Owner)*

"Make it also occasionally throw out flares on its sides that target nearby missiles, and therefore us, (like how
our flares behave?) and target only near enemies, that way we are kept away from it."

Read as, and built as *(Ruling)*:

- From launchers along both flanks the carrier throws a spread of burning flares, every 8 s in phases 1 and 2 and
  every 5 s in phase 3 (*measure*), on the side the threat is on.
- **Against missiles** they behave as the player's own flares do: a homing missile within their pull turns to the
  flare and is spent on it. The carrier defends itself against seekers and swarms.
- **Against ships** each flare seeks the nearest enemy of the carrier within 250 of its hull (the player, a wingman, a
  mate, a called fighter) for its 3 s of burn, and burns what it touches (about 15, *measure*). Beyond 250 they seek
  nothing: they keep you off the hull, they do not chase you across the sector.
- A flare can be shot down, and outrun.

### The last stand *(Proposal)*

When both hangar bays are down the carrier does not go quiet:

- every fighter it still holds launches at once from hatches in the hull (the cap of six out at a time stands);
- it turns onto the player and **rams**: its speed rises from 16 to about 45, it holds its heading for 4 s at a time
  with a tell (engines flare, a klaxon, "COLLISION COURSE"), and its hull does heavy contact damage (about 120,
  *measure*), then it comes about for another run;
- its hull flak and flares run at their phase 3 pace whatever its hull.

Its armour rule, its hull and its tears are not changed.

## 2. The leviathan

- **The spit, heavier** *(Owner: "make the acid spray damage more, like the 3-4 acid bubbles")*: four large globs
  where there are five small ones, each about twice today's damage (15 to about 30 at sector 3, *measure*), faster
  (80 to about 130), each bursting into an acid cloud where it lands or is shot.
- **The wake, poisonous** *(Owner: "I see a green mist trail behind it, make it poisonous too?")*: the trail already
  burns (about 13 a second inside it) but reads as dressing. It becomes acid that clings (§5), is drawn thicker, and
  the HUD says ACID while it is on you.
- **The heavy hit: the lunge** *(Proposal)*. The bite today has no wind-up. It becomes a lunge with a tell: the
  leviathan coils and its jaws light for 1 s with a rising tone, then it strikes along the line it took at the start
  of the tell at three times its charge speed. A hit is about 110 at sector 3 (*measure*: enough to break a stock
  shield and bite hull) and shoves as now. Turning across its line during the tell clears it.
- **Its nodes matter** *(Proposal)*: each of its four nodes lost shortens its charge and spit cooldowns by a tenth;
  with all four down it is in a frenzy, and lunges twice in a row.

## 3. The ovarch

*(Owner: "what do you propose we do for the hit for ovarch and leviathan? Right now ovarch just feels like a big
bulb.")* The proposal is to make the bulb the weapon.

- **The heavy hit: the burst** *(Proposal)*. The sac swells and brightens for 2 s with a rising tone and a warning,
  then bursts a ring of acid outward in every direction, a wall moving at about 220 out to 420. Crossing it is about
  100 at sector 6 (*measure*), and it leaves you in clinging acid (§5). It is dodged by being beyond its reach, by
  putting a rock between you and it, or through a gap (below). Every 14 s in phase 1, 11 s in phase 2, 9 s in phase 3
  (*measure*).
- **Its glands shape the burst** *(Proposal)*: each gland feeds one arc of the ring. With a gland dead its arc is a
  gap in the wall, and the HUD's marks on the glands now say something: break a gland, and that side is a way
  through.
- **The stream from phase 2**, not only phase 3, and its damage dealt across the sweep rather than once (about 60
  for a pilot caught for the whole pass, *measure*).
- **Its plates**: when they shed in phase 3 they are thrown outward as debris that hits what it meets, once.

The lobs, the shoal and the eggs stay as they are.

## 4. The ringfort's last phase *(Owner)*

"When its on its last phase, make it throw out more mines that are also bigger and faster."

In phase 3 only:

- **More**: up to 18 of its own live where the limit is 12 (`FORT_MINES`), and shells of 12 where they are 8.
- **Bigger**: half as large again in body, trigger reach and blast radius; the damage of a mine is not changed.
- **Faster**: thrown out half as fast again, and closing on a ship in reach half as fast again.

The pools sized from the mine counts, and the perf tests, are raised with it and the result said in the PR.

## 5. Acid that clings, and bosses past sector 6 *(Proposal)*

- **Clinging acid.** The leviathan's wake and spit clouds, and the ovarch's burst, lobs' clouds and stream, leave a
  ship in acid for 3 s after it leaves them: it burns on at a third of the cloud's rate, and **the shield does not
  start refilling while it clings**. This is what stops a stock shield soaking the creature bosses. It applies to the
  player and to wingmen alike; the ordinary creatures' acid is not changed.
- **Boss damage keeps growing.** Past sector 6 a boss's own attacks (the host and its parts, not its fighters and not
  ordinary enemies) gain 4% a sector over today's 1.3, to a cap of 1.8 at sector 19 (*measure*). `difficulty()` is
  not changed, so the wave bands do not move.

## 6. The harness and the bands

- `tests/curvekit.js` models no boss fire, so none of this moves the owner's attrition, kill-time or step bands; the
  builder confirms it by running them. No boss gains hull or armour.
- The per-boss fight tests (`tests/*fight.test.js` on `tests/fightkit.js`) hold today: a pilot who does not dodge
  loses at least 40 hull a minute averaged over the phases, and an ace at most 10. *(Proposal)* for the four bosses
  here: **at least 150 a minute averaged and at least 60 in every phase** for the pilot who does not dodge, and **at
  most 15 for the ace**, so every heavy hit is truly avoidable. The other bosses' bands are not changed.
- **A carrier fight test is written** (`tests/carrierfight.test.js`), with one more case no boss has today: with
  every part down the pilot who does not dodge still loses at least 60 a minute.
- Past sector 6: each boss's fight is measured at sectors 6, 10 and 14 and the hull lost a minute rises with the
  sector.

## 7. PR plan *(Ruling)*

Each is a full build (Opus), one at a time: they share `ai.js`, `boss.js`, `world.js` and `tests/fightkit.js`.

1. **PR 1, the carrier**: the hull flak, the side flares, the last stand, the carrier fight test.
2. **PR 2, the leviathan and clinging acid**: the spit, the wake, the lunge, the nodes; §5's acid.
3. **PR 3, the ovarch**: the burst, the glands' gaps, the stream, the plates.
4. **PR 4, the ringfort's last phase, and boss damage past sector 6.**

Each PR: tells drawn and sounded, the Encounters tab's facts updated, `npm run shot` scenarios for each new attack,
the perf tests, the fight tests, a "Built" section here.

## For the owner

- **The side flares** (§1) are built as flares that pull missiles and burn ships within 250 of the hull. Say if you
  meant something else by "target only near enemies".
- **The numbers** are starting points; each PR reports what it measured.
- **The fight bands** (§6) are new floors for these four bosses; they are yours to set.
- **The Needle gun** is not changed: its edge on the carrier is the kinetic bonus against armour, which every kinetic
  gun has.
