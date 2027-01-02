# The Bloom's attack on Cairn

Status: a design, nothing of it built. Pictures: `docs/mockups/bloom-army/` (**`units-sheet-3.jpg`: every unit as chosen**; `crescent-sheet.jpg`, its `README.md` and `FLYERS.md`). It builds on `2026-12-25-home-planet-design.md` ("home §" below),
`2026-12-26-ground-war-design.md` ("ground §"), `2026-12-28-satellite-design.md` and the Crescent's part of `2026-12-24-cruisers-design.md`.
*(Owner)*: said or agreed by the owner. *(Proposal)*: this page's idea, the owner may turn it down. *(Ruling)*: how a thing is done. *(Open)*: not settled. **Every figure is a first figure, to be measured**, unless it says it is today's.

## The owner's words

- "something else that differ from normal navy that attacks". "Yes pods is good". "We are doing the drilling of the pod instead of the drop ship design for Bloom side entirely".
- "Should it come from the cruiser? Adapt it so it can also launch pods on ground invasions? Make it a bit tankier so it survives if the user goes attack it first?" Then, of what is written in section 3: "Sure that works for the crescent".
- "make sure it comes with variety of ships". Of the flyers: "Make the gunner shoot more relentless. Striker blast is proximity too." "What does the shutter really do?"
- "I like the bell but I don't like the sac look on it. I don't want this unit to be a biped." Of a creature that rams or drills: "what does it really do? How do we animate it attacking physically?" So whatever attacks with its body is seen doing it.
- Of the units, 30 December: "The basic soldier - can we go with a floating look?" The flyers "should be only slightly larger than navy gunship"; "I like how the ships were drawn - can we just size them smaller?" "Make sure they are in typical bloom colors". "And yes agreed on your designs."
- **Turned down, never to come back:** the runner; a giant; growth on buildings; a Bloom carrier or drop ship; animal shapes; machines taken from the navies; anything fleshy, wormy, insect-like, frail or needle-like; wheels and sleds ("too mechy"); busy legs; earth that moves along with a burrower.

## 1. In short

A navy lands three heavy vehicles at a time in one or two places, and you go there. The Bloom comes down **on every side at once**: shells that fall burning, drill themselves in, stand a moment and open, and out of each comes a pack of small hard soldiers, the bells.
Each is weak; there are always more. Its cruiser, the Crescent, brings most of the shells on the inside of its horns. You stop it at four moments: a pod in its seat, a pod falling, a pod drilling, the bells on their way.

| | A navy | The Bloom |
|---|---|---|
| Where to be | at the landing ground: one or two, told ahead | everywhere: choose which pods to meet, leave the rest to your guns |
| When to shoot | 25 s of glide and landing, a shield to wear down | about 5 s in reach as it falls, 4 s as it drills, then the pack in the open |
| What to shoot with | whatever breaks heavy hulls | anything that sweeps or bursts, or one steady gun going from bell to bell |
| Its cruiser | a gun that must be spoiled, shot by shot | a load that gets smaller: every pod shot in its seat is a pack you never meet |
| After the landing | the dropship flies on and presses the tower | an empty shell; the pressure is numbers, and the flyers |

## 2. When it comes, and how it is told

- **Why today it does not**: `src/sim/baseattack.js` `angered` lets only `NAVIES` (the keys of `CAPITALS`: compact, hegemony) be angry, "it has nothing to land".
- **What brings it** *(Proposal)*: clearing a sector the Bloom holds (`territory.kind` `rival`, `sides[0]` `bloom`), by whatever is in it: that covers its Crescent and its Hive-ark too. A border does not. Never against a Bloom pilot *(Ruling: `by !== side`, as for a navy)*.
- **The chance of an attack at each sector stays as it is** *(Owner)*: `ODDS`, `ATTACK_FROM` 5, two sectors to gather, `BETWEEN`. One anger is owed at a time and the first stands, as today. What does change: a navy's pilot now has two enemies to anger, not one, so a run may owe an attack sooner.
  `tests/tools/basepace.mjs` says by how much; skipping every one must stay under the 15% of a run's earnings ground §13b sets. If it does not, the Bloom's anger counts one time in two.
- **The front line's push** (`PUSHED`, `campaign.js`) is between the navies: for the Bloom it counts as 0 *(Ruling)*. Sizes are drawn as today (`drawSize`): the first of a save a raid, sieges from sector 8, none after a siege.
- **Told** as any attack: `The Bloom is coming for Cairn`, the size, the place, the minutes. The Radar station: I how many pods; II which sides the first ones fall on, and that it goes for your satellite; III a sector sooner. The next wave: `MORE PODS · NORTH, WEST`. Nothing new in the middle of the screen.
- **The base wears plum and acid green** on the map while the Bloom is coming. No growth on it, then or after *(Owner)*.

## 3. The force: pods

**It is as strong as a navy's attack of the same size and sector** *(Ruling)*: twelve bells are one dropship's three vehicles (drops from today's `SIZES`).

| | Raid, sectors 5 to 7 | Raid, 8 on | Assault, 5 | Assault, 6 and 7 | Assault, 8 on | Siege, 8 on |
|---|---|---|---|---|---|---|
| A navy's dropships there today | 2 | 3 | 3 | 4 | 6 | 9 |
| Pods, of them on the Crescent | 6, 0 | 6, 0 | 12, 8 | 12, 8 | 12, 8 | 18, 8 |
| Bells a pod, in all | 4, 24 | 6, 36 | 3, 36 | 4, 48 | 6, 72 | 6, 108 |
| Waves (*italic*: off the ship) | 3, 3 | 3, 3 | 4, *4, 4* | 4, *4, 4* | 4, *4, 4* | 4, *4, 4*, 3, 3 |

So **the Crescent always comes with all eight seats full** *(Owner: eight)*, and the first wave is already falling as you arrive *(Owner)*. A siege has pods after the ship's: with it gone, two waves are still to come. In both places at once the same five, by the clock: 80 s from one to the next.
It is the same number of pods wherever it is fought; the ship's own two shares (`ABOVE_WORTH`) are for its pay alone *(Ruling: it has no gun to do harm with)*.

**One pod's life**

| | On the ground | In space |
|---|---|---|
| Lights up on its seat | 1.3 s, its seams lit, then it lets go | the same |
| Falls | 9 s as a pale spark with a thin line of fire, over the clouds and out of reach; then 5 s in reach, steep, burning | along a lane from its seat to Cairn's air: 12 to 15 s; one that comes alone from further out, 26 s |
| Lands | drills itself in, 3 s; stands with its seams beating, 1 s; bursts open; its bells climb out 0.6 s apart | it is through: section 4 |
| After | an open shell, harmless; it sinks and is gone after 25 s, its earth stays where it fell | |

- **Where** *(Ruling)*: on open ground beside one of the ten ways (`baseplan.js` `WAYS`), 330 to 480 from the tower: past the wall, among the outer guns. **On every side at once**: a side is where a way begins (`from`: east, north-east, north, north-west, west), and no two of a wave share one while another is free, so a wave of five takes all five.
  The south has no way in, for the strip's cutting and the cliff lie there: it stays free. Never on a gun or a building, nor inside the wall: the wall must stay worth its price *(Owner)*. Its place glows on the ground, a dull ring, for its last 5 s, and shows on the radar.
- **Its fall is never aimed at anyone** and hurts nothing it does not land on; whoever is under it takes 25.
- **What stops it.** In the air, whatever takes a flier: flak, pop-up guns, both batteries, beam towers, the outposts' guns, your ships and your squad. Landed, whatever takes the ground too: field guns, mortars, rocket carriers. Its hull is 90, a bell's 30, times the sector's (`difficulty.hull`). Shot down or broken before it opens, all in it are gone; opening, those still inside.
- **The satellite's great gun** (IV) takes a pack as it takes a vehicle: half the hull of every bell within 20, and they stand still for 6 s.
- **It has no shield.** A dropship has twelve times a plain one's (`basefight.js` `DROPSHIP_SHIELD`) so that most get down; a pod gets down by being quick and many. Aim: the usual base alone stops one in six, an average pilot half of those they go for.
- **A dome that is up**: no pod is sent to ground under it, and one that meets it bursts on it, all in it lost; the dome strains by the hull the pod had left.
- **No room, no pod**: at most 36 bells on the ground at once; one that would make it more waits on its seat, or in the dark *(Ruling: as a dropship waits today; a pod that waits is still to be won over)*.

## 4. The three sizes in the three places

Today's draw of the place stays (`drawKind`): a raid is ground or space, never both; from sector 7 half of the others are both. Paces and the minutes on the card are today's (`PACE`, `SPACE_PACE`, `baseboth.js` `PACE`; `minutesOf`).

| | Ground alone | Space alone | Above and below |
|---|---|---|---|
| **Raid**, 2 min | 6 pods in two waves, alone; most of its strength is flyers, all the time | the same 6 cross to the way down; no ship | never |
| **Assault**, 3 to 6 min | 4 pods falling as you come out of the clouds; at 60 s the Crescent stands in the sky, pale and far, and lets four go, then four; it leaves with its last | 4 on their way as you arrive; at 60 s the Crescent jumps in, goes round over the way down, and lets its eight go | the same attack, one clock: fight it where you like |
| **Siege**, 7 to 8 min | 18 pods, five waves, two of them after the ship's | the same; the ship must be broken | the same 18 in the same five; later units (section 6) come with the ship |

- **On the ground alone** the ship is out of reach, as every cruiser over Cairn is today, and no way up opens *(Owner)*. It has no marker, no shot and takes nothing off the tower: only pods come from it.
- **Won**: every pod settled, no bell left, and the ship broken (space alone), broken or gone (both), gone (ground). The flyers leave off or are fought out as a navy's are.
- **Lost**: the tower. Bells through the wall go for guns, buildings and the tower, a third of the packs each (`basevehicles.js` `JOBS`). `ON_TOWER` counts one at the foot as it does a tank: a pack left alone there fells it.
- **In space a pod that gets down** *(Proposal)*: every second one breaks one thing, and in an assault each takes an eighth of the tower, in a siege a twelfth, in a raid none. Today a dropship through breaks one thing and each of the cruiser's shots an eighth (`basespace.js`). The comms: `A POD IS DOWN · FLAK GUN BROKEN`.
- **In both places** the record of home §14 holds: a pod through from above lands below; you below, the ship's pods come by the clock and none is shot on the way. Bells left to the base fight it by the one rule of §14.3 (`createGroundAlone`), each pod what its bells are of a dropship's twelve. The raiders follow you through the clouds. The two base ships that go up with you go as today.
- **What a navy's tail does that the Bloom lacks**: dropships that press the tower after their squad is dead. The bells' own fire makes up for it. **One number to turn** in tuning: `BELL_FIRE`.

## 5. The Crescent with pods

Today (`src/sim/crescent.js`): it goes round the sector's middle at 700, hauls wrecks with four winches, bears three skimmers when there is nothing to haul (`crescentbrood.js`), throws thorns, charges. Hull 1,700, or its four winches. All of that stays.

- **Seats** *(Owner)*: eight, along the inside of its horns (`SEATS` in the mockup's `crescent-pods.js`), let go one by one from alternate horns. An empty seat stays empty. A pod can be shot on its seat; the harm it takes goes to the ship too, so no shot is wasted *(Ruling)*.
- **Half as much hull again, only when it comes with pods** *(Owner)*: hull and winches both times 1.5, or the winches would be the way round it *(Ruling)*. In its own sectors it stays as it is.
- **Its way** *(Ruling)*: over Cairn the sector's middle is the way down (`basespace.js` `OVER`), so its own round fits as it is, kept level, its bow to its way and its inner curve to the planet as it lets go. It never stands still, never turns on the spot. It comes in from 1,200 out on the side they come from.
- **Seen from the ground** *(Owner)*: the way a navy's cruiser stands (`cruiserabove.js` `ABOVE`, 30 degrees up) but farther off, 3,600, so that no gun reaches it from wherever you fly; small, pale, taken toward the sky's colour (`render/base/farair.js`), its pods thin lines of fire.
- **What stops what.** A pod shot: that pack. A winch: its line. The stern gate: no more flyers from it. A peak: a beam of its charge. The ship broken: the pods still seated burn with it. **Those already falling fall on, the bells fight on, a siege's last waves come all the same, and the attack's flyers and what it woke stay.** Its own brood goes with it, as today (`broodDies`).
- **Rushing it does not win** *(Owner)*: under half its hull it lets the rest go one every 4 s, breath or not, and begins no charge till its seats are empty *(Proposal)*. Held to: the ship broken as fast as a pilot can, about half of the attack's pods still land, and **it is the worse way for an average pilot, though it need not be a loss for a good one** *(Ruling, in place of "the usual base still falls")*. Flown (`shipward`, 6 fights at sector 8): 54% of the pods opened.
- **It charges** you or a wingman as today; with your satellite standing, the satellite one time in two *(Owner: it may)*. A hit counts as one of the cruiser's shots on it (`satellite.js` `strike`; I stands two, IV four). It lets no pod go from its winding up till it is no longer spent: those are the seconds to be at its horns.
  With you below, in both places, it is at the satellite by the clock: one hit every 76 s (twice `CHARGE.every`) while it is there *(Ruling: or staying below would keep it safe)*.
- **What it hauls** *(Owner)*: only ships you lose: wingmen and the base's ships that die within its reach. They come out of its stern against you, two at once, four in all (`AT_ONCE`, `IN_ALL`). **Nothing else wakes over Cairn** *(Ruling)*: the growth that claims wrecks in the Bloom's space (`world.js` `noteClaim`) is off there. One so woken is lost to you no further than it was: the Hangar mends it as ever *(Owner: a lost ship raised against you is yours after)*. It brings no wrecks of its own here (today `bringsFor` gives it two at least).
- **Else it bears three** *(Owner)*: two skimmers and a gunner or a striker, in turn. Only the first two packs pay (`PACK.paid`, today's). In its own sectors the same from sector 5 on; at 3 and 4 three skimmers stay *(Proposal: a weak pilot has little room there, see `BRINGS`)*.
- **Its last pod gone**: from the ground it turns away. In both places it stays 60 s to fight, then goes, unbeaten and unpaid. In space alone it stays till it is broken.

## 6. The units

**What they wear** *(Owner: "typical bloom colors")*: the Bloom's own as the Crescent and the Devilfish do (`palettes.js` `BLOOM_PAINT`): bone shell in two tones, plum and magenta bands, acid green (0x86e010) for eyes, seams, hearts, guns, shots and what they float on; a hot heart goes to pale green. No orange or amber: that is the Hegemony's.
There is no runner *(Owner)*: the soldier does its job.

Each fights the whole squadron: "goes for" says whom. On the ground at the base what is yours includes your squad, the defending ships and the Garage's vehicles.

| | What it does, and what you see | Goes for | What beats it |
|---|---|---|---|
| **The bell**, crowds of it *(Owner: a crowd of one basic soldier, afloat: a bare heart in a broken ring)* | Some 7 high with the air under it. It hangs over the ground on its own light and comes on tipped ahead, 9 a second; loose pieces hang about it. A slit round it is lit and turns to its mark, then spits a short green bolt: 2.4 of harm every 1.6 s, to 110. Six in a loose clump, never a row. Dying its light goes out, it drops on its ring and its staves part | the section of wall in its way; then its pack's job; what shoots at it from within reach; a ship under 110, you first, one time in four another | anything: under a second of the first guns (five or six pulse shots at sector 5 to 8). Bursts best, from the side as well as from ahead |
| **The bulwark**, from sector 7 *(Owner: flares in its back, 20 s to refill)* | A slow walking creature on four great side slabs, lifted and planted two at a time, at 4.5 a second ahead of a pack. It stops short, settles, the lids on its back open and four small missiles go up one after another, tip over and dive, a volley about every 9 s. A missile of yours coming: six flares go up and draw it off, and the racks take 20 s to fill | nobody: its missiles are for the nearest gun it can reach, else the wall, else the tower | from ahead its gate takes most of a shot; from behind, the side and above none. The second missile. Mortars |
| **The digger**, from sector 6 *(Owner)* | A ring of five lapped blades that turns round a hot heart *(Owner)*. Out of its pod it rolls, tips blades first and cuts itself under. The ground breaks up over it, and stays where it fell. It comes up inside the wall and drills the nearest building or gun: sparks, dust, the thing shaking | as told; it does not shoot | Under the ground light guns only spark. A rocket, a missile, a cannon or a mortar near it throws it out, hurt; **from then on it stays out, rolls to the wall and drills that.** With light guns alone: it is on top 3 s as it goes in and all the while it drills |
| **The sky guard**, from sector 8 *(Owner: ground and air, its gun forward; the one with the roller)* | Plants itself, its one thick gun pointing where it fires. At ships bursts of four that go off near them, to 420; at the ground single shots | whoever flies nearest the packs, by `markFor`: you, one time in four another; with nobody in its reach and sight, what is built near its pack's gap, its pack's section of wall, then the tower | It stands still to fire, and turns slowly: come from behind |

- A pod brings one kind and bells: a bulwark in the place of three, a digger or a sky guard of three. None in a raid. At most two of each at once.
- **All four are drawn and chosen** *(Owner)*: `units.js` and, the sky guard, `otherworld.js` 'A sky guard' (20,400 triangles as drawn: it needs thinning before the game can take it).
- **"Any weapon can win"**: a test flies the digger and the bulwark with each first gun alone.

**The flyers.** *(Owner: in space and over planets; 11.3 long each, 1.2 times a navy's gunboat, which is 9.4; the drawings of `flyers-sheet.jpg` kept, `sky.js`.)* They fly in every sector the Bloom holds, not only here.

| | What it does | Goes for | What beats it |
|---|---|---|---|
| **The striker** | Stops, a line of light from it to you for 1.5 s with rings along it as wide as the blast; the shot goes off where it passes nearest to you, within 18 | you; one time in four a wingman or a base ship | move off the line by more than the rings; it is slow to turn and has 5 s between shots |
| **The gunner** *(relentless)* | Three twin guns in turn, a run of 0.85 s each, the next begun before the last is done; one breath of 0.2 s in 3.6. It turns to keep all three on you | whoever is nearest or hurts it | its belly and its left side are bare; it cannot follow a fast turn |
| **The shutter** *(Owner)* | It lies between your fire and what it guards, three plates shut. Shut, a first gun's shot is mostly soaked and charges it, a quarter goes through; a missile, a shell or a lance goes four fifths through and charges it by its full weight. When nobody has shot at it for 3 s its friends load it: a gunner breaks off its fire at you, a run of 0.85 s at a time (else another Bloom ship with a gun, a few shots), about 12 s from nothing to full; their shots never hurt it. Its eye is brighter in steps, a note higher each time; full, it turns to whoever it means to hit and first closes in at its ordinary pace, still shut and loaded no further, until it is 200 off, or, at a great hull it throws at from further, that near (after 12 s it goes on from where it is); then it runs at them, still shut, until it is near enough that the whole throw lands on a ship that stays where it is (5 s at the most), opens and throws the lot | whoever loaded it, else whom it was after: you or a wingman | its eye, bare for 1.2 s as it opens, takes double; its back, bare always; kill or drive off whoever loads it; load it yourself to choose the moment. outfly it as it comes, or turn as it opens. A throw is always the same, whatever filled it. It shelters nobody |

**The Bloom's ships over Cairn** *(Owner: a variety)*: skimmer shoals, leeches, needlefins, from sector 5 also barbshells and veilwings, the striker and the gunner; the shutter from 6. In space its fused navy ships too. No mimic *(Ruling: it plays a wreck, and here it would be one over a town)*.
One of each new flyer at once (`WAVE_CAP`); 8 flyers over the ground and 4 to 6 above, as today. Raids at the base itself: strikers and gunners, one with each wave, on guns and buildings; your satellite's two come from the same (`ON_SAT`). No escorts beside pods: nothing keeps pace with one *(Ruling)*. **Outposts**: half its ground attacks send a raid at one, as today (`FOR_POSTS`), with the same ships; no pod is sent at one.

**Heard**: a pod's long falling tone, lower as it nears, so the ear says where; the drill, then a beat; the crack of its opening. A crowd's low hum over the ground, one loop by how many are near. The digger from below, dull. The striker's rising hum under its line.

## 7. The base without you, and the pay

- **Skipped** as today, to the letter (`settleAlone`: force by sector and size). `Cairn held off the Bloom. 3 broken.` What falls is burnt and drilled through, never grown over. The tower never falls so.
- **Shot down or gone in the middle**: as today, the pods not yet settled counted, a loaded one whole, an open one by its bells left.
- **The tower falls**: home §6 as it is: `The Bloom overran it and brought the tower down.`
- **Pay** as a navy's attack of its size (`attackPay`), half for the win. A pod shot down loaded pays all of its share; landed, a quarter for it and the rest over its bells. The Crescent's two shares go over its winches; on the ground alone, where nobody can reach it, the pods carry the whole pay. What it wakes or bears pays as in its own sectors.

**What holds it fair** *(Owner's limits; none moves, and none is loosened to pass)*: the same tests as a navy's, with `comes: 'bloom'`.

| | |
|---|---|
| Everything built, nobody firing, 8 and 12 | 18 to 20 of 24 assaults (20 to 22 with satellite IV), 10 to 14 of 24 sieges, in each place |
| Average pilot over a full base | 40% of what is destroyed at least their own |
| The usual base's part, average pilot | 35% at most |
| Weak pilot, usual base | at most one thing broken more than skipping it |
| Each stock ship with each first gun, good pilot | 80 in 100 at sector 5, 70 at 8 |
| Sitting out far off | loses 9 in 10 with the usual base |
| Shooting at nothing but the ship (space, both) | loses 9 in 10 with the usual base: the one great target never wins it |
| Only pods; only bells; never a missile: average pilot, usual base | wins 65 in 100 each |

*(Rulings of the coordinating session, 30 December, not the owner's word; the second is softer than the row above and waits for his yes.)* In each place, with the usual base at 5, 8 and 12: an average pilot who never fires a missile, one with a pulse gun alone, and one who shoots only pods each win 16 of 24 assaults at least; one who shoots only at the great ship wins 16 of 24 at most.

## 8. Over a front line

The plan of 1 January 2027; nothing of it is built. *(Ruling)*: the coordinating session's. *(Proposed)*: this page's. Figures are first figures unless a constant is named. It is the navies' battle (`groundwar.js`) with another army on the far side: you **attack** a planet the Bloom holds. Defending one comes with row 11.
### 8a. What the player meets

| | You see and hear | You do |
|---|---|---|
| The card | `Front line: attack`, and under it `Against the Bloom` *(Ruling: it is told)*. Two waves in space first, as at every front line (`FRONT_WAVES`) | choose it, or another |
| 0:00 | Out of the haze over your own six or so vehicles. Ahead a loose crowd hangs over the ground, green slits lit. Behind it three open shells, seams glowing. Far up, small and pale, the Crescent | |
| 0:20 | The first place: a bulwark dug in between the shells, and a hundred or more off, where a navy has its mast, a sky guard, its one gun turning to you | Take the sky guard from behind, or the bulwark from the side, or sweep the bells your tanks are held by |
| 1:00 | Both broken: the seams go dark, the packs there draw back, your tanks drive in, your mast goes up | Go on with them, or turn on who comes round |
| 1:40 | A breath. Then three seams light on the Crescent, and three thin lines of fire come down behind the Bloom's side | Shoot a shell as it falls (5 s in reach) or drills (3 s), or hold the line |
| 2:10 | A pack walks in behind a bulwark; from now on not every pack is bells alone | Flank it, or hit it so that your guns do |
| 3:30, to 4 or 6 min | The fourth wave: the Crescent, empty, turns away and the last shell falls alone. The last place dark, the bells' lights going out one by one. The gate opens over your end | |
### 8b. The places
- **A place the Bloom holds** *(Ruling)*: three of its own shells, opened and empty, in a loose triangle, 20 to 35 from each other, each leaning its own way. The bulwark stands dug in between them at the bunker's spot, the sky guard planted at the mast's, 95 to 175 away; the flak gun's spot stays empty. Nothing grows on anything.
- In the code the bulwark is the place's `bunker` and the sky guard its `gun`, with the hulls those have (`BUNKER.hull`, the flak gun's, times `POSTS`), so `guarded`, `falls`, `opened`, `MORE` and the pay need no second rule *(Proposed)*. Both keep to their place to the end. Yours is place 1, with your navy's bunker, gun and mast; theirs are four, so four of each, besides those that walk with packs.
- **The shells are a sign, not a target** *(Proposed)*: solid, no bracket, no pay; shots spark off them. Their seams say who holds the place: green, beating as it is being taken, dark once lost. Your navy's mast goes up where the sky guard stood, in the 4 seconds of `TAKES`. Retaken, the mast goes dark and the seams light again; no new guards, as for a navy.
- **Gunning the places does not win it** *(Owner: "somehow prevent the user from just gunning the objective")*: as today, a place falls only to a vehicle of yours that stands there 4 s with none of theirs, and only after the one before it. Breaking its guards weakens that side, "but not significantly": its packs give ground for 22 s (`OPENED`) and two squads more of yours come. Never a dead end: a lost place can be taken back while you have a squad.
### 8c. The force and how it stands

| | A navy | The Bloom |
|---|---|---|
| A squad | three vehicles | a pack: six bells, or three bells and one later unit |
| In all, at every sector (`SQUADS.attack`) | 12, in waves of three | the same 12 packs, in the same waves: 72 bells at the most |
| At once (`ARMY` 12) | 12 vehicles | four packs, 24 bells: a bell takes half a place, a later unit one and a half. Never over 30 bells, those climbing out counted *(Ruling)* |
| On the ground as it begins | three squads | three packs |
| The nine after them | one or two of three fly, the rest drive | **all nine fall**: eight off the Crescent, the ninth alone *(Ruling)* |
| A later unit | from the second wave | bulwark from the second wave, sky guard from the third; one pack in three; at most two walking bulwarks and one walking sky guard *(Proposed)*. At sectors 3 and 4 packs are bells alone |
| Walker, command crawler | from sectors 5 and 8 | none *(Owner: "No giant")*. Yours keeps its crawler |

- **Where a pack stands.** Each has a way of its own across the strip and a loose clump on it, as `packs.js` has it: no row, no ring. Two packs keep 60 apart across the strip, and halt at different depths, 45 to 105 short of whom they fight. One in three goes wide and comes at your squads from the side *(Proposed, against "they are all lined up")*.
- **How it takes ground.** Bells come on at 9, as fast as a tank. They push between two bursts, a pack at a time, while the one beside it fires. Four seconds of any bell level with a mast, its guards gone and none of yours there, takes it.
- **How it loses ground.** A pack down to two bells falls back on the next one behind it and joins it. Your taking a place, or opening one, sends those before it back at a run, still turned to you. There they stand about the shells.
- **Where shells come down**: 150 to 250 behind their foremost place, as dropships do (`LANDS.behind`), 60 to 325 off the middle, on either side, no two of a wave within 120, none within 75 of a vehicle. A shell needs far less level ground than a dropship.
### 8d. Who shoots at whom, and how often
*(Owner: "the shots are all over the place and super frequent".)* One rule: **few at a time, in bursts, each from a muzzle to a mark you can see.** The navies' battle has it: one to three exchanges at once (`warexchange.js` `AT_ONCE`), 6 to 10 s each, then 3 to 7 s of rest. The packs go by the same table.

| | Goes for | How often |
|---|---|---|
| Bells | the nearest vehicle, then a guard of yours. One that hits them from within reach is turned on, by all but a third. A flier within 110: you three times in four, else a squadmate | a pack in an exchange: three of its six fire, two or three bolts each (one in 1.3 to 1.9 s, `BELL_FIRE`), then others. At fliers two packs at once at the most |
| Bulwark, dug in or walking | your siege guns, rocket racks and crawler first, then any vehicle. Never a flier | four missiles, every 9 s; no two bulwarks within 3 s |
| Sky guard, dug in or walking | fliers to 420 by `markFor`: you, one time in four a squadmate or your navy's; with none, single shots at a vehicle | a burst of four, then a rest of 2.6 s, as your post's gun has; two at you at once at the most |
| Its flyers | eight at once, as a navy's: skimmers, leeches, needlefins, from sector 5 strikers and gunners. One lot in two goes for your armour, the rest for you and your wing | as `warair.js` sends them |
| Your army | as today: harder at what you hit (`FIRE`) | as today |

Of their hits you and your wing take the share `HITS_YOU` gives. Your squadmates are marks for all of it, and a pilot who sits out loses, as against a navy.
### 8e. The later units without a wall
- **Bulwark.** Dug in: lower by a third, its gate to your side; it takes shots from ahead as it does on Cairn, so the way in is the side, the back or above. Walking: it goes 19 ahead of three bells, which keep behind it. It is the one thing that lets a pack cross open ground before tanks. It slows you and never stops you: each first gun alone breaks it.
- **Sky guard.** It holds the air over a place or a pack. It turns slowly and stands still to fire: come from behind. Breaking it is worth it for a pilot who wants the sky, and the tanks can do it without you.
- **Digger.** *(Proposed: in, as the last step, from sector 6, in the third and fourth wave, one at a time.)* It has no wall to go under, so it goes under **your line**: in at its pack, up behind your foremost squads beside a siege gun, a rocket rack or your crawler that has stood for 6 s, and drills that. Those stand still behind the tanks, and nothing else of the Bloom reaches them. You see the ground break along its way, 8 s ahead. A rocket, missile, cannon or mortar near it throws it out; with light guns it is open while it drills. Until that step it is left out, and the battle is whole without it.
### 8f. The Crescent
As over Cairn on the ground alone (`src/sim/crescentabove.js`, `OVERHEAD`: 3,600 off): small, pale, out of reach, no target, no fight, no pay. It hangs over the Bloom's end, never over yours. Its eight seats are its whole part: three, three and two shells, a seam lit 1.3 s before each goes. **With its last gone it turns away**, and the ninth falls alone from far out. Shells shot down stay lost; nothing is sent in their place.
### 8g. Winning, losing, pay, words
- **Won, lost, both spent**: word for word as §3 of the ground war has it, by the same `createReckoning`. A lost attack: the gate opens, the run goes on. Won, it is a sector of the Bloom's cleared as any other: its anger at Cairn goes by section 2, and the navies' war moves as it does for one today.
- **Pay**: `frontPay`, half for winning, the rest over their force. A bell is worth ½, a later unit 1½, so a pack is a squad's 3; a shell shot down loaded is the pack and 1, as a dropship; a place 1 and 2. What the battle pays at the most is a navy's to the credit.
- **How often**: `frontRole` gives `attack` where the Bloom holds the planet (`bloomHeld`), none on its borders; the odds of `FRONT_ODDS.attack` and `hired`. *(Question 1.)* The run keeps its bosses: one owed comes first, as today.
- **Pilots.** A navy's: with its own army. Of no side: hired, by either navy, drawn (`frontOn` would take the first navy for both, since `otherNavy('bloom')` always finds the same one). The Bloom's: its own ground keeps the landing force *(Ruling)*.
- **Radio**, by whoever speaks for your army, never in the middle of the screen. It begins: "That's our armour below you. The Bloom's dug in past it. Open it up for us." The first battle against it: "The big one faces us. Get round it." and "The tall one's watching the sky. Come in behind it."
  A wave: "Second wave. Shells coming down behind them." A shell shot down: "That one never opened." The Crescent goes: "It's empty. It's leaving." A place opened, taken or lost, the battle won or lost: as today.
- **Guide**: one page, `The Bloom's front line`, beside `frontline`. The bells and later units have their pages: each gets a line on what it does here. The goal line stays `TAKE THEIR POSTS`.
### 8h. What is shared, and what is handed in
Shared as it is: the strip and its five places (`battlefield.js`), your army, `waves.js`, `warexchange.js`, `warend.js`, `spotted.js`, the run's card, pay and outcome.

| File | What ties it today | Instead |
|---|---|---|
| `packs.js`, `packway.js`, `bulwark.js`, `skyguard.js` | they import `offWall`, `openAt` (and `SPOTS`) of Cairn | `place: { open, offWall, spots }` handed in by `basepods.js`; the strip has no wall, so `offWall` is far everywhere and `closes` gives null |
| `digger.js` | the same, and `inWall`: the way under is the wall's | its way under and where it comes up handed in; only with its own step |
| `basepods.js` `createBasePods` | one pod's fall, drill and opening sit in one with Cairn's waves, outposts and `WAYS` | the pod's life alone in a file of its own, where it lands handed in |
| `groundwar.js` `createGroundWar` | both armies are `createVehicles`, `fortify` makes a gun and a bunker, `lines` asks for `tank`, `spent` for `JOBS`, `POSTS`' gun and `RATTLE` are a navy's | an army is handed in: `{ driven (list, step), send, flyIn, fortify, leads(v), breaks(v), worthOf }`. The navies' is today's code moved; the Bloom's is a new `src/sim/warbloom.js` |
| `warforces.js` `createForces` | `squadOf`, `DROPS.third` a flak tank, heavy ones by `PLACES_OF` | the kinds, their places and what flies handed in, today's as defaults |
| `wardrops.js` | a dropship is a lander with a ramp | not used for the Bloom: its shells answer `room`, `aboard`, `send`, `fell`, `ends`, `step` by the same names |
| `warsquads.js`, `warair.js`, `warexchange.js` | read `a.driven.list` of either army: `ship`, `kind`, `war` | the packs give the same three. Where one asks more of a vehicle, that is handed in |
| `world.js` `placeGroundWar` | navies' paints, bodies and dropships | `soldier`, `darts` and the pod's body, as `createBaseFight` is given them |
| `render/bloomarmy.js`, `crescentabove.js`, `groundwar.js` | the first two look at the base's fight | at whichever ground fight there is; the shells' seams beside the masts |

**The proof that the navies' battles stay the same to the last bit** *(Ruling)*: before anything moves, traces on main of whole battles (attack and push, both navies, sectors 3, 5, 8, 12) and of the Bloom's attacks on Cairn (sectors 5, 8, 12) with `tests/tools/simtrace.mjs`, which is taught whichever of these it does not fly yet. After steps 1, 2, 4 and 9 they must be equal. No stream is drawn from that was not before: the Bloom's has labels of its own.
### 8i. Numbers held, costs, tests
- **Fair** *(Ruling: as a navy's in the same sector; no band loosened)*: `LIMITS` of `tests/frontbands.js` at sectors 3, 5, 8, 12: weak 60 in 100 at least, average 80 to 95, good 93, nobody there 10 at the most; only stands, vehicles or from high up 65, only fliers 60; the middle length 4 to 6 minutes. The new files of bands run the same pilots. First dials: the bells' hull on the strip, then the share their bolts do to vehicles; never the number of packs.
- **The step**: `tests/groundwarperf.test.js` with a case of its own: 30 bells, four guards dug in, the later units at their most, the air full. The limit is 2 times the busiest boss's; today's battle is at 1.93, so **there is no room to add, only to put in place of**. Packs think at Cairn's pace (a look each 0.5 s); guards with nobody in reach only look.
- **The frame**: 12 ms on High at the most, aim 10.5. The crowd is already drawn in a few draws. New: 12 standing shells, four guards, 9 falling lines. If it is over: fewer loose pieces about the bells far off, then shells farther than 600 in the simple shape.
- **Tests**, each seen failing first: a place falls only with guards gone and a vehicle there; bells take one back; never over 30 bells; nine shells, eight from the ship; a pack's clump is no row; never more than the exchanges allow at once, and two packs at you; squadmates are shot at; a shell shot loaded takes its pack and pays it; the pay adds up to `frontPay`; each first gun alone breaks a bulwark and a sky guard; every battle ends; the card, the hired pilot, the Bloom's pilot.
### 8j. The build, in steps
Each is one helper's, and 1, 2 and 4 change nothing a player sees. Sizes in thousands of tokens.

| | What | Reads | Size | Done when |
|---|---|---|---|---|
| 1 | The traces; then `place` handed to packs, packway, bulwark, sky guard | those four, `basepods.js`, `basevehicles.js` `baseGround`, `simtrace.mjs` | 75 | Cairn's traces equal; `packs`, `packway`, `bulwark`, `skyguard` tests green |
| 2 | An army handed to `createGroundWar` and `createForces` | `groundwar.js`, `warforces.js`, `warsquads.js`, `groundwarkit.js` | 85 | the navies' traces equal; `ground*`, `war*` tests green |
| 3 | **A rough film in play**: `warbloom.js` with bells alone, three packs at the start, the rest walking in from the haze, stand-in guards, behind a debug key | 2's seam, `packs.js`, `world.js` `placeGroundWar`, `bloomarmy.js` | 85 | 40 to 60 s of film: not lined up, few shots, tanks and bells hold a line. **The owner looks here**, before 4 |
| 4 | One pod's life pulled out of `basepods.js` | `basepods.js`, `podsboth.js`, their tests | 60 | Cairn's traces equal |
| 5 | Shells on the strip, the Crescent overhead | 4's file, `wardrops.js`, both `crescentabove.js` | 75 | nine shells, eight off the ship; a picture |
| 6 | The places: shells, bulwark and sky guard dug in, seams, mast | `groundwar.js` `fortify` to `turns`, both `render/groundwar.js` and `bloomarmy.js` | 85 | taken and retaken in a test; pictures; the frame measured |
| 7 | Later units with packs, the flyers, the shots' rule | `bulwark.js`, `skyguard.js`, `warair.js`, `warexchange.js` | 85 | the tests of 8d; the step's limit held |
| 8 | Dealt into runs: card, hired, pay, radio, guide, sounds | `fronts.js`, `run.js` about 250, `warunits.js`, `warwords.js`, `warend.js` | 80 | a run flown to one and out; `fronts`, `hiredfronts`, guide tests green |
| 9 | The digger | `digger.js`, `diggerstands.js` | 85 | Cairn's traces equal; seen drilling a siege gun |
| 10 | The balance, measured on GitHub (`npm run remote`), and the last film | `frontbands.js`, `warpilots.js`, `warfight.mjs` | 80 | every limit of 8i met |

The balance is looked at once roughly after 7 (a few battles a sector), so that 10 only trims. Steps 8 and 10 are what ships it; until 10 is green the odds stay 0.
### 8k. Questions for the owner
1. **How often?** A planet the Bloom holds would be a front line as often as the rival navy's: about two in three of those with the ground for it. That takes the place of most landings on its ground as they are now. *Pick: yes, the same.*
2. **The digger under your line, at your standing guns?** *Pick: yes, as the last step.*
3. **The three shells of a place cannot be broken**, only go dark when it is yours? *Pick: yes: the fight is with what guards them.*

## 9. What is shared, and what must be pulled apart first

| Today | What ties it to a navy | To do |
|---|---|---|
| `basefight.js` | landings, `createDropships`, `fitOut`, `setDown`, `press`, `groundsOf`, `worth`, `spill`, `DROPS_MOST` are written into the fight | the landed force becomes a thing handed in: `sim/basedrops.js` (all of that, moved, the same to the last bit) and `sim/basepods.js`. Both answer `brings`, `send(lot, w)`, `told(w)`, `room(n)`, `step(dt)`, `spent()`, `worth(ship)`, `fell(ship)`, `spill(ship)`, `left()` (the share of the attack undecided); `landings` (outposts, ships, the cruiser's side and the HUD read them: each its place, its way's side and its ship) and `vehicles` (the satellite, `leftAtTower`, the walls of light and the HUD); and for both places `again(record)` and `kept()`, in which `comeThrough`, `stillThere` and the dropships' part of `handBack` go. `basepods.js` leaves those last two to PR 5 |
| `vehicles.js` | one body a lane, its own mind and turret | not stretched: `sim/packs.js`, one mind and one lane a pack, its bells at uneven places about it. Lanes, sections and jobs from `basevehicles.js` (`laneFor`, `JOBS`, `closes`) as they are |
| `roleMix`, `RAIDS.roles`, `HEAVIES`; `ESCORT` (branch `cairn-roster`) | navies' roles, `{ [by]: 1 }` | who flies for the attacker, asked by `by`: a navy as now, the Bloom its own list and heavies, no escorts. `cairn-roster` lands first |
| `basespace.js` | the cruiser is one from `cruiserwave.js` with an errand; its `volley`, `errandGun` | the same split: what crosses, and which ship comes (`comes`, `asIs`, `left`). The Crescent has no errand gun: `errandGun` finds nothing on it, and `cripple` is `cruiserwave.js`'s alone, so the satellite's great gun needs its own way to hurt it |
| `cruiserabove.js`, `gen/cruiserplan.js` `CRUISER_OF` | two navies; a marker, a shot | its place and its coming shared; the Bloom's has seats in the place of shots |
| `world.js` `callCrescent` | null over a planet's ground, always brings wrecks, always the plain hull; and it has no way to leave (`leave` is `cruiserwave.js`'s) | pods, hull and no wrecks handed in; it leaves |
| `world.js` where a ship dies and `noteClaim`, `wake.js` `wakeAs` | the attack's card has `sides: [by]`, so `bloomIn` holds and up to three dead ships would wake in space with no Crescent there; the Crescent hauls every dead ship that could wake; its host must be a navy's or a rogue (`HOSTS`), so a lost ship of a pilot of no side never wakes | over Cairn `noteClaim` never, the Crescent your side's alone; of no side: woken as a rogue's |
| `baseboth.js` | a dropship's squad of vehicles, the cruiser's shots | a pod with its bells left; seats, the ship's hull and parts, when its next charge at the satellite is due |
| Colours, words, the radar (`DROPSHIP_PAINTS`, `routemodel.js`, `hud.js`) | `by` is one of two | a third |

**The proof first**: `simtrace.mjs` of the navies' attacks, in all three places, the same to the last bit before and after each move.

## 10. Costs

- **A soldier is 2,992 triangles, 22 parts** (`units.js`), five of them loose pieces; a bulwark 3,866, a digger 1,950, a flyer 7,700 to 9,000. Whole it is for the nearest 12, within 160. Further off one shape of 250 at most, one draw for all. 36 at once: 36,000 and 6,000 triangles, some 15 draws and their shadows. No change of shape may be seen from the seat.
- **Flyers** 10,700 to 12,400 each: a far shape of 1,500 past 250. Pods and open shells instanced; the lines of fire from the pools there are.
- **Frame**: under 12 ms on High everywhere *(Owner)*; the attack's own aim 10.5, as home §14.6. New `gpuframe` scenes: 36 bells about you, pods falling, the ship over Cairn with eight seats.
- **Step**: `baseperf` holds an attack to twice the busiest boss's fight; a navy's reads 1.8 to 1.9 with four outposts at IV. So the Bloom's must be no dearer: a pack looks for a mark twice a second, its soldiers only move, turn and fire. Over it: 30 bells at once, not a raised limit.

## 11. Tests

`basepods.test.js`: every pod lands on open ground, on a way, outside the wall and no dome, over 200 seeds; a wave falls on as many sides as it has pods, up to those there are; shot on its seat, falling, drilling, opening: how many bells are lost each time; none is used twice. `packs.test.js`: no bell through a wall, a building or another; a pack breaks its section and goes in; it turns on what hits it.
`crescentpods.test.js`: seats empty in turn and stay empty; the half-hull rule; hull 1,700 without pods; the ship dead, what falls falls on; only your ships are hauled. `baseboth.test.js`: crossing twenty times gains nothing, no pod twice. The bands of section 7; `basespace`, `basebands*` of the navies unmoved.
The Bloom's own sectors after the flyers: `curve*.js` and `crescent*.test.js`. The killing blow on the ship drawn through `actors.js`. A look: no wave in a ring, a row or at even gaps. Nothing wakes over Cairn but by the ship.

## 12. The PRs, in order

| PR | What | Size | Seen by a player |
|---|---|---|---|
| **1. `bloom-pods`** | `basedrops.js` out of `basefight.js`, then `basepods.js`, `packs.js`; the pod and the bell as real models with a far shape; a **raid on the ground**, with skimmers alone. By `attackBase('fight', 'bloom', 'raid')` and a debug key | large | nothing without the key |
| **2. `bloom-flyers`** | striker, gunner, shutter in every sector the Bloom holds; one in the Crescent's pack from sector 5. Beside PR 1 | large | yes |
| **3. `bloom-raids`** | the Bloom's list over Cairn, its raids at the base; the raid in space; both tuned. Debug key | middle | nothing without the key |
| **4. `crescent-pods`** | the ship with seats; assault and siege in space, and on the ground alone with the ship in the sky; the satellite; hauling your own. Debug key | large | nothing without the key |
| **5. `bloom-both`** | above and below: record, crossing, the ground without you. Debug key | large | nothing without the key |
| **6. `bloom-comes`** | `angered`, cards, words, radar, pay, how to play, sounds; tuned to section 7; the owner's look at a film first | middle | **the Bloom attacks Cairn** |
| **7 to 9.** bulwark, digger, sky guard | drawn and chosen; one PR each, tuned to stay as strong as before | middle each | yes |
| **10, 11. `bloom-front`** | its army on a front line; then the ship over it, and the card | large, middle | yes |

**PR 1, to start from.** (0) `cairn-roster` is in main: it changes the same files. (a) Trace main's ground attacks of both navies at 5, 8 and 12. (b) Move the dropships' part of `basefight.js` into `basedrops.js`; trace again, no difference; commit. (c) `basepods.js` with `createBaseFight` choosing by `by`. `wavesOf` gives a navy's; the Bloom's come from section 3's table, `podsFor(sector, size)`, beside it in `baseattack.js`.
(d) In `world.js` two makers beside `bothSides().dropship`: a pod and a bell, enemies of roles `shellpod` and `bell` (rows in `ai.js` `ROLE_STATS`), `side: 'bloom'`; landed pods and bells `grounded`, so guns and sights take them as they take a tank. (e) `packs.js` on `laneFor(w, 'tank', i)`. (f) Models from `docs/mockups/bloom-army/units.js` ('soldier') and `pod.js` through the ship kit, `modelcheck`, a studio sheet.
(g) The flyers are `[['skimmer', 1]]` and nothing else, no raid at the base or an outpost is owed (`lots.owe(0)`, `posts: null`: a raid drawn from a mix with none of `RAIDS.roles` throws). (h) `by: 'bloom'` through `tests/basefightkit.js` and as a new `--by` of `tests/tools/basefight.mjs`; today `planSideShip` throws on it.
Handed over when `basefight.mjs --by bloom --sizes raid` has an average pilot over the usual base win 90 in 100 in 2 to 3 minutes. Not in it: the Crescent, space, crossing, the runs; Garage vehicles meet it as they meet tanks.

## 13. What could go wrong

- **It is only more to mow down.** Then bells are dull. The four moments to stop a pod are the game; if a trial shows players waiting at the wall, falls get longer before bells get stronger.
- **Every side at once is too much for a weak pilot.** First the waves fall on two sides fewer, then a pod every 3 s in place of together; not less force.
- **Blasts are worth too much** (mortar, rocket carrier, bombs) against clumps: spread the pack before touching a gun's harm, which the navies' attacks are tuned on.
- **The base does it all or nothing**: many weak things meet guns that turn slowly. A pod counts as one mark in the air, bells as many on the ground; the guns' picking (`baseguns.js` `foeOf`) may need to spread them.
- **The full base's 18 to 20** has to come out of a force without dropships over the tower. It is a long measurement on GitHub, not a guess, and may take a round of its own after PR 4.
- **The seats spoil the ship's outline**, or hide its winches: looked at beside today's from your seat before PR 4 goes on.
- **Cut first**: the satellite's charge; the sky guard; the shutter over the ground; pods that wait on their seats. **Never cut**: every side at once, a pod stopped at each of its four moments, the ship's fall not ending the fight.

## 14. Questions for the owner: answered, 30 December

1. ~~On the ground alone the ship is in the sky and cannot be reached?~~ Yes *(Owner)*: section 4.
2. ~~The soldier without legs, on four walls of plate?~~ It floats *(Owner)*: section 6.
3. ~~Pods outside the wall only?~~ Yes, only outside *(Owner)*: section 3.
4. ~~A ship lost near the Crescent flies against you, and is yours to mend after?~~ Yes *(Owner)*: section 5.

## Built

### 1. `bloom-pods`: a raid on the ground

Pods, packs, and skimmers, by `attackBase('fight', 'bloom', 'raid')` and Tab+Delete. No player meets it.

- `sim/basedrops.js` is what a navy lands, out of `sim/basefight.js` with no fight of today moved (`simtrace.mjs`, 35 scenarios the same to the last bit). `sim/basepods.js` answers the fight as it does; `sim/packs.js` drives the soldiers.
- A pod is out of reach for 9 s, in reach for 5, drills for 3, stands for 1, and lets a soldier out every 0.6 s. The pods of a wave let go 0.7 to 2.4 s apart. An empty shell stays 25 s and sinks at the end of that.
- Drawn by `gen/shipkit/bloomarmy.js` and `render/bloomarmy.js`, all of one body in one draw: a soldier whole is 2,932 triangles in two parts (the bell turns to its mark, the broken ring hangs level), 242 far off; the nearest 12 within 160 are whole. A pod is its foot and five jaws, 3,800.
- How hard it is (`basefight.mjs --by bloom --sizes raid`, 16 to 24 fights a row at sectors 5, 8 and 12, a navy's raid from 12 in brackets). The usual base alone falls every time, after 214, 225 and 263 s (210, 223, 210). A weak pilot over it wins 100% in 118, 121 and 158 s (92, 83 and 92% in 119, 178 and 172 s): a little easier than a navy's. An average one wins 100%, at sectors 8 and 12 in 115 and 132 s (145 and 138). The full base alone wins every time, in 67, 66 and 115 s (168, 233 and 245): its guns break most pods in the air.
- The usual base alone stops 3 to 8 pods in 100, not one in six; with a pilot up they stop more.

What differs from the above:

- The pod's light is acid green, as the soldiers' (the owner: "typical bloom colors"), not amber.
- An outpost is not told of a landing in its side, and is never gone for (`posts: null`).
- Its share of the pay is split evenly over the soldiers in a pod; one still aboard is paid with the pod.
- Skimmers come one at a time, up to the fight's eight, not in shoals: that is for the PR with its other ships.
- A squadmate's guns do not hit soldiers, as they do not hit a navy's vehicles (`world.js` `enemyFoe`: the ground is yours). Soldiers do shoot at squadmates.
- An assault and a siege throw until they are built.
- A pod or a soldier shot down bursts in the Bloom's acid green and grey smoke, not in a ship's fire.

## Built: the flyers (PR 2)

`src/sim/bloomflyers.js` (rules), `src/gen/shipkit/bloomflyers.js` (the drawing of `sky.js`, by the game's kit), in `BLOOM_PAINT`, all light acid green. Being 11.3 long and not 30, they were weighed again:

| | Hull | Stands off | Its fire | From sector |
|---|---|---|---|---|
| Striker | 110 | 250 | line 1.5 s, held for the last 0.4; bursts within 12 (spec 18), 26 at its middle; 4.5 to 5.5 s between; one in four at a wingman | 5 |
| Gunner | 140 | 165, reach 340 | lamps 0.7 s; 15 bolts a second of 1.5; runs of 0.85 s begun every 0.6, one breath of 0.2 s in 3.8 | 5 |
| Shutter | 100 | 26 before what it guards, else 130; full, it closes to 200 at 48 (12 s at the most), then comes to about 27 to 40 at 56 (you fly at 60) for 5 s at the most | 24 bolts of 2 at 230, within 0.1 radians, so that all 48 can land | 6 |

- One ring, where the striker's line passes you, not a row of them.
- The shutter is 8.9 long, 8.4 wide and 7.1 high: round, it looks as big as the others at that.
- Triangles near and far: striker 3,250 and 2,200, gunner 5,650 and 3,800, shutter 4,300 and 2,600 (a navy's gunboat 3,400 to 4,800 and 2,300 to 2,400).
- Never two of a kind at once: a second becomes a skimmer shoal. In a wave (`WAVE_WEIGHT`) a striker weighs 5, a gunner 6 and a shutter 11, by the work each is for a first gun (3 to 4, 4 to 5 and 10 to 12 of a unit's), the first two a little over it; their shares of the mix in space are 0.02, 0.02 and 0.015 (`SPACE_FLYERS`): at 3 each and 0.035 a maxed pilot's sector 12 cost a third more than without them. Over planets they stay 0.035 each (`PLANET_FLYERS`): fliers come there one at a time, where no weight applies.
- The last of a Crescent's pack is a gunner or a striker in turn from sector 5, and its wave gives up the room of one of each (`crescentPays`, 9). The wave cannot always pay in full (it keeps at least 1): short at sector 5 in 23% of led waves (47% for the Hegemony, whose waves are smaller), and from 6 on in 10% (28%). Accepted. Unpaid, the two took an average hand's hull left at its wave from 0.86 to 0.57 (sector 6, 24 fights, for the Compact); with the payment, 0.87.
- In space, a pilot meets a striker in 52% of the Bloom's sectors from 5 on, a gunner in 49%, a shutter in 27% from 6 (flying for the Hegemony: 39, 37 and 16%). Over planets each is 4% of the fliers drawn (sectors averaged): at least one of a given kind in 34% of visits that draw ten, 56% that draw twenty.
- The Hegemony's incursions (`INCURSION_WAVES.hegemony`: bodies 0.85, fusions 0.68, creatures 1.05) hold the gunned floor (0.903 of 0.9, Ricochet gun) under the ceiling on attrition (1.791 of 1.8, penetration missile).
- They come where the Bloom's creatures do, so not in cities nor over gas giants.

## Built: the raids (`bloom-raids`, PR 3)

Its own flyers over the ground, the raid in space (`sim/spacepods.js`), both tuned. By `attackBase('fight', 'bloom', 'raid', null, 'ground' or 'space')`, Tab+Delete and Tab+Insert. No player meets it.

**What was wrong, and is mended**

- A pod dug in took eight times what a navy's vehicle takes of the base's guns, and a soldier a tenth: a full base shot nearly every pod apart in its four seconds of drilling (13% opened), and what came out of the rest hardly noticed the guns. Now a dozen soldiers are as much work for the base as all
  that a raid's dropship lands, its squad and the ship itself (`basepods.js` `DOZEN`, from `BASE_FIRE`, `SPOTTED_FIRE`, `SHIP_ON_FORCE`), and each kind of gun is worth against them what it is against a navy, to within 0.7 to 1.4 times, those that burst or sweep brought down to it (`ON_CROWD`; without it a mortar did three times as much).
- A hit of yours turned your guns on one soldier, a quarter of a vehicle: it marks his whole pack now. This is what makes a weak pilot count.
- A pod falling is thin (a hit of the base's all but breaks it), dug in it is thick. It falls at 130 a second, not 170: at 170 it was out of the reach of any gun for a good part of its five seconds.
- A dome is strained by the share of its hull a pod has left, of the same hull at every sector: no single pod breaks one. Pods are stouter no more at all; only soldiers are (`PACK_STOUT`: 0.75 times the usual at sector 5, 0.36 more a sector).

**Rulings, and what differs from the above**

- A pod shot apart has its own small burst (`effects.podBurst`), never wider than half again its length: the soldiers' burst made large hid the pod breaking.
- Over the ground: skimmers in shoals of 2 to 5, leeches, needlefins, veilwings and barbshells, the striker, the gunner, the shutter from 6 (`baseroster.js` `BLOOM_FLIES`), a lot every 12 to 16 s, all through the raid. With each wave a striker or a gunner goes for the guns and buildings, never first for the tower.
- `BELL_FIRE` is 2.6 of harm, not 2.4.
- In space the pods come over a broad front, high and low, 26 s each; one is half as tough as over the ground, for few guns but yours are there. Its raiders are a navy's in number, a skimmer counted as half; a third of them are your rival's ships fused.
- No group goes for an outpost, on the ground either: half its attacks were to send one, as a navy's do. Left for `bloom-comes`.
- The comms say `A POD GOT DOWN TO CAIRN`, not `A POD IS DOWN`: that read as the line for one you shot.
- The usual base alone stops about one pod in ten, not one in six.

**Over the ground, beside a navy's** (usual base unless said, sectors 5 / 8 / 12; `basefight.mjs --by bloom --sizes raid`, 48 fights a cell for a pilot, 24 for nobody; won, and in how long)

| | The Bloom | A navy |
|---|---|---|
| weak pilot | 85 / 88 / 100% in 142 / 154 / 123 s | 90 / 88 / 92% in 114 / 191 / 168 s |
| average pilot | 100 / 98 / 98% in 100 / 109 / 91 s | 100 / 100 / 98% in 83 / 146 / 144 s |
| nobody, usual base: the base falls | 96 / 100 / 67% | 100% |
| nobody, full base: wins | 100 / 100 / 96% in 103 / 134 / 182 s | 100% in 166 / 234 / 245 s |

Sector 12 is still a little easy: it is tuned when the attack goes into runs (`bloom-comes`).

**The first guns, by ship** (good hands, sector 5, all eleven ships, 8 fights each): 80% against the Bloom, 84% against a navy. Pulse does worst of the three against it; scatter 81 against 82, rail 86 against 83.
The pulse gun measured longer (level 1, all eleven ships, seeds 1 to 24): 201 of 264 won (76%) against the Bloom, 225 of 264 (85%) against a navy. Most of the difference is the Mattock (11 of 24 against 20), which dies in about half
its fights with the Bloom. To be tuned with sector 12 in `bloom-comes`.

**In space, beside a navy's** (usual base, sectors 5 / 8 / 12, 24 fights each; `basefight.mjs --kind space`; won, and in how long)

| | The Bloom | A navy |
|---|---|---|
| weak pilot | 100 / 100 / 100% in 118 / 108 / 101 s | 100% in 85 / 118 / 106 s |
| average pilot | 100 / 100 / 100% in 99 / 92 / 88 s | 100% in 76 / 93 / 96 s |
| nobody, usual base | undecided / 54 / 96% | undecided / 92 / 100% |
| nobody, full base | 100% in 98 / 97 / 99 s | 100% in 70 / 125 / 125 s |

The raid in space cannot be lost by a tower: what is at stake is what the pods break, 1.8 / 1.5 / 0.9 things under a weak pilot.

## Built: the assault and the siege in space (`crescent-pods`, PR 4, first half)

The Crescent with eight pods in its seats, and the attack round it in space. By `attackBase('fight', 'bloom', 'assault' or 'siege', null, 'space')`, or Tab+Insert pressed again there. No player meets it. On the ground alone: the second half, below.

**Rulings, and what differs from the above**

- Every pod of an attack the ship comes to is twice as wide as a raid's (`POD_BIG`), as in the approved picture: the size the raids were built at fills half a seat.
- An assault is 4 pods from the dark, already on their way as you arrive (or nothing would come down for a minute and a half), then the ship's 8 in two waves; a siege, 6 more from the dark after those.
- The ship goes round 90 units over the way down, level, the same way up on either side, and dips its bow 40 degrees as it lets pods go. It goes round by the side your satellite stands on.
- A pod let go is pushed out past the bow and to the side it goes down by, and falls 2.4 s after: straight from its seat, three of the eight went through a horn. For the same reason none goes while the ship is within 250 of the way down, as after a charge; nor beyond 1000.
- Its first charge comes 45 s after it does, so that some pods go first. It goes for your satellite only while it owes pods or has none left, so that the charge costs it their time; a turn that falls in the breath between two waves is another's. The one after a charge at your satellite is another's, too; if nobody else has been in reach for as long as from one charge to the next, the satellite's again. With both tips of its horns off it does the satellite no harm and does not go for it. A satellite's shield (III and IV) comes back later than against a navy's cruiser (125 s), as those charges are farther apart, or none would ever break: II is broken by the third that reaches it, IV by the fourth.
- A shot at a pod in its seat is a shot at the ship, once: a blast that reaches several pods and the hull is one blow to the ship, a slug that goes through a pod is not felt twice.
- A pod that is lit as the ship is broken burns with it.
- Its brood takes the place of raiders, so that no more fly at once than in a navy's attack. What it bears or wakes here fires as a raider does (`RAIDER_FIRE`, half), and its spitters rest twice as long as in its own sectors (`LADEN.rests`): a navy's cruiser's guns rest longer over Cairn too, and its own did two to three times their harm.
- The pods of one share go 2.6 to 4.4 s apart, not 1.4 to 2.6: a slow hand has the time to turn to each. Rushed, one every 4 s at the most.
- What glows and burns in its wounds is acid green (`look.ember`, `wreckfire.js` `acid`), a torn seat's too; the Crescent of its own sectors burns as it did.
- The satellite is its mark never twice running; where it does not lie ahead as its turn comes, the charge is another's.
- No ship breaks the Bloom's rule in a run: its own fights are the same to the last bit (`simtrace`, `the Crescent`), and so are the navies' attacks in space.

**Beside a navy's, in space** (`basefight.mjs --kind space`, seeds 1 to 24, usual base unless said; won in 100)

| | Assault: the Bloom | a navy | Siege: the Bloom | a navy |
|---|---|---|---|---|
| nobody, usual base, sector 8 | 0 | 0 | 0 | 0 |
| nobody (out of reach), full base, sector 8 | 67 | 71 | 58 | 50 |
| weak, sector 8 | 83 | 92 | 75 | 83 |
| average, sector 8 | 96 | 100 | 96 | 96 |
| good, sector 8 | 100 | 100 | 100 | 100 |
| average, sector 12, usual / full | 100 / 100 | 100 / 100 | 100 / 100 | 96 / 96 |
| good, sector 12, usual / full | 100 / 100 | 100 / 100 | 100 / 100 | 100 / 100 |
| at nothing but the ship while it is there (`shipward`, average aim), sector 8 | 67 | 100 | 71 | 96 |
| the same with satellite IV | 92 | | 92 | |
| the same at sectors 5 / 12 | 96 / 71 | | not flown / 88 | |
| weak, sector 7 | 92 | 96 | | |
| average, sector 7 | 100 | 100 | | |
| nobody, usual base, sector 5 | 0 | not flown | | |
| **weak, sector 5** | **83** | **100** | | |
| average, sector 5 | 100 | 96 | | |
| good, sector 5 | 100 | 100 | | |

Sieges come from sector 8 on, so none is held to a navy's below it.

- **Not yet within 12 of a navy's: the weak hands at sector 5** (17 short). Of 24 four were shot down, two of them by a frigate and two told as crashes; no base ships are up at that sector, so every raider is on them, and with the ship to break the fight lasts 408 s where a navy's lasts 226. The harm a minute is about the same. *(Open)*
- **What was wrong for the weak hands: they lost the race, not their ship.** None was shot down at sector 8; the eighth pod was down at 145 to 155 s. They had the four of the ship's first share 2 s apart and shot one of them, and its spitters did them 43 a minute, a navy's cruiser's guns 18. Hence the pods farther apart and the ship's fire turned down, above.
- **Below sector 8 a pod is less of the tower** (`POD_ON_TOWER`): there were as many as at 8 and each an eighth, where a navy sends half the dropships, so a weak pilot won 67 in 100 at sector 5, a navy 100. Now a tenth with four soldiers in it, an eleventh with three.
- **`shipward`** was a good hand that never shot anything but the ship, not the four pods that come before it either: average aim so flown wins 0 of 12. It is now an average hand that goes for nothing but the ship from the moment it is there till it is broken. Rushing it so loses one assault in three; it is no sure loss, and the other ways win more. A good pilot who shoots the first four pods and then breaks the ship still wins (0 of 12 fall, measured before the pods were set farther apart): that may be so *(Ruling)*, section 5.
- With satellite IV the great gun takes a tenth of the ship and of each winch a shot (three shots), and its guns see to raiders and pods meanwhile (the base destroys 12% of the force, not 6): from the code and those shares, that is why it wins more so.
- The hands turn off the great hull (`tests/basepilots.js` `HULL`), a weak one seeing it half as late; they still brush it. A brush costs what one with a navy's cruiser does. If they never turned: weak 5 of 12, average 9 of 12 (before the pods were set farther apart).
- The Crescent's own fights and the navies' attacks in space are the same to the last bit (`simtrace`), the Bloom's raids but for one thing: a dead navy ship no longer wakes over Cairn.

## Built: the assault and the siege on the ground alone (`crescent-pods`, PR 4, second half)

The ship small in the sky, its pods coming down from it. By `attackBase('fight', 'bloom', 'assault' or 'siege', null, 'ground')`, or Tab+Delete pressed again on the ground. No player meets it. An attack in both places is still the next build's (`bloom-both`): asked for by a debug key it is one on the ground.

**How it goes** (`src/sim/crescentabove.js` `OVERHEAD`, `src/sim/basepods.js`, drawn by `src/render/crescentabove.js`)

- The first four pods are on their way as you arrive, from the dark, one higher up than the other: they land 15 to 21 s in. The ship comes over the horizon at 60 s, as a navy's cruiser does, and is in its place 15 s later. Its eight go in two shares, as in space; a siege has six more from the dark after them.
- It stands 3,600 off, not a navy's 2,250, drawn larger for it so that it looks as small as was asked: from the edge of where you may fly a gun of long reach would have met it, and a pod in its seat. It bears no marker, and nothing in it can be hit.
- **A pod in its seat is the ship's, not a thing of the world's**, till it is let go: none can be shot there from the ground, nor marked. Its seat lights green for 1.3 s, it is pushed off, and comes down in one curve of 12 s, steep at its end, then 5 s of the fall every pod has. A raid's pod has 9 and 5.
- **Told in time**: from when it is let go a pod is marked at the edge of the screen and on the radar, where its place shows as a hollow square; its line of fire is thin and green; its place glows on the ground for its last 5 s, as a raid's. The comms name the ship once, with its pods in their seats.
- Its last pod gone it stays 5 s, turns away and goes up out of sight; so too as the attack is over.
- The air takes 45% of its colour by day and, at dusk, about two thirds. By deep night (the last quarter of the way there) it takes 87%, toward a blue-grey a little lighter than the sky, or its bone showed brown; its lights are then four times as bright, so its eyes and lit pods are just seen. It is drawn over the clouds, which lie nearer. The navies' cruisers and the satellites are left as they were: by night the Hegemony's is a dark blue-grey and the Compact's keeps its cream, and taken as far they all but vanished, though they are marks for guns.
- It dwindles to nothing as it goes, and grows from nothing as it comes up, whole from half way (`overhead.size`): it stopped and started at its full size just over the horizon, where it vanished in plain view.
- A pod keeps its ship's air as the army takes over its drawing, 9 s from its seat, and comes out of it into the ground's fog by the time it strikes (`farair.js`, `fades`): the paint does not change at the hand-over. Lost in the air, its pieces keep what it had.
- The small orange lights along its horns were the ordinary Crescent's (its `vein` paint). They are left there; on the ship with pods they are acid green, as are its winches' eyes.

**Beside a navy's, on the ground** (`basefight.mjs --by bloom`, usual base unless said; won in 100; weak hands at 5 and 8 over 48 fights, the rest over 24)

| | Assault, sectors 5 / 8 / 12: the Bloom | a navy | Siege, 8 / 12: the Bloom | a navy |
|---|---|---|---|---|
| nobody (out of reach), usual base | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 | 0 / 0 |
| nobody, full base | 100 / 100 / 75 | 100 / 83 / 83 | 29 / 50 | 33 / 54 |
| weak | 81 / 75 / 96 | 94 / 73 / 100 | 48 / 92 | 42 / 100 |
| average | 100 / 96 / 100 | 100 / 100 / 100 | 100 / 100 | 96 / 96 |
| good | 100 / 100 / 100 | 96 / 100 / 100 | 100 / 100 | 100 / 100 |

- The sieges are flown with soldiers' hulls of 2.9 times the usual at sector 8 and 2.6 at 12, for at 8 a navy's siege is the harder by far: beside it the Bloom's is now within 8 for every hand, at 8 and at 12. Weak hands at sector 5 are 13 short in an assault, as in space. Average and good at 5 and 8 were flown a step of tuning earlier, good before the first four pods were given their later landing, which only makes it easier.
- **What settles it is the soldiers' hulls** (`baseattack.js` `PACK_STOUT`, by the size of the attack): grown as a raid's past sector 8, a full base left alone won 13 sieges in 100 at 12, a navy's 54. **And when the first four land**: all of them down at 7 to 13 s, a weak pilot won 50 assaults in 100 at sector 8; at 15 to 21 s, 65.
- Shooting pods on their way is worth it, not the only way: a good pilot stops two in three so and loses 0.5 to 2 things of the base, an average one stops a third and wins as often. Each first gun wins at sector 8 with average aim, 8 fights each: pulse 8, rail 8, scatter 6.
- A frame over the town on High with the ship, pods and soldiers: 6.6 ms at twice the pixels, 0.3 of it the ship's (`gpuframe --scenes undercrescent,undercrescentnone`).
- The navies' attacks and the Crescent's own fights are the same to the last bit (`simtrace`).

## Built: above and below at once (`bloom-both`, PR 5)

**What it is.** The assault and the siege fought over Cairn and on it, you crossing between, behind a debug key (`Tab+Delete` on the ground, pressed on past its siege; `starwake.attackBase('fight', 'bloom', 'assault', null, 'both')`). No run brings it: that is `bloom-comes`.

- **One record** (`src/sim/podsboth.js`), as a navy's: every pod with where it is and its hull, every pack with its soldiers and their march, and the ship: its hull, parts, seats, charge, what it bears and has woken, and when it broke or left. Either place is made from it and handed back to it.
- **One clock for a pod.** The share of its lane behind it in space is the share of its long fall seen from the ground, so one that is through above comes in reach below. From the dark that is 26 s; from its seat about 23, as long as in space (`offSeat`; it was 12 till `bloom-comes`).
- **The place you are not in goes on**: pods set out and land, packs march and wear the tower, the base thins them, the ship charges your satellite. A charge under way as you leave counts as run.
- **At most 36 soldiers** are on the ground or coming to it: a pod waits in the dark, or in its seat, for room, in both places.
- **The ship broken above** falls in pieces seen from below, small and pale, lost in the haze within half a minute. Pods let go land, those in its seats burn. It is won, in either place, with no pod and no soldier left and the ship broken or gone: its last pod gone it stays 60 s to be fought, then leaves, and pays nothing.
- Hurt under half, it lets a pod go every 4 s below too. Its brood and what it woke follow you down.
- The ship keeps two shares of the pay in both places, the pods the rest. A siege's waves are the ground's: 4, 4, 4, 3 and 3, one every 80 s, in the time a navy's four take.
- A wreck on the ship's lines is let go as you cross: it is not in the record.
- **How hard it is, and why** (first measured: 14 sieges in 24 won by an average pilot over the usual base at 8, a navy's 23; 11 by one who stayed below; a full base left alone lost no assault):
  - *Its flyers kept you off the soldiers.* They came at a raid's pace (one lot every 12 to 16 s), made for attacks with a minute's breath between two waves in which none fly. Here the next wave comes by the clock, so 56 came in a siege, a navy's 35, and he shot 40 of those and a quarter of the soldiers. At under half that pace he won 12 of 12; softer soldiers alone did not help. Now one lot every 26 to 36 s below (`baseroster.js` `BOTH_EVERY`).
  - *A siege's first and last waves were five pods*, which only a full base clears before the next thing comes. Whoever began above met the first five alone, whoever was below the last. A third of the tower went with each.
  - *A pack left to the base was settled in one stroke, 40 s after you left.* A crossing takes 3 to 5 s besides the 40 he stays, so whoever crossed every 40 s came down a few seconds after every pack he had left was settled. A wave of four that nobody met took the whole tower at once, a navy's wave a quarter of it (two dropships a half): each loss of an assault to and fro was one such wave. Now (`podsboth.js` `PODS_ALONE`) a pack marches 30 s, breaks what it breaks as it gets in, and then takes of the tower a little each second, while the base shoots its soldiers one by one, a whole pack in 30 s more. So who comes back in time finds what is left of the tower and of the pack, outside a wall that stands. How much it takes goes by how many are down with it at the time.
  - The soldiers' hulls in a siege are 2.64 times the usual from sector 8 on (they were 2.9 at 8).
- Tried and dropped: packs left alone for 60 s in place of 40 before they are settled (they stood at the tower when you came back: a full base left alone won 3 sieges in 24 at 8); a wave every 88 s (who crosses every 40 s was away for each landing: 11 of 24); a siege's first pods later on their way (no better); a pack that got in met inside the wall as you come down (to and fro in a siege he won 10 of 24); a smaller share in one stroke (mends an assault, not a siege).
- **Beside a navy's**, won of 24 (`basefight.mjs --kind both`, seeds 1 to 24):

| won of 24 | the Bloom | a navy |
|---|---|---|
| nobody, full base: assault at 5 / 8 / 12 | 15 / 20 / 16 | 22 / 19 / 18 |
| nobody, full base: siege at 8 / 12 | 14 / 13 | 13 / 13 |
| weak, one crossing: assault at 5 / 8 / 12 | 16 / 18 / 24 | 21 / 23 / 22 |
| weak, one crossing: siege at 8 / 12 | 19 / 21 | 13 / 22 |
| average, one crossing: assault at 5 / 8 / 12 | 22 / 24 / 24 | 23 / 24 / 23 |
| average, one crossing: siege at 8 / 12 | 24 / 24 | 23 / 23 |
| average at 8, assault: stays below / above / comes down once / every 40 s | 24 / 21 / 21 / 20 | 24 / 24 / 24 / 24 |
| average at 8, siege: the same | 23 / 24 / 23 / 18 | 24 / 23 / 23 / 22 |

- The figures above are of this step's numbers. What a pack left alone takes was set again in `bloom-comes` (**Open**, at the end), which supersedes the ruling of 30 December on `PODS_ALONE.most`: it is 0.31 in an assault and 0.24 in a siege, and `past`, what the base's guard keeps off, 0.001 *(Ruling, 31 December)*. With `past` 0.005 sector 8 held 7 wins of 24 too many with the pilot idle above and sector 12 six too few; this pair is near the fight seen from below.
- **What the comms say of a pack left alone**: "A PACK IS HITTING THE TOWER" as it is through, since it may be found outside a wall that stands; "A PACK IS BEATEN · TOWER AT n%" as the last of it is shot.

## Built: the bulwark (`bloom-bulwark`, PR 7)

**What it is.** The shield walker of section 6, in the Bloom's assaults and sieges on Cairn from sector 7, on the ground and in both places at once; wherever the Bloom's attack comes: in a run since PR 6 (below), and by the debug keys. It stands in no ground sector.

- **The model** (`src/gen/shipkit/bulwark.js`, drawn by `src/render/bulwarks.js`): 3,896 triangles, drawn whole from however far (no more than two are out). A body with a gate of two great leaves ahead, four lids on its back, six flares and four missiles in the trench under them, and four great side slabs that it stands and walks on. Its middle hangs 5.46 over the ground.
- **How it walks** (`src/render/bulwarkwalk.js`): 4.5 a second. The slabs lift and plant two at a time, crosswise; each is carried ahead and set down where it will stand under the body half its stand later. The step runs on by the ground covered, turning included, never by the clock, and a planted slab does not move at all. Stopped, a step is carried to its end till all four stand evenly. The body rises and sinks with it and leans as the ground does; each landing presses dust out from under the slab and is heard.
- **In its pack** (`src/sim/bulwark.js`, `packs.js`): one pod a wave brings one, in the place of four of its soldiers, of a pod of four in three, one soldier coming out beside it (`BULWARK_COMES`), two out at once at most (the first pod of no wave, let go early because the ship is rushed, bears one too, besides its waves' own). It goes 19 ahead of the pack, and the pack walks no faster than it, in a clump 0.62 as wide and 0.8 as long, 13 farther back. Every soldier keeps a body's width between them and it, and its wreck, on the open ground; by the wall, and where a building leaves no more room, he goes as close as he must. With no room on his own side of one that walks up to him, a soldier is sent to the other side of it, across its front; to let him stand there instead was tried, and ran more of them over. A wreck lies 14 s in the open, 2 where a wall or a building stands by it, and then sinks. Its place on the lane waits for it.
- **Its gate**: a shot from ahead, on the slabs, does 0.3 of its harm; from the side, behind and above all of it. Each first gun kills it from ahead alone (a test flies them), and a splash or a missile over the slabs does so sooner.
- **How it attacks**: at the nearest gun it can reach (seen up to 95), else at the section of wall in its way, else at the tower. It stops 52 from what it is for (and stays while that is within 62; the wall from farther, no nearer than 30), settles in 0.8 s, its lids lift, and four small missiles go up 0.5 s apart, each 3 s on its way, high over what stands between, and down on it from above. A volley every 9 s, 8 of harm a second in all; a dome or a wall of light stops them. They are never for you. Each hit is a short green-white burst 7 across (`effects.dartBurst`), and the missile's trail stands to the point it hits for 0.3 s more. While it is at a gun its pack goes on without it, and waits for it before going farther.
- **How soldiers find their way** (`src/sim/packway.js`): one way of finding it for whatever stands between a soldier and his place, a building, a bulwark that stands or walks, a wreck, several together. When he cannot go straight he looks over the ground in squares of 2.5 for the shortest way, where those near a body cost more the nearer they lie (up to four times), so he goes wide of it where there is room and close where there is none; the way is drawn tight to a few corners and kept till something comes into it, or another, looked for every 1.2 s while there is a body about, is shorter than 0.6 of it. One that walks counts as already 1.6 s further on (he may still run across there, at five and a half times the cost), so who stands before it goes aside in time. One whose own place it has come over waits where he is, clear of it, till that is free again. At most two ways are looked for in a step.
- **A pack waits** for those more than 11 behind only while they come 5 nearer, by the way they have to go, every 2 s, and no longer than 8 s in all; then it goes on, and they come after. Measured before the bulwark walked at 4.5 units a second, and not again since: in 220 assaults on the small base (6,850 soldiers) 3 were more than 11 from their place for longer than 9 s, 11 at the most; in 40 sieges on a third-run base 3 of 1,089, 16 at the most. Before it was one in thirty, up to 134 s. Some of those stood behind a building with no bulwark in the fight, and kept their pack there for good: that was in the game before the bulwark, and is mended with it. A base left alone against packs without one is a little worse off for it: the tower of the small base has 0.39 of its hull left after a raid instead of 0.43 (40 seeds), as packs no longer stand still.
- **Its flares**: a missile within 150 sets them off; six go up, some 34 high, and draw what is as near in the next half second, one each, the nearest to it; the others burn on for 2.6 s in all. The missile goes off where it is, as large as any. The racks fill in turn over 20 s, seen under lids that stand ajar till they are full. A missile a second behind the first hits.
- **Sounds**: its missiles going up (`bulwarkMissile`), their hits (`bulwarkHit`), its flares (`bulwarkFlares`) and its slabs coming down.
- **Cost**: 0.31 ms a sim step with two of them out against 0.26 on main; a frame of 6.0 ms.
- **It is counted as the soldiers it replaces**: in the pay, in the room for 36, in what a pack left alone does. Crossing keeps its hull, its racks and what it is still worth. The bar still counts it as one of theirs.
- The navies' attacks are the same to the last bit (`simtrace`). A raid and an attack below sector 7 are so till a building first stands between a soldier and his place (about half of them to the end); from there on they differ, as he goes round it now: see below.

**Its strength** (assaults measured at 8712b8a71 with today's weight, sieges at 1bcfc3380; nobody and weak on the ground again at e96aad982, since a pack's way round something keeps its true length). It stands for 4 soldiers in an assault as in a siege. Seeds 1-24, fights won of 24, sectors 8 / 12; a figure said to be at 8 is for that sector alone. Pilots fly over the usual base; "nobody" is a full base with six light Garage vehicles and no pilot.

| Who | How | Assault | Siege |
|---|---|---|---|
| nobody | on the ground | 24 / 18 | 13 / 13 |
| nobody | above and below, seen from the ground | 24 / 22 | 10 / 12 |
| nobody | above and below, the pilot idle above | 0 / 0 | 4 / 0 |
| weak | on the ground | 17 / 23 | 8 / 21 |
| average | on the ground | 23 / 24 | 22 / 24 |
| weak | above and below, one crossing | 18 / 24 | 17 / 23 |
| average | above and below, one crossing | 24 / 24 | 24 / 24 |
| average | above and below, from the ground, at 8 | 24 | 24 |
| average | above and below, from above, at 8 | 21 | 24 |
| average | above and below, crossing every 40 s, at 8 | 22 | 15 |

- A weak hand's assault at 8 on the ground, seeds 1-72: 53 of 72 (before the bulwark 56; the limit is 70%).
- A weak hand's siege at 8 on the ground, seeds 1-72: 29 of 72 (36 before a pack's places stopped leaping ahead on a way round; the limit is 35%).
- Tried: 3 soldiers in an assault gave that hand 48 of 72, under the limit; its missiles' harm 6 for 8 gave 53, and both changes with harm 7 gave 55.

**Then left to `bloom-comes`**, which tunes a full base and a pilot who stays above: see **Open**, at the end.

## Built: it comes in a run (`bloom-comes`, PR 6)

**What it is.** The attack is in normal runs: clear a sector the Bloom holds, whatever is in it, and it may come for Cairn as a navy does. A pilot of the Bloom's never angers it.

- **How often** (`basepace.mjs`, 600 runs a cell, one attack every so many sectors, before and after): sectors 3 to 8, 12.4 to 11.7; 4 to 10, 8.8 to 8.3; 8 to 14, 5.8 to 5.5. Skipping every one costs 6.0% of a run's earnings at 4 to 10 and 10.2% at 8 to 14 with the usual base, 14.4% at worst (everything built, 8 to 14, the front pushed): under the 15%, so every anger of the Bloom's counts.
- **The front line's push** counts as 0 for it (`lineFor`). A sector it holds is asked before a navy's, and the first anger owed stands.
- **Told** by one card (`attackCard`): its pods (6, 12, 18) and, at Radar II, the sides the first wave falls on, drawn from the fight's own seed, so the card is right. `MORE PODS` names the sides, or those left free where they are fewer; in the comms only. Of the waves off its ship it is said only while pods are left in the seats, with no more sides than pods.
- **Outposts**: its raid may go for one, as a navy's. Only what is dropped on an outpost wears it: a striker's own shots, which go off as they pass, counted as well and broke it every time. A navy's attacks are the same to the last bit (`simtrace`: 18 on Cairn, 3 with outposts, 10 whole ones to their end).
- **Heard**: the packs hum on the march, a pod lets go of its seat.
- Differs from the design: the pod and the soldier have no page of their own in the codex. A page needs a show, and nothing stages them away from your base's ground; the Crescent's page tells of them.

**Its bands** are tests (`tests/basebandsbloom.test.js`, `basebandsbloomspace.test.js`, `basebandsbloomboth.test.js`), with a navy's own limits; see the next part for what they ask now.

**First measured** (`basefight --by bloom`, before those two; seeds from 1), won, by sector:

| | 5 | 8 | 12 | limit |
|---|---|---|---|---|
| space, full base alone: assault | | **21 of 36** | 27 of 36 | 25 to 33 |
| the same, satellite IV | | **36** | **36** | 27 to 35 |
| space, full base alone: siege | | 18 | 12 | 12 to 24 |
| the same, satellite IV | | **33** | **31** | 12 to 24 |
| ground, full base alone: assault / with the satellite | | **36** / **36** | 29 / 33 | 25 to 33 / 27 to 35 |
| ground, full base alone: siege / with the satellite | | **11** / 16 | 17 / 21 | 12 to 24 |
| both, stays below, full base alone: assault / with the satellite | | **35** / **36** | 33 / 35 | 25 to 33 / 27 to 35 |
| both, stays below, full base alone: siege / with the satellite | | 15 / 22 | 17 / 17 | 12 to 24 |
| space, usual base: weak / average, of 24 | 20 / 24 | 20 / 23 | 21 / 24 | 17 / 20 |
| space, usual base: shooting only at its ship, of 24 | **23** | **16** | **17** | 2 at most |
| ground, usual base: weak / average, of 36 | 31 / 36 | 29 / 33 | 35 / 36 | 26 (20 at 12) / 31 |
| ground, the usual base's part, average | **43%** | **52%** | **68%** | 35% |
| ground, usual: only pods / only soldiers / no missile, of 24 | | **1** / 21 / **6** | 18 / 24 / 20 | 16 |
| ground, usual: stock ships, each gun, good, of 66 | 59 | 57 | | 53 / 47 |
| both, one crossing, usual: weak / average, of 48 | **33** / 44 | 41 / 48 | | 34 / 39 |

In bold what lies outside. A weak pilot never lost more than 0.6 of a thing more than by skipping (the limit is one). Sitting out lost every fight.
From the join of `garage-fights`, above and below, everything built and nobody flying, seen from the ground: 23 of 24 assaults at 8 and 22 at 12, by one crossing 20 and 16; sieges 10 and 13, by one crossing 14 and 13. The fight you are present at below is easier for the base than its reckoning without you.

## Built: the balance in space (`bloom-comes`, second half; not finished)

**Why a satellite won it every fight.** Not by its guns: with them off, a base with one at IV still won nearly all. The first four pods were down at some 20 s. A base without one has no ship up before 14 s and lost 3.9 of the 4, half its tower; a warned one lost 0.3.

**What was built, in space alone**
- The first four pods take longer on their way (`BEGUN_TAKES`), so every base has ships up to meet them.
- **The Crescent's answer to a satellite is its beam**, one in two, never before the first of its own pods is away, nor in the breath between its waves. Its beam *sears* it (`SEARED`, 35 s): guns, missiles, great gun, dock and berths are out, and who lies in a berth is let go of. The comms say `SATELLITE SEARED`, the roster counts the seconds, its lamps go down and its dish stops; `THE SATELLITE WORKS AGAIN`. Fed by one horn it takes half a shot off it, and the beam ends at its hull. A navy's cruiser never sears.
- Rushed, it lets its pods go one every 3 s (`LET_GO`): once you and your wing have shot three tenths of its hull off it. What the base's ships and satellite do to it hurries nothing; till then a satellite's own work brought the pods down. This holds above and below at once too.
- **Where the Radar says a wave comes down is where it does** *(Ruling)*. With the attack in both places a wave has its pods' numbers, and so their sides, from the moment it is told of, 12 s before it, wherever you are (`tellsOf`, `podsboth.js`). A pod the hurt ship lets go early takes a number after them; but with no more pods in its seats than that wave is to have, it is the first of that wave, gone early (`podEarly`), so that no side told of stays empty. The pods held back still come last, and no more come than were planned.
- A pod from a seat takes about 23 s, above or below, when the attack is in both, and 12 s on the ground alone (`OVERHEAD.falls`), where there is no clock in space to keep. The satellite is not spared after a crossing: its pods gone before you crossed, the ship still charges it as you come up again.
- It lets pods go only from its way round (`LET_GO.within`): a charge at your satellite left it near the way down, its next pods had a tenth less far to fall and all eight got away, and that, not the searing, lost sieges with a satellite. A pod is a seventh of the tower at every sector (an eleventh in a siege).
- **Why a satellite at I or II lost sieges** (won of 96, seeds 101 to 148 at 8 and 12: none 44, I 22): the first charge at it came 52 s after the ship did, over before its second pods were due, and so cost it nothing; with no satellite the first charge, at a ship, falls on those pods and strings them out while the base's ships are at its horns. The Crescent was broken in 35 fights with I, 62 with none and 58 now. With the charge and the searing switched off I won 35, with its way round not taken from the satellite's side 33, with both off 43; berths, the warning, the raiders at the satellite, its dock and its call for help changed nothing (18 to 25). Now it goes for the satellite only as it owes pods, and I wins 45; it is seen to do so in 95 of 100 sieges, first some 90 s after it comes.
- The numbers (30 December): pods with half the hull they had (`POD_UP` 0.24), falling at 48 u/s in place of 72; the base's ships do them less harm (`SHIP_ON_POD` 0.8); below sector 8 they come by twos and at most three are up, not six (`BLOOM_UP`); with the last pod settled no more raiders come. The larger share is what makes who shoots only at the ship lose, the weaker pods and fewer raiders what lets a gun alone win.

**Measured** on GitHub, seeds 1 to 24, won of 24, while the numbers were being settled. The rows of the satellite at each level are the later flights.

| | 5 | 8 | 12 | limit |
|---|---|---|---|---|
| full base alone, assault: none / IV (`SHIP_ON_POD` 0.78) | | 18 / 21 | 17 / 22 | 18 to 20; IV 20 to 22 |
| full base alone, siege: none / IV (0.78) | | 9 / 18 | 13 / 13 | 10 to 14, none |
| no missile, pulse | 17 | 18 | | 16 at least |
| only the ship | 11 | 8 | | 18 at most |
| at 5 with two together and three up, of 48: no missile, pulse / rail; only the ship | 39 / 37; 27 | | | 32 at least; 36 at most |
| full base alone, assault, 8 and 12, of 96, one pod held back in every fight: none / I / II / III / IV | | 71 / 78 / 90 / 85 / **94** | | IV 80 to 88 |
| full base alone, siege, the same | | 44 / 50 / 62 / 64 / **83** | | none 40 to 56; IV 60 to 80 |
| the same two, two pods held back in every fight: I / II / III / IV | | 51 / 61 / 67 / 76; 39 / 48 / 62 / 80 | | |
| seeds 201 to 248, a second pod in `(level - 1) / 6` of the attacks, flown, of 96: assault none / I / II / III / IV | | 76 / 75 / 71 / 84 / **71** | | IV 80 to 88 |
| the same, siege | | 32 / 51 / 43 / 51 / **80** | | none 40 to 56; IV 60 to 80 |
| seeds 301 to 348, a second pod in `(level - 1) / 9` of the attacks, as it is now, flown, of 96: assault none / I / II / III / IV | | 79 / 86 / 85 / 82 / **91** | | |
| **all three flights together at that chance, of 24: assault** | | **18.8 / 19.9 / 20.5 / 20.5 / 21.5** | | 18 to 20; IV 20 to 22 |
| siege, the two flights before the last, worked out at that chance, of 24 | | 9.5 / 12.6 / 13.1 / 14.8 / 20.3 | | 10 to 14, none |
| no missile: pulse / scatter / rail, with a breath | 17 / 18 / 17 | 19 / 20 / 22 | 24 / 23 / 22 | 16 at least |
| only pods, with a breath | 23 | 24 | 24 | 16 at least |
| only the ship, with a breath | 4 | 9 | 12 | 18 at most |
| weak / average, with a breath | 22 / 24 | 23 / 23 | 24 / 24 | 16 / 20 |

"With a breath": 4 to 7 s from a raider shot down till the next, tried and taken out again, as a gun alone won as often without it. At `SHIP_ON_POD` 0.7 the base alone won 11 and 16 assaults, 6 and 7 sieges; 0.8 is a step up from the 0.78 flown.

**The Bloom's answer to a satellite, by its level: settled** (table above: seeds 101 to 148 at 8 and 12, nobody flying). With no answer to it the five are 71 / 86 / 92 / 93 / 96 assaults and 44 / 45 / 60 / 74 / 92 sieges. Its warning is
  what pays, from I on: with none, 0.6 of the four pods sent ahead land (ships up at 14 s), with I 0.2 (8 s), with IV none; and an assault is lost by the seventh pod down, so half a pod is some 15 fights of 96. The charge at it, as the
  last wave falls due, brings about 0.7 fewer pods out of an assault too. So over a base with
  any satellite the Bloom keeps one of its first pods back, and a second by chance, the likelier the higher the level: (level - 1) / 9, so 0, 1/9, 2/9 and 1/3 *(Ruling)*. They come last of all, a wave of their own. It is one draw an attack, from a fork
  of its seed of its own (`lastOfAll`, `SECOND_LAST`, `baseattack.js`), so that no other draw shifts; the attack in space, both halves of one fought above and below, and the Radar station's word on the sides all read that one. A navy's attack,
  one without a satellite and a raid hold none back. One in every fight leaves IV at 94, two at 76 and put I and II under none: hence the chance. It was `(level - 1) / 6` for one flight (seeds 201 to 248 at 8 and 12), where IV won 71 of 96 assaults,
  under its 80 to 88: with one pod held back an assault there was won 133 times in 138, with two 108 in 150, so the chance was too high. The rule set before the
  last flight (seeds 301 to 348) holds with all three taken together, each fight weighted by the chance there is now: IV within 20 to 22 of 24, and no level more than 1 of 24 under the one below it. On 301 to 348 alone IV won 22.8 of 24, on 201 to 248, with the
  older, higher chance, 17.8: one flight of 96 swings by about two fights in 24, so none is read alone. Three at IV win 28 of 48 assaults at sector 8. Tried without use: 1 / 1 / 2 by level from II, with the last wave the Crescent lets go (86 / 91 / 90 / 77 assaults); its charge held by the pods it owes (I under
  none); at IV alone, one pod with the Crescent's first wave (91 and 83, an exception for one level); pods going one on another while the satellite is seared, or once the great gun has hit it (47 and 48 of 48).

**Open**
- **Who stays above wins the siege at sector 8 too often.** With nobody firing, that siege is won 5.5 more fights of 24 by who stays above than by the same seen from below (the limit is 4), in both sets of seeds. Each pack's luck averages out, so the harm of them all falls just about the tower's whole and small changes tip it (`PODS_ALONE.most.siege` at 0.26 gave 8 and 4 of 48). The proper mend, for later: a part of the luck shared by the whole attack.
- **Pulse and no missile at 8** wins two in three, on the limit: 63 of 96. Weaker pods do not help it: 64 of 96 with `POD_UP` 0.22, 61 with 0.21, the ships' share scaled with it.

**Figures** (31 December, `basefight.mjs --by bloom`, head 54155ce).

Nobody firing, everything built, seeds 101 to 148, won of 48, seen from below / staying above:

| | 8 | 12 |
|---|---|---|
| assault | 39 / 40 | 40 / 36 |
| siege | 21 / 32 | 26 / 27 |

With a satellite at IV, seen from below, assaults: 41 and 42. The siege again, seeds 201 to 248: 20 / 31 at 8, 23 / 24 at 12 (from below flown at `most.siege` 0.26, which does not touch that fight; above at 0.24).

Pilots over the usual base, seeds 1 to 24, won of 24:

| | assault 5 | assault 8 | assault 12 | siege 8 | siege 12 |
|---|---|---|---|---|---|
| weak, on the ground | 21 | 17 | 23 | 8 | 21 |
| average, on the ground | 24 | 22 | 24 | 24 | 24 |
| weak, above and below, crossing once | 24 | 24 | 24 | 18 | 24 |
| average, the same | 22 | 24 | 24 | 22 | 24 |
| average, stays on the ground | | 24 | | 24 | |
| average, stays above | | 24 | | 24 | |
| average, goes between | | 23 | | 21 | |

The weak pilot's siege at 8 on the ground over seeds 1 to 72: 29 of 72 (40%; the limit is 35% at least). Sitting out (`idle`, `away`; on the ground, and above and below seen from below; 8 and 12) wins once: 1 of 24, the assault at 12, above and below.

**Its bands** (`tests/basebandsbloom.test.js`, `basebandsbloomboth.test.js`, `basebandsbloomspace.test.js`): 17 of 17 pass, 19 minutes of GitHub's machines. They ask, at 8 and 12 together, the full base alone (with and without a satellite; ground, space, both from below), and in space the weak hand at 5, no missile at 8, only the ship at 5 and 8, sitting out at 8, and the full base alone with a satellite at I, II and III, the three together not under what one without is to win at least. No landing asks the rest any more:

```
node tests/tools/basefight.mjs --by bloom --kind space|ground|both [--way above|once] --bases usual --hands weak,average,podward,gunsonly,shipward,away --sectors 5,8,12 --seeds 1-24
node tests/tools/basefight.mjs --by bloom --kind space|ground|both --bases full --hands away,average --plus none,sat:4 --sizes assault,siege --sectors 8,12 --seeds 1-36
node tests/tools/spacewhose.mjs bloom assault 8 1-36 0,4
```

**Open, left to `bloom-comes`**: a full base alone is too strong in assaults at sector 8 (the limit is 18 to 20 of 24), and it loses nearly all when the pilot stays above and does nothing.

## Built: the digger, how it behaves (`bloom-digger`, step 1 of 3)

**What it is.** The digger of section 6 in the sim alone (`src/sim/digger.js`), wired as the bulwark is: in the Bloom's assaults and sieges on Cairn from sector 6, in runs as the attack is, in no raid. Its look and sounds are below. One pod of a wave brings one, in the place of three soldiers, never the pod that brings a bulwark; two out at once at most. It counts as the three it replaces.

**Its phases** (`ship`'s entry in its pack, `b.phase`, for `b.t` s so far; the times are `DIGGER_TIME`):

| Phase | Takes | What it does |
|---|---|---|
| `climbs` | 1.1 s | over the shell's lip and down, 14 before its pack |
| `rolls` | 4.2 s | along its lane at 9 a second, on its rim |
| `tips` | 0.8 s | blades first, on the spot |
| `cuts` | 1.4 s | turning, down into the ground: **6.4 s on top in all** |
| `under` | as the way is long | along its lane at 9 a second, 5.8 deep |
| `rises` | 1.3 s | inside the wall, on open ground with nobody on it |
| `goes` | as the way is long | to the nearest building or gun it has a way to, the tower last |
| `drills` | till that falls | laid flat on it in 0.9 s, then a bite every 0.5 s, 4.9 hull a second in all (three soldiers' shots), more by sector as theirs |
| `thrown`, `stands` | 1 s, 1.4 s | out of the ground to open ground on its own side of the wall; shaken |

Then it `goes`, at 6 a second, and drills the wall in its way from outside; through that, what is behind. It comes up once, and never goes under again.

- **On top, cutting in, rising and drilling** all hurts it in full, from every side. **Under** no gun of yours or the base's can take it for a target (only a scanner's pulse still marks it), and no gun, lance or rail hurts it. What bursts near its place (a rocket, a missile, a mortar, flak, a shell of the base's) hurts it by its own rule of distance and throws it out, as it does while it cuts in or rises; so does a missile without a burst that strikes within 14 of its middle.
- **The ground it breaks**: a place every 5 units over its way, told as it is made and not moved since. `b.breaks` holds x, y, z and the sim's time of each, four numbers in a row, the first `b.broken` of them.
- **What the look reads**: `phase`, `t`; `roll` (radians on its rim: the ground it covered over its radius of 4.76), `spin` (radians as it cuts and drills), `yaw`, `tip` (0 on its rim, 1 blades down), `face` (1 flat on what it drills), `sink` (units under), `breaks`, `broken`.
- **Events**: `{ type: 'digger', what, id, pos, yaw }`, with `what` one of `rolls`, `tips`, `cuts`, `breaks` (and `n`, which of them), `under`, `rises`, `drills` (and `on`, the thing's id, and `at`, where on it), `out` (and `to`, where it will land, and `hull`, the share left), `stands`, `dies` (and `phase`, that it died in).
- **It makes way**: it waits behind a bulwark, and takes no place to drill or to come up on a bulwark's way or on what is left of one.
- **Both places**: crossing keeps its hull, the breaks with their times, and on its way in its phase and how far into it; where it would have got to under the ground meanwhile it has got to, with the ground it would have broken. One still climbing out of its pod is rolling; one in the air or getting its feet after being thrown out is on its way to the wall. One thrown out gets no nearer than 30 short of the wall while you are away, even where that has fallen. One that drilled backs off and sets to again.
- **The tower** takes from it what it takes from their other soldiers there (`towerFire`): little till nobody has fought it for a while.

**Measured beside the attack without it** (`basetable --by bloom --kinds ground`, the usual base, 48 seeds a cell, main as the attack came in against this; won of 48, and things broken):

| hand, size, sector | won, with / without | things broken |
|---|---|---|
| weak, assault, 6 | 31 / 32 | 3.9 / 3.8 |
| weak, assault, 8 | 37 / 36 | 5.3 / 4.6 |
| weak, assault, 12 | 44 / 44 | 2.2 / 2.1 |
| weak, siege, 8 | 21 / 17 | 9.4 / 9.7 |
| weak, siege, 12 | 47 / 45 | 2.1 / 1.8 |
| average, assault, 6 | 44 / 46 | 2.2 / 1.9 |
| average, assault, 8 | 47 / 46 | 2.4 / 2.6 |
| average, assault, 12 | 48 / 48 | 1.0 / 0.9 |
| average, siege, 8 | 45 / 46 | 4.3 / 4.2 |
| average, siege, 12 | 48 / 48 | 0.9 / 1.1 |

It does the harm of the three soldiers whose place it takes, so nothing was tuned: the 4.9 things against 3.7 of a first measure (24 seeds, an average hand's siege at 8) was chance. A weak hand's assault at 6 is under the limit of 70 in 100 with it and without it alike. A base left alone at sector 8 (the first measure, 24 seeds) loses a tenth more things with it and keeps its tower some 13 s longer, as it goes for the tower last. With no digger due the attack is main's to the last bit: 86 fights at sector 5, and raids at 12, step for step.

## Built: the digger, how it looks and sounds (`bloom-digger`, steps 2 and 3)

**The look** (`src/gen/shipkit/digger.js`, `src/render/diggers.js`): a hub and one blade drawn five times over. It is seen rolling with its rim pressed into the ground, tipping, cutting itself under, rising, drilling, thrown, standing up and falling into its blades. The ground it breaks is heaps with the ground's own top, kept where they fell, the newest lit in their crack; what it drills is cut by one torn trench that deepens, with a few long cracks (no ring inside it), sparks off the blades and chips of the thing's own colour. It stands against each building, gun, stretch of wall and the tower as that is drawn (`src/sim/diggerstands.js`, made by `tests/tools/diggerstands.mjs`).

**The sounds** (`src/audio/digger.js`, what is heard when in `src/audio/diggerear.js`): short ones played over and over while their cause lasts, so none outlasts it. All in the ships' voices; of each only the nearest digger is heard.

| Heard | When |
|---|---|
| a heavy, uneven knock | rolling: each blade that comes down, louder as it nears |
| earth torn | tipping, cutting itself under and rising |
| a low muffled grinding | under the ground, within 340 |
| one hard burst | breaking out |
| the drill, a bite every 0.5 s | while it drills; it climbs over its first 8 s at the thing |
| a heave and a thud | thrown out, and landing |
| five blades falling | dying |

- **The drill's "heat"** has no number in the sim; it is the time at the thing it drills.
- **No comms line** for its going under: section 6 and the sounds' list ask for none, and the grinding and the broken ground tell it.

## Built: the sky guard (`bloom-skyguard`)

**In play** in every assault and siege of Cairn from sector 8, never in a raid (`SKYGUARD_FROM`, baseattack.js): one pod of a wave has one, in the place of three soldiers, not the pod with the bulwark or the digger, and no more than two are there at once. Which pod is drawn on a stream of its own, above and below alike. With none due the attack is main's to the last bit: seven at sectors 5 and 7, raids at 5 and 12 and a navy's at 12, step for step.

**What it does** (`src/sim/skyguard.js`, `src/sim/skygun.js`): it rolls behind its pack, plants itself off the lanes where it has the sky over the base, and cannot fire while it rolls. Hull 310, 210 points. At ships within 420, bursts of four every 4.5 s, 6 of harm each; with nobody there one shot of 16.5 every 3 s at the base: a building or a vehicle near its pack's gap, else the section of wall in its own pack's way, else the tower, never one of the base's guns, and nothing on the ground once the rest of its pack is dead (nor does it plant itself for the sake of another pack's section). A light gathers in its gun 0.8 s before either and follows nobody for the last quarter of a second. Each first gun alone kills it within 20 s at sector 8.

**How it goes to its place and back.** It rolls only the way it points and turns at 0.35 rad a second. At a place it has chosen it turns on its lane, rolls straight in, plants, and comes back by the same line: straight back to its lane, round to the lane's heading there, and on. It chooses only a place with a unit to spare all that way, and never the place another sky guard has chosen. Held up on its way in for 8 s it backs out; with its way back shut (a wreck, a vehicle) it plants itself again where it is and tries once more after it next lifts. The lanes are laid out for a tank, and some bends (ways 7 and 9) are too tight for its drum: held in one, it looks for a way round (back up to 24 units, a turn, straight to a place farther on along its lane, a turn), and rolls that. On all twelve ways, both lanes, with and without the Garage, 4,000 drives with plantings and 80 without end with none held.

**Why it leaves the base's guns alone.** As first built it shot at a gun whenever it saw one, and a weak pilot lost the base far too often: 29 assaults and 15 sieges won of 48 at sector 8, against 37 and 21 with the three soldiers. Its shots broke about one gun a fight, those nearest its pack's gap, from where few of them reach it (3.3 guns lost in an assault against 2.4), and the soldiers came through there: they did half as much harm again to the tower, though five fewer came. So what it did to the wall and the tower itself was not the cause, and neither its hull nor the harm of a shot was the cure: with 150 of hull weak pilots won 30 and 18, with 8 of harm a shot 33 and 19. Now it neither shoots at a gun nor stands anywhere for the sake of one, and 2.0 guns are lost.

Won of 48 on the ground (seeds 1 to 48, `npm run basetable`), with the sky guard and, after the stroke, with the three soldiers:

| pilot | assault, 8 | assault, 12 | siege, 8 | siege, 12 |
|---|---|---|---|---|
| weak | 36 / 37 | 45 / 44 | 23 / 21 | 44 / 47 |
| average | 48 / 47 | 48 / 48 | 45 / 45 | 48 / 48 |

That was before it could always come back to its lane. Measured again at sector 8 since (seeds 1 to 48; 12 was not): weak pilots win 32 assaults and 17 sieges, average ones 47 and 44. In those 192 fights a sky guard was never the last of the attack alive for more than 21 s. What was done for weak pilots since, and how they fare now, is in the next table.

**How long it stands.** One list (`rankOf` in `skygun.js`) says what its gun shoots at on the ground, for the shot, for the place it chooses and for how long it stays. Before, the stay counted only the wall and the tower, and it left while it was still firing at a building. It lifts once it has seen nothing of that list for 5 s, or has had something before all of it for 15 s (a soldier, a vehicle, one of the base's guns), and it chooses no place from where one of the base's guns is before its mark. With its pack dead it stands for the sky alone.

**Its flak** hurts within 16 units. The puff is no wider than the bore; 14 tiny green drops fly out of it and hang at 16 as they fade, so how far it hurts is seen. The one burst in four that is for a wingman counts once a shot has left, not when the light goes out with none.

**A limit that is a rate.** `tests/packway.test.js` asks that of forty assaults at most one has a soldier held over 9 s, and none one held over 15 s. It asked for none over 9 s before. Over seeds 1 to 400 that is 6 fights now and 13 on main, so main itself fails the old one on some forties.

**How soldiers get by it.** A soldier's way round a body is judged by where that body will be when he gets there, and none waits for one that walks. One before a body that walks at him is pushed straight off it, and only close before it; he was pushed aside at up to 44 units a second, by a bulwark as well. A sky guard comes down and plants only where a soldier can pass between it and another that is planted. Assaults at sector 9, seeds 1 to 400, with a soldier kept from his place for over 9 s:

| | fights of 400 | longest |
|---|---|---|
| the three soldiers (main) | 13 | 29 s |
| the sky guard, before this | 19 | 22 s |
| **as it is now** | 6 | 12.5 s |

**Weak pilots on 288 seeds** (sector 8, seeds 1 to 288), the most recent figures and the ones to go by:

| weak pilot, won of 288 | assault | siege |
|---|---|---|
| the three soldiers (main) | 214 | 143 |
| the sky guard, before it kept to its pack's section | 196 | 127 |
| keeping to its pack's section, its shot at the base at 22 | 203 | 126 |
| the same, its shot at three quarters of that, 16.5 | 207 | 126 |
| the same, soldiers getting by it as above | 213 | 134 |
| the same, at half | 205 | 124 |
| at three quarters, no place behind a gun and the stay as above, **as it is now** | 223 | 141 |

Weak pilots so win 77 in 100 assaults (74 on main) and 49 in 100 sieges (50 on main). Both are inside the bands, which ask 70 in 100 of assaults and 35 in 100 of sieges, and all thirteen `tests/basebands*.test.js` files pass. Average pilots win 140 assaults and 127 sieges of 144 (seeds 1 to 144).

**With no pilot** the full base is held as often as without the sky guard (seeds 1 to 72), so the guard did not change how a base does alone, where it is already outside the limit of 18 to 20 of 24 (assaults) and 10 to 14 of 24 (the siege at 12):

| no pilot, full base, won of 72 | assault, 8 | assault, 12 | siege, 8 | siege, 12 |
|---|---|---|---|---|
| main, without the guard | 71 | 64 | 33 | 46 |
| with it, **as it is now** | 71 | 64 | 35 | 52 |

**What drives for the base** (a rocket carrier, a repair rig) is a body the Bloom's ground units go round, as a bulwark is: where it stands, and where it is going to
once it drives (as one that is still coming down), a square of 0.6 of its radius to each side; on its own spot it is none, since nobody comes there. It is never taken to be farther on than it is, as a
bulwark that walks is, because it makes way: it brakes for whoever is across its way, 4 units short of him, and after 2 s lays another; of two that wait for each other the later one pulls aside at once
(`givesWay`, `src/sim/groundcrew.js`; `crew`, `src/sim/packs.js`). From a bulwark it keeps farther
off than from others (its plan's `ground`, 13.5), since that is longer than its radius. Each goes round in its own way:

- A sky guard waits for what will be gone by itself (`passing`, `src/sim/packway.js`: it drives or walks). What stands it goes round as it does a building: straight back, a turn, straight on to its
  lane, or by two corners 14 to 26 to a side, and a turn in, each leg with room by the walls and by every body that stands (`wayRound`, `src/sim/skyguard.js`). With no such way, looked through twice, it
  plants itself where it is and shoots from there; each time it lifts it looks again. (Not on a digger's way under: there it goes on looking.)
- A bulwark moves the place it walks for on to a ring round the vehicle, out of the rings of all others: of those places the nearest to where it is itself that has room, as has the ring abreast of the
  vehicle and, looked at every 3 units, the way from where it stands (`aside`, `src/sim/bulwark.js`): as far off what is built as its lane keeps (7), off the wall, and out of every vehicle. With no such place
  it leaves out where vehicles are only going to, and walks on: they give way. With no way round either it
  is held up, and stands: before one that drives (`passing`) it only waits; one that stands there it settles before, and its volleys go for that (`halts`). It is held up for 20 s at most, in all, whatever the
  vehicles do meanwhile (one record, `held`, for its lane and its way to a gun; it ends only once it has got on by 10 units), and that is over at once where none of its missiles gets at what stands there. Then it
  goes on with its marks from where it stands: the gun it was on its way to (one it cannot hit from there it gives up, while it has no way to it), else the wall or the tower; and its pack goes on without it. Till then its pack waits
  behind it. Once its way has been free by then for 3 s on end it walks on (chosen over staying there for good, since a vehicle may be gone a second later; the 3 s keep it from going to and fro
  between the two), and it leads its pack again once it has got on by those 10 units.
  At the end of its way, once it fires at what it came for, nobody is in its way and nothing holds it up, as where it stands in reach of a gun.
- A digger that goes under beside its lane bores back to that first, at the pace it has under the ground, and then on along it.

Over 180 battles, before any of this: seeds 51 and 167 had a digger in a vehicle. Over seeds 1 to 60 (sector 8, a full base and that of a tenth run by turns, 150 s), before the bulwark's part: 7 had a bulwark in one for up to 3 s,
3.8 deep at most; after: none stands in another.
