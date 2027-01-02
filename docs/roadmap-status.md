# Roadmap status

Where the build-out stands, so a new session on any computer can go on from the repository alone. Updated 2026-12-30.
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
  in space or both at once from sector 7 (#694), a variety of the navy's ships beside the dropships (#721), breakers,
  lances, stalkers and, in sieges, the shield vehicle, the Compact's new ground hull, a moving city that reacts, day and night, the trade port (five
  levels), four outposts (four levels).
- **Story and the Starwake** (`starwake-story`, `old-guard`, `standoff`): chapters 1 to 5, the two guns, Amos (the old
  pilot). The Starwake shows as "???" until it is won in chapter 5 (`story-gate`), and brings its ability,
  Starfall (`starwake-own-ability`). The last sector of chapter 5 is the whole last fight: the Gate, then the
  duel in its three places, and four ending pages (#669, #671). Won, the broken Gate stands in the sky and the Starwake
  behind the title.
- **Satellites:** yours over Cairn, levels I to IV, on sale, in attacks in space, on the ground and both at once (#678, #698,
  #710); the two navies' over planets you attack (#682); theirs firing down on the ground, their wrecks, and the Bloom's
  (`satellite` PRs 1 to 5).
- **Ground war:** from sector 3, a front line on about one planet in three (desert, forest, lava, ice, rocky), you attack or
  both push; walkers lead armies from sector 5; a pilot of no side is hired for it (`ground-war` rows 1 to 10 and 22;
  #690, #697, #700, #717).
- **Also since 29 December:** the Swarm's smaller cannon and a longer Storm Fort (#706).

## Behind a debug key

Keys work in flight unless marked; `I` is invincible; `src/input/debugkeys.js` has them all. There is no "assisted run"
(owner, 2026-12-08): a run with debug keys pressed earns as any other. Real players have no debug keys.

| What | Key | Spec, state |
|---|---|---|
| The prison barge, the rogues' boss, the whole fight | Tab+End | `prison-barge`; the boss of rogue space, always (`barge-boss`, built in PR #730, in review; before it #707, #711 to #713, #715) |
| The rogues' space: wrecks, gangs at work, who fights there | Tab+Home | `rogue-sector` PRs 1, 2 (#718, #719); its route card is `rogue-card`, below |
| The Breaking Shore under it, the place only | Tab+Home, then L | `rogue-sector` PR 3, first half (#720) |
| Your satellite over an attack, or over Cairn in the dock | Tab+I; Shift+I in the dock | `satellite` |
| A ground battle on a strip of desert, at once | Tab+PgUp | `ground-war` |
| The last boss, the Gate, and the duel (both met in chapter 5's last sector) | Tab+Right; Tab+PgDn | `starwake-boss` |
| The Starwake to fly | Tab+W; Shift+W in the dock | `starwake-story` |

## Building now (30 Dec)

Check `gh pr list` and the branches first: these move fast.

| Branch / PR | What | State |
|---|---|---|
| `crescent-pods` | the Crescent with eight pods in its seats, the Bloom's assault and siege in space, behind a debug key (`bloom-attack` PR 4); then the same on the ground alone, the ship in the sky | built in PR #731 |
| `bloom-both` | the Bloom's assault and siege above and below at once, behind a debug key (`bloom-attack` PR 5) | built in PR #733 |
| `rogue-card`, #728 | rogue space on the route from sector 5, once a run: its card, the sector whole, its words, pay and difficulty measured (`rogue-sector` PR 4) | built; being tested on its way in |
| `destroyers-sectors` | the two navies' destroyers in play: a navy's ordinary sectors from 5, fleet battles on both sides, a navy's attack over your base from 7 (`destroyers` design, builds 1 to 5). Build 6, their guide pages, sounds and comms, is on `destroyer-pages` | built, in review |
| `settings-page`, #750 | the settings page: sound, graphics and controls in three tabs, and its corner button (`settings-page` design) | built in PR #750 |

## Next

The owner's approved queue; specs are in `docs/superpowers/specs/`.

1. **The Bloom's attack on Cairn**, `2026-12-29-bloom-attack-design.md` §12 (not on main yet: branches `bloom-army`,
   `bloom-pods`; drawings in `docs/mockups/bloom-army/` there): raids (`bloom-raids`), the Crescent with pods, above and
   below, then the Bloom comes (film to the owner first); then the bulwark, the digger and the sky guard, one PR each; then
   its army on a front line.
2. **The rogues**, `2026-12-29-rogue-sector-design.md` §8: the route card (PR 4, `rogue-card`, built), the barge as that sector's boss (PR 5, `barge-boss`, built in PR #730,
   `2026-12-29-prison-barge-design.md`).
3. **The Garage's vehicles fight**, on sale (`ground-war` row 19, built: `garage-fights`); left: its film.
4. **Ground war** (`2026-12-26-ground-war-design.md` §14): a walker let down in Cairn's siege (17); defending a front line
   (11; needs its design first, till then your own space deals no battle); enemy towns and defending yours (12 to 14);
   stalkers in the defence (15); the walker yard (20); your own walker (21).

The rogue cruiser (H picked, spec `2026-12-30-rogue-cruiser-design.md`) is building: see its own heading below.

**Parked**

- PR #567 (lighter High graphics, approved: "can you park it for now") and #570 (cooler Low, stacked on it): **do not
  land before Saturday 2 January 2027** and the owner's word. Keep branches and PRs. When raised, say that #570's saving
  on the graphics chip is not proven scene by scene.
- A new-player introduction, a difficulty setting, weapon fusions (hand-made fusion types wait until the sides are played).

**Dropped, never offer again:** the War Train, the Jumpship, the Quiet, a slow-motion last kill, trophies, controller
support, weapon combinations, phone or touch; bosses the Twins, the Wrecker, the Runner, the Shattered Moon, the Sunsail,
the Pulsar. Offered and not taken: the Foundry, the Claw, the Siege Gun, the Ram; the Lodestone, Scythe and Longbow ships.

## The owner's decisions of 29 and 30 December

**The rogue sector**
- A route card you may take or pass, from sector 5. The crews leave you alone if you leave them alone.
- The prison barge is its boss: a holding beam that never shoots through her own hull, rocket drums, a riot line, elites,
  scrap guns. Nothing named or one-off ("we want to make it seem repeatable").
- As hard as it plays today is fine, harder than other sectors. Nothing may be seen to appear or change as you fly near (this holds everywhere).
- Littered space, fuller but not messy, no town built of it, no gloom. The Breaking Shore is seen at sunrise.

**The rogue cruiser** (H, the sheath: spec `docs/superpowers/specs/2026-12-30-rogue-cruiser-design.md`; PRs 1 to 4 of 7 built: its model, its flying and all its weapons, behind Tab+Space)
- Like a pirate ship of space, not of the sea, and not one more warship. It comes only when rogues join a fight as the
  third side.
- Two arrivals: with its gang, or waiting at the edge till both sides are worn. It chases, gets away hurt and comes back
  later with its scars, and carries guns of three navies.
- "Yes exactly as pictured", refined: jets aligned, no shot across its own nose. Its nose fires the Storm Fort's lightning: harm as it
  connects, then a bleed. Later stages use the attacks oftener and together; the last stage only combined ones (spec, section 4).
- **Tougher parts, built** (`tougher-rogues`): its parts and hull, the prison barge's and the great walkers' parts harden under fire from sector 4, in full from 6. Its fight
  with a half-upgraded ship may last a quarter longer at most; with a full one 40 s or more from the first hit.
- **The other big ships harden too, built** (`tougher-ships`): the parts of cruisers, capital ships, diving warships and sky fortresses, and destroyers (hull too). Only the player's own fire is held, on every ship that hardens, the walkers, the barge and the rogues' cruiser included. A full ship's raids and sky fortresses take about 15 to 50% longer.
- **An enemy's ground defences harden too, built** (`tougher-ground`): guns, batteries, radars, airfields and hives stand 5 or 6 shots of a fully upgraded ship (a spitter 4), under the player's fire alone, from sector 4 and in full from 6; a new ship hardly needs longer. An enemy's shield generator and dome break sooner; your base's are as they were. Figures: `docs/verify/tougher-ground.md`.

**The Bloom's attack on Cairn**
- Pods drill in instead of drop ships. In assaults and sieges the Crescent carries them inside its horns; it can be attacked
  first, with about half as much hull again here. Raids are pods alone. Over a ground-only attack it is out of reach.
- Pods land outside the wall only. A ship of yours that it raises against you is still yours afterwards.
- The average pilot's 40% share is of what gets destroyed.
- No giant, no growth on buildings, no Bloom carrier, no animal shapes, nothing fleshy or "too mechy", no taken navy
  machines.
- Ground units, as drawn: a floating soldier without legs, the bulwark hanging low, the digger a ring of blades, the sky
  guard on rollers; no runner. Colours: bone shell, plum bands, acid green light; no orange.

**The Bloom's flyers**
- The striker, the gunner and the shutter, in space and over planets, only slightly larger than a navy gunboat. The gunner
  is relentless; the striker's blast goes off by proximity.
- The shutter is loaded by the gunner (else another Bloom ship), and by your own fire: first guns get a quarter through, big secondaries
  most, and both charge it. Its back is always bare. It closes in, then makes a run of at most 5 s.

**Cairn**
- Attacks on Cairn bring a variety of ships with the dropships (built, #721).

## Older decisions not in a spec

| Date | Decision (the owner's, unless said) |
|---|---|
| 26 Dec | More than five builds at once is fine where their files do not meet. |
| 26 Dec | The bought repairs of your own capital stay as they are. |
| 28 Dec | With everything built and satellite level IV the base wins 20 to 22 of 24 assaults by itself (18 to 20 without one, sieges 10 to 14). |
| 28 Dec | Cairn attacked from space: the base's guns do nothing there; owner told, no objection. The base's ships guard the ground first and only a couple go with the owner. The cruiser is to be seen firing on Cairn from the ground, and how to meet it is the player's choice. |
| 28 Dec | Ruled by the coordinating session, owner told: the shield vehicle comes to Cairn in sieges only, as it made assaults easier for the base. |
| 29 Dec | Your old capital stays as hard as it is ("keep it this hard"): an average pilot wins 39 to 48% against it, 72% against an ordinary rival. |
| 29 Dec | The Swarm may take 80 s, that boss alone: a surprise fourth commander half the time, four from the start a quarter, three with more drones a quarter. Less latching on, no less fire. |
| 29 Dec | The Storm Fort: no closing triangle; its Thunderhead lasts the whole last stage. It keeps its harm and may hit hard; no boss is softened to keep it under another without asking. |

## Open with the owner

The coordinating session's pick first where there is one. Nothing here blocks the queue.

- **The Breaking Shore:** a night as well? (Sunrise always, at first.)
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
