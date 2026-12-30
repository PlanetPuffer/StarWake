# Roadmap status

Where the build-out stands, so a new session on any computer can go on from the repository alone. Updated 2026-12-29.
The designs are in `docs/superpowers/specs/` (each with a Built section per merged PR; names below leave out the date and
`-design.md`), what each release changed in `CHANGELOG.md` and `changes/`, deferred findings and older owner questions
in `docs/backlog.md`, the owner's feature picks in `docs/feature-ideas.md`.

## How the work is run

See `CLAUDE.md` (the coordinating session) and `docs/build-rules.md` (a build). Standing instructions from the owner:

- Merge each PR once the coordinating session has checked it. A difficulty limit that cannot hold, a look or a design
  choice goes to the owner first. Never two builds on the same files.
- Approved items only: a new one needs a new yes. Record a new decision here in the PR that changes the queue.
- "it cant be too colorful"; few lit windows and a calm red on capitals; few words on screen, messages in the comms;
  the middle of the screen only for deadly warnings; no new buttons; plain radio lines more than jokes.
- Any order, weapon or ship can win; bosses fight the whole squadron. "Keep them deadly"; "Leave the upgrades as strong
  as they are". Computer only. The repository is public: nothing private in a commit, a PR or a doc.

## In the game

- **Flying:** ten ships and the Starwake redrawn with their weapons shown and damage on the hull, among them the three side
  ships (Shepherd, Ironclad, Grafter) and the Switchblade (`ship-looks`, `side-ships`, `bloom-ship`, `switchblade`); all
  the primaries of `new-primaries`; the one-deck HUD (`hud-redesign`); key rebinding; sound and music (`sound`).
- **Sides and war:** allegiance, standing, refits, territory, six abilities a side, ten ranks, named pilots, your
  squadron and its upgrades, the campaign and war map (`sides`, `war-campaign`, `war-map`), flying for the Bloom.
- **Sectors:** escort, defend, intercept, fleet battles with damaged parts that heal slowly, capital raids, the hyperspace
  trap, space events, dead ships, incursions. What floats in space redrawn: asteroids, rings, nebulae, dead warships and
  satellites, mines, the gate, pickups, freighters, the Bloom's creatures that stay put (#685, #686, #689, #692).
- **Capitals:** the new Bastion and the Talon (`capital-look`), the Hive-ark and its page, the capital tab, two side-only
  upgrades each, bolt-on armour; your old capital met with all you bought for it, and the rival's scars; the cruisers (Vigil and Bombard lead waves, the Bloom's Crescent); pieces shot off gunboats and frigates.
- **Bosses:** Carrier, Dreadnought (rolls its guns at you), Arsenal, Ghost (unlocks the Nightjar; comes out of the dark as
  three, jumps three times running), Swarm (three ways its fight goes), Storm Fort (the Thunderhead all its last stage),
  Organ, Ironmaw, Maelstrom, Prism, Ovarch, and the Devilfish in the Leviathan's place.
- **Planets:** ground sites and their defences, three great walkers, grazers, wardens, airfields, the diving warship, the
  sky fortress, gas giants, landmarks, life on every world, the forest planet (one wild planet in eight from sector 3; no
  airfield on it yet) (`planet-fights`, `planet-life`).
- **Cairn, the home planet** (`home-planet` PRs 1 to 10, `cairn-port-outposts-life`): take-off and view of the city,
  nine buildings, the store, defences and ships bought, attacks in raid, assault and siege sizes and in waves, on the ground,
  in space or both at once from sector 7 (#694), breakers,
  lances, stalkers and, in sieges, the shield vehicle, the Compact's new ground hull, a moving city that reacts, day and night, the trade port (five
  levels), four outposts (four levels).
- **Story and the Starwake** (`starwake-story`, `old-guard`, `standoff`): chapters 1 to 5, the two guns, Amos (the old
  pilot). The Starwake shows as a mystery ship with "???" until it is won in chapter 5's last sector (`story-gate`). Its ability,
  Starfall, comes with it (`starwake-own-ability`). The last sector of chapter 5 is the whole last fight: the Gate, then the
  duel in its three places, and four ending pages (#669, #671). Won, the broken Gate stands in the sky and the Starwake
  behind the title.
- **Enemy satellites** over planets you attack, three sizes a navy, in the fight above (`satellite` PR 4).

## In main behind a debug key

Not met yet, but for the last fight, whose keys open it at once. Keys work in flight; `I` is invincible; `src/input/debugkeys.js` has them all.

| What | Key | Spec |
|---|---|---|
| The last boss, the Gate: five stages, its attacks, sounds and end | Tab+Right (again: next stage) | `starwake-boss` |
| The duel with the Starwake, all three places: the breaking wreck, inside the jump, the end of the road with Communion and the window | Tab+PgDn | `starwake-boss` |
| Ground war on a desert or forest strip: a front line won or lost over five places, two armies, the air over it, new vehicles (rocket rack, wall of light, great rockets, arc gun, command crawler), great walkers at the head of armies | Tab+PgUp | `ground-war` rows 1 to 10 |
| The Starwake to fly | Tab+W | `starwake-story` |

## Open or building (29 Dec)

Check `gh pr list` first: these move fast.

| Branch / PR | What | State |
|---|---|---|
| `sat-space`, #698 | PR 2 of the defending satellite: its part in an attack in space, and its sale (`satellite` §10) | built; lands next |
| `ground-runs`, #697 | ground battles dealt into runs (`ground-war` row 5, second half) | built; its last checks |
| `ground-lands`, #700 | ground battles on lava, ice and rocky planets (the ground of row 11), so that one planet in three can have one | built; to be checked |
| `bloom-ground`, `bloom-army` | mockups: the Bloom's basic soldier, four shapes; its medium flyers | waits for the owner's pick |
| `rogue-boss` | mockup: the prison barge | the shape approved; its attacks wait |
| `rogue-space` | mockups: a sector the rogues hold, and its planet, the Breaking Shore | waits for the owner's pick of light |

## Next

The owner's approved queue, in order. The first items are those above.

1. **The defending satellite** over Cairn (`satellite`): PR 3, in an attack above and below at once (`sat-both`), then PR 5,
   the enemies' firing down on the ground, with the Bloom's (`sat-below`).
2. **Ground war** (`ground-war` §14): a walker dropped into Cairn's sieges (17); the Garage and your own vehicles (18, 19);
   defending a front line (11; needs its design first, till then your own space deals no battle); enemy towns and defending
   yours (12 to 14); stalkers in town defence (15); the walker yard (20); your own walker (21); hired pilots (22).
3. **The Bloom's army and its attack on Cairn**: a spec, once the soldier is picked.
4. **The rogues:** a spec for the prison barge, and one for the sector and its planet, once picked.

**Parked**

- PR #567 (lighter High graphics, approved: "can you park it for now") and #570 (cooler Low, stacked on it): **do not
  land before Saturday 2 January 2027** and the owner's word. Keep branches and PRs. When raised, say that #570's saving
  on the graphics chip is not proven scene by scene.
- A new-player introduction, a difficulty setting, weapon fusions (hand-made fusion types wait until the sides are played).

**Dropped, never offer again:** the War Train, the Jumpship, the Quiet, a slow-motion last kill, trophies, controller
support, weapon combinations, phone or touch; bosses the Twins, the Wrecker, the Runner, the Shattered Moon, the Sunsail,
the Pulsar. Offered and not taken: the Foundry, the Claw, the Siege Gun, the Ram; the Lodestone, Scythe and Longbow ships.
A full branching route map was never asked for.

## Decisions not in a spec

| Date | Decision (the owner's, unless said) |
|---|---|
| 26 Dec | Designed but unapproved work is approved too, at the end of the list: the old capital met, the Hive-ark's page (and the side upgrades, since built). |
| 26 Dec | More than five builds at once is fine where their files do not meet. |
| 26 Dec | The bought repairs of your own capital stay as they are. |
| 27 Dec | A full base alone against sieges, 10 to 14 of 24: "Keep that for now" (still listed as open in `ground-war` §16). |
| 27 Dec | Chapter 5 ends in the Gate and then the duel; the chapter 5 section of `starwake-story` is older than this. |
| 27 Dec | The Hangar in Cairn's town stays as it is; ships rolling to the strip "looks good". |
| 28 Dec | The sky fortress launches until its core can be reached (two fans gone), smaller groups after the eighth. |
| 28 Dec | Cairn attacked from space: the base's guns do nothing there; owner told, no objection. The base's ships guard the ground first and only a couple go with the owner. The cruiser is to be seen firing on Cairn from the ground, and how to meet it is the player's choice. |
| 28 Dec | Ruled by the coordinating session, owner told: the shield vehicle comes to Cairn in sieges only, as it made assaults easier for the base. |
| 28 Dec | The whole last fight, seen in six films from the game: "the fight looks good". The four ending pages stay as written. |
| 28 Dec | The attack above and below at once is built as its film shows: half of all assaults and sieges from sector 7, the cruiser may run out of shots and leave, you choose where to begin. |
| 28 Dec | Ruled by the coordinating session, owner told: in the duel the Organ catches the Mattock and Ironclad unless they boost. |
| 28 Dec | The defending satellite: the upright look (A, the Lantern); with everything built and level IV the base wins 20 to 22 of 24 assaults by itself (18 to 20 without one, sieges 10 to 14). |
| 29 Dec | Your old capital stays as hard as it is ("keep it this hard"): an average pilot wins 39 to 48% against it, 72% against an ordinary rival. |
| 29 Dec | The Swarm may take 80 s, that boss alone: a surprise fourth commander half the time, four from the start a quarter, three with more drones a quarter. Less latching on, no less fire. |
| 29 Dec | The Storm Fort: no closing triangle; the Thunderhead lasts the whole last stage while its other attacks go on, strikes several times and is cold only shortly. |
| 29 Dec | **The Bloom's army:** no giant, no growth on Cairn's buildings, no animal shapes, nothing fleshy, not "too mechy", no taken navy machines ("fully adapted for blooms feeling of otherworldly"). It starts from one basic soldier seen in crowds. It lands by pods that drill, "instead of the drop ship design for Bloom side entirely". Burrowers are safe but not from rockets and cannons. Units that hit by hand are seen doing it. |
| 29 Dec | **The Bloom's medium flyers:** the shutter, the striker and the gunner, in space and over planets; the cradle and the splitter are out. |
| 29 Dec | **The rogues' boss is a prison ship** they took over, the barge: a holding beam, rocket drums, a riot line, elites, scrap guns. Nothing named or one-off ("we want to make it seem repeatable"). Turned down: cages thrown, searchlights, tear gas, shackles, a ram, stealing, the Three Captains, the caged star, the mine digger, the hideout. |
| 29 Dec | **A sector the rogues hold:** littered space, no town built of it, thin with a couple of thick pieces, rogues at work on things; no gloom. Its planet, the Breaking Shore, is liked but for its light. |

## Open with the owner

The coordinating session's pick first where there is one. Nothing here blocks the queue.

- **Asked 29 December:** may the Storm Fort take 80 s like the Swarm (yes); the Bloom's soldier: hooded, bell, folded or half
  shell (hooded, a mix is fine); its flyers a third smaller (yes); the Breaking Shore's light: a bright morning, a windy day or
  sunrise (a windy day); the rogues' sky: teal, or over the planet (over the planet); the barge's broadside, corkscrew, fire
  drums and scrap storm, and whether its elites fight as a pair (yes).

- **Ground war** (§16): do the rules against just gunning the walker yard's and the siege's objective read well?
- **Fleet battles:** strong scripted pilots win 95 to 100% where about 70% was approved (it never held). If battles feel
  easy in play, tune the battle, not the repairs.
- **The Mattock** flies the walker measurements with one launcher, though its trade is two to four: measured with its own,
  and should the test kits give each ship its starting slots?
- **To judge by playing** (PR numbers have the detail): the Ghost's chase (#487); incursion length (#346); hired pilots'
  and sent ships' prices (#355, #345); a Bloom pilot's ground clock (#354); Brood regrowth and fed creatures (#336, #348);
  the Hive-ark at home (#347); Shepherd's drones and perks, likely strong (#330, #351); fleet battle finisher reach
  (#349); capital traffic size (#322); frame caps on menus (#277); flames' differences (#274); guardian line frequency
  (#288); raid hangars, finishers and look (#293, #296, #303, #306);
  squadron duel length (#299, #323); nemesis, rivals and radio lines to read (#308, #309, #310, #319); the dashed
  target bracket (#295); rival duels' long tail (#239); the city train's paint and convoy escapes (#237).
- **Older rulings to confirm** (specs' Built sections and `docs/backlog.md`): boss-less planet surfaces have no way out
  but their targets; a card with a space twist never goes straight down; Needle elites and allies' Needle fire; the relay
  hunt's cost and site layouts by biome; the route card runs off at 1280x720; the screenshot tool on Windows is untried.
- **Older balance:** the model sees no speed or turn (four ships unmeasured); the Compact's abilities are about a third as
  strong as the Hegemony's; an unaligned pilot meets only the Meridian in a raid; front-line sectors sit at 0.903 of a 0.9
  floor; your capital in squadron sectors rests on builder's rulings; past sector 6 ordinary enemies hit no harder.
- **Small:** should a boss's fighters have their own radar marker; key labels assume a US layout; the pause screen's
  Loadout affects only the current run; should a Bloom pilot meet rival flights; is the ground radar big enough.

**Not checked by anyone:** most of what merged since 23 December has not been flown or heard by hand (lists in
`docs/verify/`); Safari and Firefox; a real 2K or 120 Hz screen.

## Debug keys worth knowing

`CLAUDE.md` lists the common ones. There is no "assisted run" (owner, 2026-12-08): a run with debug keys pressed earns
score, mastery, standing and war shift as any other. Real players have no debug keys.
