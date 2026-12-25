# Roadmap status

Where the build-out stands, so a fresh session can pick it up from the repository alone. Updated 2026-12-24. The
designs are in `docs/superpowers/specs/` (each with a Built section per merged PR), deferred findings and the owner's
open questions in `docs/backlog.md`, the owner's feature picks in `docs/feature-ideas.md`, and the rules every build
follows in `docs/build-rules.md`.

## How the work is run

See `CLAUDE.md` (the coordinating session's rules, loaded in every session) and `docs/build-rules.md` (a build's
rules, with the small and full tiers). In short: one build agent per PR in its own worktree, three to five at once;
a build opens its PR and never merges; the owner approves each merge and the coordinating session merges it. The
owner's dev server is on 5173 and their bench builds on 5182 and 5183; builds never touch those. No build may
loosen a difficulty band the owner set.

## Projects and their PRs

Legend: **merged** (with PR number), **open** (a PR not yet merged), **building**, **next** (designed, ready when its dependency lands), **later**.

### Sides (`2026-11-26-sides-design.md`)

| Piece | State |
|---|---|
| PR 1 allegiance, standing, refits | merged #142 |
| Looks per side; rogues as sound airframes | merged #145, #147 |
| Side gear | merged #150 |
| PR 2 sides in the sim | merged #152 |
| PR 3 territory, front lines, rogue raids, bounties | merged #156 |
| Side abilities, all six per side | merged #155, #164 |
| The Aegis (Compact frigate) | merged #169 |
| The Tether (Hegemony frigate) | merged #176, #182 |
| The Reaver (rogue frigate) | merged #170, #178 |

### Ranks (`2026-11-26-rank-perks-design.md`)

| Piece | State |
|---|---|
| Ten titled ranks, the perks buildable now | merged #173 |
| Corporal's elites no longer replace two wingmen (the owner's decision) | merged #180, with the sector mix |
| Perks waiting on the squadron and rival pilots | switch on with those systems (`src/sim/ranks.js` `SYSTEMS`); capital fighters' perks are on in fleet battles and, with your capital, squadron sectors (capital ships PR 4) |

### Radar, HUD and controls

| Piece | State |
|---|---|
| Radar and HUD by side (`2026-11-26-radar-sides-design.md`) | merged #167 |
| Key rebinding (`2026-11-26-key-rebinding-design.md`) | merged #168 |
| The flight HUD redrawn (`2026-12-23-hud-redesign-design.md`): step 1, the deck under your ship; step 2 | merged #396, #398 |

### Creature expansion: the Bloom (`2026-11-26-creature-expansion-design.md`)

| Piece | State |
|---|---|
| The alien world | merged #149 |
| All seven creatures hunt any hostile ship | merged #153, #159 |
| The skimmer, Bloom space and fusions (one PR) | merged #177: the skimmer, fusions and Bloom borders; Bloom-held sectors came onto the route as incursions (`incursions-1`) |
| Wrecks waking as fusions | merged #191 |
| The rider | merged #184 |
| The Bloom playable, part 4a: fly for the Bloom (its side, refit, look and route) | merged #202 |
| The Bloom playable, part 4b: its first three abilities (Rider, Wake, Shoal) | merged #204 |
| The Bloom playable, part 4c: its last three abilities (Regrow, Acid spit, Shed) | merged #205 |
| The Bloom's gear (its acid sprayer and spore pod) | merged #214 |
| The Brood (PR 1) | merged #336 |
| The spore call; seeds, mimic, jelly and brood upgrades | merged #344 |
| Brood stages that count (waves sized by the brood's worth) | merged #348 |
| The Bloom pilot's planet descent (home ground, a human landing force) | merged #354 |
| Hand-made fusion types | later; not designed |

### Capital ships (`2026-11-26-capital-ships-design.md`)

| Piece | State |
|---|---|
| PR 1 the Meridian carrier; resized to 900 long with detail and gun mounts | merged #148, #160 |
| PR 2 turrets, bays and fighters, engines, ring emitters, crippling, the raid sector | merged #175 |
| PR 3 the Bastion (Hegemony), its armoured bay doors | merged #181 (an unaligned pilot meets only the Meridian, see "Open with the owner") |
| PR 4 your side's capital in squadron sectors | merged #188 (a Colonel's regulars and a General's extra squad switched on there) |
| Their hulls no longer flicker as you fly past | merged #201 |
| PR 5 the Hive-ark (Bloom): its PR 1, the ship and the raid | merged #332, #347 |
| The Hive-ark's new look, the three prows (`2026-12-23-ark-look-design.md`) | merged #379 |

### Landing (`2026-11-26-landing-design.md`)

| Piece | State |
|---|---|
| PR 1 land, repair, rearm, launch | merged #158 |
| PR 2 refit and change ship aboard, mastery per sector | merged #166 |

### Fleet battles (`2026-11-26-fleet-battles-design.md`)

| Piece | State |
|---|---|
| PR 1 the bigger arena | merged #151 |
| PR 2 hull bars, broadsides, the exposed core, the break-up | merged #154 |
| PR 3 both fleets, bombers, the tug of war, the hull bars on the HUD | merged #185 |
| PR 4 the route card, the opening in the bay, pay, standing, Encounters | merged #197 |
| PR 5 your capital falling: the warp hole, leaving or staying | merged #198 |
| The curve does not advance over a battle (PR 4's band breach fixed) | merged #199 |

### The war (`2026-11-26-war-campaign-design.md`)

| Piece | State |
|---|---|
| PR 1 the campaign and the front line | merged #172 |
| PR 2 named pilots | merged #183 |
| PR 3 your squadron | merged #193 |
| PR 4 the front map on the warp screen, the hangar's War tab | merged #186 |
| PR 5 switching sides in a campaign | merged #194 |
| Squad voices: your squadron talks; the guardian habit replaces the opener (`2026-12-07-squad-voices-design.md`) | merged #206 |
| Squadron upgrades: the War tab's Squadron page; training, wing kit, armour, ejection seat and field medic bought for a mate (`2026-12-07-squadron-upgrades-design.md`) | merged #209 |

### The wing (`2026-11-23-allies-design.md`)

| Piece | State |
|---|---|
| Wing fixes: a way out over the ground, your side's refit on your wing, your perks kept off it | merged #207 |

### The dock (`2026-12-06-dock-redesign-design.md`)

| Piece | State |
|---|---|
| A Shop for your side by category, the Loadout's choices beside the blueprint, Encounters by who you fight | merged #203 |

### Sector kinds (`2026-11-26-objective-sectors-design.md`)

| Piece | State |
|---|---|
| The sector mix: about 40% solo, 30% squadron, 30% the rest (51 / 19 / 30 since squadron sectors came down to 30% from sector 3) | merged #180 |
| Objective sectors PR 1: the frame, with escort | merged #187 |
| Objective sectors PR 2: defend | merged #192 |
| Objective sectors PR 3: intercept | merged #195 |

### The Encounters tab under sides (`2026-11-26-encounters-sides-design.md`)

| Piece | State |
|---|---|
| Pages by side, side copy, counts by side; the old one-look raider designs deleted | merged #190 |
| The skimmer's entry (on the Bloom's page as a creature) | merged #190 (the rider too) |
| The Pilots page per side (a `pilots` page after each side at war's roster) | merged #190 |

### Boss odds and ground sites (`2026-12-07-boss-odds-design.md`, `2026-12-07-ground-sites-design.md`)

| Piece | State |
|---|---|
| Boss odds PR 1: a boss in about half the sectors, an elite-led final wave otherwise, the card's marker | merged #225 |
| Boss odds PR 2: the planet flow variants | merged #228 |
| A boss arrives in view but off the cursor | merged #219 |
| Ground sites PR 1: readable targets | merged #221 |
| Ground sites PR 2: traceable and breakable shields | merged #223 |
| Ground sites PR 3: the six layouts | merged #230 |
| Ground sites PR 4: moving targets (convoys, trains, the migrating brood) | merged #237 |

### Small builds, tooling and fixes

| Piece | State |
|---|---|
| Quieter side jets | merged #218 |
| HUD names | merged #220 |
| Capitals clear of the bodies, pilots clear of a star's heat | merged #216 |
| No black square when a missile lands | merged #213 |
| Headless screenshots (`npm run shot`) | merged #227 |

### The city look (`2026-12-07-city-look-design.md`)

| Piece | State |
|---|---|
| PR 1 structure: neighbourhoods, new shapes, rooftop detail, palettes, the elevated rail | merged #287 |
| PR 2 life: traffic, street lights, searchlights, blinking lights, steam | merged #292 |

### New primaries (`2026-12-07-new-primaries-design.md`)

| Piece | State |
|---|---|
| PR 1 the Flak cannon retuned, the Needle gun, the harness frame | merged #229 |
| PR 2 the Arc caster | merged #333 |
| PR 3 the Ricochet gun | merged #341 |
| PR 4 the Beam carbine redesigned (one held beam with a short warm-up) | merged #342 |

### Side ships (`2026-12-07-side-ships-design.md`)

| Piece | State |
|---|---|
| PR 1 the side-only ship rule, the Shepherd (Compact drone carrier) | merged #330 |
| PR 2 the Shepherd's perks (Finish the job or Picket; Guard or Hunt; Wingman's mind or Pack tactics) | merged #351 |
| PR 3 the Ironclad (Hegemony turret ship, its automatic broadside, its six perks) | merged #337, with energy batteries (the owner's word, 2026-12-23) |
| The Bloom's side ship, the Grafter (it steals guns): `2026-12-23-bloom-ship-design.md`, two PRs | PR 1 merged #399; PR 2 (perks, a fourth gun, guns off big ships) open #428 |

### The ships you fly, redrawn (`2026-12-23-ship-looks-design.md`)

| Piece | State |
|---|---|
| Steps 1 and 2: the ship kit and the weapon models | merged #377 |
| Step 3: the Wayfarer and the Ironclad in the game | merged #393 |
| Step 4: the other six ships, and the Hegemony in orange | merged #402 |
| Steps 5 and 6: damage in steps, and the far version's size measured | merged #427; not timed on a phone |

### The designs of 23 and 24 December

What each spec has on main, and what it still has to build. Spec names are without their date and `-design.md`.

| Spec | On main | Being built or open | Still to build |
|---|---|---|---|
| `capital-tab` | damage that stays #391; bays, engines and decks improved #410; leaving a losing battle counts as a loss #413 | two paid orders, not three, open #429; defences and engines (`capital-defences`); the third steps (`capital-crew`) | your old ship met in battle, the rival's scars, the Hive-ark's page; each side's own upgrades |
| `capital-look` | the shapes chosen: the Talon and the Axe | | both ships, in four PRs, losing nothing today's do |
| `cruisers` | plans and looks #406; in the fleet battle #421 | | `NEXT`, map mark, comms, pay and sounds; the Trawler; later, a rival's boss-less last wave |
| `warship-bosses` | design #392 | guards by stage, open #408 (held until the Dreadnought's attacks are in); the Dreadnought's hull and fight (`dreadnought-hull`) | the Carrier's hull and fight; breaking; from sector 4 |
| `arsenal-boss` | design #388; how often each boss comes #403; its hull #417 (in no run) | the next part (`arsenal-two`) | met from the debug keys with name and pay, doors and waves, phases 2 and 3, into runs |
| `ghost-boss` | design #388, made a dogfight #453; look B, no line in the dark, and the Nightjar's unlock #459; 54 long and thicker, 2026-12-25 | | all five PRs |
| `swarm` | design #390 | | all six PRs |
| `planet-fights` | design #383; new clouds and signs of war #405; landmarks #415, #426 | city and alien landmarks (`landmarks-three`) | the walkers, the surface tool, the grazer, warden and airfield, the diving warship, sky fortress, gas giant and forest |
| `ship-looks` | design #367, #376; kit and weapons #377; hulls #393, #402; damage in steps #427 | | |
| worn metal (no spec) | the owner's yes, 2026-12-25 | built in `worn-metal`: the Dreadnought, the Arsenal, the cruisers (`src/render/worn.js`) | the Carrier, the Talon and the Axe ask for it (`look.worn`) as they are built; not fighters, today's capitals, the Storm Fort or ground guns |
| `enemy-looks` | design #375; common fighters #419; the odd ones #422 | animals, leviathan, Ringfort and Ironmaw (`enemy-looks-three`) | pieces shot off the gunboat and frigate |
| `bloom-ship` (the Grafter) | design #360; the ship #399 | perks and guns off big ships, open #428 | |
| `switchblade` | design #373 | both parts, open #425 | |
| `dead-ship` | #386, #401, #409; guns, crates, in about half of runs #423 | | |
| `space-events` | design #370; close calls #389; solar flare #397; comet #416 | | |
| `starwake-story` | design #358; recordings and log #412; rank 10's words #404 | | chapters 1 to 5, the Starwake itself and the radio's words for it |
| `sound` | mix #368; weapons #382; dock, arrivals and music #400; raids, duels, weather #424 | | |
| `hud-redesign` | design #369; the deck #396; arrows #398; top and left #414; tidy-ups #420 | | |
| `fleet-war` | repairs #372; lanes and wrecks #363 (all six builds in) | | |
| `lighter-battles` | the step #378; the frame #394 | | the HUD's share, only if a heat run shows it |
| `jump-trap`, `ark-look`, `brood-shop`, `main-batteries` | #380, #379, #359, #338 | | |

The Hive-ark is in every Bloom sector without a planet from sector 8 (#418). Also in: mines that hunt #365, the smooth jump
#364, a checklist file for each PR #407.

## Next

The owner's approved queue. Never two builds on the same files; record a new decision here in the same PR that changes
the queue.

**Standing instructions** (the owner): merge each PR once the coordinating session has checked it; a difficulty limit
that cannot hold, a look or a design choice goes to the owner first. "it cant be too colorful"; few lit windows and a
calm red on capitals; few words on screen, messages in the comms; no new buttons; plain radio lines more than jokes (two
of every three heard are plain); "Keep them deadly" (big rival flights keep their strength against a pilot flying alone;
the ceiling on what a flight adds is 7 from sector 4, the coordinating session's pick). The repository is public: nothing
private in a commit, a PR or a doc.

**Decided by the owner on 2026-12-23 and 24**

| What | The owner's word | Where |
|---|---|---|
| The ships you fly, redrawn, with moving parts, the fitted weapons shown and damage on the hull | "I like the ships too, just the interceptor looks a bit mediocre now": seven approved; the Interceptor is A, the blade ("I like A"); every weapon mount too ("Yes I like the weapons now") | #367 |
| The Switchblade, a ship that folds, for every side | "The switch blade itself looks good. Tho the weapons on it looks glued on": the body approved, then the redrawn mounts | #373 |
| The common enemy fighters, redrawn | "I like the common enemy fighters." Then the odd ones, then bosses and older creatures; pieces can be shot off them | `enemy-looks-design` |
| The flight HUD | "let's try Option C. Keep the other design screenshots on the design doc, in case we revisit it": the one deck; the frame counter hidden unless debugging | #369 |
| The hyperspace trap | "I like the hyperspace trap design! Looks good." About one a run; you may leave with its fighters alive | #366 |
| Space events | "I don't like needing to hide for any aspect … make it damage less overall and make it an area of the sector … so user can avoid … shouldn't it be in the chat/comms?" Then, 2026-12-24: "I like the flare and comet. Ok to drop ice storm" | #370 |
| The swallow is the Wayfarer; the Gunship stays, the fork is not taken | "I'd like to use the swallow as the wayfarer" | #376 |
| The story, with every pick in its spec | "Agreed on the story" | #358 |
| The odd enemies, the bosses and the creatures, redrawn | "The other enemies bosses and creatures - approved" | #375 |
| The dead ship: one consumable, one ordinary sector in six | "Sure to dead ship" | #366 |
| The Switchblade: boost folds, the brake opens; the Prism, 2,800 credits | "Yes to switch blade. Ensure that it does have an actual difference between the 2 modes in terms of stats" | #373 |
| Planets: mini-bosses you may skip, for extra pay; ships found only there; more detail; new worlds. No fleeing transport, as the convoys do that | "Mini bosses are not necessary and ok to hit for extra pay. And drop the transport, we already have it right?" | `planet-fights-design` |
| The Hive-ark | C, the three prows; "no flickers" as it dies | #371 |
| The Grafter | As designed; the Starwake has four secondary slots | #360 |
| The story and the Starwake | "I do like it"; its shape, the heavy: "It looks so good" | #358 |
| The capital ship tab | Layout A, 60,000 credits, the second improvements after a war won, a broken part after a run that ends beside your ship, the old ship at ordinary strength | its spec |
| Sound and music | "yes I like the music"; PR 1: "New sound good to go in". The owner listens before each PR merges | `2026-12-23-sound-design.md` |
| Repairs in a fleet battle, though the average scripted pilot wins 71% with three where 42 to 62% was asked | "Fleet battle repairs keep as they are" | #372 |
| Design pictures | Kept in one folder outside the repository and brought up to date whenever a design changes | |
| A fleet battle ending 0.16 to 0.165 past even, once in a set, where 0.15 is the limit | "Sure that's fine" | #363 |

**Decided by the owner on 2026-12-24, later that day**

| What | The owner's word | Where |
|---|---|---|
| Every design drawn that day | "I've agreed with all the rest of your designs" | the five specs of 2026-12-24 |
| The Ghost's attacks | "4 torpedoes. 12 shells good. No sweeping beams we've seen too many of that. And deck turrets yes." (the turrets since replaced by a tail gun and mines, see the next row) | `ghost-boss-design` |
| The Ghost becomes a dogfight, with the Gunship's fight; no separate Gunship | "A ship that we can have dogfight and goes invisible." Being chased "like 10-15%"; "we don't need to abuse and have every new enemy have the turret" | `ghost-boss-design` |
| The Ghost: look B, smaller and slimmer, and lost in the dark | "I agree with you on the Ghosts second design B. It is still too big and bulky. And even tho it's invisible it's still super easy to track." 62 long, not 90; its engines leave no line while dark | `ghost-boss-design` |
| The Ghost: a little smaller and thicker | "make it slightly smaller once more, but slightly thicker than before. Everything else is good." 54 long, not 62 | `ghost-boss-design` |
| The Nightjar is unlocked by beating the Ghost, not the Dreadnought | "Make sure that nightjar (the one that automatically goes invisible) is unlocked after beating shadow (once that's in the game)": in the Ghost's PR 5, not before | `ghost-boss-design`, §9 |
| Fights against the Bloom's capital | "Can we have fights against the bloom capital in the bloom sector?": a Bloom solo sector from 8 on always holds it | #418 |
| All the sounds of sound PRs 3, 4 and 5 | "Yes sounds are good for the rest" | #384, #395, #400 |
| How often: the dead ship in about half of runs, the solar flare in about a quarter | yes, in the same answer | #423, #416 |
| Leaving a fleet battle you are losing counts as a loss | yes, in the same answer | #413 |
| The Hegemony's paint on the eight ships | "I want it to look more orange than brown for the colors" | #402 |

**Bosses and capital ships** (the owner, 2026-12-24)

- **Bosses are warships and war machines.** "I like the carrier and dreadnoughts, only that they were too weak and simple. But they work
  as bosses as it fits the theme. Our later bosses kind of got a bit weird." The Carrier and the Dreadnought come first, bigger and in
  layers, about 90 s a fight. New ones liked: the **Arsenal** (missiles behind launch doors), the **Ghost** (a dogfighter that goes dark) and the **Swarm**
  (drones that shoot, bomb, charge, cage and defend their command drones). The odder bosses then come up less often (the session's pick).
- **A cruiser for each side**: "I like the cruisers."
- **Planets' mini-bosses must be hard** ("It looks too easy, such as the walker"), all three walker shapes are used, and an airfield has a
  reserve of 10 to 20 ships.
- Not liked, never offer again: the Twins, the Wrecker, the Runner, the Shattered Moon, the Sunsail, the Pulsar. Not picked: the Foundry,
  the Claw, the Siege Gun, the Ram.

**Passed on**: the Quiet (never offer it again), a slow-motion last kill, trophies, controller support, weapon combinations.
The Lodestone, the Scythe and the Longbow (new ships) were offered and not taken up.

**Mines hunt** (the owner, 2026-12-23: "the mine laying … is rather weak. Also I rarely hit a mine", then "yes agreed on the
mines. Much better. Ensure the bosses or anything that uses the mines get the same upgrade"): one rule for every mine
(`src/sim/minehunt.js`, #365).

**Being built or open** (24 December, evening)

| Branch | What |
|---|---|
| `two-orders` (#429) | Two paid orders a fleet battle |
| `grafter-two` (#428) | The Grafter's second PR |
| `switchblade-two` (#425) | The Switchblade |
| `boss-stages` (#408) | Warship bosses PR 1, **held open**: it leaves the Dreadnought quiet after its first stage until its new attacks are in |
| `dreadnought-hull` | The Dreadnought's hull and fight (warship bosses PRs 4 and 5) |
| `capital-defences`, `capital-crew` | The capital's defences and engines; then launch rails, flares, repair drones and the salvage tug |
| `enemy-looks-three` | The animals, the leviathan, the Ringfort and the Ironmaw redrawn |
| `landmarks-three` | City and alien landmarks |
| `arsenal-two` | The Arsenal's next part |
| `ovarch-hull` | The four boss redesigns, PR 2: the Ovarch's hull (its new fight, PR 6, is next) |
| `ovarch-fight` | The four boss redesigns, PR 6: the Ovarch's new fight (stacked on PRs 1 and 2) |

**To build next**: the Axe and the Talon (`capital-look`); each side's own capital upgrades; the Carrier's hull and fight; capital tab PR 4; cruisers PRs 3 and
4; the rest of the Arsenal, then the Ghost and the Swarm; the walkers and the rest of the planets' plan; the story's
chapters; pieces shot off enemies; the square glow round big blasts (`docs/backlog.md`).

**Waiting for the owner**

- *Orders' prices* (#429): bought orders were to cost at least half of what a battle pays; with two, the cheapest pair
  with the bombers is 0.52 at sector 8 and 0.35 at sector 16. No price was changed.
- *Your own capital's shells* hurt you in their lanes (as now).

**To watch**

- Fleet battles at sector 8 with no orders (#421): average scripted pilot 57% won (42 to 62% asked), weak 28% (20 to
  40%), strong 47 of 48 (60 to 80%). With two orders (#429, open) average 69 to 77%, weak 35 to 40%. If battles feel
  easy in play, tune the battle, not the repairs.
- The war's pace for weak play is thin, and so are the squadron bands: a change to a squadron sector measures them again.
- Past sector 6 ordinary enemies hit no harder (`difficulty().damage` holds at 1.3); only bosses keep growing.

**Not checked by anyone**: most of what merged on 23 and 24 December has not been flown by hand (each PR's list is in
`docs/verify/`); the sounds of #424 have not been listened to; Safari and Firefox; a real 2K or 120 Hz screen.

Not specced: tougher rookies in a duel (a good pilot wins 96% against them). The maelstrom stays near unwinnable for a
pilot who dodges half its fire (the owner, 2026-12-23: "ok to be hard").

## Open with the owner

The coordinating session's pick first where there is one.

- *The Ghost*: nothing to choose. Fly its PR 2 (is being chased by it fun?), then its PR 3 (is it too hard to find in the dark, or still too easy?).
- *Incursions (#346, merged)*: accepted with the coordinating session: the step out of one is not
  held, navy pilots are offered fewer objectives (25.9% of warps to 21.9%), no Hive-ark for unaligned pilots, whose
  Bloom borders are not opt-in. One takes 1.3 to 2.2 times an ordinary sector's time for a scripted good pilot and is
  won about as often (see the spec's "Built: PR 1"). To judge in play: whether that length feels like a fight.
- *Hired pilots and the shuttle (#355, merged)*: 350, 500 and 800 by tier, the shuttle 300. One pilot does not show in a fleet
  battle's margin, and the shuttle came home in 89 of 89 probe flights: is it too safe, and are the prices right.
- *A Bloom pilot's own ground (#354, merged)*: undefended, the first nest burns at about 70 s and the last at about 153: does
  that clock feel fair.
- *The Brood (#336, merged)*: creatures almost never fall (enemies count their distance six times over; less broke the
  Bloom's gun-track floor), so a regrowth is rarely seen; a third creature makes a sector a little slower than two; the
  Bloom's Regrow heals 17 to 20% of the hull, from 20 to 25; the brood sits out capital raids.
- *The Hive-ark at home (#347)*: about 13% of a Bloom pilot's cards are home sectors, the ark there for 85% of them. Its three
  skimmers seldom get a shot off: should they fight harder (a retune: the Hegemony's attack already stands at 1.499 of its 1.5).
- *The Shepherd's perks (#351, merged at the owner's word: judge them by playing)*: they cost far more drone damage than the
  spec's 3 to 7% (10 to 52%), and the bands and parity hold in the model. In the sim it is quick: scripted average hands
  clear ordinary sectors 4, 8 and 12 in 218, 367 and 447 s without perks and 144 to 154, 255 to 294 and 287 to 423 with, where the Wayfarer takes 416, 1,244 and often
  over 25 minutes (that pilot chases stragglers badly, which flatters the drones). If it feels too strong: fewer drones,
  or less damage.
- *Fed creatures (#348, merged)*: elders take up to 42% of a sector's kills (37% the most before), and for good hands a third
  elder is 7 s slower than two.
- *Fleet battle finishers (#349, merged)*: from 2,000 off, few ships reach the finisher in its 30 s; is that enough?
- *Sending ships (#345)*: fighters 250, an elite 250, bombers 400 before a rank's discount (390, 390 and 620 at sector 8): are
  the prices right. In a fleet battle only the bombers clearly move the outcome (nobody flying: 8 and 5 of 12 won, 12 and 9
  with them): should fighters and the elite be tougher there.
- *The Shepherd (#330)*: with average hands its drones out-damage your own gun in a squadron duel (58%), and it clears most
  waves, squadron sectors and duels sooner than the Wayfarer, though the model rates them even: judge by playing. Should
  a drone's hits count towards helping a mate.
- *The ringfort (#328)*: its flak does nearly twice the damage at every sector, the first meeting too.
- *The ovarch's attacks (#321)*: a fully upgraded pilot who never dodges wins 21 of 24 at sector 8 and 15 of 24 at 12, for all
  before: right for a boss (the pick); should it have the leviathan's ceiling of 900 hull a minute; is the sound
  warning enough when you face away.
- *Capital traffic (#322)*: are the craft too small (from 600 they read by their lights); its heat was measured on a busy
  machine only.
- *Running cooler (#277)*: is 30 a second smooth enough on the route screen and in the dock; does the Mac still run hot. If
  so, High at 1.5x in place of 2x takes 26 to 38% less GPU time and is visibly softer.
- *Flames (#274)*: should they differ more between the player's own six ships (yes).
- *To judge by playing*: the guardian's lines, which the owner wanted half as often: with many more lines to draw from their odds went
  from 0.5 to 0.3 (#288), which leaves them about as common as before; the works, the spaceport and the brown sandstone in the new cities (#287), and whether daytime
  traffic is busy enough (#292; the coordinating session's heat runs put the city's life within noise, about 4% either way).
- *Raids (#293)*: felling the Bastion's fore and aft works first removes every hangar, so its last group never launches
  (leave it, as the reward for a smart plan). A scripted pilot that never dodges takes less than before: 350 against 410 on a
  Meridian and 384 against 515 on a Bastion with a starting ship (three seeds, sector 8).
- *The finishers (#296)*: is the forge too easy (a scripted pilot takes 5 to 22 s and hardly a scratch; the coordinating
  session thinks so); broken rings stay broken on a miss. The ring run's glare is
  answered in #303.
- *The raid's look (#303)*: is a dead Meridian section too dark close by; a dead Bastion section, subtle from far then, burns since #306.
- *Damage and death (#306)*: are the escape pods (short amber streaks) ever taken for enemy fire; is a breach's torn edge,
  a little drawn within 50, good enough.
- *The dreadnought (#298)*: a pilot who stays by it and never dodges loses 510, 1,112 and 1,634 hull a minute by phase (86, 282
  and 809 before): right? Its path is still near a circle.
- *The leviathan (#304)*: a pilot who circles and never dodges loses 168, 502 and 800 hull a minute by phase (22, 55
  and 131 before), one who sits still about 1,050: right? One who dodges loses none.
- *The squadron duel (#299, lengthened in PR #323 after the owner, 2026-12-22: "a squadron duel gets finished way too
  quick")*: scripted wins 76 / 50 / 28% (strong, average, weak; targets 70 / 50 to 55 / 30); a strong pilot's middle
  duel is two and a half to three minutes, 78 s with veterans; a strong pilot still wins rookie duels 95% of the time;
  average and weak reach the time limit more often; anyone shot down in a duel misses one run only; the nine break-off
  lines, shown to the owner on 2026-12-22 and merged unless they cut any.
- *Grudges and the nemesis (#308)*: the owner to read its 74 lines (given in chat, 2026-12-22); an oath makes a duel deadlier: shot
  down in 12, 21 and 37% (good, average, weak) for 8, 16 and 22%; the hull bars hardly show in flight.
- *Rivals living more often (#309)*: strong play meets a rival roster of under five fit in 22% of runs (15%), since a survivor
  recovers for 5 to 7 runs and the dead are replaced at once: shorten to 3 to 5 if their squadrons feel thin (after playing).
- *Help, trust and the warning (#310)*: the owner to read its 164 lines (the PR lists them); a rescue guards for 5 s, not 8, by the
  spec's own dial; is a warning or two a squadron sector useful or chatter. The Compact floor at full trust is 0.9007 of 0.9.
- *Honest targeting (#295)*: is the dashed bracket bold enough over a glowing part.
- Should a Bloom pilot meet rival flights at all; is the ground radar big enough (guards stay under the smallest required
  target); are fewer wings on escorts and intercepts fine (27%, was 43%); is the mauve convoy paint too colourful.
- *One on one, and quarter (#319)*: the owner to read its 51 lines and the 6 new ones.

New from the session of 2026-12-08 to 2026-12-11 (none blocks the queue):

- **Rival duels have a long tail** (#239): 5 of 48 regular and 13 of 48 veteran duels ran past 60 s in the measure.
  For the owner to feel in play; the targets (about 12, 18 and 25 to 30 s) were "lets try that for now".
- **Boss offence, three readings to confirm** (its spec's "For the owner"): the carrier's side flares strike ships
  within 250 of its hull; the ringfort's "faster" mines arrive sooner and then creep toward a ship that lingers;
  working the ovarch's glands also kills it sooner. And the new per-boss fight bands (150 a minute averaged, 60 in
  every phase, the ace at most 15) are the owner's to set.
- **Boss damage past sector 6** (boss offence "Built: PR 5"): the Ironmaw's is on (`prism-ironmaw`); the
  maelstrom is near unwinnable for a pilot who dodges half, growth or not; to decide, whether the other bosses get the
  leviathan's 900-a-minute ceiling.
- **The city train's rust paint is still dark on a wet street** (#237): brighter, or as it is?
- **The escape's cost** (#237) is each vehicle's share of the surface bonus; one number if the owner wants it
  harsher or gentler.

New from the 2026-12-08 builds (none blocks the queue):

- **Boss-less planet surfaces have no way out but their targets** (#228; `docs/backlog.md`). Every required target is
  tested killable (#230), and the convoys' moving ones too (ground sites PR 4: a vehicle not shot escapes and leaves the
  objective), so nothing traps you today. Add a valve (a gate after a long while), or keep it?
- **Convoys as built** (ground sites PR 4, the spec's Built: PR 4). Decided 2026-12-08: rocky's rarer convoys (one
  surface in nine) accepted; an escape costs its share of the surface bonus and the flawless bonus ("Escape cost
  more"; the share is a ruling, the spec lists it); the vehicles painted in dark colours. Still open: a pilot with
  perfect aim lets none escape (it pressures a held-up pilot). Raise the pressure?
- **Two planet-flow rulings to confirm** (#228, the spec's Built section): a card whose twist is fought in space never
  goes straight down; straight down starts you facing along the planet's limb, not at it.
- **Needle-gun elites against still targets** (#229 review; `docs/backlog.md`): an elite's darts land about ×2.5
  (dart) and ×4.2 (strafer) of pulse bolts on a still ship, inside the elite budgets' slack, but a freighter or
  station under fire takes more. Cut them against slow targets?
- **Allies' Needle fire is cut by how far their aim strays** (#229, the builder's ruling, not the spec's):
  `1 + KIT_HOMING_ALLY × stray²`. Confirm.
- **The relay hunt's price** (#230): shield networks add about 10-17 s of trigger time on rocky, ice, desert and city
  surfaces. Keep, or soften (fewer relays, lower odds)?
- **Site layouts by biome** (#230): lava never gets a canyon run (lava fills the lows); an ocean has two layouts, so
  its third site repeats one or stands a camp. A third ocean layout later? City networks in half the cities from
  sector 7 (`NETWORK_ODDS`, `NETWORK_FROM`); a camp round a hive dressed as a nest anywhere. Confirm.
- **The route screen at 1280x720** (#227): the destination's detail card runs off the bottom edge and hides the
  "click a destination" hint. A layout fix, not yet queued.
- **The screenshot tool on Windows** (#227): Chrome paths are unit-tested, never run on a Windows machine.

Older:
- **The six ships against the bands** (`2026-12-07-side-ships-design.md` §10, Parity). The owner accepted parity for
  the side ships against each side's best band-holding ship. Still open: the model sees hull, shield and gun but not
  speed, turn or traits, so it rates the Gunship ×1.81 and by it four of the six existing ships break a band (never
  measured before). Measure them, or teach the model speed and turn? Later, no build waits on it. The Nightjar is measured,
  with its cloak (`nightjar`); the other four stay open.
- **The Compact's abilities are about a third as strong as the Hegemony's** (about 1.3% against 3.5% each), because a
  Compact pilot sits at the gunned floor against the Hegemony.
- **An unaligned pilot meets only the Meridian in a raid** (capital ships PR 3, the coordinating session's ruling):
  its step into a Bastion raid was 13.4% against 8%, while the Compact pilot's gunned floor in the same raid held at
  0.910 against 0.9, and no number of the Bastion's held both. Every real player picks a side, so no band moved. The
  owner may still want the model revisited (how the Hegemony's fire is rated against an unaligned pilot; the spec's
  "Built: PR 3" and the backlog).
- **Front-line sectors sit close to the "too easy" floor** (0.903 against 0.9) after the ranks build shrank them.
- **Your side's capital in squadron sectors** (capital ships PR 4) was built on the builder's rulings: its odds (0.6
  in a defence, 0.3 in an attack), its turrets' reach (250) and the unseen bay guns, the field it adds by design
  (Meridian 2, Bastion 1), a Colonel's regulars launched as elites, and the perf bench's baseline moving up (the
  prism timed while its lance is up). See the spec's "Built: PR 4".
- **Should a boss's own fighters get their own radar marker,** or keep their side's?
- **Key labels assume a US layout.** Follow the keyboard's layout where the browser can (Chromium only)?
- **The pause screen's Loadout now affects only the current run** (landing PR 2's ruling); saved loadouts change only
  in the hangar. Confirm or reverse.
- **Never looked at in a browser by anyone:** the alien world, the route cards with territory, the radar markers and
  legend, the abilities' effects, the ranks' dress paint and ladder, the war readouts, the bigger carrier's frame rate.
- The older owner questions in `docs/backlog.md`.

## Not designed

A first-run introduction (parked by the owner); a difficulty setting (parked); hand-made fusion types
(parked until the sides have been played); a full branching route map (not asked for).

## Debug keys worth knowing

Tab+H warps in your side's capital, the Meridian or the Bastion (fly into a bay to land). Tab+X rebuilds the
sector as a full fleet battle against your first rival (flying for a side). Tab+Z rebuilds the sector as a capital
raid (J cripples it). O rebuilds the sector at battle size. Y cycles the sector's territory. The tuning panel lists the
rest (`src/input/debugkeys.js`). In the dock between runs Shift+C gives credits; in flight Shift is the brake.

There is no "assisted run" (owner, 2026-12-08): pressing a debug key leaves a run earning its best score, mastery,
standing and war shift as any other, so ranks and perks can be tested in full. Real players have no assist and no
debug keys.
