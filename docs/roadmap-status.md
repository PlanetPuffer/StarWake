# Roadmap status

Where the build-out stands, so a fresh session can pick it up from the repository alone. Updated 2026-12-07. The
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

Legend: **merged** (with PR number), **building**, **next** (designed, ready when its dependency lands), **later**.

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
| The Bloom's gear (its acid sprayer and spore pod) | built in PR #214 |
| The Brood (PR 1) | built, open for review (branch `brood-1`) |
| The spore call; seeds, mimic, jelly and brood upgrades | merged #344 |
| Brood stages that count (waves sized by the brood's worth) | merged #348 |
| The Bloom pilot's planet descent (home ground, a human landing force) | built in PR #354 |
| Hand-made fusion types | later; not designed |

### Capital ships (`2026-11-26-capital-ships-design.md`)

| Piece | State |
|---|---|
| PR 1 the Meridian carrier; resized to 900 long with detail and gun mounts | merged #148, #160 |
| PR 2 turrets, bays and fighters, engines, ring emitters, crippling, the raid sector | merged #175 |
| PR 3 the Bastion (Hegemony), its armoured bay doors | merged #181 (an unaligned pilot meets only the Meridian, see "Open with the owner") |
| PR 4 your side's capital in squadron sectors | merged #188 (a Colonel's regulars and a General's extra squad switched on there) |
| Their hulls no longer flicker as you fly past | merged #201 |
| PR 5 the Hive-ark (Bloom): its PR 1, the ship and the raid | built on `hive-ark`; PR 2 (a Bloom pilot's own capital) built in PR #347 |
| The Hive-ark's new look, the three prows (`2026-12-23-ark-look-design.md`) | built, open for review (branch `ark-look-build`) |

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
| Ground sites PR 4: moving targets (convoys, trains, the migrating brood) | built in PR #237 (open for review) |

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
| PR 2 life: traffic, street lights, searchlights, blinking lights, steam | built in PR #292, awaiting the owner |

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
| PR 2 the Shepherd's perks (Finish the job or Picket; Guard or Hunt; Wingman's mind or Pack tactics) | built in PR #351 |
| PR 3 the Ironclad (Hegemony turret ship, its automatic broadside, its six perks) | merged #337, with energy batteries (the owner's word, 2026-12-23) |
| The Bloom's side ship, the Grafter (it steals guns): `2026-12-23-bloom-ship-design.md`, two PRs | approved by the owner 2026-12-23; its first PR waits for the ship kit (#367) |

### The ships you fly, redrawn (`2026-12-23-ship-looks-design.md`)

| Piece | State |
|---|---|
| Steps 1 and 2: the ship kit and the weapon models | merged #377 |
| Step 3: the Wayfarer and the Ironclad in the game | merged #393 |
| Step 4: the other six ships | merged #402 |
| Steps 5 and 6: damage in steps, and the far version's size measured | `ship-damage`, open; not timed on a phone |

## Next

The owner's approved queue, in order (2026-12-07; updated at the handovers of 2026-12-08 and 2026-12-11). Builds
start from the top as slots free up (never two on the same files); record a new decision here in the same PR that
changes the queue.

### Handover, 2026-12-23 (night)

The owner's standing instructions are those of the handover below: merge each PR once the coordinating session has checked
it; a difficulty limit that cannot hold, a look or a design choice goes to the owner first. Also from this day: "it cant be
too colorful"; few lit windows and a calm red on capitals; few words on screen, messages in the comms; no new buttons; plain
radio lines more than jokes; "Keep them deadly".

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
| Planets: mini-bosses you may skip, for extra pay; ships found only there; more detail; new worlds. No fleeing transport, as the convoys do that | "Mini bosses are not necessary and ok to hit for extra pay. And drop the transport, we already have it right?" | `planet-fights-design`, being drawn |
| The Hive-ark | C, the three prows; "no flickers" as it dies | #371 |
| The Grafter | As designed; the Starwake has four secondary slots | #360 |
| The story and the Starwake | "I do like it"; its shape, the heavy: "It looks so good" | #358 |
| The capital ship tab | Layout A, 60,000 credits, the second improvements after a war won, a broken part after a run that ends beside your ship, the old ship at ordinary strength | its spec |
| Sound and music | "yes I like the music"; PR 1: "New sound good to go in". The owner listens before each PR merges. PR 2 (weapons and hits, `sound-weapons`) is built, to merge once heard | `2026-12-23-sound-design.md` |
| Repairs in a fleet battle, though the average scripted pilot wins 71% with three where 42 to 62% was asked | "Fleet battle repairs keep as they are" | #372 |
| Design pictures | Kept in one folder outside the repository and brought up to date whenever a design changes | |
| A fleet battle ending 0.16 to 0.165 past even, once in a set, where 0.15 is the limit | "Sure that's fine" | #363 |

**Decided by the owner on 2026-12-24, later that day**

| What | The owner's word | Where |
|---|---|---|
| Every design drawn that day | "I've agreed with all the rest of your designs" | the five specs of 2026-12-24 |
| The Ghost's attacks | "4 torpedoes. 12 shells good. No sweeping beams we've seen too many of that. And deck turrets yes." | `ghost-boss-design` |
| Fights against the Bloom's capital | "Can we have fights against the bloom capital in the bloom sector?": a Bloom solo sector from 8 on always holds it | `bloom-capital`, being built |
| All the sounds of sound PRs 3, 4 and 5 | "Yes sounds are good for the rest" | #384, #395, #400 |
| How often: the dead ship in about half of runs, the solar flare in about a quarter | yes, in the same answer | the dead ship's step 4; the comet's PR |
| Leaving a fleet battle you are losing counts as a loss | yes, in the same answer | `battle-leaving`, being built |
| The Hegemony's paint on the eight ships | "I want it to look more orange than brown for the colors" | #402 |

**Bosses and capital ships** (the owner, 2026-12-24)

- **Bosses are warships and war machines.** "I like the carrier and dreadnoughts, only that they were too weak and simple. But they work
  as bosses as it fits the theme. Our later bosses kind of got a bit weird." The Carrier and the Dreadnought come first, bigger and in
  layers, about 90 s a fight. New ones liked: the **Arsenal** (missiles behind launch doors), the **Ghost** (stealth) and the **Swarm**
  (drones that shoot, bomb, charge, cage and defend their command drones). The odder bosses then come up less often (the session's pick).
- **A cruiser for each side**: "I like the cruisers."
- **Planets' mini-bosses must be hard** ("It looks too easy, such as the walker"), all three walker shapes are used, and an airfield has a
  reserve of 10 to 20 ships.
- Not liked, never offer again: the Twins, the Wrecker, the Runner, the Shattered Moon, the Sunsail, the Pulsar. Not picked: the Foundry,
  the Claw, the Siege Gun, the Ram.

**Passed on**: the Quiet (never offer it again), a slow-motion last kill, trophies, controller support, weapon combinations.
The Lodestone, the Scythe and the Longbow (new ships) were offered and not taken up.

**Being built or finished**

| Branch | What | State |
|---|---|---|
| `boss-stages` (#408) | Warship bosses PR 1: guards by stage | done, **held open**: it leaves the Dreadnought quiet after its first stage until its new attacks are in (PR 5) |
| `ship-hulls-two` (#402) | Ship looks step 4: the other six ships | done but for the paint |
| `sound-five` (#400) | Sound PRs 3, 4 and 5 as one | approved; main being merged in |
| `hud-top` | The flight HUD's step 3, the top and the left | in its last tests |
| `dead-ship-three` | The dead ship's look and light | building |
| `arsenal-hull` | Bosses on the ship kit, and the Arsenal's hull | building |
| `comet` | Space events PR 3, and how often both come | building |
| `story-one` | The story's recordings and log | building |
| `cruisers-two` | The cruisers in the fleet battle, and its balance | building |
| `landmarks` | Landmarks on the first two or three planets | building |
| `enemy-looks-one` | The kit's glow, and the common fighters redrawn | building |
| `bloom-capital`, `battle-leaving` | The two small builds of the answers above | building |

**To build next**, never two on the same files: the Dreadnought's hull and fight (warship bosses PRs 4 and 5, on `boss-stages`), then the
Carrier's (2 and 3); the dead ship's step 4; the Grafter's and the Switchblade's second PRs, after #402; the
capital tab's PRs 3 and 4; cruisers PRs 3 and 4; the Arsenal's PRs 3 to 6, then the Ghost and the Swarm; the walkers and the rest of the
planets' plan; sound PR 6; the story's PRs 3 to 9; the enemies' steps 3 to 7; the square glow round big blasts and a blink that ends
inside a hull (`docs/backlog.md`); `npm run shot -- targeting` fails on main.

**Waiting for the owner**

- *Your own capital's shells* hurt you in their lanes (as now).

**Merged on 2026-12-24**: #385, #386, #389, #396 and #398 (the flight HUD's steps 1 and 2), #391 and #410 (the capital tab: damage that stays, then
improvements), #393 (the new Wayfarer and Ironclad), #394 (ships out of view are not drawn), #397 (the solar flare), #399 (the Grafter), #401 (enemies fly
through the dead ship), #403 (how often each boss comes), #404 (rivals speak of a Grand Marshal's rank), #405 (new clouds and signs of war), #406 (the cruisers'
hulls), #407 (a checklist file for each PR), and the designs #383, #387, #388, #390, #392.

**Merged since the lists below**: #359 (the brood shop), #363 (fleet war build 6: lanes that light before a broadside, wrecks that
burn and stay), #364 (the smooth jump), #365 (mines that hunt), #368 (sound PR 1, the mix), #372 (fleet war build 5, repairs in a battle: the fleet war is complete), #378 (lighter battles PR 1: a battle's step a quarter to a third cheaper), #377 (the ship kit and the weapon models), #379 (the Hive-ark's new look), and #380 (the hyperspace trap), #382 (sound PR 2, which the owner listened to), and the designs #358, #360, #366, #367, #369, #370, #371, #373, #375 and #376.

**To watch**: on main after #363 and #365 the average scripted pilot wins 64% of fleet battles with nothing bought (42 to 62% was asked) and
76% with three repairs. The owner has been told. If battles feel easy in play, tune the battle, not the repairs.

**Not checked by anyone**: nothing merged on 2026-12-23 has been flown by hand or heard; Safari and Firefox; a real 2K or 120 Hz screen.

### Handover, 2026-12-21 (night), brought up to date 2026-12-22 (evening)

**Standing instructions from the owner, for this stretch**: merge each PR once the coordinating session has verified it
(a difficulty band that cannot hold, or a design choice, still goes to the owner), and keep building until weekly usage
runs out (the owner, 2026-12-22: "Keep building till exhausted then"; near 95%, tell them to use their one free reset before Thursday 24th 19:00, then keep building; 76% at 21:30 that evening; it resets on the evening of the 24th). The 5-hour limit is the brake: start nothing new past about 80% of it. Five or six builds at
once at most. Agents must not wait for a "quiet moment" to run the full suite: with several builds it never comes.

**Merged tonight**: #243 to #248, #257 (a landing lasts a minute), #258 (capital and boss parts), #260 (High quality:
6 to 10 ms a frame), #262 (the desert's storms), #267 (the Reaver bigger), #255 (the bounty ace), #270 (the tools), #265
(the Shift brake, debug keys on Tab), #271 (ground targets lit), #268 (the run-over screen), #273 (a save too big for the
server is refused cleanly), #274 (engine flames), #276 (messages in flight), #277 (the 60 frames a second limit), #278 (the
squad's voices, radio PR 1), #281 (the pilots' memory, radio PR 2), #282 (capital windows and bays, living capitals PR 1), #283 (fewer of them, a calmer red),
#279 (the wing, squadron duel PR 1: no band loosened, and accepted as built by the owner on 2026-12-22, the settings beyond
§8, the longer sectors and 56 to 62% of the kills beside a strong four, to be judged by playing), #275 (bosses harden and seal, the carrier's course; it carried #269, closed), #284
(the rivals on the air, radio PR 3), #285 and #288 (the squad's extra lines, radio PR 7: 273 the owner read and approved, then
the plainer batch they asked for, "less jokey … so the texts never feel repetitive"), #287 and #292 (the city look: districts, then traffic
and lamps), #290, #293 and #296 (the capital raid's PRs 1 to 3: sections and
steps, marks and the scramble, the two finishers), #291 (perf tests
warmed before they time), #286 (rival flights PR 2), #295 (honest targeting), #297 (fleet war build 1, read the
fight), #298 (the dreadnought's course), #299 (the squadron duel), #300 (perf tests steady under load), #302
(fleet war build 2, the fleet), #303 (the raid's look), #304 (the leviathan's lunge and clinging acid), #306
(living capitals PR 3, damage and death), #308 (the radio's PR 4, grudges and the nemesis), #309 (rival flights PR 3, rivals
live more often), #310 (the radio's PR 5, help, trust and the warning), #311 (fleet war build 3, the commander), #314 (the ovarch's body, the owner's pick of the middle size), #315 (the bay's
buttons, piled up since #276), #316 (the radio's PR 6, one on one and quarter), and the specs #245, #249
to #254, #256, #259, #261, #263.

**Merged on 2026-12-23**: #323 (duels last), #328, #330 (the Shepherd), #332 (the Hive-ark and its raid), #333 (the Arc caster),
#334 (the prism and the Ironmaw move), #336 (the Brood PR 1), #338 (the capitals' main batteries turn, fire and recoil), #340 (living capitals PR 2, guns that turn: all
its PRs are built), #341 (the Ricochet gun), #342 (the Beam carbine; the step with mates is now 1.079 of its 1.08: a change to the
Compact's guns measures it first), #344 (the Brood PRs 2 and 3: the Brood is complete), #320 (the suite on GitHub's machines),
#337 (the Ironclad), #335 (the scatter gun), #329 (the penetration missile), #324 (fleet war build 4, the enemy squadron) and
#345 (hangar command PR 2, sending ships), #347 (Hive-ark PR 2, the Bloom pilot's own capital, landing in its maw), #348 (fed
creatures hit harder), #349 (the finishers in the fleet battle), #351 (the Shepherd's perks), #346 (Bloom incursions), #354 (a
Bloom pilot defends their own ground), #359 (Regrow in the Hive-ark's maw), #363 (fleet war build 6, broadside lanes and wrecks) and #355 (hangar command PR 3, named pilots for hire and the rescue shuttle; it also
cures an elite bought mid-wave, 1.52 of attrition's 1.5 since #345).

**Decided on 2026-12-23** (the owner: "Yes merge all. Do public so you have automatic testing (we can also make it private
down the line)"): the repository is public, so GitHub runs the suite on every PR for nothing, and nothing private goes in a
commit, a PR or a doc; the Ironclad keeps energy batteries; the scatter gun, the penetration missile and the enemy squadron
stand as built, over the limits their PRs name (the figures are in "Open with the owner" below).

**Mines hunt** (the owner, 2026-12-23: "the mine laying … is rather weak. Also I rarely hit a mine", then "yes agreed on the
mines. Much better. Ensure the bosses or anything that uses the mines get the same upgrade"): built in PR #365. One
rule for every mine (`src/sim/minehunt.js`): asleep until a foe comes near, then after it for a few seconds. Yours hit
three times as often for less damage each; a minelayer's landed under 1% of their damage and land 15%, about what the
difficulty model had always assumed; a courier drops one every 8 s, not 2.5. No limit moved.

**Decided on 2026-12-22**: big rival flights stay as dangerous to a pilot flying alone ("Keep them deadly"); the ceiling *K* on
what a flight adds to a sector is 7 from sector 4 (the coordinating session's pick, the owner told and free to change it); capital
ships keep few lit windows and a calm red; two of every three radio lines heard are plain, a joke now and then.

**The order after these** (all specs approved; see each bullet below and its spec's PR plan):

0. **Tools that save the coordinating session's tokens and the Mac's time** (the owner asked for it on 2026-12-21),
   built on `saver-tools`. Git's union merge was tried and left out: a bullet deleted or ticked by one build comes back
   or doubles when another appends.
   - What it added: `npm run test:queue`, `scripts/merge-pr.sh`, `scripts/check-pr.mjs`, `npm run shot -- <scenario>
     --sheet` and reports of at most 25 lines (CLAUDE.md, Commands).
1. *(Built: why a capital's part takes no damage, by the raid's PRs 1 and 2.)*
2. *(Built: messages in flight, #276, and the radio's PR 1, #278.)*
3. *(Built: boss presence PR 3, the dreadnought's course (`dreadnought-course`); PR 2, the carrier, too.)*
4. *(Built: the capital raid, PRs 1 to 5; PR 4, the finishers in the fleet battle and a dying ship's shields failing, in
   PR #349.)*
5. *(Rival flights are built, PRs 1 to 3; the squadron duel, #299.)*
6. Living capitals: PRs 1, 3 and 4 are built (#282, #283, #306, #322; the Bastion's doors, design §5.4, built in PR #326). PR 2, guns that turn,
   is built in PR #340. *(Engine flames are built, #274.)*
7. Fleet war builds 1 to 6 (all built, #297, #302, #311, #324, #372 and #363; the player's guns at half; the owner, 2026-12-21: "I do want the tougher enemy you describe,
   let me know the results"; build 4 is built, #324, its win rates below); **then the owner plays**.
8. Hangar command *(complete: PRs 1 to 3, #318, #345 and PR #355)*; the radio's PR 6 (built, #316: the radio is complete); the rest of the boss
   presence order.
9. Then the older queue: the penetration missile, scatter gun and Nightjar; the main batteries firing the broadsides
   (living capitals PR 2 waits on it); honest targeting (built in PR #295, before fleet war build 1); new primaries; Bloom work;
   side ships (the Shepherd is built, #330).

Not specced: tougher rookies in a duel (a good pilot wins 96% against them, the limit's 80 holding only over the four rosters
together: 75 to 76%). The maelstrom stays near unwinnable for a pilot who dodges half its fire (the owner, 2026-12-23: "ok to be hard").

Most of these edit `world.js`: at most two of them at a time, the rest render or UI builds.

**Watch**: the step-time tests failed by chance on a loaded machine (`tests/capitalperf.test.js` about two runs in five):
load slows some of a round's chunks, which moves one fight's median more than another's. Each chunk now takes its least
over the warm-up and a round, and more rounds while a limit is exceeded (`tests/benchkit.js` `benchHeld`), so a failure
is much less likely to be load. The war's pace for weak play is thin (17 of 30 against over 15). The squadron bands hold
with the wing (#279) but are thin (the geared pilot 0.9015 against 0.9, kill time 1.9955 against 2.0): the next
change to a squadron sector measures them again.

**Rival flights (#286), 2026-12-22.** The owner: "Keep them deadly": big flights keep their strength and size when you
have no wingmen. The ceiling *K* is 7 from sector 4 (the coordinating session's choice following from that; the owner
may still change it). The 0.8 step-cost limit stays, and holds with the `step-cost` build (#291) in.

**Open with the owner** (the coordinating session's pick first):

- *Incursions (#346, merged)*: accepted with the coordinating session: the step out of one is not
  held, navy pilots are offered fewer objectives (25.9% of warps to 21.9%), no Hive-ark for unaligned pilots, whose
  Bloom borders are not opt-in. One takes 1.3 to 2.2 times an ordinary sector's time for a scripted good pilot and is
  won about as often (see the spec's "Built: PR 1"). To judge in play: whether that length feels like a fight.

- *The Nightjar (#350)*: **decided. The owner, 2026-12-23: as built, under the gunned floor for both navies**, its guns and its dark
  unchanged. Maxed, in sector 12, it takes less than that floor lets it: 0.847 of the floor for the Compact, 0.902 for the
  Hegemony (the cloak module it replaces: 0.797 and 0.849, which the model had never counted). The dark alone could not
  mend it: the Compact's is at 0.984 with no dark at all. Fire rate 1.15 to 0.97 would have held every band for both.
- *The brood shop (`2026-12-23-brood-shop-design.md`)*: decided, "Sure sell only regrow", and built in PR #359: the maw sells
  Regrow, 300 base; the skimmers and the elder are dropped. Found while measuring it: with the Hegemony attacking your home, one
  creature of a small brood lost early and not bought back already takes attrition to 110% of its ceiling in the model (a refill
  lowers it). Accept it, as a fall is meant to hurt (the pick), or size those waves for a brood that loses one.
- *Hired pilots and the shuttle (#355, merged)*: 350, 500 and 800 by tier, the shuttle 300. One pilot does not show in a fleet
  battle's margin, and the shuttle came home in 89 of 89 probe flights: is it too safe, and are the prices right.
- *A Bloom pilot's own ground (#354, merged)*: undefended, the first nest burns at about 70 s and the last at about 153: does
  that clock feel fair.
- *The Ironclad (#337, merged as picked: judge it by playing)*: built to the letter (kinetic slugs, explosive shells) it broke five bands (raids,
  intercepts, defences), and no number of the ship mended it. With energy batteries every band holds. Merge with energy (the
  pick), or keep the shells and accept the five.
- *The scatter gun (#335, merged as picked: judge it by playing)*: its eight pellets flew in a ring with none in the middle, so a dead-on aim at a dart
  200 off missed with all. Two now fly down the middle (the design said the cone would not change). A good pilot's kill
  takes 12 s, from 54 (the pulse blasters: 6). By the share it really lands it is 20 to 62% over the ceilings, from three to
  nearly six times over today. Merge with the new spread (the pick), or tune on.
- *The Brood (#336, merged)*: creatures almost never fall (enemies count their distance six times over; less broke the
  Bloom's gun-track floor), so a regrowth is rarely seen; a third creature makes a sector a little slower than two; the
  Bloom's Regrow heals 17 to 20% of the hull, from 20 to 25; the brood sits out capital raids.
- *The enemy squadron (#324, merged as picked: judge it by playing)*: 96 battles a pilot: strong 100% won, average 54, weak 28 (asked: about 70, 50 to 55,
  30). Over 30 mixes of its dials, none held all three. Merge as it is and play it (the pick: the strong script fires almost
  all the time, always picks the best target and is never shot down), or tune on. Nearly every rival goes for your
  capital (the spec said half): do you miss being hunted.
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
- *The penetration missile (#329, merged as picked: judge it by playing)*: fitted in place of the seeker, an unaligned, Compact or Bloom pilot is up to
  7% over the attrition and kill-time ceilings (Hegemony space, sector 12); Hegemony pilots, every floor and the stock
  pilot hold. The ceilings were set on the seeker, which stands at 99.8% of one, and no missile had been measured beside
  them: with no breach at all this one would stand up to 19% over, so the breach helps. Accept it over them (the pick),
  or rule how the bands judge a pilot who swaps the seeker.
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
- *The fleet war (#302)*: three scripted pilots, untuned, still win 24 of 24 each (build 4's to end); unaided, one battle
  of 96 ends past 0.15 (0.18; build 4 rebalances); the two sphere counts were set again for 36 ships, as §11 asks (1,700 and
  2,000); the step is 1.6 to 1.8 of the 2.0 allowed, so builds 3 to 6 have little room; do six job marks help or clutter.
- *The squadron (fleet war build 4, `war-rivals`)*: the strong scripted pilot still wins every battle (60 to 80% was
  asked; average and weak are in band): which way, of the options in the fleet war spec's "Built"? Every one of their
  pilots is a striker (the spec said half): is being hunted missed?
- *The commander (#311)*, merged by the owner's word on 2026-12-22 with the miss below left to build 4: the three pilots still win 24 of 24 each (build 4's); unaided, three battles of 192 end past
  0.15 (0.18 at most); the step is about 1.5 of the 2.0 allowed. Is the news of what is coming enough, or too much?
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
- *One on one, and quarter (#316)*: both almost never happen (quarter in about 1 run in 100, a call in 1 in 70 or fewer), as the
  spec's triggers are narrow. **Answered** (2026-12-22, "Sure happen more often"): built in PR #319, one such moment
  in about four runs to sectors 4 to 10 (one in 30 to sector 4). The owner to read its 51 lines and the 6 new ones.
- *Help, trust and the warning (#310)*: the owner to read its 164 lines (the PR lists them); a rescue guards for 5 s, not 8, by the
  spec's own dial; is a warning or two a squadron sector useful or chatter. The Compact floor at full trust is 0.9007 of 0.9.
- *Honest targeting (#295)*: is the dashed bracket bold enough over a glowing part.
- Should a Bloom pilot meet rival flights at all; is the ground radar big enough (guards stay under the smallest required
  target); are fewer wings on escorts and intercepts fine (27%, was 43%); is the mauve convoy paint too colourful.

### Handover, 2026-12-11

*(Superseded by the handover above.)* Main was at #241.

- **Waiting on the owner:** nothing. The weapons and Nightjar spec was approved on 2026-12-11 and merged with this
  handover (#241).
- **Usage:** the owner hit their usage limit on 2026-12-08 running three builds. Run **one build at a time, two at
  most**, small ones on Sonnet, and say before starting a full one.
- **Suggested order for the next builds** (the coordinating session's, not yet confirmed by the owner; all are
  approved work):
  1. The warp gate opening inside a downed capital (built, #244).
  2. The ground radar and the other ground guards scaled up (below; small, on Opus as it touches the sim).
  3. Capital ships' parts recoloured, then capital and boss parts scaled (below; full).
  4. The main batteries firing the broadsides (below; full).
  5. *(Honest targeting on big enemies is built.)*
  6. Boss offence PRs 2 to 5 (its spec; full), in the order the boss presence spec (below) sets. PR 1, the carrier, is
     built (`carrier-course`); PRs 2 (the leviathan), 3 and 4 (the ovarch) are built, and PR 5,
     the ringfort and boss damage past sector 6, is built (#328).
  7. *(Rival flights PR 3 is built, the rival-survival PR.)* The weapons and Nightjar PRs (spec approved); then the rest below.
  The other backlog bugs of 2026-12-10 are fixed: the Reaver's size (the reaver-size PR), and the Bloom pilot's empty
  Encounters pilots, the capital previews and the carrier and dreadnought called capital ships (encounters-fixes).
- **Watch:**
  - *The war's pace.* With flights of 2 to 5, weak play loses 17 first wars of 30 where the test needs more than 15
    (31 of 60; 32 before them). Rival flights PR 3 re-measured it: 17 of 30 still (its spec's Built section).
  - *Past sector 6 ordinary enemies hit no harder* (`difficulty().damage` holds at 1.3 while hull grows to 2.5 at
    sector 21). Boss offence fixes it for bosses only; the owner has been told and has not asked for more.
- **Not seen in a browser by any session** (the owner plays on port 5173): rival flights and the dodging, the bay
  clock, the courier and convoy marks, the moving ground targets and their colours. `docs/verify-checklist.md` has
  the lines.
- **What worked this session:** a Sonnet "builder check" of each spec against the code before the owner approved it
  found real errors every time (three specs); keep doing it. Build agents sometimes hand back while their full suite
  is still running: tell them not to, and check the PR exists before relaying a report.

Merged on 2026-12-08, from the owner's play: the mid-run dock crash (#232: the bay's Loadout and the pause screen's
Loadout and Encounters threw since #197), no assisted runs (#233: the owner tests ranks and perks with the debug keys,
so a run that used them earns as any other), and the bay clock (#234: a landing lasts 30 seconds, a minute since 2026-12-21, then the bay launches
you; this reverses the landing spec's "nothing limits how long you stay").

Added by the owner on 2026-12-08, placed first by the coordinating session because they are the owner's current
focus (the owner may reorder them):

- **Rival flights** (`2026-12-08-rival-flights-design.md`; the owner approved the spec on 2026-12-08): the enemy's
  named pilots fly player ships with a player's kit and arrive as a flight of 1 to 5, at random in ordinary sectors
  (1 in 15 at sector 1, rising to 30%), the wave not shrunk, with a band of its own. Three full PRs, one at a time.
  **PR 1 built in PR #239** (a flight of one, the `rival` role, dodging by traits and habit, toughness ×1.3/1.35/1.6 by tier,
  the floor on time to kill; the owner's rulings of 2026-12-08: time to kill is the measure, dodging, toughness by
  tier, and a rival shot down counts for more in the war, `MOVES.rivalDowned`; see the spec's Built section). Next:
  **PR 2 built** (flights of 2 to 5 flying as a squad, in PR #286; the ceiling *K*
  7 from sector 4), then PR 3. **Dodging for your squadron's mates** is built with the
  squadron duel's PR 1 (#279), in squadron sectors only; the bounty ace has it (below). The owner wants it for every named pilot.
- **The bounty ace buffed** (the owner, 2026-12-08, on the coordinating session's proposal): it stays a rogue in a
  raider hull, so a player ship stays the mark of a roster pilot, and gets a skill of its own above any elite's, a kit
  that rises with the sector (it was fixed at level 3) and a bounty to match. **Spec approved**
  by the owner on 2026-12-21 with its recommendations (`2026-12-21-bounty-ace-design.md`): 22 s to kill at sector 4
  rising to 34 at 12, the gunboat hull kept, the wave leaving it to you, `50 + 150 × the sector`. **Built in PR #255.**
  Its dodge comes in from sector 4 to full at sector 8, so the early sectors stay gentle for a light ship; watch how a
  light ship fares from sector 7 (see the backlog).
- **The moving targets readable, and the sandstorms redrawn** (`2026-12-21-surface-look-design.md`; from the owner's
  play on 2026-12-21). **Approved by the owner on 2026-12-21**, with both storms (two walls of dust and two tornadoes a
  desert) and muted paints (see the spec's end). A light floor, mid-tone paints,
  trims and a beacon clear of the body for the convoys, the fixed targets and guards; the
  storm a low, wide wall of dust that stands on the plain and the cliff at once. Two small builds, side by side: the lit
  targets, and the storms. **The storms built in PR #262** (two walls of dust, two tornadoes sharing the waterspout's
  code, each drawn in one draw by the shape the sim rules by; see the spec's Built section). **Lit targets built in PR #271.**
- **The penetration missile, the scatter gun and the Nightjar** (`2026-12-10-weapons-nightjar-design.md`; the owner
  approved the spec on 2026-12-11): the missile's breach chains through a pack; the scatter gun hits harder up close,
  reaches a little further and a close kill refills the boost; the Nightjar goes dark by itself after two seconds
  without firing and its cloak module comes off. Three full PRs, one at a time. **The scatter gun (its PR 2) is built
  but held** (`scatter-gun`): it does not meet the spec's §4 (see its "Built: PR 2"); the owner's call. **The Nightjar
  (its PR 3) is built** in PR #350 (`nightjar`), under the gunned floor for both navies by the owner's decision (2026-12-23; see its
  "Built", PR 3).
- **Boss offence** (`2026-12-08-boss-offence-design.md`; the owner approved the spec on 2026-12-08): the carrier gets
  a weapon of its own, side flares and a last stand; the leviathan and the ovarch each get a heavy telegraphed hit and
  acid that stops a shield refilling; the ringfort's last phase sows more, bigger, faster mines; boss damage keeps
  growing past sector 6; the ovarch's body redrawn and larger. Five full PRs, one at a time. (The owner, 2026-12-08:
  the carrier does not ram.) **Its PR 1, the carrier, is built** (`carrier-course`, with the
  boss presence spec's course, below). **Its PR 3, the ovarch's body, is built** (`ovarch-body`): redrawn and about
  as large as the carrier, sized by one dial, no attack changed; **the size is the owner's pick** (built at 2.1; 1.6 and
  2.5 measured too). **Its PR 4, its attacks, is built** (`ovarch-attacks`): the burst with its gaps and marks, and the
  stream from phase 2; a pilot who never dodges now sometimes dies. **Its PR 5 is built** (#328): the
  ringfort's mines and boss damage past sector 6. The Ironmaw's growth is on since `prism-ironmaw`.
- **Boss presence: bosses that fly with weight and last like bosses** (`2026-12-21-boss-presence-design.md`): **approved
  by the owner on 2026-12-21**, with about 15% more hull for the carrier. From the owner's play of 2026-12-21. A fully fitted ship downs a carrier in
  3 to 9 s and most others in under 20; the owner wants **30 to 60 s, by loadout** (2026-12-21). The hull hardens under
  heavy fire and seals at each phase mark, with no hull added and no curve band moved; the carrier and dreadnought fly a
  course.
  Its PR 1 (staying power, all eight; #269), the carrier's course and boss offence PR 1 are **built**, and land as one
  merge, PR #275. The owner's answers (2026-12-22): the flak keeps leading you, a shell keeps doing 10, every launch of
  the last stand keeps bringing an elite, and strong and weak hits show on a hardened boss as on any other ship, dull only
  while it is sealed.
- **From the owner's play on 2026-12-08, approved, small builds unless said** (one at a time, to spare usage):
  - *Honest targeting on big enemies* (**built in PR #295**, open for review; `2026-12-22-honest-targeting-design.md`): the auto-target picks a boss's or capital's part by angle alone, so it brackets
    parts behind the hull (74% of the Meridian's turrets from a typical view) and parts immune by rule (shielded,
    behind a shut door, jammed). Fix: only what the weapon can reach, immune parts skipped, the bracket saying why.
  - *The ground radar readable* (**built in PR #246**, open for review; guards 1.15× on open ground and 1.45× in a city so
    every guard stays under every target): #221 grew and marked only required targets; the radar (an optional guard that
    speeds reinforcements and tightens ground fire) is half a generator's size with no beacon or mark. Give it the
    same growth, hit area, beacon and a HUD mark. The owner (2026-12-08): scale the other ground guards with it (flak, battery,
    mortar, beam tower, point defence), a little under the required targets so those stay the largest.
  - *Capital ships' parts visible* (**built in PR #258**, open for review, with the Bastion's dark hull made readable;
    see the capital ships design, "Parts you can see and hit"): turrets, bays, emitters and engines wear the hull's own colour with no rim light.
    Give them a palette of their own, the bosses' rim light and a glowing tip. The owner (2026-12-08) also wants
    capital and boss parts scaled up where it helps: a full build, since bigger parts are easier to hit and that
    moves kill times; it measures the boss and capital bands before and after and stops if one cannot hold.
  - *The main batteries fire the broadsides* (full; **built**, branch `main-batteries`,
    `2026-12-23-main-batteries-design.md`): broadsides left four bare spots on the flank while the main battery models
    sat static. The owner chose the better level: the batteries become moving mounts that swing to the rival capital
    and recoil as they fire, the shells leaving their barrels.
- **Squadron sectors down to 30%** (the owner: "We need to tune it down a bit. Like 30%"). **Built in PR #247**: 30%
  of the sectors from sector 3 on the mean over the war line, 27% at the middle and 33% at either end (it was 42% and
  52%); what they gave up is solo's. No band moved. See the objective sectors design, "Built: squadron sectors down to
  30%".
- **The brake, and flames that show your speed** (`2026-12-21-brake-and-flames-design.md`; the owner, 2026-12-21: hold
  Shift to slow down, the debug keys moved off Shift, flames tied to speed and ship size). **Spec approved** by
  the owner on 2026-12-21 with its recommendations. PR 1, the brake and the debug keys on Tab, **built in PR #265**.
  PR 2, the flames, **built in PR #274**.
- **The run-over screen, and quieter messages in flight** (`2026-12-21-run-over-and-messages-design.md`; the owner,
  2026-12-21: the run-over screen should look epic and read easily; the centre's messages are too many and too long).
  **Spec approved by the owner on 2026-12-21** (layout A), with mock-ups in `docs/mockups/run-over/`. Two builds: the screen, **built in PR #268**;
  then the messages, which the chat's builds speak through, **built in PR #276**.
- **Voices on the radio** (`2026-12-21-radio-voices-design.md`, its finished lines in `2026-12-21-radio-voices-lines.md`;
  the owner, 2026-12-21: the pilots' chat repeats itself, the enemy's pilots should talk and remember you, and mechanics
  behind the chat are welcome). **Approved by the owner on 2026-12-21** with its recommendations. Seven PRs, after the message
  build of the run-over and messages spec: the squad's voices and a rule against repeats; memory; rivals on the air
  (this takes over rival flights PR 3's callouts and radio); a score to settle and the nemesis (after rival flights
  PR 2); help, trust and a warning; the duel and quarter; more lines. PR 1, the squad's voices (#278), PR 2, memory (#281), PR 3, rivals on the air
  (#284), PR 4, a score to settle and the nemesis (branch `radio-nemesis`), and PR 7, more lines (#285), with a plainer batch after it (#288), are **built**. The owner, 2026-12-22: a
  guardian's "on the one shooting at you" half as often (now 0.3; see the design's "Built: plain lines"). PR 5, the call for
  help, trust and the warning (branch `radio-trust`), is built. PR 6, quarter and the one on one (#316), is built, and widened
  by the owner's answer of 2026-12-22 so that they are seen (PR #319; see the design's last Built section).
- **The hangar bay as a command post** (`2026-12-21-hangar-command-design.md`; the owner, 2026-12-21: call other ships in
  for repair, send ships out for credits "and even turn the tide"): call your wing home early, fetch a downed mate's
  pod, and send fighters, an elite, a named pilot or a bomber flight, with a mockup. **Spec approved by the
  owner on 2026-12-21**, bombers cheaper and named pilots dearer. Three full PRs on Opus, one at a time; none beside another build in `world.js`.
  PR 1, the panel and calling home (branch `hangar-home`), PR 2, sending ships (branch `hangar-send`), and PR 3, named pilots and the shuttle (branch `hangar-pilots`), are built.
- **Capital ships that feel alive** (`2026-12-21-living-capitals-design.md`, mockups in `docs/mockups/living-capitals/`;
  the owner, 2026-12-21: the capital ships look dead, their defences do not move). Living windows and lit bays, guns
  that turn, small traffic and hull crews, a ship that goes to battle stations, burns and dies in sections. **Approved
  by the owner on 2026-12-21** with its recommendations. Four PRs, after the capital parts and graphics builds; it costs about 0.2 to
  0.4 ms a frame on High, measured on a busy machine.
  PR 1 (windows, bays and the states) merged as #282. The owner, 2026-12-22: too many windows, calm the red.
- **The capital raid in stages** (`2026-12-21-capital-raid-design.md`, mockups in `docs/mockups/capital-raid/`; the owner,
  2026-12-21: the raid is tedious, too many small objectives and guns, no ships fly out to defend, and the Compact's
  ship shows no core). Three sections broken one at a time, thirteen targets in place of 38, a scramble you can see, and
  a finisher for each ship: the ring run (**the owner approved the idea**) and the Bastion's forge. **Approved by the
  owner on 2026-12-21** with its recommendations. Five PRs; the first should come before the fleet war's build. PRs 1 (parts,
  sections, steps; #290) and 2 (marks and the scramble; #293) are built.
- **Fleet battles that feel like war** (`2026-12-21-fleet-war-design.md`; the owner, 2026-12-21: how do I help beat the
  enemy fleet, the battle does not feel epic, we almost always win, spend credits on repairs). Decided by the owner: a
  reserve of 60 a side, ships with goals sent in groups by a capital that decides well, no show dogfights, and win rates of
  about 70% (strong), 50 to 55% (average) and 30% (weak). **Spec approved by the owner on 2026-12-21** (your guns at half
  against a battle's capital parts, not a third; builds 1 to 4, then the owner plays;
  it retires the band "best play wins by over 0.4"). Six builds: 1 reading the fight, after honest targeting and
  the capital raid's PR 2; 2 the fleet, after the raid's PR 1 and the graphics build; 3 the commander; 4 the enemy's
  squadron and the win rates; 5 repairs; 6 the spectacle. Builds 2 to 6 are in `world.js`, one at a time.
- **Squadron against squadron** (`2026-12-21-squadron-duel-design.md`; the owner, 2026-12-21: squadron sectors feel
  overpowered but are liked, and a squadron v squadron sector is wanted that does not empty either roster). A wing that
  hunts in pairs and waits for your lead, and a **squadron duel** that ends when a side breaks. **Approved by the
  owner on 2026-12-21**. Three PRs: the wing (**built in PR #279**; see the spec's Built section); rival flights PR 2,
  amended (**built**); the duel.

1. Ground sites PR 4, moving targets (`2026-12-07-ground-sites-design.md` §3; no countdown objectives: the owner said
   not yet). **Merged as #237** (with the owner's two changes of 2026-12-08: an escape costs its share of the surface
   bonus and the flawless; the convoys in dark colours). Ground sites is complete.
2. **The city look** *(both PRs built, #287 and #292)* (`2026-12-07-city-look-design.md`; the owner's direction of 2026-12-07, "the city looks very
   bland and... empty"): PR 1 structure, neighbourhoods (glass downtown, industrial, residential mid-rise, a
   spaceport), new shapes (needle spires, twin towers with skybridges, stepped towers, an elevated rail the city train
   rides), rooftop detail and a palette per city; PR 2 life, render-only (flying traffic, street lights, searchlights,
   blinking lights, steam), within a budget per quality. Buildings stay solid as drawn; the sim unchanged by the life.
3. **New primaries** (`2026-12-07-new-primaries-design.md`; the owner's picks of 2026-12-07, approved with two
   changes): three more primaries for every side's pilot, five levels, each unlocked at its own rank with the side you
   fly for (Needle gun rank 1, 500; Arc caster rank 3, 800; Ricochet gun rank 5, 1,000; the side gear stays at ranks 2
   and 4): the Arc caster, energy, leaping to 2-4 nearby enemies; the Needle gun, kinetic, darts curving a little toward
   the target; the Ricochet gun, kinetic, slugs bouncing off a ship, rock or the ground into a second target. Carried by
   wingmen and enemies where they suit the ship (darts and strafers the Needle, strafers the Arc, gunboats the
   Ricochet, elite wingmen and mates all three): enemies from sectors 7, 9 and 11, allies from your rank, named pilots by
   tier. And the Flak cannon retuned to 2-3 bigger, wider shells, 3-4 s each, the same damage over a fight. One PR each,
   built one at a time: PR 1 the flak, the Needle gun, the rank gate and the carriers' frame (merged #229); PR 2 the Arc caster (built, PR open); PR 3
   the Ricochet gun; PR 4 the Beam carbine redesigned (the owner's ruling, 2026-12-07: one held beam, opening at half
   damage and warm in 0.6 s at level 1 to 0.25 s at level 5, kept warm from target to target until you let go; no
   shield gain). Rejected: a rocket repeater, an ion repeater, a burst or flak-like explosive primary.
4. The Brood and the spore call (`2026-12-07-brood-design.md`): a fallen Brood creature regrows after a few
   sectors, not runs; tune against all six Bloom abilities.
5. Bloom incursions, opt-in Bloom space (`2026-12-07-bloom-incursion-design.md`): PR 1 built on `incursions-1`.
6. The Hive-ark, capital ships PR 5 (`2026-12-07-hive-ark-design.md`): PR 1 built (the ship and its raid, without incursions); PR 2, a Bloom pilot's own capital, built in PR #347.
7. The Bloom pilot's planet descent PR 2 (`2026-12-07-bloom-descent-design.md`; its PR 1, the alien world's look,
   is merged as #210).
8. **Side ships** (`2026-12-07-side-ships-design.md`; the owner's decisions of 2026-12-07, amended on review): two
   player ships, each flown only while you fly for its side (kept when you switch, locked until you switch back),
   sold from rank 3 with that side for 3,000 credits, with no new key: the Compact's **Shepherd**, a drone carrier
   whose pack of six drones attacks what you fire at and comes home when you stop, growing smarter through its perks
   until it fights like a squad wingman; and the Hegemony's **Ironclad**, whose flank turrets fire on their own off
   your nose and whose flanks each load a broadside that fires itself as an enemy passes alongside. The Bloom's is
   planned later. PR 1 the side-only rule and the Shepherd; PR 2 its smarter perks; PR 3 the Ironclad. Placed here by
   the coordinating session; the owner may reorder it.

## Open with the owner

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
- **Weapons and the Nightjar, to confirm with the spec** (its "For the owner"): wingmen's fire does not profit from
  a breach and a wingman's missile does not chain; the Nightjar's cloak module comes off it; the automatic cloak makes
  it harder to hit as well as harder-hitting; the scatter gun may not get its whole buff if the three checks it is
  tied to cannot hold.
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
- **A war is almost always won today** (war PR 1): rival pilots' push (PR 2) is what should make it losable.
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

A first-run introduction (parked by the owner); a difficulty setting (parked); the Bloom's side-only ship (the owner:
"we can spec a bloom specific one later"; the navies' two are designed, see Next item 8) and hand-made fusion types
(parked until the sides have been played); a full branching route map (not asked for).

## Debug keys worth knowing

Tab+H warps in your side's capital, the Meridian or the Bastion (fly into a bay to land). Tab+X rebuilds the
sector as a full fleet battle against your first rival (flying for a side). Tab+Z rebuilds the sector as a capital
raid (J cripples it). O rebuilds the sector at battle size. Y cycles the sector's territory. The tuning panel lists the
rest (`src/input/debugkeys.js`). In the dock between runs Shift+C gives credits; in flight Shift is the brake.

There is no "assisted run" (owner, 2026-12-08): pressing a debug key leaves a run earning its best score, mastery,
standing and war shift as any other, so ranks and perks can be tested in full. Real players have no assist and no
debug keys.
