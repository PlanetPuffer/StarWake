# The tools, one subject each

Made for this game, run by hand. Everyday ones are in `CLAUDE.md`. Look up your subject (`grep -n -i -A4 "<subject>" docs/tools.md`); do not read it
whole. Each tool's own header says more.

- `node tests/tools/closecalls.mjs [--hands average,good] [--sectors 4,8,12] [--wing 0,3] [--seeds n]`: how often close
  calls happen in ordinary sectors and what they change, with their boost and without (see that file).
- `node tests/tools/spaceevents.mjs [--kind flare|comet] [--hands average,good] [--sectors 4,8,12] [--styles on,out,in] [--wing 0,3]
  [--seeds n] [--boss carrier] [--set '{"tail":1000}']`: what a solar flare or a comet does to a sector and how long pilots are in it (a comet's
  styles: `on,use,run,ride`), `--set` for other numbers of the comet's; `--meet [--runs n]`: how often a run meets each, or a dead ship.
- `node tests/tools/squadmix.mjs`: checks every reachable squad mix against the wave-sizing rule (see that file).
- `node tests/tools/bloomgear.mjs ['<overrides>']`: the Bloom's gear against its bands and parity in seconds, for tuning
  its numbers (see that file); `tests/curve.test.js` stays the authority.
- `node tests/tools/escorts.mjs [--kinds escort,beacon,defend,wound] [--sides ...] [--shares 0,0.25,0.5] [--sectors 4,8,12] [--seeds 8] [--tough n]`: how often
  an escort's convoy, the story's beacon tender, a station and the story's living hull get through, side by side, with you idle and with a stand-in who does a share of
  the model pilot's damage. For a change to either (see that file).
- `node tests/tools/storyfight.mjs [--chapter 1|2|3] [--hands weak,average,good,idle,far] [--ships wayfarer,...|all] [--primary pulse,...|all]
  [--sectors 5,8,12] [--mates 0] [--sides none] [--seeds 1-20] [--set temper=2150,...] [--each] [--hits]`: how often the harness's hands win the
  story's first beacon, wound or standoff, by pilot, ship, gun, sector and side, how near it was, how long it took and how it was lost. For a change
  to any of the three (see that file).
- `node tests/tools/storygifts.mjs [--gifts none,gate,drones,both,story,guns,lamp,lamp-chance,lamp-always,drones-stay,drones-seek] [--hands average,good] [--from 4] [--most 12] [--seeds 1-24] [--hurt 0.4]`:
  what the story's gifts (the lit gate's 5%, the wreck drones, the two guns) are worth over a run: sectors won with and without them on the same
  seeds, or (`--hurt`) single wreck fields begun hurt, for a change to either number (see that file).
- `node tests/tools/guardboss.mjs [<boss> ...] [--sector N] [--seeds 3] [--loadout half,rail]`: how much sooner a boss falls with the old guard
  beside you from the first shot, against the same fights without him, for a change to his guns (10% at the most).
- `node tests/tools/berth.mjs [--runs first,berth] [--hands average] [--most 14] [--seeds 1-12] [--warp 20] [--dock 60] [--each]`: what the story's fifth relic, the berth,
  which begins a run at sector 4, is worth against an ordinary run: sectors won, credits and mastery a run and an hour. For a change to it or to what a sector pays.
- `node tests/tools/amongwrecks.mjs [--skies rogue,wrecks,shore] [--seeds 6] [--sectors 4,9] [--seconds 60]`: how ships of both sides get about among the
  great pieces of the rogues' space, beside a wreck field: any that hangs or is inside one, crashes a minute, flights through a ring (see that file).
- `node tests/tools/landmap.mjs <out.jpg> [--seeds 1,2,3] [--wide 300] [--half 2400]`: the new lava country's landings from above and aslant, by seed, with
  no browser, for a change to the land's shape (`src/gen/places/lava.js`).
- `node tests/tools/nebulamap.mjs <out.jpg> [--seeds 1,2,3] [--planet]`: the nebula's layouts by seed (`src/gen/places/nebula.js`) from above and from the start, flat and with no browser.
- `node tests/tools/landfit.mjs [--to 300] [--kinds today,rivers,...] [--convoys]`: whether missions fit that land, region by region: its sites, its targets, and
  the convoys that find a road, of the landings that draw one; about a minute; `--convoys`: only the seeds that draw one.
- `node tests/tools/landflights.mjs [--kinds open,attack,foundry,...] [--lands new,today] [--seeds ..] [--rows]`: whole missions flown by scripted hands over a laid out land and over today's:
  whether each ends, how often ships strike what stands, who stays stuck, whether dropships come down and walkers go on.
- `SEEDS=1,2,3,4,5,9 HIGH=330 npm run shot -- lava-country --gpu --sheet`: the same landings in the game, from an arriving ship's seat.
- `npm run shot -- rogue-space --gpu --sheet [--seed N]`: the rogues' space (Tab+Home, `src/gen/roguespace.js`) from the seat, back along the lane, in a thick place, beside a wreck and from afar
  (`BARE=1`: without the HUD); `-- rogue-gangs`: its gangs at work, and one stirred. `npm run gpuframe -- --scenes rogueseat,roguethick,rogueafar`: its frame with a full wave, your squadron and their shots;
  `--nearing 800` on any scene: whether a thing is drawn another way, or comes in, as you near it. `node tests/tools/modelcheck.mjs litter`: its
  pieces (`src/gen/shipkit/litter.js`). `node tests/tools/jumpframes.mjs --rogue`: the jump into it, beside the same jumps without. In the console `starwake.rogueSpace(seed, changes)`.
- `npm run shot -- shore-fights --gpu --sheet [--seed N] [--sector N]`: the fights on the Breaking Shore (`src/sim/yards.js`, `src/sim/shorewaves.js`): a yard from inland and from the sea, its reactor, a gun on her back, a wave on its way in, and the yard broken.
  How hard they are: `surfacefight.mjs --biomes shore,desert`. How ships get about there: `amongwrecks.mjs --skies shore`.
- `npm run shot -- rogue-shore --gpu --sheet [--seed N]`: the Breaking Shore (`src/gen/shore.js`) from over the row, against the sun, at and in the open hull, by the engines, from the sea and behind the row. `npm run gpuframe -- --scenes shoreabove,shorelow,shorehull`: its
  frame with a full wave and your squadron. `modelcheck.mjs shore`: what stands on it. `planetload.mjs ... --shore`: how long it loads. In the console `starwake.rogueSpace(seed, { leg: 'surface' })`.
- `node tests/tools/clears.mjs [--sectors 6,8] [--wing 3] [--sky rogue] [--tail]`: how sectors go for a scripted pilot (won, died,
  clear time, what the last few alive are doing), an incursion beside ordinary sectors (see that file).
- `node tests/tools/incursion.mjs ['<json>'] [unaligned compact hegemony] [--gear] [--brief]`: Bloom incursions against
  their bands in a few minutes, for tuning `INCURSION_WAVES` in `src/sim/run.js` (see that file); `tests/curve.test.js`
  stays the authority.
- `node tests/tools/primaries.mjs ['<overrides>'] ['<ids>'] [--squad]`: the new common primaries for each playable side
  (or a side gear primary, named, for its own side) at their rank, the worst of each band figure and where, their gain and the envelope check, in a minute or two, for
  tuning their numbers (see that file); `tests/curve.test.js` stays the authority.
- `node tests/tools/starfall.mjs [--guns pulse,...] [--hands average] [--sectors 4,8,12] [--boss dreadnought] [--seeds 6] [--levels 1,3,5] [--set '{"harm":[1.1,1.3]}']`: the
  Starwake's own ability flown by scripted hands beside the same ship without it, gun by gun and level by level: what the enemies lose
  a second and the chance in that, and where the harm in a shell goes (taken, too much, its foe dead, missed, let go at nobody), for a
  change to its numbers or its fall (see that file). Its gain "by its own harm" and how long a shell is held set the model's `FALL`. Many seeds: `npm run remote -- starfall`.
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
  ground, their shadow taken away with them, and to what is round them) for every convoy paint on every ground (`--grounds ice`), with a sheet of them, from real shots on the GPU (see that file).
- `node tests/tools/rockfit.mjs [seeds] [points]`: how far the lava country's columns and ground, as drawn, lie from the land a ship
  meets on its ledges and cliffs (land unseen, rock standing out), and its columns' triangles; `tests/rockfit.test.js` holds the aims.
- `node tests/tools/placelight.mjs <out dir> --html main=a.html,new=b.html [--planets rocky,ice]`: how light each planet's pictures are, one build beside
  another, from the same five places low over its ground, the most shaded among them: for a change to the ground's light, its shade or the air (see that file).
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
- `node tests/tools/rogueboss.mjs [<boss> ...] [--hands average,good] [--sectors 5,8] [--level 1] [--seeds 12] [--alone] [--wing] [--each] [--set '{"hull":2300}']`: the end of the
  rogues' space flown by scripted hands, the prison barge among the wrecks, beside the usual bosses of that sector number: fights won, how long, what they cost, how near she came to a wreck.
- `node tests/tools/bargerun.mjs [--stage 2] [--sector 8] [--seconds 60] [--at x,y,z] [--wing 2]`: what the prison barge does second by second against one who
  circles her or stays at a place in her frame, how often each attack came, and what it did to you: for a place by her where nothing comes.
- `node tests/tools/bossfights.mjs [<boss> …] [--sector N[,N]] [--seeds N] [--loadout a,b] [--src <folder>] [--set '<json>']`:
  seconds each boss lasts against a scripted pilot with eight fully upgraded loadouts, a half-upgraded one and the stock
  ship, for tuning its `knee`, `free` share or hull (see that file); name a boss to run only it (`--taken`: what the
  pilot took; `--mortal`: flown with its own hull, and how often it won; `--share 0.5`: only that part of every hit
  lands, for a pilot who dodges the rest; `--ships all`: every ship you can fly, stock, with its own hull; `--misses 0.25`: the pilot gets out of
  an Organ's sound, but for that share it never notices). The limits: `tests/bosstime.test.js`.
- `node tests/tools/roguecruiserflown.mjs [--pilots still,c80] [--lost -,1,02,012,-e1] [--seeds 6] [--from 1] [--charge] [--within 0]`, or `--trace <pilot> [--lost 012]
  [--seed 3] [--from 20] [--to 40]`: how the rogues' cruiser flies round calm pilots, chasers, one sitting on its stern and one ramming, with fins and engines
  lost: longest run, charge and opening, shortest glide, share of the time gliding, nearest its hull came and the flights it touched in; or one flight every
  half second. For a change to its flying or its weapons; the limits: `tests/roguecruiserflight.test.js`.
- `node tests/tools/compactfight.mjs [--pilots straight,weaves,weak,average,good] [--aim middle|dish] [--seeds 12] [--sector 8] [--level 3] [--start 350]`: a whole fight with the Compact's destroyer alone
  (`src/sim/destroyercompact.js`): harm a minute, racks let out, seconds to destroy it, when its dish went. For a change to its attacks, its racks, its pieces or its hull.
- `node tests/tools/roguecruiserfight.mjs [--sectors 7,9,12] [--hands weak,average,good] [--ways raid,edge] [--seeds 48] [--dodge] [--aim all|hull|engines|guns] [--wing 0] [--without 0] [--whole] [--by]
  [--back 0,1:energy,3:energy] [--guns pulse,rail] [--second seeker|penetrator|none]`, or `--held [--stages 1,2,3] [--pilots straight,circles,weaves,weak,average,good]`: how strong the rogues' cruiser is: the sectors it comes to beside the same without it
  (won, died, destroyed, escaped, lost, neither, and when), by how often it has got away and what it is plated against (`--back`), by your weapons, and by stage what it does to you: harm and attacks a minute, the share that land, the most one did, by attack (`--by`). For a change
  to its hull, its rests, its attacks, their choice or what it comes back with. Many seeds: `npm run remote -- roguecruiserfight`.
  Both it and `rogueboss.mjs` take `--gear half|full`, a whole outfit of `tests/gearkit.js` (`full`: a fully upgraded gunship with a rail driver,
  three missiles, a nova shield, flares and a drone, all of it used); `rogueboss.mjs` also hands that hang at one place by the boss and
  shoot, dodging nothing (`--hands above,under,abeam,behind,ahead`, `--off 60,140` units off), and `--by`: what hurt you, by attack.
- `node tests/tools/cruiserruns.mjs [--runs 500] [--sectors 12] [--sides compact,hegemony,bloom,none]`: how many runs in a hundred have met
  the rogues' cruiser by that sector, by who flies, where first, and how it came. 1,200 runs take about a minute. For a change to `SHEATH_*`,
  the raids' odds or what makes a sector an ordinary one.
- `node tests/tools/fightsectors.mjs [<boss>] [--sectors 6,10,14] [--pilots strafer,ring:150:heed] [--root <checkout>]`: what a boss's fight pilots lose
  to it a minute by phase at those sectors, here or in another checkout, for a change to its attacks (see that file).
- `node tests/tools/gatefight.mjs [--hands average,good] [--dodge] [--stages 1,2] [--held] [--only wall,lid] [--seeds n] [--wing n] [--ship wayfarer]`: the fight with the Gate, the last boss, stage by
  stage: how long each lasts, what it takes of you, how often each attack came, landed and what it took; `--dodge`: hands that take the way out of what they see (see that file).
- `node tests/tools/gatefights.mjs [--seeds 48] [--stages 1,2,3] ...`: many of the Gate's fights (gatefight's), flown on GitHub on the branch as pushed and put together by stage and attack, for the last boss's bands; `--sum <files>`
  adds up what was flown already.
- `node tests/tools/gateshots.mjs [--ship wayfarer,mattock] [--stages 3,4] [--hands good] [--seeds n]`: what becomes of every shot fired at the Gate, the last boss: what it hit, or whether its mark had moved on, was out of
  reach or a hole; the share of the time it is in reach, and how much its mending gives back. For a ship that is too slow to win.
- `node tests/tools/gatesigns.mjs [--stages 1,2,3] [--hands good] [--seeds n]`: how much of the shape of each of the Gate's signs is on the screen as it lights and through it, and from how far off, for a change to where the last boss's
  attacks begin.
- `node tests/tools/gateways.mjs <attack> [--late s] [--ships a,b|all] [--stage n] [--boost] [--form hollow|filled]`: one attack of the Gate's at every stock ship from every side: who
  flies on is hit, who takes its way out is not, and how soon after its sign (see that file).
- `node tests/tools/devilfishfight.mjs [--hands average,good] [--sectors 5,10] [--seeds n] [--wing n] [--aims horns|hull] [--dodge] [--brief] [--with horns.damage=70]`: how long the Devilfish
  lasts, whether you would have died, how many of each of its attacks come, land and what they take, and in how many of the fights that reach its
  stage each comes at all, for a change to its attacks or its mind; `--aims`: what going for its horns first is worth;
  `--dodge`: hands that take the way out of what they see coming, as a person would, where the bare hands never do (see that file).
- `node tests/tools/devilfishways.mjs <attack> ['{"fix":0.8}' ...]`: whether an attack of the Devilfish's still has its way out, from every
  side, with figures of `RAY` changed as you give them: how late, fast or wide it can be made (see that file).
- `node tests/tools/devilfishmiss.mjs <horns|shears|...> ['{"follows":45}' ...] [--stages 1,2,3] [--seeds n]`: one attack of the Devilfish's taken again and
  again at hands that dodge: how often it lands and where they were as it missed, with figures of `RAY` changed as you give them. For one that hardly ever
  comes. (Its parts are kept whole and it comes back to back, so it lands more often than in a fight: `devilfishfight --dodge` says that.)
- `node tests/tools/devilfishminute.mjs [--pilots strafer,ace] [--seeds 18] [--from 1] [--stages 1,2,3]`: what a minute of each of its stages costs
  the scripted pilots of its harness (`tests/devilfishfight.test.js` flies six seeds, which jump about), and how it spends that minute (see that file).
- `node tests/tools/devilfishseen.mjs [--hands average,good] [--dodge] [--sector 10] [--seeds n] [--stage 3]`: what you see from the seat of each of the
  Devilfish's attacks, over many fights: whether its sign and its fire read, how far off it is and how much of the screen, its horns as they come again apart, for a change to
  where, when or how it begins one (see that file).
- `node tests/tools/swarmfight.mjs [landed|minute|lasts|seen] [--sectors 5,8,12] [--seeds n] [--loadout a,b]`: what each of the
  Swarm's shapes, and a whole minute of it, lands on a pilot who heeds it and one who does not, and how long the fight
  lasts, for a change to its numbers (see that file).
- `npm run film -- rogue-card <out folder> --sound --mb 11`: rogue space as a run meets it: its card on the route, the wrecks and the crews, a pack of gunboats out of them, the way down, the shore and a yard, the boss, 60 s. Its place scenes are `rogue-gangs`' and `shore-fights`'.
- `npm run film -- shore-fights <out folder> --sound --mb 11.3`: the fights on the Breaking Shore: in over the sea with a beacon wing, the guns on a hull's back, cover along her side, a reactor broken, her guns dying and hanging, rogues out of the open hull and you through it, the last wave and the last yard, 60 s.
- `npm run film -- boss-touch <out folder> --sound --mb 12`: the Swarm's warship and its smaller drone cannon, from your seat and from outside, then the Storm Fort's last stage, its great strike twice, and its end, 59 s.
- `npm run film -- garage-fights <out folder> --sound --mb 12`: the Garage's vehicles in an attack on Cairn, one battle played: parked, the alarm, out by the gate, the fight with tanks and a walker, one mended and out again, one lost, home, 56 s.
- `npm run film -- cairn-roster <out folder> --sound --mb 11`: who comes with the dropships over Cairn: a raid, an assault and a siege with their escorts, one fought off, a Gunboat and a Missile frigate at their work, and the sky above, 55 s.
- `npm run film -- bloom-pods <out folder> --sound --mb 11`: the Bloom's raid on Cairn: its lines of fire, a pod shot apart, one landing and opening, its pack at work, you strafing it, a missile, the last soldier, 56 s.
- `npm run film -- bulwark <out folder> --sound --mb 11.6`: the Bloom's shield walker on Cairn: out of its pod, walking, your fire on its gate (its hull written over it), among its pack, its missiles up, over and down on a gun and on the wall, its flares against one missile and not the next, lost, 42 s. For a change to `src/sim/bulwark.js`, `src/render/bulwarks.js` or `bulwarkwalk.js`. `npm run gpuframe -- --scenes bloomcrowd`: all its siege has out at once, two bulwarks and 28 soldiers, before your ship.
- `npm run film -- digger <out folder> --sound --mb 11.6`: the Bloom's digger, out of its pod, cutting under, seen from your seat, up inside the wall, drilling, thrown out and lost. For a change to it.
- `npm run film -- skyguard <out folder> --sound --mb 12`: the Bloom's sky guard on Cairn: rolling out beside its pack, planting, firing at you over it and at your base, lost where it stood, and lost as it climbs out of its pod, 39 s. For a change to `src/sim/skyguard.js`, `src/sim/skygun.js` or `src/render/skyguards.js`.
- `npm run film -- crescent-pods <out folder> --sound --mb 11.5`: the Bloom's great ship against Cairn: in space with its pods, one let go, one shot on its horn, a ship hauled in; then from the ground, its pods coming down, one shot, one landing, and it turning away, 59 s. For a change to that attack or to the ship's look from below.
- `npm run film -- swarm-fourth <out folder> --sound --mb 11`: the Swarm's last stage: the third command drone's fall, the fourth waking and the bar climbing, its drill, the launch ship back and the warship filling, its drone cannon from your seat and from outside, its end; then a Swarm of four from the start and one of three as more come in, 58 s. `npm run gpuframe -- --scenes swarmship,swarmthree,swarmwall,swarmcage`; `sim.swarmWay` (`surprise`, `four`, `three`) forces which way it goes, and `--way` of `node tests/tools/swarmfight.mjs`.
- `node tests/tools/diggerstands.mjs [--dry]`: where the Bloom's digger stands to drill each building, gun, stretch of wall and the tower, found from the drawing and written to `src/sim/diggerstands.js`: run it when the look of one of them has changed and `tests/diggerstands.test.js` fails.
- `node tests/tools/ghostjumps.mjs [--sector 5,8] [--seeds 6] [--loadout pulse,stock] [--share 0.35] [--set '{"needs":70}'] [--triple '{"ends":4}'] [--hands] [--both]`:
  how often a Ghost jumps in a fight, alone and three running, how often one is broken, how often it comes out of the dark as three, and how long
  the fight lasts with its jumps and without (`--both`), for a change to its numbers (see that file).
- `node tests/tools/stormfight.mjs [--pilots ace,strafer,far] [--sectors 5,8,12] [--rounds 2]`: what each of a Storm Fort's attacks takes
  off a pilot a minute by phase, from many starts, for a change to its round or its numbers; `--ways stock,half,rail`: how long each way to beat it takes; `--seen all`: each loadout at its hull, how long,
  when its hull falls to each of its stages and when each attack first comes (see that file).
- `node tests/tools/organfight.mjs <held|ships> [--sectors 6,8] [--seeds 1-20] [--ships all|a,b] [--misses 0,0.25,never] [--root <checkout>]`: what each part of
  the Organ takes off a pilot a minute by stage, and whole fights by every stock ship (won, seconds, hull left), for a change to its numbers (see that file).
- `node tests/tools/organways.mjs [--ships a,b] [--only chord,lone,both,shell]`: whether each of the Organ's warned blows, alone and several at a time,
  leaves a way out with no boost, for a change to its sound's speed, tell or rhythm (see that file).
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
- `node tests/tools/starwakewreck.mjs [good|average|weak] [seeds] [ship] [main gun]`: the last duel's first place alone (`src/sim/starwakewreck.js`), for tuning it: seconds in it, what it does to
  you, your hull as you leave, crashes into its pieces (its and yours), how near they are, and how often it sews, catches you, mends and has its thread cut. `DARK=1`: the same slice of its hull in open dark.
  `npm run film -- starwake-wreck <out folder> --stills`; `npm run gpuframe -- --scenes starwakeduel,starwakewreck`.
- `node tests/tools/starwakejump.mjs [seeds] [row,row]`: the last duel's second place alone, inside the jump (`src/sim/starwakejump.js`, `starwakejumpgreat.js`), for tuning it: how many of each pilot, ship and gun leave it
  alive, with how much hull, after how long, what did them harm, how near it flies, touches of the wall and seconds in the dark. `mix.jump: true` begins the duel there. The way out of each attack, for hands and film: `tests/jumpways.js`.
  `npm run film -- starwake-jump <out folder> --stills`; `npm run gpuframe -- --scenes starwakejump,jumpround,jumpstair,jumpremembers`.
- `node tests/tools/destroyershots.mjs [--shots 100]`: the seismic ring and the great missile of the Hegemony's destroyer (`src/sim/seismic.js`, `src/sim/bigmissile.js`): how many hurt a pilot who does not answer, weaves, climbs or dives, turns hard or shoots it, and the harm each.
- `node tests/tools/salvoshots.mjs [--shots 100] [--dish off] [--attack breach|turnback]`: the eight missiles of the Compact's destroyer (`src/sim/destroyercompact.js`), or its penetrating one: how many of a salvo strike a pilot who flies straight on, turns hard, shoots them or lets go his flares, the harm a salvo and how many he brings down; `turnback`: how often its dish turns a missile of his, sent alone, two at once or from within 170, and how often the turned one strikes him. For a change to their speed, turn, jump or harm.
- `npm run shot -- destroyer-drones --gpu --sheet`: the six drones of the Compact's destroyer (`src/sim/deckdrones.js`, `src/render/deckdroneview.js`): hung, let out, at their places, one near by, its bolt, the racks filling, the ship dead. `npm run gpuframe -- --scenes compactracks,compactdrones`: its frame 230 off with them hung, and with them out; `--nearing 300` on `compactdronesfar`: whether one is seen to change as you near it.
- `node tests/tools/railshots.mjs [--shots 100] [--speed 60]`: the railgun of the Hegemony's destroyer (`src/sim/hegemonyattacks.js`): how many of its shots hit a pilot that flies straight on, weaves or leaves the lane, from 300 and 600, and the harm a shot.
  For a change to its aim, its lead or its warning. `npm run shot -- destroyer-rail --gpu`: one shot seen from the side, from your fleeing ship, and its line across and along; `destroyer-looks --gpu`: what burns along its way, and the great missile's opening, from 200, 400 and 600 off. `npm run gpuframe -- --scenes destroyerrail,destroyerring,destroyersix`: the frame just after the slug, with the ring out, and with the great missile just opened.
- `node tests/tools/starwakefight.mjs [--hands weak,average,good,straight,far] [--each ships|guns|seconds] [--level 1-5] [--seeds N] [--saves] [--time 120]`: the last duel, the Starwake against you
  (`src/sim/starwakefight.js`): how many fights each hand wins, how long they last, how often and why it boosts, what it answers with and what its guns take; `--saves`, how much its answers save it; `--noboost`, you never boost. It says too in which round of the end of the road the lost were lost, and how long that half took. For a change to it.
- `node tests/tools/watchduel.mjs [--hands weak,average,good] [--sectors 8] [--each ships|guns] [--level 1-5] [--gun 1-5] [--seeds N]`: the story's duel with the old guard (`src/sim/lastwatch.js`): how many fights a weak,
  an average and a good hand win, how long they last and what he lands, by sector, ship or gun (`tests/watchduel.test.js` holds the terms). For a change to him.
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
- `node --max-old-space-size=8000 tests/tools/samedrawing.mjs <other checkout>`: whether every kit model is drawn exactly as there (every
  triangle, paint, part, normal, worn edge, shade and pose), and every ship, raider, ground thing and warship built as there, to the last bit: for a change that
  moves drawing code, or to the kit's own sums, and must change nothing seen; over two minutes. Mechanisms to share are in
  `src/gen/shipkit/shelf.js` (`docs/drawing.md` "The parts shelf").
- `node tests/tools/shellreach.mjs`: how far each of the Bloom's shelled creatures (rooted ones, a nest's sac and spire, the spore) is drawn past the shape the sim hits it by, at rest, open, aiming and dead, with its triangles, parts and the milliseconds it takes to make; `npm run shot -- shelled --gpu --sheet` (ROOTED=, BIOME=) shows them in those states. `npm run round -- docs/mockups/still-creatures/built.js <out>`: each beside the sheet it was approved from, from the same place.
- `npm run shot -- mimic --gpu --sheet` (STUFF=ice ENV=ringed): a wild mimic asleep, bursting, awake, biting, struck, from beside, behind and the usual distance. `npm run shot -- still-light --gpu` (BIOMES=, KINDS=, ROUND=): how light the Bloom's rooted creatures, spore and mimic
  stand against what is behind them, in figures, from where they are fought; the same with that file of scenarios copied into a checkout of the base gives the figures before.
- `node tests/tools/modelcheck.mjs --from scripts/studio/cairnlife.js --no-tones`: the check on what moves over Cairn and stands on its brink (`src/render/base/craft.js`,
  `cliff.js`). A model with `soup` instead of `draw` is drawn from the base's own shapes. One with `stood` (state) gives its parts and where each stands: a mockup's own jointed rig (`docs/mockups/bloom-army/rig.js`). `npm run shot -- baselife --gpu` shows it all from where you fly, two shots a second apart; `npm run film -- cairn-life <out>` films it.
- `node tests/tools/hiddenfaces.mjs <src/gen/warships/x.js> <EXPORT> [--top 25] [--ways 160] [--clear 8]`: what of a warship's drawing nobody
  can ever see, by the function that draws it, to take triangles out with the look unchanged (`kit.js` `without`, a rod's `ends: false`). One to three minutes.
- `node scripts/skygate-shape.mjs`: traces the broken Gate as the game draws it into `src/gen/skygateshape.js`, the mask the sky shows once the story is won. Run it after the Gate is redrawn (see that file); `npm run shot -- sky-gate --gpu --sheet` shows it.
- `node scripts/mapshapes.mjs [name ...] [--views <out.html> [name ...]]`: traces the game's ships into the war map's flat shapes
  (`src/ui/mapshapes.js`). **Run it after adding or redrawing a boss, a capital, a player ship or a raider** (see that file); `npm run shot -- warmap` shows the map.
- `node tests/tools/mapfit.mjs [WxH ...] [--five] [--runs n]`: how a warp's choices and the last three sectors flown fit on the war map, for the
  four kinds of pilot (picture sizes, milliseconds, dots shown), for a change to how they are placed or to a symbol (see that file); `npm run shot -- route-map`
  shows them, `tests/mapplaceperf.test.js` holds the time.
- `node tests/tools/buildtime.mjs [barge,organ,...] [--root <checkout>]`: how many frames, of the some 240 a warning lasts, each great warship takes to be shaped at the
  game's 3 ms a frame, its longest step and its triangles, for a bigger ship or a change to the kit; then `bossframes.mjs` for what the browser makes of it.
- `npm run film -- <name or scene file> <out folder> [--stills] [--only a,b] [--mb n] [--ratio 1.5] [--quality low] [--html x.html] [--sound [effects]]`: **every film of the game**, from a
  file that holds only its scenes (all in `scripts/film/scenes/`, each named for what it shows; what a scene may use is
  `scripts/film/kit.js`: `inShip(ship, kit)` before `sector()` puts you in any ship you can fly, armed as you say; a scene's `up` is the
  way up in the picture). `--sound`: with the game's own sound under it, `--sound effects` without its music (`scripts/film/sound.mjs`). `--stills` first: three pictures a scene on one sheet, in half a minute. `--at 0.1,0.5,0.9`: at those shares of each scene instead; `--zoom n`: nearer; `--pictures 2`: each still by itself too, at twice the size. The film is 1280x720 (`--ratio 1.5`: 1080p), 60 fps,
  under 20 MB, with a sheet of its frames beside it. See `scripts/film/film.mjs`. Film and round end a Chrome that stalls, try once more and then fail by name
  (`scripts/chrome.mjs`; `STARWAKE_WAIT_SCALE` stretches the limits). A test that opens a page does it through
  that file's `onPage`, which does the same.
- `npm run round -- <design file> <out folder> [--film]`: **a design round for the owner** from rough kit models: one sheet (each
  model large in its poses, all side by side at one scale, each from the pilot's seat) under 1.2 MB, and a film of them in their
  poses; on Cairn, in space or on a planet. A finished model says its own pictures (`rows`) and film (`scenes`) instead, as
  `docs/mockups/starwake-built/design.js` does. `--stills`: three pictures of each scene on a sheet, before filming. The design file is described in `scripts/studio/round.mjs`. A finished model's shot may be its black `outline`, or a `picture` from an earlier round. A row's `font` is how large its labels are; a scene's `up` tilts the picture.
  In a scene a thing may fly a `path`, and a capital stands with its bays open (`show: { kind: 'capital', id: 'bastion' }`): `docs/mockups/bolt-on-armour/design.js`. Or the scene
  moves its own things: `play(t)` gives what stands where, the shots (`bolts`) and `rings`, and `events` the game's own bursts. A picture in `rows` may name its own `place`, 'gas' (the gas giant) or another sky (`['dark', 1]`) too, and a thing in it its own `scale`: `docs/mockups/sky-fortress/sheet.js`. For great models: `seat: [300, 800]`, `lens`, `high`, `tall`, `strip` (`docs/mockups/walkers/walkers.js`); the row of all has no haze.
- `node scripts/file-design.mjs <file> --in "<folder>" --name "<name>" --row "<what it is>" --state "<sent, chosen, built>"`: a
  picture or film into the designs folder beside the repository, with its row in that folder's README (see that file).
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
- `npm run shot -- fused-raiders --gpu [--out dir]`: each navy's raiders, plain and captured by the Bloom, close and from 250, then captured ones
  among the Bloom's flyers in its raid over your base. For a change to `src/gen/shipkit/captured.js`. Its frame: `npm run gpuframe -- --scenes captured`.
- `node tests/tools/raiderlooks.mjs <out folder> [--before <checkout, or origin's branch or commit>] [--roles a,b] [--away 250] [--act 0-1] [--squad]`, or `--seen`:
  the raiders, common and odd, by every side that builds them, the wild animals and the boss drawn a part at a time (`ironmaw`), close by and at fighting distance, against dark space and a bright sky,
  another checkout's beside them, on the GPU, for a change to their drawings, paint or light; `--seen` measures instead how far each
  stands out at 300 and 600 off and how light its hull is (see that file).
- `node tests/tools/warshiplook.mjs <out dir> [views] [doors] [hurt] [fort] [ghost] [film] [tones] [ovarch] [maelstrom] [prism] [organ] [organsound] [organloose] [organfilm] [--of a,b]`: a boss drawn as a warship (`src/gen/warships`,
  `src/render/warship.js`) stood in the real game on the GPU, met in a run or not: from three sides, its fittings working,
  hurt, a film of its parts moving, and how light it reads (`tones`, of the ships `--of` names), for a change to a warship's hull or its shader (see that file);
  `npm run gpuframe -- --stage` says what it costs beside the Dreadnought a run meets.
- `node tests/tools/capitallook.mjs <out dir> [views] [tones] [--of bastion,meridian] [--shots side,shade] [--levels '{"bays":3}']`: a capital
  alone in the real game on the GPU, nothing before it: from the front, the side, behind, below, at a bay, its mouth, stern and back, over its middle and from its
  shaded side, and how light it reads (`tones`), for a change to its hull, paint or light (see that file).
- `node scripts/picture-sheet.mjs <out.jpg> [--cols n] [--width px] <label=file.png> ...`: any shots side by side, labelled,
  when what to compare is not one scenario's before and after (another ship from the same distance; see that file).
- `node tests/tools/framesplit.mjs [--scenes a,b] [--ways everything,bloom,resolve,x1.5] [--html before=x.html,after=y.html] [--shots dir]`:
  where the GPU's time in a High frame goes, and what leaving a part out or drawing fewer pixels takes off it, or how
  two builds compare, each frame timed on the GPU itself, to some hundredths of a millisecond on a busy machine: before
  changing anything to make a frame cheaper (see that file, which says what was found and what does not help).
- `node tests/tools/drawcost.mjs --against <checkout, or origin's branch or commit> [--scenes a,b] [--rounds n]`: what drawing a frame
  costs the page's own code here and there, in processor instructions (which other programs hardly move) and matrices worked
  out, facing a scene and turned away from it, for a change meant to draw the same for less (see that file; on GitHub with
  `--software --size 480x270 --ratio 1`, for the time).
- `node tests/tools/cairntraffic.mjs [--states start,full] [--when] [--trails out.svg --at 0,250,640]`: the traffic over your base as it is laid
  (`render/base/traffic.js`): each craft's errand in words, its stops, how long each way takes, how many are in the air, rows at even gaps, the sharpest turn, the nearest to the tower, what laying it costs (`full:i2+i7`: with the domes on those spots);
  `--when` says when each sets off and lands; `--trails` draws every way over a minute from above, the buildings named. Run it after adding or changing an errand.
- `node tests/tools/planetload.mjs <before.html> <after.html> [--biomes rocky,ice] [--seeds n] [--each]`: how long a planet takes to load in
  two builds, landing on the same planets in turn, by the landmark met (`--each`: planet by planet, best of 4), for a change to what a planet is made of (see that file). `--gas`: the ocean
  beside the gas giant; `--forest`: a rocky world beside the forest.
- `node tests/tools/bossframes.mjs [barge,organ] [--seconds 30] [--late 25] [--quality high,low] [--keep 'code']`: the frames that come late as a boss is
  warned of, comes and first does each of its attacks, in the built game on the real GPU, for a new boss or a new attack (see that file).
- `node tests/tools/jumpframes.mjs [--jumps N] [--from N] [--quality high,low] [--html before=x.html,after=y.html] [--card raid]
  [--ground] [--cairn] [--descent gas,ice [--up]] [--launch] [--visit] [--trap] [--wreck] [--rogue] [--why]`: the frames that come late in the jump between sectors, the way
  down to a planet's ground (`--descent`), and up to orbit again (`--up`), up from Cairn and down again in an attack fought in both places (`--cairn`), or the
  take-off (hands off, low over the city, Boost held; `--way Boost` that alone; two builds flown in turn), or in a visit to your base (`--visit`, each with an ordinary jump after it), `--why` with what our code was at, how late and in which part of it, for
  a change to the jump, to how a sector's view is made or to what a sector draws (see that file).
- `node tests/tools/pageready.mjs before=x.html after=y.html [--rounds n]`: how long the page takes to answer, and to show the
  base behind the title, for a change to what is made as it loads (see that file).
- `node tests/tools/jumpbreaks.mjs [dist/starwake.html]`: that jump, and the take-off on the strip, in the air, in the clouds and
  in space (`PHASES=strip,air` only those), and a visit to your base (`PHASES=visit`), broken off in the built game (Esc, the window or the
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
- `node tests/tools/destroyerduel.mjs [--navies hegemony,compact] [--hands weak,average,good] [--guns pulse] [--seconds seeker] [--seeds 24] [--sector 8] [--drones 1] [--hull 1.5] [--shield 1]`:
  how long a destroyer lasts alone against one pilot, and what is shot off it first, for a change to its hull, shield or parts (see that file)
- `node tests/tools/destroyersectors.mjs [--navies hegemony,compact] [--sectors 5,8,12] [--hands weak,average,good] [--seeds 100] [--from 1] [--guns pulse] [--beside bloom|navy] [--wing 3] [--idle]`:
  the ordinary sectors a destroyer comes to, flown with it and without: won, harm a minute, and the time and harm of the wave it is in, in a navy's space, at a border or in a squadron sector (the curve's model does not know of destroyers), for a change to its weight, odds, hull or attacks
- `node tests/tools/destroyerwar.mjs [--sector 8] [--side compact] [--hands average] [--seeds 12] [--from 1] [--only ours|theirs] [--weights 4,11]`: fleet battles with destroyers
  in them against the same seeds without: who wins, how long, how long a destroyer lives, its share of the harm done to you, the ships and
  the capitals' parts, who harms you by role and how many of the enemy's are out at once, for a change to when they come, how many or what they do (48 seeds on GitHub; see that file).
- `node tests/tools/improvedwins.mjs [--branch b] [--seeds 1152] [--out file]`: how many more fleet battles a fully improved capital wins
  than one as built, each side, against the owner's limit of 12 in 100, flown on GitHub, for a change to its improvements or to the fleet
  battle (see that file).
- `node tests/tools/fleetwar.mjs [--hands unaided,strong,average,weak] [--side s] [--seeds n] [--from n] [--sector n]
  [--rank n] [--set '<json>'] [--jobs n] [--short] [--launches] [--dodge] [--answers] [--leads] [--raw] [--buy none,fighters,elite,veteran,bombers,all,elite+veteran+bombers,repairs,fix-open] [--way with,attack,cover]
  [--ours '{"hull":0.75,"only":["bay"]}'] [--theirs '<json>'] [--hurt] [--healed] [--levels '{"bays":2}']`: whole fleet battles flown by nobody or by the fleet war's three
  scripted pilots: won, margin, length, score, ships out by half minute, wrecks by minute and what each side's commander sent
  when, the hull its parts healed (`--healed`), how far behind either side falls and how often it wins after all (`--leads`), each battle's own line with its extra waves and both bars (`--raw`), a pilot that turns on the rival's extra wave (`--answers`), with ships and repairs bought aboard your capital (`--buy`) or a capital that comes hurt (`--ours`, `--theirs`) or improved (`--levels`), for tuning a battle or an order's price (see that file);
  `tests/battlemodel.test.js` stays the authority.
- `node tests/tools/bakedlevels.mjs [--write] [--only scatter,rail]`: how loud each baked sound is beside the plain one it stands for, through the
  game's mix in headless Chrome; `--write` sets `BAKED_SHEET`. After any change to a recipe, `bake.js` or a plain sound's level.
- `node tests/tools/warnclear.mjs`: how clear each warning stands of the thickest hits and blasts of a dogfight and a fleet battle, dB, the mean and the worst of eight draws of the takes, in plain maths, in under a minute: for a
  change to a warning, to what gives way to one (`DUCKS`), or to a heavy sound. `--music a.m4a:36-52,b.m4a:5-50`: of recorded music too (taken by `soundrecord.mjs --only music`),
  alone and under those fights, at eight fixed places in those seconds of each file, one to each draw.
- `node docs/mockups/soundweight/render.mjs <out dir> [measure] [fight] [film] [--only pulse,rail]`: the baked sounds beside today's through the
  game's own mix, off line: levels and spectrograms, how clear each warning stands in a sample fight (good to 2 or 3 dB: one set of takes), and the
  film of your guns. Needs ffmpeg.
- `node tests/tools/soundcheck.mjs [<id> ...] [--only game|page] [--group weapons,dock] [--against <checkout>|plain] [--takes] [--layers]
  [--pictures <dir>] [--budget] [--press] [--live] [--apart gateSign [--over gate]]`: every sound of the game, and of the sound design's page, measured in
  headless Chrome (peak, loudness, spectrum, length, clicks), beside another checkout's, with spectrogram sheets and what a
  battle of them costs, baked sounds and all (`--against plain`: beside the plain ones they stand in for); the page pressed through live; and (`--live`) the built game's sound asleep where it should be, for a
  change to a sound or the mix (see that file); `--apart`: how alike the sounds whose names begin so are, to each other and to every other warning, and what of each is lost under others, for a new boss's signs. After a change under `src/audio/` or `docs/mockups/sound/src/`, first
  `node docs/mockups/sound/build.mjs`.
- `node tests/tools/placerecord.mjs [part of a join's name]`: every join of the music round the fights (`tests/placescene.js`), off line, from the real packs: its largest fall, its quietest half
  second and what may be heard of a cut. `--loud` writes `tests/placeloud.json`, how loud each piece is, which `tests/places.test.js` hears by: after `npm run music`. Needs ffmpeg.
- `node tests/tools/soundrecord.mjs [--scenes dogfight,battle,calm,calmflight,calmturns,skirmishes,fightmusic,fightturns,fightboss,bossmusic,battlemusic,raid,duel,incursion,swarm,places,home,organ,organloose,organguards,organrun] [--seconds 25] [--samples] [--html before=x.html,after=y.html]
  [--film] [--gain 6] [--only music|rest|warn|others] [--seed 10] [--calm piano-calm] [--fight synth-fight] [--page 3] [--balance [all,rest]]`: the built game's own sound recorded into `shots/`, a scripted hand flying the same fight in each build, to listen to;
  the others are shows that take a boss, a battle, a raid, a duel, an incursion and a Swarm through every stage, with `--film` as a video that says
  what the music does (see that file). `calmturns`: the four recorded calm pieces over four jumps, a fight, a pause and a dead ship, 280 s. `skirmishes`: three short fights in one sector and the calms between, 185 s. `fightmusic`: calm flight, a
  sector's last wave at the recorded music's levels, badly hurt, mended, its end, calm, 80 s, in the sector of `--seed`. `places`: calm flight, two gates, star maps and jumps, a fight, your end, the run over and the hangar, 112 s, by the game's own loop and loading; `home`: a fresh page from its first click, the title's music, the hangar's with its pages opened, a run lost at once and the hangar again, 158 s, the same way; `--samples` writes any recording uncompressed beside it. `calmflight`: 50 s of calm flight to the piece of `--calm`. `fightturns`: two ordinary fights to the top level with calm flight between, 102 s, in the styles that the page's own bag has (`--page`: another page's). `fightboss`: a fight at its top level
  into a boss's arrival, 50 s. `--fight`: this style in every ordinary fight. `--only`: the music alone, all but it, the warnings alone or all but those, to set one beside the other.
  `--balance`: no file, but how loud the whole game and the music in it are in calm flight and at each level of the fight, and how clear the warnings stand there, for a change to how loud music is or what it gives way to. Each scene prints second by second what music the game plays, and the recording's three largest falls in half a second.
- `node tests/tools/soundlive.mjs memory|thread [--html build.html] [--fight synth-fight]`: the built game's sound in real time: the unpacked sounds held through a run of three sectors, stage by stage and piece by piece (some five
  minutes, so in the background); or the audio thread's milliseconds a second in one hot fight (`--fight`: in this style), for any build, main's too. For a change to what recorded music keeps, or to what sounds at once.
- `npm run music <name> -- --notes <folder> [--rate 64] [--work <folder>]`: makes one pack of recorded music from its score in `scripts/music/` and puts it in `music/`
  in place of the last; then name the new file in `src/audio/turns.js`. Needs ffmpeg and the recorded notes, which are not in the repository (`scripts/music/notes.json` lists those used).
  A fight's layers (`*-fight`) go round without an end, add up, and carry in the pack's list who plays at each level; each has its own rate there, not `--rate`; `tests/fightmusic.test.js` holds every fight's score, pack and seams.
- `node tests/tools/fightrecord.mjs <out.m4a> [fight] [calm]`: 90 s of a calm piece into a recorded fight and out again, as the game's own players lay it off line (`src/audio/fightmusic.js`), to listen to,
  with the largest fall in half a second and how loud each level is; packs by name (`synth-fight piano-calm`), else the game's first (`tests/fightplayer.test.js` holds the same with made sounds).
- `node tests/tools/framerecord.mjs <out.m4a> [won]`: three minutes through the places round the fights as their packs join (title, hangar, launch, calm, map, hyperspace, a fight, run over, hangar), or the end
  of a won run and its title, off line by the plan in that file, to listen to; says how loud each place is and the largest fall across each join (`tests/framemusic.test.js` holds the scores and packs).
- `node tests/tools/fightheat.mjs [--sectors 1,3,6,9,12] [--seeds 1,2] [--hand average|good] [--json <file>]`: how hot ordinary fights run for their music (`src/audio/heat.js`): flights by a scripted hand, how full
  each part of the number is, and the share of the fight each level is asked for and played. Ten flights in some 5 s. Run it for any change to the number, its weights or its levels.
- `node tests/tools/soundlibrary.mjs <folder>`: every sound of the game as its own file to listen to, in folders, under
  plain names, with `List of sounds.md` (see that file); a new sound needs its name in `tests/tools/soundcatalogue.js`
  (`tests/soundlibrary.test.js` holds that).
- `node tests/tools/siteclear.mjs [<src folder>] [biome,...]`: planet surfaces' sites, how far a tour of their targets is, the
  guards round them and the seconds on the trigger to clear them, by biome (see that file); pass another checkout's
  `src` to compare.
- `node tests/tools/satfight.mjs [--sectors 4,8,12] [--hands weak,average,good] [--ways none,alone,dish,all] [--stock] [--late s] [--side bloom] [--seeds n]`:
  how the fight above a planet goes with a satellite of theirs over it, left alone, its dish broken or all of it, beside the same
  sector without: wins, hull left, seconds, how often the dish was broken in time. For a change to `src/sim/rivalsat.js`.
- `node tests/tools/walkerfight.mjs [--who never,average,good] [--sectors 5,8,12] [--fights 24] [--from 1 or 2000,3000 (pooled)] [--biomes desert,ice] [--ships a,b] [--guns a,b] [--by] [--hits n] [--wing]
  [--walker siege|keep|gantry] [--plan 2] [--launchers seeker,swarm] [--set sweep.damage=130] | --spots [--down]`: a planet's great walker fought by scripted pilots: won, died, the lowest a middle won fight got to and how long; `--spots`: what
  a ship held circling at each of 28 places round it loses in a minute, standing or (`--down`) on its knees, for "no safe spot"; `--hits`: its damage scale, to try another; `--wing`: with a wing called; `--plan`: so many of the Keep's guns, or the gantry's beam gun (1) and a turret (2), shot out first; `--launchers`: the secondaries flown (one seeker); `--set`: numbers of its own attacks tried without touching the source. For any change to
  `src/sim/walker*.js`.
- `node tests/tools/diverfight.mjs [--who never,average,good] [--sectors 5,8,12] [--fights 24] [--ships a,b] [--guns a,b] [--plan guns,vents] [--by] [--hits n] [--wing] [--jobs 4] [--set spout.damage=30,flinch.share=0.3]`:
  how the diving warship's fight goes, as `walkerfight.mjs` for the walkers (its hands: `tests/diverkit.js`); `--spots [--gone 1]`: what a ship circling at each of 28 places round it loses in a
  minute. After any change to `src/sim/diverattacks.js` or `diverfight.js`.
- `node tests/tools/fortfight.mjs [--who never,average,good] [--sectors 5,8,12] [--fights 24] [--ships a,b] [--guns a,b] [--plan fans,guns,farm] [--by] [--launches] [--without rammer] [--hits n] [--wing 2] [--jobs 4] [--set flak.damage=20,launch.up=6]`:
  how the sky fortress's fight goes, the same way (its hands: `tests/fortkit.js`); `--spots [--gone 1] [--blind] [--sky 0]`: what a ship circling at each of 40 places round it loses in a
  minute. After any change to `src/sim/fortattacks.js`, `fortlaunch.js` or `fortfight.js`.
- `node tests/tools/surfacefight.mjs [--hands weak,average,good] [--biomes ...] [--sectors 5,8,12] [--seeds 12] [--from 1] [--held rival1] [--wing] [--rows] [--read <file>] [--against <file>] [--by]`:
  whole ordinary planet surfaces flown by scripted hands to their last target: time, what lands, how often it would down them, ships met, by biome
  and sector; `--rows` and `--against` set two checkouts side by side. Run it for any change to what flies or stands on a planet (no band covers
  one) and keep each median within 10%; many seeds by `npm run remote`.
- `node tests/tools/wardenflight.mjs [--biomes rocky,ice,...] [--planets 20] [--from 1] [--seconds 60] [--sector 8]`: wardens on many
  planets with somebody passing round them: on how many one keeps a site, how many wait where the ground hides them, the least room
  under one, how far it goes from its site, what it fires. For any change to `src/sim/warden.js`, a planet's ground or its sites.
- `node tests/tools/wardenfight.mjs [--how chase,round,over] [--guns pulse,scatter] [--second seeker] [--hands average,good] [--sector 8] [--seeds 8] [--try hull=80,turn=0.3]`:
  one warden fought alone by a scripted hand that flies straight at it, round it or over it: how long it lasts and what it lands; `--shots`: the share of
  its bolts that land on somebody who flies straight and who turns, by distance (`--role gunboat` for another's); `--wing`: what a beacon's wing does to it. For any change to its numbers.
- `npm run film -- small-space <out folder> --sound`: a mine asleep, awake and blowing, the pickups, a warp gate from afar to through it, a convoy with
  both freighters, each shot up, 53 s. `npm run shot -- small-things --gpu` (mines, yours too, pickups, the gate open, dead and as a hole) and `-- convoy-look --gpu`
  (the freighters, shot up and lost); `npm run gpuframe -- --scenes gate,freighters`; the two freighters alone: `docs/mockups/freighter/built.js` (draw.mjs).
- `npm run film -- old-capital <out folder>`: the ship you left fighting you with all you bought for it, 47 s: the side screen, its jump in and its crew's line, its
  plates and platforms, a plate shot off, its drones, its fall. `npm run shot -- old-capital` (it beside one nobody improved and a scarred one), `-- old-armed` (in a
  battle, all of it out); `npm run gpuframe -- --scenes raidnearbastion,raidold,raidscarred,oldbattle`; what it is worth against you: `--foe none|half|all` of `fleetwar` and `raid`.
- `npm run film -- planet-warden <out folder>`: a warden waiting, rising, its plough struck, gone over, felled, and the other two sides', 48 s.
- `node tests/tools/grazerflight.mjs [--biomes rocky,ice,...] [--planets 35] [--from 1] [--seconds 60]`: pairs of grazers flown over many planets,
  with somebody passing over and with somebody on their tail: how many flew into the ground (it fails on one), the least room under them, how
  low they keep, how often they pop up and fire. For any change to `src/sim/grazer.js`, the pull-up or a planet's ground.
- `node tests/tools/sitefight.mjs [--guards plain,dealt,all:<role>] [--sectors 7,9] [--hands average,good] [--heed] [--flit] [--leave <role>]`: what a
  planet's ground guns land on a scripted pilot and how long its sites take to clear, with the stand-ins and without
  them (see that file); for a new ground defence or a change to one.
- `npm run shot -- fortfight --gpu --sheet` (BIOMES=city,lava,gas) and `npm run round -- docs/mockups/sky-fortress/fort.js <out>`: the sky fortress fighting, each attack,
  hurt and breaking up. Tab+` over a city, lava or the gas giant brings it. Its fight, met, woken, fought from over it and from under it, its core and its end: `npm run film -- fortfight <out>`; what it launches: `fortlaunch`.
  hurt and breaking up. Tab+` over a city, lava or the gas giant brings it. Its fight, met, woken, fought from over it and from under it, its core and its end: `npm run film -- fortfight <out>`.
- `npm run film -- forest <out folder> [--seed n]`: the forest world from orbit, over its wood, through the crowns, in the mist, by the saw yard's truck, a herd, a site
  attacked, the elder, 58 s. `npm run shot -- forest` (`VIEWS=mid,sun BIOMES=rocky HIGH_ONLY=1`): it from three heights and more, High and Low.
- `npm run film -- forest-run <out folder>`: a run's forest: its ball in space, down through the clouds, low over the wood, a site fought from your seat, a convoy, a great walker, 47 s.
  `npm run shot -- forest-card`: a forest on the route's map, and its card.
- `npm run film -- gas-giant <out folder>`: over the gas giant's sea of cloud, between its works, at boost, into the cloud and out, 46 s.
- `npm run film -- gate-attacks <out folder>`: the Gate's first seven attacks, each from aside with what is safe marked, then from the pilot's seat, and a hit, 52 s.
- `npm run film -- gate-heart <out folder>`: the Gate's last two stages as a pilot fights them, its two changes and its end. `npm run gpuframe -- --scenes gategeysers,gatemills,gateflower,gatewhole` times its fires.
- `npm run film -- last-boss <out folder>`: the Gate, the story's last boss: its five shapes, the changes between them (the first two at twice their speed), the wall and both barrels, 34 s. `npm run shot -- last-boss --gpu --sheet`: each stage
  as its design is drawn, its gaps closing, far off, and its great fires.
- `for p in 1 2 3 4 5 6; do npm run film -- last-fight <out>/$p --part $p --sound --mb 9.5; done`: the whole last fight from the game in six films (the Gate twice, the wreck, the jump, the end of the road, Communion and the last pass), named as each thing comes, under 13 MB each; the ending after it is `last-sector`.
- `npm run film -- last-sector <out folder> --sound`: the story's last sector as its pilot sees it won, from their seat in one take: the last pass, the hatch, aboard, the beacons, the gate, the ending's page and on, 58 s. `npm run shot -- lastsector --gpu`: the same in stills, with its card, the Gate's page and the log (`NOSIDE=1`: the page of a pilot of no side). `story-shape` and `story-title`: drawings of what the story might leave in the sky and behind the title, not in the game. `npm run gpuframe -- --scenes lastsectorroad` times its road out.
- `npm run film -- rival-cruisers <out folder>`: a navy's cruiser at the head of a wave, the Bombard then the Vigil, 56 s (each alone: `bombard-wave`, `vigil-wave`).
- `npm run shot -- rogue-cruiser-back --gpu --sheet`: the rogues' cruiser as it comes back (`src/gen/shipkit/roguecruiserback.js`), new and with each kind of plates in a row, from every side; `rogue-cruiser-returned`, `rogue-cruiser-returned-seat`: in its fight. `npm run gpuframe -- --scenes roguecruiserback`: its frame.
- `npm run film -- rogue-cruiser <out folder> --sound --mb 18`: the rogues' cruiser as the game flies it, as you fly and shoot at it, in three parts: come with a rogue raid, gliding round you with single attacks; under 40% in pairs, and running at 15%; back after three escapes, with its stripes, plates and cages, 66 s. For a change to its flight, attacks or look.
- `node tests/tools/surfacefight.mjs [--hands weak,average,good] [--biomes ...] [--sectors 5,8,12] [--seeds 12] [--from 1] [--held rival1] [--above whole|spent|broken (their satellite as you left it, with --held)] [--wing] [--straight] [--airfield none|first|last|comes] [--rows] [--read <file>] [--against <file>] [--by]`:
  whole ordinary planet surfaces, a gas giant's (`--biomes gas`) too, flown by scripted hands to their last target: time, what lands, how often it would down them, ships met, by biome
  and sector; `--rows` and `--against` set two checkouts side by side. Run it for any change to what flies or stands on a planet (no band covers
  one) and keep each median within 10%; many seeds by `npm run remote`.
- `npm run film -- gas-giant-fight <out folder>`: a sector's surface over the gas giant from your seat: the works struck, hiding in the cloud, too deep and the climb, a bolt, the gate.
- `npm run film -- gas-giant-life <out folder>`: what floats over the gas giant besides its works, and its guards: past each, the racks let go, an Anvil and Forks fought, a balloon and a barge shot down.
- `npm run film -- walkers <out folder>`: the three great walkers walking, firing, kneeling and falling on desert and ice, 40 s.
- `node tests/tools/crawlerhands.mjs [--ways rush,missiles,guard,late,never,idle] [--seeds 1-6] [--seconds 200] [--sector 8] [--side compact] [--hands good]`: what the ground war's command crawlers cost and are worth, flown by
  scripted hands: one that goes straight for theirs, one that does with missiles alone, one that breaks its guard first, one that never does, one that does nothing: hulls lost, when it fell, how long yours stood, vehicles and places won (see that file).
- `node tests/tools/warshells.mjs [--seeds 1-16] [--sector 5] [--side compact] [--marks 2]`: where the tanks' shells meant for a shield vehicle end: at its wall of light, in a hull past it or in the earth.
- `npm run film -- docs/mockups/ground-war/sizes/scenes.mjs <out folder> --stills --at 0.5 --pictures 1`: every kind of ground war vehicle of each navy in a line on the strip, from above and from low down, and both armies as a group; `--only mixed-ice,mixedfar-ice` (`desert`, `rocky`, `forest`): both navies' among each other on that ground, near by and 460 off, for a change to their paint. `npm run round -- docs/mockups/ground-war/sizes/models.js <out folder>`: each kind near by, on one sheet.
- `npm run film -- vehicle-colours <out folder> --sound`: the vehicles' colours, 42 s: the front from low and from high, two weapons near by, from the seat, then an attack on Cairn by day and at midnight.
- `node tests/tools/warfight.mjs [--roles attack,push] [--sectors 3,5,8,12] [--hands weak,average,good] [--plans all,idle,stands,...] [--grounds desert,forest,lava,ice,rocky] [--seeds 1-16] [--set '{...}'] [--each]`: the battle on the ground flown to its end by scripted pilots (`tests/warpilots.js`), a row each: wins, length, lowest shield and hull, who broke what, when places fell. For the ground war's limits (its design, section 10); long ones by `npm run remote`.
- `npm run film -- ground-lands <out folder> --sound --mb 12.5`: the battle on a lava, an icy and a rocky world, 48 s. `BIOMES=lava,ice,rocky npm run shot -- groundlook --gpu --sheet`: each from near the ground, from 200 and from 400 up (`PITS=1`: and a great pit); `npm run gpuframe -- --scenes groundlava,groundice,groundrocky` (and each with `low` behind it): a frame of them.
- `npm run film -- front-run <out folder> --sound --mb 12.5`: a battle met in a run, 52 s: its mark on the map, the fight above, the way down, the battle, the win and its pay. `npm run shot -- front-run --fonts --sheet`: the same map, comms, books and the guide's Ground war pages.
- `node tests/tools/roguepay.mjs [--sectors 5,8,12] [--hands average,good] [--side compact] [--routes 24] [--from 1] [--alone] [--like] [--only rogue|ordinary] [--each] [--set '{"run.js":{"ROGUE_WEIGHT":1.6}}']`: rogue space's card beside the ordinary one it stands for, both flown
  by scripted hands, space and ground: time, what they lose and to whom, how often they would have died, credits a minute. `--set` tries numbers.
- `node tests/tools/rogueruns.mjs [--runs 1500] [--sectors 12] [--sides compact,hegemony,bloom,none] [--base <another checkout>]`: how often a run is offered rogue space's card, by
  sector and by who flies; `--base`: every deal beside that checkout's, for anything else on a route that moved. For a change to the card's odds or to how routes are dealt.
- `node tests/tools/groundruns.mjs [--runs 1500] [--sectors 10] [--sides compact,hegemony] [--root <another checkout>]`: how often a run meets a battle on a planet's ground and a great walker, by sector and by whose space it is, and the credits its sectors are worth: runs of cards drawn at random, nothing flown. `--root` deals them by another checkout's cards, for before and after.
- `node tests/tools/warform.mjs [--seeds 1-6] [--seconds 200] [--waves] [--role push] [--side compact] [--sector 5] [--calm] [--over] [--marks n]`: how the two armies on the ground stand, fire and fall, a line a seed: how lined up they are, rounds in the air (the ground's, at whoever flies, the ships'), who flies, great shells at once, salvos of rockets, losses, hulls in each other, how long one stood barred, slopes, how far the front went, posts that changed hands, how many more posts were yours at the end (`won`), for each army's wall of light how long it stood, how often it burst and what it stopped, the pairs of great rockets sent and blown up on their rails, and an arc gun's strokes, those that leapt and the leaps.
- `node tests/tools/warwalkerhands.mjs [--who weak,average,good] [--walkers siege,keep,gantry] [--seeds 1-8] [--sectors 5,8] [--from 150] [--alone]`: the great walker that leads their army fought by scripted hands with the
  battle going on round them: won, lost, how low it brought them, how long it took, and what part of the harm was the walker's, their ground's and their fliers'; `--alone`: the same hands on the walker's own ground. `warform.mjs --walker siege|keep|gantry|any`: what one does to the battle
  (`--busy`: somebody keeps it at them; `--fell s`: it is down at `s`). `npm run shot -- groundwalker --gpu --sheet` with `WALKER=siege|keep|gantry`: out of the haze, its strike, at its knees, its fall. `npm run gpuframe -- --scenes groundwalkerless,groundwalker,groundwalkergantry,groundwalkerknees`: a frame without and with one.
- `npm run film -- ground-vehicles <out folder>`: the Compact's vehicles and both navies' rocket rack near by, a salvo walking over a line, and one at you, 50 s. `npm run film -- vehicle-kinds <out folder>`: each kind of both
  armies from 150 up with a number and no name, for somebody who has not seen them to say what each is: add a kind there with each new vehicle.
- `npm run film -- ground-rockets <out folder>`: the great rockets and the arc guns of both navies: rising, landing, shot on their rails, one turned inside, two strokes and one broken from behind, 46 s.
- `npm run film -- ground-war <out folder>`: two armies over a strip of desert and the war round them, from the haze down to among the tanks, you on a column, a post falling, 51 s. `npm run shot -- groundwar --gpu --sheet`: the same in six stills.
- `npm run film -- ground-front <out folder> --sound --mb 12.5`: one battle on a front line from the drop to the gate, 59 s: the lines meeting, a post's guns broken, the way opening, a dropship, the sky, the walker, the end. `npm run shot -- groundfront --gpu --fonts --sheet`: its display, a dropship from each height, a post falling, won and lost. `BIOME=desert|forest SUN=low|high QUALITY=high|low npm run shot -- groundlook --side compact|hegemony --gpu --fonts --sheet`: how a battle looks from the seat and from above, for any change to that.
- `npm run film -- cairn-tanks <out folder> --sound --mb 12`: a squad out of its dropship, stopping short of your wall, shooting it, breaking it, driving in and stopping at the tower, 43 s; `--stills --only wall,side,seat,tower`: where they stand, there and at the tower, for a change to that.
- `npm run film -- cairn-shield <out folder> --mb 12`: the shield vehicle in an attack on your base: out of each navy's dropship, on its way up with a siege gun behind the light, before your wall, from the front, from above and from the
  side as you fly, your guns on what it stood before, and by night. `npm run gpuframe -- --scenes baseshield,baseshieldbare`: its wall so near that it fills the view, and the same with none, for a change to how it is drawn (`src/render/walls.js`).
- `npm run film -- ground-war-air <out folder> --mb 11`: ground and air as one battle, mostly from the seat: down through the fight for the sky, one falling, a bombing run of each side, low over the armies, 53 s. `npm run gpuframe -- --scenes groundair,groundairlow`: a frame with that air full and five going down. `--scenes groundheavy`: a great rocket leaving near by as an arc gun strikes. `--scenes groundcrawler,groundcrawlersmoke`: their command crawler near by, its guard's wall up, and in its smoke.
- `npm run film -- ground-crawlers <out folder> --mb 11.5`: both armies' command crawlers: whole, flares, the wall coming round, parts shot off, smoke, the end; then yours in trouble, 50 s. `npm run shot -- groundcrawlers --sector 8 --gpu --sheet`: the same in ten stills.
- `npm run film -- ground-guns <out folder> --guns <role,role>` (was `groundfilm`): ground defences as a player meets them,
  `--slow` to see what they do, `--near` each gun close by as well (see `scripts/film/scenes/ground-guns.mjs`).
- `npm run basetable -- [--branch b] [--by bloom|navy] [--kinds ground,space,both] [--sizes assault,siege] [--sectors 5,8,12] [--hands away,weak,average] [--sat] [--seeds 1-24] [--set '{...}'] [--against figures.json] [--from <log or folder>] [--yes]`:
  the base's strength table in one command (`scripts/base-table.mjs`): the `basefight` sets flown on GitHub, their parts joined, won of fights by hand, place, size and sector, marked outside the
  limits the band tests hold, with the change since an earlier run (`*`: over two standard errors). `--from` tabulates a finished run again without flying it.
- `node tests/tools/basefight.mjs [--by bloom] [--kind ground|space|both] [--hands ...] [--bases ...] [--sectors ...] [--sizes raid,assault,siege] [--seeds 1-16] [--ships all] [--wing] [--stays] [--plus none,flak:3,garage:light|mixed|heavy] [--all none,flak] [--way ground,above,up,once,between] [--without-destroyers]`: the attack on your base flown to its
  end many times by scripted pilots: how often it is won, what it breaks, the tower's hull left, how many dropships land and who shoots down the rest, the base's share and what more of a
  defence is worth (see that file); for any number of that fight. `--way`, for `--kind both`: where the pilot is, all through or by turns. `--without-destroyers`: a navy's destroyer, which comes from sector 7, stays away. Many fights: `npm run remote -- basefight`.
- `node tests/tools/baseharm.mjs <bloom|navy> <weak|average|good> <raid|assault|siege> <sector> <seeds, 1-12> [ground|space|both]`: what hurts the pilot in that fight:
  harm a minute by who did it, that of the last 15 s of those shot down, and how each fight ended; for why a hand loses where `basefight.mjs` says how often.
- `node tests/tools/basewhose.mjs <none,empty,light,mixed,heavy> <raid|assault|siege> <sector> <seeds, 101-116> [ground|both] [satellite's level]`: whose harm falls on what in that fight with
  nobody flying (your guns, wall, tower, ships, the Garage's vehicles) and what of it is mended, a column for each load of the Garage; for why a base holds oftener where `basefight.mjs` says how often.
- `node tests/tools/spacewhose.mjs <navy|bloom> <assault|siege> <sector> <seeds, 101-112> [satellite's levels, 0,4] [base: full] [hands: away] [gun: pulse]`: the same question of the attack in space, with nobody flying or one of the hands: who shoots down the pods or dropships, the great ship and the
  raiders, what the great gun is at, how often the satellite is struck and broken, a column for each level of it; a second or two a fight.
- `node tests/tools/stalkerseen.mjs [--hands weak,average,good,away] [--sectors 8,12] [--bases usual] [--seeds 8]`: how often a stalker gets out of its dropship,
  shot down or landed, crouches and leaps your wall in that fight, and how long it lives; for a change to when they come or their numbers.
- `node tests/tools/basepace.mjs [--runs 600]`: how often your base is attacked, by pilot and length of run, what a skipped attack breaks and
  what fixing it costs against the pay of defending, and what ten runs of skipping cost; for a change to what brings one or to any price of
  the base. The model is `tests/basepacekit.js`. Its last table: how often an attack breaks the trade port
  and what mending that costs beside what it pays, by the yard.
- `npm run film -- space-nature <out folder>`: rocks of three stuffs from the seat and shot till they break, a giant's rings down to their rocks, a comet, a nebula and a fight in one, 58 s;
  `KINDS=sectors,rocks npm run shot -- floating --gpu --sheet`: what floats in space, still, sector by sector. Rocks are `src/render/stones.js` (a field's own by `takeStones`, one apart by `createStone`), checked against the sim's sphere by `tests/stonesgpu.test.js`.
- `npm run film -- refill-and-sirens <out folder>`: both navies' great rockets and rocket racks firing and filling up again, and Cairn's sirens as an attack begins, by day and night, 35 s.
- `npm run film -- cairn-reacts <out folder>`: the city as an attack begins, in it, won, in feast and hurt, 52 s. `npm run shot -- cairnalarm --gpu`: the first 30 s of an attack and after it is won, by day and night, from two places; `cairnreacts`: calm,
  feast, hurt, fallen. `npm run gpuframe -- --scenes basefight,basealarm,portfight,portalarm,portcity,portfeast`: what the sirens' beams and a feast cost a frame.
- `npm run film -- outpost-levels <out folder>`: the same at levels II to IV, 48 s: each, one improved, a ship rising, the guns at raiders, a level lost, by night (`npm run shot -- cairnoutposts` with `POST=2,3,4,4burnt`).
- `npm run film -- satellite <out folder>`: the satellite over Cairn, 37 s: round each level, its great gun, its jaws, from the strip by day and night. `npm run shot -- satellite --gpu --sheet`: each level in Cairn's
  sky, View city and its place on the base's screen (`SATVIEW=near,far`: in space). `npm run gpuframe -- --scenes basesky,basesat,skyfight,satfight,nosatspace,satspace`: what it costs, each pair without and with it.
- `npm run film -- cairn-outposts <out folder>`: the outposts, 48 s: the four hills, one bought, its plane to Cairn and back, the shield, a raid, burnt, mended. `npm run shot -- cairnoutposts --gpu --sheet`: one
  whole, burnt and mended by day and night; `cairnmap`: on the build map. `npm run gpuframe -- --scenes postcity,postfight,postnear,postbare`: four of them, one burnt; `postbare` is `postnear` without.
- `npm run shot -- cairngarage --gpu --sheet`: the Garage at Cairn, its levels, hurt, broken and mended, by day and night, from five places (`GARAGE`, `GARAGEVIEW`, `GARAGEHOURS` for some); `npm run shot -- cairngaragescreen --gpu --sheet` (`--size 900x620`): its panel on the base's
  screen. `npm run film -- garage <out folder>`: 58 s of it. `npm run gpuframe -- --scenes garage,garagelift,garagecity,garagebare`: its frame, six vehicles in, beside the same view without. `garagedrive,garagedrivenear` with `--passes`: all six driving out. `npm run film -- garage-out <out folder> --sound --mb 12`: they drive out and home, 58 s; in the console `starwake.garageOut('west')` and `starwake.garageHome([1, 0.4])` send them. In the dock Shift+G puts it on sale.
- `npm run film -- cairn-port <out folder>`: the trade port, 56 s: its five levels, the piers, the bulker, night, a raid. `npm run gpuframe -- --scenes basecity,portcity,basedrop,portdrop,portbare,portview,basefight,portfight`:
  the frame of the base with a port at V beside the same without; `npm run shot -- cairnport --gpu --sheet`: its stills, whole and broken, by day and night.
- `GARAGE=3 npm run shot -- cairngaragefight --gpu --sheet --side compact`: the Garage's vehicles in an attack on Cairn: out of the gate, at their posts, in the bay, a wreck, the way home. `npm run gpuframe -- --scenes garagefight,garagepost`: its frame with six out.
- `npm run film -- cairn-cruiser <out folder> --only comes,marks,shoot,gathers,lands,night,light --sound --mb 12`: their cruiser over Cairn seen from the ground, both navies, by day and by night: it comes, its marker, one shot down, one that lands. `npm run gpuframe -- --scenes basefight,basefightabove`: its frame. `tests/tools/basefight.mjs --kind both`: how many of its shots a base stops, and you.
- `npm run film -- cairn-both <out folder> --sound --mb 12`: that attack fought in both places: the ground, the climb, the cruiser's gun, the dive back. `cairn-both-run`: as a run comes to it: its card, where you begin, the fight begun above, the dive; `npm run shot -- basebothrun --gpu --sheet`: the same in stills. `node tests/tools/jumpframes.mjs --begin ground|space|alone`: the frames of the jump into it.
- `npm run film -- cairn-space <out folder>`: the attack on Cairn fought in space, 49 s: the way in, its ships rising, a dropship shot down, the cruiser's shot spoiled and landing, one that gets past, the end. `npm run shot -- basespace --gpu --sector 8 --sheet`: its moments from your seat and beside it (`BY=compact`: the Vigil). `npm run gpuframe -- --scenes overcairn,overcairnlow`: its frame, from where you fly and low over the island. `tests/tools/basefight.mjs --kind space`: how hard it is.
- `npm run film -- sat-below <out folder> --sound`: theirs over a planet and from under it, 58 s: the Bloom's great one, left whole, its marker and shot, a navy's firing on your army, one broken and its wreck on a gun.
- `npm run film -- satellite-both <out folder>`: your satellite in an attack on the ground and above at once, 55 s: ships up as you arrive, it struck and falling seen from the strip, the climb to it, the great gun's line down on a tank.
- `npm run film -- cairn-satellite <out folder>`: your satellite over Cairn, 59 s: bought, your ships there as you arrive, its guns, ships mending in its jaws, the great gun, its shield hit, broken. `npm run shot -- satfight --gpu --sheet` (`PARTS=claws`: a ship held in its jaws at each): each level in that fight, still;
  `npm run gpuframe -- --scenes satfightspace,satfalls`: what it costs in that fight, and falling, seen from Cairn; `node tests/tools/basefight.mjs --kind space --plus none,sat:1,sat:4`: what it is worth (`src/sim/satellite.js`).
- `npm run film -- cairn-forces <out folder>`: who fights in that attack, 60 s: two of your base's ships with you, the rest on guard, their fighters and each heavy ship near, those beside the dropships, the cruiser firing on Cairn. `npm run gpuframe -- --scenes overcairnfull`: its frame as the most of them are up.
- `node tests/tools/yardpaper.mjs [--sectors 6,8] [--off]`: the walker yard on paper (the ground war's design, section 8): how long each way of taking
  it lasts and how many gun-seconds of the ring it meets, low and high, for two ships; for a change to the yard's hulls, shutters or what sees you.
- `node tests/tools/nightfoes.mjs [--side compact] [--hours 0,18.6] [--far 60,150,300,500] [--foes 4] [--shots <dir>]`: how far the enemies attacking your base
  stand out from what is round them at each hour, beside noon, fliers and vehicles, for a change to the hours' light or to how an enemy is lit (see that file).
- `npm run film -- starfall <out folder>`: the mystery ship in the Shop as chapters are done and as it is won, then Starfall from your
  seat and from near. `npm run shot -- starfall` is the shell filling, full and falling with four guns, `starfall-many` one let go at nobody, one, three and six foes at level 1 and six at level 5, `npm run shot -- mystery-ship`
  the Shop and Loadout from no chapter to won, `npm run shot -- starfall-card` its card at levels 1, 3 and 5, and `npm run gpuframe`'s scene `starfall` what a full shell costs in a fight.
- `npm run film -- capital-own <out folder>`: the upgrades only the Compact's capital has, 47 s: bought in the tab, your shield far from the ship and near it (Shelter),
  shot down in a battle and in its bay (Pull-back), out again. `npm run shot -- capital-own` is the tab alone.
- `npm run film -- two-guns <out folder>`: the relic of the story's third chapter beside your ship, 53 s: joined, a lean, a turn, a shot, the blast, a boost, left
  alone, with the wingman drone on two more ships. `two-guns-ships --stills`: from your seat in every ship, the drone out, a row each: for where the guns stand.
- `npm run film -- story-hard <out folder>`: the hardest moments of the story's first three missions, 46 s: the ambush on the road, the reactor stopped by fire,
  the Reaver, the wound cut open again, the standoff's pack and its last strike.
- `npm run film -- standoff <out folder>`: the story's third chapter, 59 s: the two warships as you arrive, a strike beaten, their guns heating,
  one held just short of firing, both standing down and turning away; then the peace lost.
- `npm run film -- basefight <out folder>` (was `basefilm`): the attack on your base on the ground, a film of 56 s with
  captions: the way in, dropships on two sides, your guns, a raid, the wall, a tank at the tower, the win, the fall.
- `node tests/tools/killtime.mjs <role>[:plates],... [<src folder>]`: how long a raider takes to kill in the sim, by gun
  and by how steady the pilot's aim is, for a change to its size or flight, which the curve cannot see (see that file);
  pass another checkout's `src` to compare. `--hits`: each gun's hit rate and damage a second landed at 100, 200 and 400.
- `node tests/tools/crescentfight.mjs [--sides none,compact,hegemony] [--sectors 3,6,10] [--hands weak,average,good,full] [--ships wayfarer|all] [--wing 0] [--seeds 24]
  [--whole] [--alone] [--at hull] [--hull 1] [--taken] [--rival bloom|compact|hegemony]`: a boss-less rival sector's last wave, which that
  side's cruiser leads (`--rival`: whose space, so the Crescent, the Vigil or the Bombard), by a scripted pilot: how often won, its time and
  pay, how long the cruiser stood, what broke it and how many the Crescent woke, for a change to one or its wave (see that file); in a checkout without it, the wave as it was.
- `node tests/tools/cruiserclear.mjs [--designs vigil,bombard,crescent] [--ways through,hiding,round,over,planet] [--seeds 10] [--from 1] [--seconds 180] [--call wreck|away|nose] [--bare]`:
  how a cruiser that leads a wave gets round what is in its way, a dead ship you fly in or a planet you are behind: the least gap of its whole
  hull, how long it stood still, and whether its lanes stop on the wreck's walls. For a change to how one flies (`ring.js`).
- `node tests/tools/pieces.mjs duel|sector [--roles gunboat,frigate] [--hands average,good] [--sectors 4,8,12] [--seeds n] [--from n] [--aim middle,gun,engine] [--shares 0.7]`:
  what the pieces shot off a gunboat and a missile frigate (sim/pieces.js) do to a fight: the same fights with them and without,
  time, hull lost and pieces off a ship, for a change to a piece's share or what losing it does (see that file).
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
- `node tests/tools/homeown.mjs [--own none,veil,oldcodes,veil+oldcodes,grown] [--hands average,weak] [--sectors 5,8,12] [--seeds 16] [--near]`: what the
  upgrades only the Hive-ark has, or its parts `grown`, do in a Bloom pilot's home sector, the same flights with each set (cleared, shot down, what is lost a minute, missiles that lost you).
- `node tests/tools/regrowth.mjs [--broods h,hh,...] [--hands average,good] [--sectors 5,8,12] [--seeds n]`: what buying a
  fallen creature back does in a Bloom pilot's home sector, paired flight by flight (time its creatures are out, falls, kills).
- `node tests/tools/broodmargins.mjs [--held a,b] [--each] [--regrow same|late|never]`: how near each difficulty band every brood comes, in seconds
  (`--regrow`: one fallen and bought back, in minutes, with an 8 GB heap), for tuning its numbers (see that file); `tests/broodbands-*.test.js` (and `broodregrow-*`) stay the authority.
- `npm run t -- <test file or pattern> ... [node --test options]`: those test files, each in its own process, side by side; only a summary, every
  failure in full and a log's path. A test file slow here (over a minute) is said, with the GitHub way, and run all the same.
- A timing test holds each figure to its limit with `held(name, figure, limit, detail)` (`tests/benchkit.js`), which prints both on a pass or
  not. `npm run t`, `test:queue` and `scripts/land.sh` (in its last lines, merged or not) name those within 5% of their limit, a line each,
  one over in a first round and under in a later one among them: look at those before they stop a landing.
- The pool of test slots (`scripts/test-slots.mjs`): one for every checkout on the machine, two fewer slots than cores (`STARWAKE_SLOTS`).
  `t`, `test:quick`, `test:queue` and check-pr take one a test file; a timing test has the pool to itself; a landing's (branch `land-<n>`) go
  first; a dead process's slot is taken back. A run waiting says who holds it. Plain `node --test` takes none.
  A tool that flies fights takes one too, for each process that flies them (`await holdSlot()` at its top, or `fightSlot()` in what
  spawns its `--one` children; a new such tool does the same); none on GitHub or under a test. A tool may hold for long, so once a
  timing test has waited two minutes no further tool starts, while tests go on until the tools there are have ended.
- `npm run shot -- --check [scenario ...] [--side ...] [--sector N] [--size WxH]`: every scenario of `scripts/shot-scenarios.mjs` (or those
  named) played through with no picture, on the real GPU, three browsers side by side; ends with those that threw, wrote `console.error` or
  did not reach their state, exit code 1 if any. For a change that could stop the picture in a state no test draws (a material, a shader).
- `node scripts/check-pr.mjs <n>`'s line "clashes with open PRs": the other open PRs a merge with this one would conflict in, and the
  files, leaving out those that conflict with main already.
- `node scripts/check-pr.mjs <n>`'s related tests: first, past its two minutes, the quick files that walk a table the PR changes
  (`Object.keys(ROLE_STATS)` and the like) and, where it changes `view.js`, what `buildView` calls or what those draw with under
  `src/render`, `tests/warmup.test.js`; then the changed test files; then those that import by name an export whose body, or a
  function of its file that it calls, the PR changes, the rarer the name the sooner (the quick ones of them are begun for a
  minute past the time; those not run are listed: "read what changed, NOT run"); then those that name a role, boss or item whose row or own file of `src/sim` it
  changes (quoted or as a property or key; a name over 40 test files use is passed over, and said so; those not run are listed: "compares
  what this PR changes"); then the nearest importers.
- `node scripts/check-pr.mjs <n> --slow`: the longer test files that read an exported name the PR changes (a name gone, a table with a new row that
  a test walks), the eight most telling, run on GitHub and waited for: before a landing. Without `--slow` they are only named.
  A PR that lays a planet's surface out anew runs every test file that makes one (`surfaceTests`, found by what they build): the
  quick ones here (some 130 to 140, eight minutes); the slow ones (some 40 to 50) are named, its timing tests too, to run here.
  Past twelve files `--slow` runs none and says so: the whole suite (`npm run test:queue -- --remote`, in the PR's checkout) is sooner done.
- `npm run remote -- testfiles --branch <b> -- <name or tests/<name>.test.js> [...] [--times n] [--only <pattern>]`: a few test files on GitHub without the
  whole suite, for one that passes here and fails there (a timing test, a layout; see `tests/tools/testfiles.mjs`).
- `npm run bands -- [--branch <b>]`: the curve harness's band files (`tests/curve*.test.js`, `bloomspace`,
  `territorywaves`, found by name; not the base, brood, front, ground or Switchblade bands) on GitHub for a pushed branch, in four sets of about the same time; at the end each set's passes and
  failures and each failing test's assertion line (see `scripts/bands.mjs`). Many minutes: in the background.
- `tests/waveweight.test.js`: what each role weighs in a wave (`WAVE_WEIGHT`) against its hull, shield and fire by
  `curvekit.js`; it names a role twofold off. **For a new ship, before any band is balanced.**
- `node scripts/ci-suite.mjs times <dir> ...`: how the suite is split over GitHub's jobs (64 shards, 16 at a time, the longest
  first and the last the shortest; by `scripts/test-times.json`, and
  `scripts/test-runs.json`, the runs each sample asked then, by which a sample made larger since gets more shares), afresh from the results of
  landing runs, five or so as machines differ by twice (`gh run download <run> -D <dir>`, kept three days), in a PR of its own: no other changes it. A file over four minutes is run in
  parts, cut between its tests; one whose time goes on samples (`tests/sample.js`: battles by seed, asked of as a whole) has
  its runs flown in shares and its tests asked once, of all of them. One new test that is long: make it a sample, or several tests.
  On GitHub each piece's time limit is ten times its usual time, 3 to 18 minutes (18 for one never timed).
- `node tests/tools/battleparts.mjs [--side hegemony,compact] [--hands unaided,average] [--seeds n] [--from n] [--jobs n] [--buy ... --way ... --rank n]`: where a fleet battle's
  result comes from: for each capital what its parts lose by kind, when each falls, the share of its defences and engines down, what is
  landed on it, and how often something falls that a repair mends, for a change to where a capital's parts stand (see that file; many seeds on GitHub).
- `node tests/tools/stepcost.mjs [--fight bought|battle|prism|meridian|bastion|base|ground] [--seeds 7,1] [--steps n] [--top n] [--lines f,g] [--under f,g]`, `--against <checkout or
  sha>`: what a fleet battle's step (or a squadron sector's with your capital, at its boss, or the attack on your base) goes on (its dearest functions, those of `--lines` line by line and what those of `--under` call, what allocates, how much there is of each thing), or
  the step timed here and there in turn beside the prism's fight, for a change meant to make it cheaper, or with `--whole <n> [--guns flak] [--size siege] [--kind both|space] [--way above] [--sat 4] [--hands average]` whole attacks on your base, in seconds a fight (without `--against`: what they go on); `--loops`: the functions compiled and thrown out over and over, which no profile shows (see that file).
  The times are for GitHub (`npm run remote -- stepcost`) or a quiet machine; run `simtrace.mjs` first.
- `scripts/restack.sh <worktree> <squash commit>`: for a branch stacked on a PR since squashed into main, merges main
  in without the false clashes (see that file). `scripts/land.sh A B` needs none: it takes a whole stack in one run.
- `scripts/lists.sh` (part of `land.sh` and `merge-pr.sh`): a list in `.gitattributes` with `merge=union`
  (`docs/backlog.md`) merges with both sides' lines; a PR GitHub calls CONFLICTING over such a list alone still lands.
