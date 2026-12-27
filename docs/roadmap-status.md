# Roadmap status

Where the build-out stands, so a fresh session can pick it up from the repository alone. Updated 2026-12-25. The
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
| The Bloom's side ship, the Grafter (it steals guns): `2026-12-23-bloom-ship-design.md`, two PRs | PR 1 merged #399; PR 2 (perks, a fourth gun, guns off big ships) merged #428 |

### The ships you fly, redrawn (`2026-12-23-ship-looks-design.md`)

| Piece | State |
|---|---|
| Steps 1 and 2: the ship kit and the weapon models | merged #377 |
| Step 3: the Wayfarer and the Ironclad in the game | merged #393 |
| Step 4: the other six ships, and the Hegemony in orange | merged #402 |
| Steps 5 and 6: damage in steps, and the far version's size measured | merged #427; not timed on a phone |

### The designs of 23 to 25 December

What each spec has on main, and what it still has to build. Spec names are without their date and `-design.md`.
"Not approved" work is listed under Next.

| Spec | On main | Still to build |
|---|---|---|
| `four-bosses` | the Ovarch #485, #489; the Ironmaw #491; the Maelstrom #496, #500; the Prism #497, #498, #502; line shots #481 | |
| `boss-quarry` | bosses fight the whole squadron #452 | |
| `warship-bosses` | guards by stage and the Dreadnought #431, its long guns #447; the Carrier's hull #494 and fight #501 | the roll (PR 7) |
| `arsenal-boss` | hull #417, #435; fight #442, #443, #446; new course #471; as common as the warships #492 | |
| `ghost-boss` | hull #477, dogfight #479, the rest and into runs #487 (it unlocks the Nightjar) | |
| `storm-fort` | all five PRs #457 to #472, in the Ringfort's place | |
| `swarm` | many bodies #498; formation and guns #499; the attacks #503; look, launch ship and end #505; sounds #504; its stages #507; into runs from sector 5, built in PR #510 | |
| `organ` | the design | all five PRs |
| `ground-defences` | the ground guns #455, buildings #458, five new defences #473, #483, #493; the convoys redrawn #463; the Bloom's creatures #470 | |
| `capital-tab` | #391, #410; leaving a losing battle is a loss #413; two paid orders #429, #437; defences and engines #441; rails, flares, drones and tug #480 | your old ship met in battle, the rival's scars, the Hive-ark's page |
| `capital-look` | the design: both ships decided and drawn (#432, #506, #508) | both ships, losing nothing today's do |
| `cruisers` | plans and looks #406; in the fleet battle #421 | `NEXT`, map mark, comms, pay and sounds; the Trawler; a rival's boss-less last wave |
| `planet-fights` | new clouds and signs of war #405; landmarks #415, #426, #434, #439; the city in more detail #440 | the walkers, the diving warship #586, the surface tool, the grazer, warden and airfield, sky fortress, gas giant and forest |
| `ship-looks` | all steps #377, #393, #402, #427 | |
| `enemy-looks` | #419, #422, #433 | pieces shot off the gunboat and frigate |
| `bloom-ship` (the Grafter), `switchblade` | #399, #428; #425 | |
| `dead-ship` | #386, #401, #409, #423 | |
| `space-events` | #389, #397, #416 | |
| `starwake-story` | recordings and log #412; rank 10's words #404 | chapters 1 to 5, the Starwake itself and the radio's words for it |
| `sound` | #368, #382, #400, #424 | |
| `hud-redesign` | #369, #396, #398, #414, #420; a quieter centre #454 | |
| `fleet-war`, `lighter-battles` | #363, #372; #378, #394 | the HUD's share, only if a heat run shows it |
| `jump-trap`, `ark-look`, `brood-shop`, `main-batteries` | #380, #379, #359, #338 | |

Also in, with no spec of its own: worn metal on the big ships #478 (not fighters, today's capitals, the Storm Fort or
ground guns; the new capital ships ask for it with `look.worn`); one gun family on the big ships #461; shared tools for
new ships and a model check #456, #462, #466; the Hive-ark in every Bloom sector without a planet from sector 8 #418;
mines that hunt #365; the smooth jump #364.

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

**Decided by the owner on 2026-12-25**

| What | The owner's word | Where |
|---|---|---|
| Every fight and enemy: any order, weapon or ship can win; bosses fight the whole squadron | "we don't want to force the user into a specific way or path of doing things" | `four-bosses`, `boss-quarry` |
| Turrets are not for every new enemy | "we don't need to abuse and have every new enemy have the turret lol. I do like the design" | |
| The middle of the screen is for deadly warnings only | "It should fall in the comms if it's not super deadly" | #454 |
| The capital's upgrades stay as strong as built | "Leave the upgrades as strong as they are." | #480 |
| The Swarm has stages, and rams you | "upon each command drone that breaks, the drones under its command will attempt to come suicide onto the ship?" | built (#507) |
| The Organ, and it is a harder boss | "don't worry too much about lost health, this is supposed to be a harder boss" | `organ-design` |
| The Hegemony's new capital: no twin blades; the stepped bow | "Yeah let's do A" | `capital-look-design` |
| The Compact's new capital: three armour mantles lapping down the hull, in place of the blades and the pointed nose | "Yeah let's do B" | `capital-look-design` |
| The Talon is solid from behind | "I don't like how hollow it looks from the back" | `capital-look-design` |
| The Talon's nose: the raked prow | "I like B for the nose" | `capital-look-design` |
| The war map is a place: the Compact always left and blue, the Hegemony always right and orange | "It should still be the color of the side" | `war-map-design` |
| A home planet, Cairn, on no side, that you build up and defend: nine buildings, a town that grows by itself and mends itself, 2 to 16 defending ships | "I want a home planet, now this planet is not on a side"; "I like look 2"; "Cairn is good" | `home-planet-design`; approved to build ("Cairn looks good", 25 December), PR 1 of 11, the place, being built |
| Starwake is a computer game: no phone or touch design, work or checks | "Uhh don't worry about the game on a phone" | `build-rules.md` |
| The take-off lets you fly the city for as long as you like; climbing into the clouds leaves | "Or just let us fly the city?", then "Perfect" | `2026-12-25-home-planet-design.md` §7 |

**Decided by the owner on 2026-12-26**

| What | The owner's word | Where |
|---|---|---|
| The attackers' vehicles: D, breakers, for the Hegemony, E, lances, for the Compact, and stalkers for both as a fourth, which pass the wall by a leap on jets; base flak guns fire at the ground too | "jet leap"; "Let's do H for the stalker" | `home-planet-design` |
| New dropships: jaws for the Hegemony, two hulls with ringed fans for the Compact | "Jaws for hegemony"; "A for the compact ship." | `home-planet-design` |
| Every ship bought for the base is seen standing there, and flies from its strip | "Can we have it so it shows the ships that are bought and staying there?" | `home-planet-design` |
| Cairn's flat top about a quarter wider | "A little small on the ground battle area" | `home-planet-design` |
| Cairn comes to life: a trade port of five levels paying 10, 25, 50, 75 and 100 credits a sector cleared; a cliff lift, shuttles, birds, crews at the strip; a city that reacts to attacks. Carts and people only if a test of them looks good from a ship | "the city feels very.. dead?"; "5 levels, where it gets better visually and sees more traffic" | to be specced from drawings |
| Outposts on four hills round Cairn, bought, in four levels, with air guns and at the higher levels their own ships; they can be damaged. No ground guns | "Yeah the outposts are great" | the same |
| The ground war: a front line and a siege on planets, fought in both roles, with the walkers leading armies or asleep in a yard; one platform a navy that carries every weapon; the shield as a wall of light; the crawler on the ground; enemies in waves with dropships behind the line; a lost defence costs pay | "Yeah we can have both siege + frontline right?"; "I like shield vehicle A"; "Yes crawler on the ground"; "Yes agreed for the losing a defense" | `ground-war-design` |
| At Cairn: attacks in three sizes, raid, assault and siege, more often and bigger by the sector and the war's line; a walker let down in a siege; the Garage, its prices and its repairs; no limit on what you own | "Yeah that would work"; "More often for attacks please"; "Yes drop looks good"; "Price is fair"; "Agreed on the inventory" | the same, section 13 |
| The Compact's ground vehicles on four lift fans (hull A) and its crawler, the Citadel (C) | "Let's do A"; "Do C" | the same, section 7 |
| Damaged parts of a capital slowly heal in a fleet battle, a destroyed one never; the repairs you buy for your own stay | "If it's fully broken then no repairs during a fight"; "Yeah keep that." | `fleet-war-design` |
| What follows Cairn, in this order | "do starwake the ship first then the story. Add the planet mini bosses and more on planets. New planets. Finishing touches on cruisers and breaking pieces off." | "After Cairn", below |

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

**Building**

- Cairn, the home planet (`2026-12-25-home-planet-design.md`): "Cairn looks good" (owner, 25 December). Eleven PRs in four
  stages; PR 1, the place, first.

1. The Swarm's stages: three, and a fallen command drone's wing comes to ram in lit bursts.
2. Then the Swarm into the runs (its pool, pay and bands).

**Next, on the owner's yes of 25 December** ("Sure yeah. Do those"), in this order

1. The Organ (`2026-12-25-organ-design.md`), after the Swarm.
2. The two new capital ships (`2026-12-24-capital-look-design.md`), after the Organ. Both are decided: the
   Hegemony's with the stepped bow, the Compact's Talon with armour mantles and a raked prow. Everything today's capitals do carries over, the enemy capital's death too.

**After Cairn, on the owner's yes of 26 December**, in this order (one that touches none of Cairn's files may start sooner)

1. The Starwake, the ship (`2026-12-23-starwake-story-design.md`).
2. The story's chapters (the same).
3. The planets' mini-bosses, the three walkers (`2026-12-24-planet-fights-design.md`, steps 1 to 4).
4. More on planets: the grazer, the warden, the airfield, the diving warship, the sky fortress (steps 5 to 7, 11 and 12).
5. New planets: the gas giant and the forest (steps 13 to 15).
6. The rest of the cruisers (`2026-12-24-cruisers-design.md`); the Bloom's cruiser is drawn for the owner first.
7. Pieces shot off gunboats and frigates (`2026-12-23-enemy-looks-design.md`, step 3), and the drawing flaws the model check lists.

**The ground war** (`2026-12-26-ground-war-design.md`): designed and drawn, nothing built, no start named yet. 22 PRs, in the order of its section 14; PR 16, attacks on Cairn in waves and three sizes, stands on none of the others and may come first.
Open with the owner: how the walker yard and the siege keep a pilot from just gunning the objective, how often attacks come, whether a full base should hold sieges alone too, and what is built first (its section 16). The store for what you own beyond your places is a design still to be written.

**Not approved to build.** Each needs a new yes.

- Each side's own capital upgrades. Designed: Compact Shelter and Pull-back, Hegemony Bolt-on armour and Foundry,
  Bloom Veil and Old codes.
- The old capital met in battle, and the Hive-ark's page (capital tab).

**Waiting for the owner**

- *Your own capital's shells* hurt you in their lanes (as now).

**To watch**

- Fleet battles at sector 8, with both new capital ships (240 battles a figure, Compact / Hegemony): with no orders the average
  scripted pilot wins 48 / 57% (50 to 55% asked), the weak one 26 / 30% (about 30%), the strong one 95 / 100% (about 70%: over, as
  it always was, and open with the owner), and nobody at the stick of the same battle 2 / 0%. With two orders 69 to 77% and 35 to 40%
  (measured with the old ships). If battles feel easy in play, tune the battle, not the repairs.
- A capital fully improved wins about 9 more battles in 100 (Compact) and 14 more (Hegemony). The owner accepted this:
  "Leave the upgrades as strong as they are."
- The war's pace for weak play is thin, and so are the squadron bands: a change to a squadron sector measures them again.
- Past sector 6 ordinary enemies hit no harder (`difficulty().damage` holds at 1.3); only bosses keep growing.

**Not checked by anyone**: most of what merged from 23 to 25 December has not been flown by hand (each PR's list is in
`docs/verify/`); Safari and Firefox; a real 2K or 120 Hz screen.

Not specced: tougher rookies in a duel (a good pilot wins 96% against them).

## Open with the owner

The coordinating session's pick first where there is one.

- *The Ghost (#487)*: fly it. Is being chased fun, and is it too hard or too easy to find in the dark.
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

Tab+M, Tab+T, Tab+S and Tab+= bring in the Arsenal, the Storm Fort, the Ghost and the Swarm. Tab+H warps in your
side's capital, the Meridian or the Bastion (fly into a bay to land). Tab+X rebuilds the
sector as a full fleet battle against your first rival (flying for a side). Tab+Z rebuilds the sector as a capital
raid (J cripples it). O rebuilds the sector at battle size. Y cycles the sector's territory. The tuning panel lists the
rest (`src/input/debugkeys.js`). In the dock between runs Shift+C gives credits; in flight Shift is the brake.

There is no "assisted run" (owner, 2026-12-08): pressing a debug key leaves a run earning its best score, mastery,
standing and war shift as any other, so ranks and perks can be tested in full. Real players have no assist and no
debug keys.
