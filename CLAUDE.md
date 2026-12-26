# Starwake

A browser space shooter: Three.js 0.170, ES modules, esbuild, `node --test`. GitHub `PlanetPuffer/StarWake`, base
branch `main`. This file is loaded into every Claude session on this repository, on any computer; keep it current
when the way of working changes (edit it in a PR like any other file).

## Commands

- `npm ci`: install (in every worktree; never symlink node_modules from another checkout).
- `npm run build`: builds `dist/starwake.html`.
- `node serve.mjs`: serves the build (`PORT=<n>` to pick the port).
- `node --test tests/<file>.test.js`: one test file. Use targeted files while working.
- `npm run test:queue`: the full suite (what `npm test` runs), about 10 minutes and over 4,000 tests, one at a time
  across every worktree on this machine, first come first served: **the way to run it on this
  machine** (in the background; never wait for a quiet machine yourself). Ten lines of result, the whole output in a
  log it names; a failed timing test is rerun once alone and reported as flaky. A test process gets an 8 GB heap, and a file that runs out of it or past 30 minutes
  fails by name instead of hanging the run. `-- --files a b` runs just those at once. See `scripts/test-queue.mjs`.
- `npm run test:queue -- --remote`: the full suite on GitHub (`.github/workflows/tests.yml`, about 7 minutes) for your
  pushed head, all but the timing tests, which then run here in the queue; the same ten lines. Commit and push first.
  `--fresh` starts a new run instead of reading the one there is. A push starts none, and a build need not ask for one:
- `scripts/land.sh <n> [<n> ...]`: **every PR goes through the full suite here, on its way into main.** The coordinating session
  runs it on finished PRs: two or three are tested together, merged with main, and go in only if everything passes.
  A build hands over with its touched tests and the timing tests its change bears on green (`--files`). GitHub runs two
  suites at a time, so one asked for early keeps finished work waiting. The split over GitHub's jobs is by
  `scripts/test-times.json`; when the shards drift apart, refresh it (`scripts/ci-suite.mjs times`).
- `npm run remote -- <tool> --branch <b> -- <args set 1> -- <args set 2>`: **long measurements go here**, not on this
  machine: one of `tests/tools` on a pushed branch, a GitHub job for each argument set, printed back here
  (`scripts/remote.mjs`). The figures are the same as here. Not for `heat`, `gpuframe`, `groundlit` or `simtrace`.
- `node tests/tools/closecalls.mjs [--hands average,good] [--sectors 4,8,12] [--wing 0,3] [--seeds n]`: how often close
  calls happen in ordinary sectors and what they change, with their boost and without (see that file).
- `node tests/tools/spaceevents.mjs [--kind flare|comet] [--hands average,good] [--sectors 4,8,12] [--styles on,out,in] [--wing 0,3]
  [--seeds n] [--boss carrier] [--set '{"tail":1000}']`: what a solar flare or a comet does to a sector and how long pilots are in it (a comet's
  styles: `on,use,run,ride`), `--set` for other numbers of the comet's; `--meet [--runs n]`: how often a run meets each, or a dead ship.
- `node tests/tools/squadmix.mjs`: checks every reachable squad mix against the wave-sizing rule (see that file).
- `node tests/tools/bloomgear.mjs ['<overrides>']`: the Bloom's gear against its bands and parity in seconds, for tuning
  its numbers (see that file); `tests/curve.test.js` stays the authority.
- `node tests/tools/clears.mjs [--sectors 6,8] [--wing 3] [--tail]`: how sectors go for a scripted pilot (won, died,
  clear time, what the last few alive are doing), an incursion beside ordinary sectors (see that file).
- `node tests/tools/incursion.mjs ['<json>'] [unaligned compact hegemony] [--gear] [--brief]`: Bloom incursions against
  their bands in a few minutes, for tuning `INCURSION_WAVES` in `src/sim/run.js` (see that file); `tests/curve.test.js`
  stays the authority.
- `node tests/tools/primaries.mjs ['<overrides>'] ['<ids>'] [--squad]`: the new common primaries for each playable side
  (or a side gear primary, named, for its own side) at their rank, the worst of each band figure and where, their gain and the envelope check, in a minute or two, for
  tuning their numbers (see that file); `tests/curve.test.js` stays the authority.
- `node tests/tools/sideships.mjs ['<overrides>'] [parity|bands|perks|ships|rank6|nightjar|sim]`: the side ships against the difficulty
  model in seconds, and (`sim [ordinary|squadron|boss|duel] [--ship shepherd|ironclad|grafter] [--hands good|average|weak] [--perks aab]`) a side ship beside its
  side's Wayfarer flown by scripted hands in waves, squadron sectors, bosses and duels, with the share of the damage that
  fires by itself; with `--perks` it flies beside itself without them, for what they add (see that file); `tests/curve.test.js` stays the authority.
- `node tests/tools/scatter.mjs [<src folder>] [--gun scatter,pulse] [--hands average,good] [--sectors 4,8,12] [--seeds n]
  [--greedy] [--knife] [--set '<json>']`: the scatter gun flown by scripted hands in ordinary sectors: seconds a kill, the
  share of kills under 150 and 300, the distance your damage lands at and the boost refill's use (see that file).
- `node tests/tools/nightjar.mjs [<src folder>] [--fly wayfarer,none,plain,rhythm] [--hands average,good] [--level n]
  [--perks aab] [--set '{"wait":3}']`: the Nightjar's own cloak flown by scripted hands beside the same ship without it and
  the Wayfarer: damage dealt and taken, the time dark and striking, and the fire the dark keeps off (`curvekit.js`
  DARK_HELD), for a change to its numbers (see that file).
- `node tests/tools/switchblade.mjs [--fly wayfarer,none,plain,ease,brake,dive,camp,blade] [--hands average,good,weak] [--level n]
  [--perks aab] [--gun rail] [--set '{"open":{"damage":1.2}}']`: the Switchblade's wings flown by scripted hands beside the same
  ship with wings that do nothing and the Wayfarer: what it lands and takes, the time open, and what the wings are worth
  (`curvekit.js` WINGS), for a change to its numbers (see that file); `tests/switchbladebands.test.js` holds the bands.
- `node tests/tools/groundlit.mjs`: how ground targets read from their shaded side (near black, L*, ΔE to the
  ground) for every convoy paint on every ground, with a sheet of them, from real shots on the GPU (see that file).
- `node tests/tools/starheat.mjs`: how much NPCs fly in (and die in) a star's heat in corona sectors (see that file).
- `node tests/tools/capitalclear.mjs`: how near capital ships are placed and fly to the bodies (see that file).
- `node tests/tools/domeclear.mjs ['<overrides>']`: breakable shield domes, the time to break one and to clear a
  district with and without breaking it, by sector and loadout (see that file).
- `node tests/tools/partkill.mjs [<src folder>] ['<overrides>'] ['capital'|'boss']`: seconds to break each part of a
  capital or a boss from 350 off, with and without aim assist, for tuning a part's size and hull (see that file).
- `node tests/tools/picks.mjs [<src folder>] ['bosses'|'capitals'|'ground'] [--views n]`: what the target bracket picks on
  bosses, capitals and ground sites from typical views, and the share your gun could not hurt, for a change to targeting
  (see that file); `npm run shot -- targeting` shows what it says.
- `node tests/tools/aceduel.mjs [sectors] [--level 1|3|5] [--still] [--away] [--sector]`: the bounty's ace alone
  against the reference pilot (`--level 1`: one with nothing upgraded) by sector, its time to kill and what it lands,
  in seconds, for tuning its numbers; `--sector` sets it beside its sector's waves (see that file);
  `tests/aces.test.js` stays the authority.
- `node tests/tools/bossfights.mjs [<boss> …] [--sector N[,N]] [--seeds N] [--loadout a,b] [--src <folder>] [--set '<json>']`:
  seconds each boss lasts against a scripted pilot with eight fully upgraded loadouts, a half-upgraded one and the stock
  ship, for tuning its `knee`, `free` share or hull (see that file); name a boss to run only it (`--taken`: what the
  pilot took; `--mortal`: flown with its own hull, and how often it won; `--share 0.5`: only that part of every hit
  lands, for a pilot who dodges the rest). The limits: `tests/bosstime.test.js`.
- `node tests/tools/fightsectors.mjs [<boss>] [--sectors 6,10,14] [--pilots strafer,ring:150:heed] [--root <checkout>]`: what a boss's fight pilots lose
  to it a minute by phase at those sectors, here or in another checkout, for a change to its attacks (see that file).
- `node tests/tools/swarmfight.mjs [landed|minute|lasts] [--sectors 5,8,12] [--seeds n] [--loadout a,b]`: what each of the
  Swarm's shapes, and a whole minute of it, lands on a pilot who heeds it and one who does not, and how long the fight
  lasts, for a change to its numbers (see that file).
- `node tests/tools/stormfight.mjs [--pilots ace,strafer,far] [--sectors 5,8,12] [--rounds 2]`: what each of a Storm Fort's attacks takes
  off a pilot a minute by phase, from many starts, for a change to its round or its numbers; `--ways stock,half,rail`: how long each way to beat it takes (see that file).
- `node tests/tools/bossflight.mjs [<boss> …] [--src <folder>] [--track file.svg] [--phase n] [--seed n]`: how a boss
  moves and what its lance and batteries do, phase by phase (time side-on, speeds, degrees round you, hits, hull lost),
  and its track seen from above, for a change to how a boss flies (see that file).
- `node tests/tools/missiles.mjs <waves|squadron|boss|fleet> [--missiles seeker,swarm,penetrator] [--levels 1,5]
  [--sectors 4,8,12] [--bosses carrier,dreadnought] [--seeds n]`: the lock missiles side by side in the sim (kills, damage
  taken, breaches a missile), for a change to one (see that file); raid.mjs takes `--missile <id>`.
- `node tests/tools/mines.mjs yours|theirs [<src folder>] [--hands average,good] [--level n] [--sectors 4,8,12] [--seeds n]
  [--by minelayer,courier] [--heed] [--set '<json>']`: what a mine of yours is worth beside the seeker, flak and
  penetrator, and what a minelayer's and a courier's land on you (`curvekit.js` LANDS), for a change to how mines hunt or
  their numbers (see that file).
- `node tests/tools/radiorepeat.mjs [careers]`: how often the squad's radio says a line you have heard, in a run and over
  ten, in seconds, for a change to its lines or odds (see that file); `tests/radiorepeat.test.js` holds the targets.
- `node tests/tools/flightfight.mjs [--sizes 1,2,3,4,5] [--sectors 5,8,12] [--wings 0,3] [--sworn]`, `--log`, `--meet [--runs n]`: how
  a rival flight fights, a transcript of one, and how often runs meet one (see that file).
- `node tests/tools/duelfight.mjs [--n 24] [--side s] [--hands good|average|weak] [--roster 0-3] [--from 1] [--sworn]`, `--log
  --seed n`: squadron duels fought in the sim, the win rates, pilots out and how long they last by roster and pilot, or
  one duel's transcript (see that file); `tests/duelrates*.test.js` hold the targets.
- `node tests/tools/radiorun.mjs [--runs N] [--seed N] [--side s] [--reach 4-10] [--return] [--switch N] [--fall] [--quiet]`: flies
  whole runs in the sim and prints everything your squadron and the other side said, to read as a player would hear it, what the pilots came
  to remember, and what was said again; `--return`, `--switch` and `--fall` (your death ends each run) bring out the lines about the past (see that file).
- `node tests/tools/aid.mjs often|fire [--fight squadron|duel|flight] [--helps] [--trust 0-3] [--wing 3] [--sides ...] [--sectors ...] [--seeds n]`:
  how often a squadmate calls for help, comes for you and warns you, and what full trust adds to the wing's fire, paired seed by
  seed, for a change to `src/sim/aid.js` or its numbers in `story.js` (see that file); `tests/aid.test.js` holds the rules.
- `node tests/tools/parleyrates.mjs [--careers 40] [--runs 30] [--fights 300] [--wings 0,3] [--hands average,good]
  [--reach 4-10,10-16] [--jobs 6]`: how often a rival asks for quarter and calls you out one on one, per run and per sector
  by how far a run goes (who is met from the war's model, what comes of it from fights in the sim), for tuning
  `src/sim/story.js`; `tests/parley.test.js` holds the rules.
- `node tests/tools/storyrates.mjs [--careers 40] [--runs 30]`: how often a score to settle and a nemesis happen in the
  war's model, and what they do to a war's length, for tuning `src/sim/story.js` (see that file); `tests/warpace.test.js`
  holds them.
- `npm run shot -- <scenario> [--side compact|hegemony|bloom] [--seed N] [--sector N] [--size WxH] [--out dir] [--fonts]`: headless
  screenshots of a game state (`-- --list` names the scenarios, `scripts/shot-scenarios.mjs` holds them)
  into the gitignored `shots/`, from the installed Chrome (`CHROME`
  overrides it), on its own port (5290 up, never the owner's), with the web fonts refused unless `--fonts`. **Check a look with this first**, adding a scenario if yours is
  missing, before touching the shared browser. `--sheet` adds one small labelled JPEG of the shots; `--before <dir>`
  (another run's `--out`) puts before beside after on it: look at the sheet, not the PNGs.
- `node tests/tools/modelcheck.mjs [name ...] [--from <module.js>] [--no-tones] [--pictures <dir>]`: drawing mistakes in a
  kit model, at rest and through every moving part's travel (lumps joined to nothing, parts that come away or cut into
  each other, faces inside out, shapes with no area), and how light it reads, for every model in the game or a mockup's
  (`--from`: a module exporting `MODELS`, see `scripts/studio/check.js`). **Run it on any new or changed model.** A part
  meant to float or to pass into another is declared by name with why (`allow`).
- `node tests/tools/samedrawing.mjs <other checkout>`: whether every kit model is drawn exactly as there (every triangle,
  paint, part and pose), for a change that moves drawing code and must change nothing seen; mechanisms to share are in
  `src/gen/shipkit/shelf.js` (`docs/drawing.md` "The parts shelf").
- `node scripts/mapshapes.mjs [name ...] [--views <out.html> [name ...]]`: traces the game's ships into the war map's flat shapes
  (`src/ui/mapshapes.js`). **Run it after adding or redrawing a boss, a capital, a player ship or a raider** (see that file); `npm run shot -- warmap` shows the map.
- `node docs/mockups/war-map/shoot.mjs measure [WxH ...] [--five]`: how the war map's choices fit, for the four kinds of pilot, for a change to
  how they are placed (see that file).
- `node scripts/studio/draw.mjs <design.js> <out dir> [name ...] [--before <design.js>] [--no-films] [--no-tones]`: **show a
  new or changed model here** instead of writing a stage in a mockup folder: a sheet a model (the standard views, its
  poses, beside your ship) and films, by the game's own renderer, sky, light and ground, with the drawing check, lightness,
  triangles, draws and flicker printed. See `docs/drawing.md`.
- `node tests/tools/arsenal.mjs <out.jpg> [--side s] [--far]`: every weapon of the ship kit (`src/gen/shipkit`,
  `src/render/kit*.js`) on a plain test hull, on one sheet, on the GPU, for a change to the kit or a weapon's model; the
  approved look is `docs/mockups/ship-looks/arsenal.jpg`.
- `node tests/tools/grafterlook.mjs <out.jpg> [views|guns|weapons]`: the Grafter from every side, bare and with three and four stolen
  guns, the four kinds of stolen gun, or every weapon on it, on one sheet, on the GPU, for a change to its hull or guns (see that file).
- `node tests/tools/shiphurt.mjs <out folder> [sheets] [hulls] [film] [--sky blue|rose|dark] [--boost] [--near n]`: the ships you
  fly, hurt step by step, from behind as flown, with their smoke and fire, in the real game on the GPU, for a change to a kit ship's
  wounds or to what burns from them (see that file).
- `node tests/tools/raiderlooks.mjs <out folder> [--before <checkout, or origin's branch or commit>] [--roles a,b] [--away 250] [--act 0-1] [--squad]`, or `--seen`:
  the raiders, common and odd, by every side that builds them, the wild animals and the boss drawn a part at a time (`ironmaw`), close by and at fighting distance, against dark space and a bright sky,
  another checkout's beside them, on the GPU, for a change to their drawings, paint or light; `--seen` measures instead how far each
  stands out at 300 and 600 off and how light its hull is (see that file).
- `node tests/tools/warshiplook.mjs <out dir> [views] [doors] [hurt] [fort] [ghost] [film] [tones] [ovarch] [maelstrom] [prism] [organ] [organfilm] [--of a,b]`: a boss drawn as a warship (`src/gen/warships`,
  `src/render/warship.js`) stood in the real game on the GPU, met in a run or not: from three sides, its fittings working,
  hurt, a film of its parts moving, and how light it reads (`tones`, of the ships `--of` names), for a change to a warship's hull or its shader (see that file);
  `npm run gpuframe -- --stage` says what it costs beside the Dreadnought a run meets.
- `node tests/tools/capitallook.mjs <out dir> [views] [tones] [--of bastion,meridian] [--shots side,shade] [--levels '{"bays":3}']`: a capital
  alone in the real game on the GPU, nothing before it: from the front, the side, behind, below, at a bay, over its middle and from its
  shaded side, and how light it reads (`tones`), for a change to its hull, paint or light (see that file).
- `node scripts/picture-sheet.mjs <out.jpg> [--cols n] [--width px] <label=file.png> ...`: any shots side by side, labelled,
  when what to compare is not one scenario's before and after (another ship from the same distance; see that file).
- `npm run heat` (`-- --scenes a,b --hz 120 --limit 60,display --html before=x.html,after=y.html`): what the running
  game costs a second, screen by screen: frames drawn, GPU time and watts, CPU time (see `tests/tools/heat.mjs`). For a
  change to how often something runs or is drawn, the HUD included.
- `npm run gpuframe` (`-- --scenes a,b --quality high,low --html before=x.html,after=y.html --shots dir --draws`): the GPU's
  milliseconds a frame, scene by scene at ratio 2 on the real GPU (budget: 12 on High in every scene), and how far two
  builds' pictures differ (see `tests/tools/gpuframe.mjs`). **Run it for any change to a shader, a full-screen or
  see-through layer, or the bloom.** `--turns N`: the pictures of N quick turns in a fight compared too, for a change to
  what is left undrawn out of sight; one scene a run where several in a row break.
- `node tests/tools/drawcost.mjs --against <checkout, or origin's branch or commit> [--scenes a,b] [--rounds n]`: what drawing a frame
  costs the page's own code here and there, in processor instructions (which other programs hardly move) and matrices worked
  out, facing a scene and turned away from it, for a change meant to draw the same for less (see that file; on GitHub with
  `--software --size 480x270 --ratio 1`, for the time).
- `node tests/tools/planetload.mjs <before.html> <after.html> [--biomes rocky,ice] [--seeds n]`: how long a planet takes to load in
  two builds, landing on the same planets in turn, by the landmark met, for a change to what a planet is made of (see that file).
- `node tests/tools/jumpframes.mjs [--jumps N] [--from N] [--quality high,low] [--html before=x.html,after=y.html] [--card raid]
  [--ground] [--launch] [--trap] [--wreck]`: the frames that come late in the jump between sectors, or the launch, how late and in which part of it, for
  a change to the jump, to how a sector's view is made or to what a sector draws (see that file).
- `node tests/tools/jumpbreaks.mjs [dist/starwake.html]`: that jump broken off in the built game (Esc, the window or the
  mouse lost, the page left, keys, a change of quality or size) and what jumps leave on the GPU, for a change to the jump
  or to how `src/main.js` pauses, launches or ends a run (see that file).
- `node tests/tools/snarefight.mjs [--sectors 6,8] [--hands average,good] [--seeds n] [--claw hull] [--side s]`: the jump
  trap flown by scripted hands beside its wave alone: when the gate opens and who dies, for tuning its claws (see that file).
- `node tests/tools/wreckflight.mjs [--sectors 4,8,12] [--sides compact,hegemony,none] [--space open,rival1,border] [--fields belt,wrecks]
  [--seeds n] [--way through,hiding] [--speed 60] [--wing] [--flight 3] [--open]`: you led through the dead ship with a sector's waves after you:
  how many die on its walls, how long any is stuck, what they land on you, for a change to `src/sim/wreckguide.js`, the wreck's
  plan or how a role flies (see that file); `tests/wreckguide.test.js` holds the limits. `--once [--hands weak,average,good]`: one
  flight through it alone, past its guns or shooting them and its crates, and `--camp`: a sector fought from inside it and
  outside, for a change to what is in it (`src/sim/wreckinside.js`).
- `node tests/tools/raid.mjs [--src <folder>] [--seeds n] [--loadout a,b] [--design meridian,bastion,hiveark] [--sector n]
  [--taken] [--fighters]`: seconds for a scripted pilot to cripple each capital in a raid, and what lands on it, for a
  change to a capital's parts, guns or steps (`--fighters`: its scramble, launches and how many are in view; see that
  file); pass another checkout's `src` to compare.
- `node tests/tools/finisher.mjs [--ships a,b] [--design meridian,bastion,hiveark] [--loadout stock,maxed,stock15] [--boost]
  [--seeds n] [--battle [--away n]]`: a raid's finishers, or a fleet battle's, flown by a scripted pilot with every player ship: seconds, passes or dives,
  damage taken, how near a solid, and whether it got out ahead of the blasts (see that file).
- `node tests/tools/raidband.mjs ['<fire intervals>'] [--tests <folder>]`: the difficulty model's raid figures against
  their bands in seconds, for tuning a capital's fire intervals (see that file); `tests/curve.test.js` stays the
  authority.
- `node tests/tools/callhome.mjs [--hands average,good] [--sectors 4,8,12] [--sides compact,hegemony] [--wing 3] [--seeds n]`:
  what calling your hurt wingmen home does to a squadron sector with your capital, paired seed by seed: how much of the
  waves they are out, fighting and aboard, mates lost, what you take and how long it lasts (see that file).
- `node tests/tools/groundlanded.mjs [--seeds n]`: what the spitters and nests of a Bloom pilot's own ground land on the
  landing force, and when an undefended one is lost: `curvekit.js` `GROUND_LANDED` and `GROUND_BESIDE`.
- `node tests/tools/coverlanded.mjs [--src <folder>] [--seeds n] [--levels '<json>'] [--still]`: what your capital's turrets land in a squadron
  sector, the model's `COVER_LANDED`, for tuning `COVER_EVERY` (see that file).
- `node tests/tools/readfight.mjs [--seeds n] [--side s] [--pilot still,follows,circles]`: whole fleet battles flown,
  how long `NEXT` stays on a part and why it leaves, news lines a minute and the comms' turning points (see that file).
- `node tests/tools/middlewords.mjs [--seeds n] [--scenes ordinary,boss,fleet,raid,planet] [--root <checkout>]`: how often
  and for how long there are words in the middle of the screen, by message, over seeded runs, for a change to what is
  said there (see that file).
- `node tests/tools/wreckcount.mjs [--kinds squadron,battle] [--skies ...] [--sectors ...] [--sides ...] [--seeds n]`: the wrecks near a capital, by sky, and what its salvage tug brings home and earns of them
- `node tests/tools/improvedwins.mjs [--branch b] [--seeds 1152] [--out file]`: how many more fleet battles a fully improved capital wins
  than one as built, each side, against the owner's limit of 12 in 100, flown on GitHub, for a change to its improvements or to the fleet
  battle (see that file).
- `node tests/tools/fleetwar.mjs [--hands unaided,strong,average,weak] [--side s] [--seeds n] [--from n] [--sector n]
  [--rank n] [--set '<json>'] [--jobs n] [--short] [--launches] [--dodge] [--buy none,fighters,elite,veteran,bombers,all,elite+veteran+bombers,repairs,fix-open] [--way with,attack,cover]
  [--ours '{"hull":0.75,"only":["bay"]}'] [--theirs '<json>'] [--hurt] [--levels '{"bays":2}']`: whole fleet battles flown by nobody or by the fleet war's three
  scripted pilots: won, margin, length, score, ships out by half minute, wrecks by minute and what each side's commander sent
  when, with ships and repairs bought aboard your capital (`--buy`) or a capital that comes hurt (`--ours`, `--theirs`) or improved (`--levels`), for tuning a battle or an order's price (see that file);
  `tests/battlemodel.test.js` stays the authority.
- `node tests/tools/soundcheck.mjs [<id> ...] [--only game|page] [--group weapons,dock] [--against <checkout>] [--takes] [--layers]
  [--pictures <dir>] [--budget] [--press] [--live]`: every sound of the game, and of the sound design's page, measured in
  headless Chrome (peak, loudness, spectrum, length, clicks), beside another checkout's, with spectrogram sheets and what a
  battle of them costs; the page pressed through live; and (`--live`) the built game's sound asleep where it should be, for a
  change to a sound or the mix (see that file). After a change under `src/audio/` or `docs/mockups/sound/src/`, first
  `node docs/mockups/sound/build.mjs`.
- `node tests/tools/soundrecord.mjs [--scenes dogfight,battle,bossmusic,battlemusic,raid,duel,incursion,swarm] [--seconds 25] [--html before=x.html,after=y.html]
  [--film]`: the built game's own sound recorded into `shots/`, a scripted hand flying the same fight in each build, to listen to;
  the other six are shows that take a boss, a battle, a raid, a duel, an incursion and a Swarm through every stage, with `--film` as a video that says
  what the music does (see that file).
- `node tests/tools/soundlibrary.mjs <folder>`: every sound of the game as its own file to listen to, in folders, under
  plain names, with `List of sounds.md` (see that file); a new sound needs its name in `tests/tools/soundcatalogue.js`
  (`tests/soundlibrary.test.js` holds that).
- `node tests/tools/siteclear.mjs [<src folder>] [biome,...]`: planet surfaces' sites, how far a tour of their targets is, the
  guards round them and the seconds on the trigger to clear them, by biome (see that file); pass another checkout's
  `src` to compare.
- `node tests/tools/sitefight.mjs [--guards plain,dealt,all:<role>] [--sectors 7,9] [--hands average,good] [--heed] [--flit] [--leave <role>]`: what a
  planet's ground guns land on a scripted pilot and how long its sites take to clear, with the stand-ins and without
  them (see that file); for a new ground defence or a change to one.
- `node tests/tools/groundfilm.mjs <out folder> --guns <role,role>`: ground defences as a player meets them, filmed in
  the built game (needs ffmpeg), `--slow` to see what they do, or with `--near` each close by at given seconds of its fight.
- `node tests/tools/killtime.mjs <role>[:plates],... [<src folder>]`: how long a raider takes to kill in the sim, by gun
  and by how steady the pilot's aim is, for a change to its size or flight, which the curve cannot see (see that file);
  pass another checkout's `src` to compare. `--hits`: each gun's hit rate and damage a second landed at 100, 200 and 400.
- `node tests/tools/wingfire.mjs [--guns a,b] [--tier elite|rookie|regular|veteran] [--seeds n]`: what a wing lands by
  the gun it carries, paired fight by fight against the roster guns, for a gun that joins the wingmen's kits (see that
  file).
- `node tests/tools/ricochet.mjs ['{"base.bounceReach":450}'] [packs|fights|range]`: how often the Ricochet
  gun's bounce finds another ship (still packs, scripted hands in fights) and what a dead-on aim hits by range, for
  tuning it (see that file).
- `node tests/tools/wingshare.mjs [<hands>] [--seeds n] [--sectors ...] [--sides ...] [--tier ...]`: how much of a
  squadron sector's killing your wing does and how long the sector takes, flown by scripted pilots (idle, firing at
  nothing, average, good), for tuning the wing (see that file); `tests/winghelps.test.js` stays the authority.
  `--sides bloom --brood 0,1,2,3 [--kinds ...]` does the same for a Bloom pilot's brood, with its falls a sector.
- `node tests/tools/bossquarry.mjs [<boss>,...] [--hands away,back,idle,average,good] [--sectors ...] [--wing n] [--seeds n]`: how a boss's
  fight goes in a squadron sector, fought by you or left to your wing (its time, mates lost, what lands on you and on them), for a change to
  whom a boss goes for (`src/sim/bossquarry.js`) or to what its attacks do to the wing (see that file).
- `node tests/tools/broodfeed.mjs [--broods h,g,e,hh,...] [--hands average,good] [--seeds n] [--from n]`, `--report <files>`:
  what feeding a creature does to a Bloom pilot's sector, by stage and number, paired flight by flight (clear time,
  falls, share of kills, hull lost), for a change to the brood's numbers (see that file).
- `node tests/tools/regrowth.mjs [--broods h,hh,...] [--hands average,good] [--sectors 5,8,12] [--seeds n]`: what buying a
  fallen creature back does in a Bloom pilot's home sector, paired flight by flight (time its creatures are out, falls, kills).
- `node tests/tools/broodmargins.mjs [--held a,b] [--each] [--regrow same|late|never]`: how near each difficulty band every brood comes, in seconds
  (`--regrow`: one fallen and bought back, in minutes, with an 8 GB heap), for tuning its numbers (see that file); `tests/broodbands-*.test.js` (and `broodregrow-*`) stay the authority.
- `node tests/tools/simtrace.mjs <other checkout> [name filter] [--seeds n] [--seconds s] [--ignore type.field,...]`: the same fights flown here
  and in a checkout of the base, compared step for step to the last bit, for a change meant to leave the sim's behaviour
  alone (a cheaper step, a refactor); `--ignore` for event fields a change adds; see that file.
- `node tests/tools/battleparts.mjs [--side hegemony,compact] [--hands unaided,average] [--seeds n] [--from n] [--jobs n]`: where a fleet battle's
  result comes from: for each capital what its parts lose by kind, when each falls, the share of its defences and engines down and what is
  landed on it, for a change to where a capital's parts stand (see that file; many seeds on GitHub).
- `node tests/tools/stepcost.mjs [--fight bought|battle|prism] [--seeds 7,1] [--steps n] [--top n]`, `--against <checkout or
  sha>`: what a fleet battle's step goes on (its dearest functions, what allocates, how much there is of each thing), or
  the step timed here and there in turn beside the prism's fight, for a change meant to make it cheaper (see that file).
  The times are for GitHub (`npm run remote -- stepcost`) or a quiet machine; run `simtrace.mjs` first.
- `node scripts/check-pr.mjs <n>`: a PR in 40 lines before merging it: files by area, authors, attribution lines,
  band and perf limit changes, tests and the related ones run, what it did not check (see that file).
- `scripts/merge-pr.sh <n> [title] [--dry]`: squash, pull, rebuild, remove the worktree and branches, after its
  refusals (see that file). Only on the owner's say to merge. It tests nothing: `scripts/land.sh` does, and calls it.
- `node scripts/fold-changes.mjs`: folds `changes/*.md` fragments into `CHANGELOG.md` (see `changes/README.md`).

## Where the state lives (read these, not old chats)

- `docs/roadmap-status.md`: what is built, what is building, the **queue** the owner approved (in order), and what
  is open with the owner. The first thing a new coordinating session reads.
- `docs/build-rules.md`: the rules every build follows, with its tiers. A build agent reads it first.
- `docs/superpowers/specs/`: designs, each with a "Built" section per merged PR. `docs/superpowers/plans/`: plans.
- `docs/backlog.md`: deferred findings and older owner questions. `docs/verify/`: things for the owner to look at in a
  browser, one file a PR (see `docs/verify/README.md`; older ones are in `docs/verify-checklist.md`). `docs/feature-ideas.md`: the owner's picks.

## Two roles

**The coordinating session** (talks to the owner):

- Designs with the owner, writes or commissions specs, dispatches builds, verifies their PRs, and merges only when
  the owner says so (squash), then pulls `main`, rebuilds, and removes the build's worktree and branch. Check with
  `node scripts/check-pr.mjs <n>`, merge with `scripts/land.sh <n>`.
- One build agent per PR, each in its own git worktree cut from current `origin/main`, with its own browser port.
  Brief it with `docs/build-brief.md` filled in; never retell `docs/build-rules.md` in the brief.
- Every brief says **DO NOT MERGE**: the agent opens its PR and stops.
- Verify an agent's report before relaying it (open the diff, check the tests and the PR exist). A report is a
  claim, not proof.
- Three to five builds at once. Past that they spend their time rebasing each other (most touch `src/sim/run.js`,
  `world.js`, `ai.js` and `tests/curvekit.js`), and the owner's usage limit runs out.
- Record every owner decision in `docs/roadmap-status.md` (or the spec) in a PR, not only in chat or local memory:
  the next session may be on another computer.
- When the conversation grows long (summarised once already, or the context is mostly full), finish the current
  step, make sure the roadmap queue is current, and tell the owner to start a fresh session. The repository carries
  everything a new session needs.

**A build agent** (one PR): follows `docs/build-rules.md`.

## Spending tokens well

- **Pick the build tier** (defined in `docs/build-rules.md`): *small* for a bug fix, a tuning change, a UI tweak or
  a doc; *full* for a new system, anything that moves the difficulty harness, or a spec's PR. Say the tier in the
  brief.
- **Helpers:** run them as the agent types `starwake-builder` and `starwake-reviewer` where the computer has them
  (they start at about 12,000 tokens, a general helper at 62,000).
- **One step, then hand over.** Most usage is a long history read again, and paid for in full after a pause of five
  minutes. After a step and some 60 to 80 commands, a build commits, pushes and reports a handover of at most 20 lines
  (done, left, files, traps). A fresh build goes on; it does not start the next PR itself.
- **No command waits more than four minutes.** Split a long check into parts side by side, or leave it to the landing
  run or `npm run remote`. Do the last long check just before reporting.
- **Print little:** long output to a file, then read the lines needed; files by range; one small sheet, not many
  pictures.
- **One fresh review a PR.** A second look checks only the fixes. The reviewer gets the diff by area, not the whole
  repository.
- **Design rounds:** plain rough models of every choice first; only the owner's pick gets the full finish and a film.
- **Pick the model:** Sonnet for small builds, specs reviews and code reviewers on small builds; Opus for full builds
  and their reviewers, and for anything touching balance (`src/sim/`, the curve harness).
- **Brief narrowly:** name the spec file and the section(s) the build needs, the files likely touched, and what
  done looks like. Do not paste specs or code into briefs; the agent reads them.
- **Use the tools in the repo** instead of rebuilding them in a scratchpad: `scripts/new-build.sh` (worktree,
  branch, `npm ci`), `tests/tools/squadmix.mjs`, `scripts/fold-changes.mjs`, `npm run test:queue`,
  `scripts/check-pr.mjs` (instead of reading a PR's whole diff first), `scripts/merge-pr.sh`, `npm run shot --
  <scenario> --sheet`, `npm run remote`.
- **Pictures:** the coordinating session copies them out of a worktree (to its scratchpad) before opening them: opening
  a file inside a worktree loads that worktree's `CLAUDE.md` again each time.
- **Short reports:** a build reports in at most 25 lines (see `docs/build-brief.md`); the rest is in the PR body.
- **Changelog fragments:** builds write `changes/<branch>.md`, not `CHANGELOG.md` directly, so parallel PRs do not
  conflict. Fold them when cutting a release.
- **Checklist fragments:** likewise, builds write `docs/verify/<slug>.md`, not `docs/verify-checklist.md`.
- **Do not poll.** Background agents and `npm run test:queue` notify when done.
- No check, test or review is dropped to save tokens.

## Build tools into the codebase

- When a script, check, harness or command is needed a second time (by you, by a build, or across sessions), build it
  into the repository instead of rewriting it in a scratchpad: `scripts/` for workflow tools, `tests/tools/` for
  checks run by hand, an `npm run` entry when it is used often. Give it a header comment (what it does, how to run
  it) and list it under Commands above.
- A build that writes such a tool in its scratchpad and uses it more than once commits it in its PR (or says in its
  report that it should be committed).
- A scratchpad is for one-off work only.

## Keep this file current

- This file is the source of truth for how work is run. When the owner changes the process, approves a new rule, or
  a repeated mistake shows a rule is missing, update `CLAUDE.md` (and `docs/build-rules.md` for build rules) in a PR
  in the same session. Do not leave the rule only in chat or local memory: the next session may be on another
  computer.
- When a new tool lands, add it to Commands. When a rule here turns out wrong or stale, fix or delete it.
- Keep it short: a rule a session can follow, not history. Detail belongs in `docs/build-rules.md` or the specs.

## Quality and performance, efficiently

Efficiency never buys a weaker result. Spend less by doing less redundant work, not by checking less.

- **Correctness first:** test-first, the full suite before anything merges (`scripts/land.sh`), the difficulty bands held, and a fresh reviewer
  for every code PR (Sonnet on small, Opus on full). A cheaper model is fine for a small build; a skipped check is
  not.
- **Frame rate:** the game must stay smooth. Anything that adds per-frame work (meshes, particles, shaders,
  post-processing, per-ship AI) runs the perf tests (`tests/*perf.test.js`, part of `npm run test:queue`) and, for a large
  change, `npm run bench`, and says the result in the PR. Never raise a perf baseline without saying why in the
  report. Reuse geometry and materials, pool short-lived objects, and avoid allocations in the frame loop.
- **Verify, do not trust:** check a build's diff and test results before telling the owner it is done; say plainly
  what was not checked (a look in the browser, a feel).

## Rules that never bend

- Never loosen a difficulty band the owner set (`tests/curve*.js`, `tests/squadbands.js`). If one cannot hold, stop
  and report.
- Keep the sim deterministic: seed via `createRng(seed).fork(label)`.
- Commits as `PlanetPuffer` (the repo's existing email: `git log -1 --format=%ae origin/main`), with no attribution,
  "Generated with" or Co-Authored-By lines in commits or PR bodies.
- `gh` always as its own command with `GH_TOKEN=$(gh auth token --user PlanetPuffer) gh ...`; never change the
  global gh account.
- Never commit `.claude/launch.json` or anything under `.claude/`.
- Ports **5173, 5182 and 5183 are the owner's**: never open, reload, stop or serve on them. Give each build its own
  port (5190 and up).
- Stop every server you started before reporting.

## Debug keys

`window.starwake` in the browser console (sim, view, gfx, run, progress; `advance(seconds)` steps and draws one frame
when the tab is throttled). Keys: I invincible, N next sector, L surface and biome cycle, Y territory, Tab+X,
Tab+Z, Tab+H, Tab+B (call a beacon wing, spending no beacon). The boss keys are Tab+9 0 - [ ] \ ; M (the Arsenal), T (the Storm Fort), S (the Ghost), Q (the Organ) and = (the Swarm). Tab works
in flight only (Shift there is the brake); in the dock between runs Shift+C gives credits. `src/input/debugkeys.js` is
the full list; `warpToRoute()`, `jumpToSector(n)` and `settleJump()` (the jump under way over at once) are hooks for `npm run shot`.
