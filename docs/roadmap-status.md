# Roadmap status

Where the build-out stands, so a new session on any computer can go on from the repository alone. Updated 2026-12-28.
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
  trap, space events, dead ships, incursions.
- **Capitals:** the new Bastion and the Talon (`capital-look`), the Hive-ark, the capital tab, two side-only upgrades each,
  bolt-on armour; the cruisers (Vigil and Bombard lead waves, the Bloom's Crescent); pieces shot off gunboats and frigates.
- **Bosses:** Carrier, Dreadnought (rolls its guns at you), Arsenal, Ghost (unlocks the Nightjar), Swarm, Storm Fort,
  Organ, Ironmaw, Maelstrom, Prism, Ovarch, and the Devilfish in the Leviathan's place.
- **Planets:** ground sites and their defences, three great walkers, grazers, wardens, airfields, the diving warship, the
  sky fortress, gas giants, landmarks, life on every world (`planet-fights`, `planet-life`).
- **Cairn, the home planet** (`home-planet` PRs 1 to 9, `cairn-port-outposts-life`): take-off and view of the city,
  nine buildings, the store, defences and ships bought, attacks in raid, assault and siege sizes and in waves, breakers,
  lances and stalkers, the Compact's new ground hull, a moving city that reacts, day and night, the trade port (five
  levels), four outposts (four levels).
- **Story and the Starwake** (`starwake-story`, `old-guard`, `standoff`): chapters 1 to 4, the two guns, Amos (the old
  pilot). The Starwake shows as a mystery ship with "???"; it is **not yet earnable** (chapter 5). Its ability,
  Starfall, comes with it (`starwake-own-ability`).

## In main behind a debug key

No player meets these yet. Keys work in flight; `I` is invincible; `src/input/debugkeys.js` has them all.

| What | Key | Spec |
|---|---|---|
| The last boss, the Gate: five stages, its attacks, sounds and end | Tab+Right (again: next stage) | `starwake-boss` |
| The duel with the Starwake: open dark, end of the road, Communion | Tab+PgDn | `starwake-boss` |
| Ground war on a desert strip: two armies, the air over it, new vehicles (rocket rack, wall of light, great rockets, arc gun) | Tab+PgUp | `ground-war` PRs 1 to 4, 7 to 9 |
| The forest planet's look | L, after the alien world | `planet-fights` step 15 |
| The Starwake to fly | Tab+W | `starwake-story` |

## Open or building (28 Dec)

Check `gh pr list` first: these move fast.

| Branch / PR | What | State |
|---|---|---|
| #648 `duel-window` | the duel's constellation window: two of the Organ, Maelstrom and Dreadnought attack through it | open, in a landing |
| #649 `look-back-3` | tools: landings take stacked PRs and start on GitHub at once | open, in a landing |
| `base-space` | Cairn's fight in space (`home-planet` PR 10) | pushed, unfinished: works for both navies; balance, Cairn's look from orbit, ships rising, frame time, film, review left; some raids never end, mend that first |
| `ground-crawler` | the command crawler (`ground-war` row 10) | pushed, unfinished: tuning a rush, white-out, wreck, measures, film, review |
| breaking wreck (`duel-wreck`) | the duel's third place | **not pushed**; works, waits on the owner's word. Without the branch, build from the spec |
| forest in a run (`forest-place`) | one wild planet in eight from sector 3, no airfield on it yet | **not pushed**, being built |

## Next

The owner's approved queue, in order. The first items are those above.

1. **Cairn's space attack** (`home-planet` PR 10), then **both ways round**: space, then the drop (PR 11).
2. **Ground war** (`ground-war` §14): crawlers, walkers leading armies (row 6), the heavy hull at Cairn, then its
   place in a run (row 5). The spec's other rows (lost defences, towns, sieges, the Garage, your own vehicles and walker,
   the walker yard, hired pilots) follow; no start is named.
3. **The last duel:** the breaking wreck, inside the jump, then balance. Once all five Gate stages are flown together,
   even out their lengths by hull marks (stage 2 is short of 2:00).
4. **Chapter 5's sector:** the Gate, then the duel, and the Starwake won there.
5. **The forest's place in a run.**
6. **Meeting your old capital**, and the rival's scars (`capital-tab` PR 4).
7. **The Hive-ark's page** (`capital-tab`).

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
| 28 Dec | Ruled by the coordinating session, owner told: in the duel the Organ catches the Mattock and Ironclad unless they boost. |

## Open with the owner

The coordinating session's pick first where there is one. Nothing here blocks the queue.

- **Cairn in space:** the base's guns do nothing there, so gun upgrades are not felt. Ask with the film.
- **Sky fortress:** with two fans gone it launches no more, so a usual fight sees 1.3 to 2.1 of its eight launches.
  Offered: launch until its core falls, in twos and threes (needs balancing). Widen only on their word.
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
