# Capital ships that feel alive

Designed 2026-12-21 from the owner's request of that day. Builds on `2026-11-26-capital-ships-design.md` (the ships and
their parts), `2026-11-26-fleet-battles-design.md` (broadsides, the break-up) and `2026-11-26-landing-design.md` (the
bay). **Approved by the owner on 2026-12-21** with the recommended answers. Marks: *(Owner)* decided by the owner; *(Proposal)* awaits approval with this spec;
*(Ruling)* a detail this spec settles. Pictures, from a throwaway prototype in the real game:
`docs/mockups/living-capitals/`.

## Intent
*(Owner, 2026-12-21)* "The capital ships look very... dead. The defense mechanisms don't really move, nothing about it
feels alive. Is there a way to make it feel like a proper capital ship that in the lore holds ships and thousands of
people. Obviously we can only see the outside." On guns that move, traffic, people, machinery and a ship that reacts:
"Let's do that, yes."

Not here: the Bastion being too dark (the parts build, `capital-parts`) and the engine flames
(`2026-12-21-brake-and-flames-design.md` §4).

## 1. What it is today (main at `2adec9b`)
- **Three still meshes** (`render/capital.js`): hull, lights and lamps, and a Bastion's doors. The lamps blink. About
  2,200 windows a ship, 72% lit by a fixed rule, never change. Low quality has none.
- **A bay is a dim back wall** and a lamp. Nobody and nothing is in it.
- **The main batteries are part of the hull**: six on the Meridian, nine on the Bastion, for ever aimed at the nose.
- **Point-defence turrets turn only on a ship carrying its parts** (a raid or a battle, `render/turrets.js`). **Your own
  capital in a squadron sector does shoot**, from every mount, at the nearest enemy within 250 (`stepCover`); but its
  mounts are drawn into the hull, so bolts leave guns that never move.
- **The only reaction** is crippling: lamps off, lights at a fifth.
- **A quiet capital is rarely seen**: 3 s on arrival, then from the last kill until you warp. In six simulated squadron
  sectors (100 s of waves each) an enemy was within 900 of its hull 95% of the time, within 500 for 76%, within 200 for
  37%. So the life has to work in the middle of a fight, and "battle stations" must mean an enemy really close.

## 2. What sells it, best effect for its cost first *(Proposal)*
| | What | Why it is there |
|---|---|---|
| 1 | **Living windows**: small windows in a few groups on a mostly plain hull (*(Owner, 2026-12-22)*), rooms going on and off over 14–64 s, people crossing behind the near ones | They set the scale, for one draw |
| 2 | **Lit bays**: ceiling lamps, a deck office, parked fighters and a shuttle, crates, crew, a marked lane | The clearest proof that it holds ships |
| 3 | **Guns that turn**: each point-defence mount to what it really shoots at; the main batteries to the rival | The owner's first complaint |
| 4 | **It reacts** (§4): shutters, a dim red at the bays and bridge, breaches, power dying in sections, escape pods | People are only believed when something happens to them |
| 5 | **Small traffic with lights**: tugs towing containers, shuttles in and out, lead-in lights running to each bay | Motion you can see from 600 |
| 6 | **Hull crews**: suited figures with work lights, a repair craft beside them | The best ruler for size within 200 |
| 7 | **Each ship's own machinery** (§3) | Cheap once the craft are there: the same draw |

**Cut** *(Ruling)*: **spinning rings** (the Meridian's are solid and carry its main guns, turrets and shield emitters:
turning them would move targets and walls under you); radiators and swinging dishes (nothing to see past 100); large
moored freighters (you would fly through one); a show patrol of fighters on a rival's ship (they would look like
targets; its real fighters are its patrol).

**What reads**: at **2,000**, engine flames, two strobes, the glow of lit decks, traffic as moving points; at **600**,
groups of lit windows, bays as bright boxes, which way the main guns point, a shutter wave going down the hull; at **200**,
containers on a tow, crews, turrets turning; **along its flank**, people in the windows, crew on the bay floor, the
office over it.

## 3. Two characters *(Proposal)*
- **The Meridian**: orderly and bright. Windows white with a little blue. **Trams** run
  round the ring faces and along the spine's rails, evenly spaced. Traffic keeps lanes. Shutters close in one clean
  wave, bow to stern, in 2 s.
- **The Bastion**: heavy and industrial. Windows amber with some red, pale edges along its blocks. **Gantry cranes** crawl
  along the terraces; **ore barges** sink into the glowing forge and come up empty; steam vents from it. Traffic is
  slower and in ones. Shutters close terrace by terrace, unevenly, in 3 s.

## 4. The life cycle *(Proposal)*
| State | When | What you see |
|---|---|---|
| **At rest** | no live enemy of it within 900 of its hull for 3 s | everything in §2; dockers, crews out, full traffic |
| **On watch** | an enemy within 900, none within 200 | the decks stay lit; crews go in; half the traffic, on the far side from the enemy; guns already turn |
| **Battle stations** | an enemy within 200, or a broadside either way; held 4 s after | a wave of shutters, bow to stern; a short dim red bar round the bridge and bays (*(Owner, 2026-12-22)*); red beacons on the turrets; bays dimmed to red, still working; no traffic |
| **Damaged** | its bar under 70%, or a fifth of its parts down; on top of the state above | a burning breach where each of the last five parts broke, sections flickering, a repair crew at each breach |
| **Crippled** | `cap.crippled` | the shutters fail open on dark rooms; power goes section by section over 6 s; its small turrets droop (its main guns fire on, weaker, as today); a few pods |
| **Falling** | `coreExposed`, then the break-up | pods stream from both flanks for up to 25 s, lights die from the core outward, the break-up's own blasts, and dark. The drawn ship goes when it splits, so pods live apart from it and drift on 4 s |

- **The view works it out each frame** *(Ruling)*: falling, crippled, battle stations, on watch, at rest, the first that
  is true; *damaged* lies over the last three. It remembers what it needs (holds, the last five parts) from the sim's
  events.
- **Distance** is from the hull (`hullGap`) to live enemies that have arrived. So those six sectors spent 12 to 74% of
  their waves at battle stations, 47% on the mean; the rest on watch, with the lights on.
- **Yours and the rival's use one rule.** A raid's rival is never below battle stations. Yours in a squadron sector
  cannot be hurt, so it only moves between the first three. A raid's rival never falls: crippled is its end.
- **The bar** is `cap.hullBar` in a battle; a raid has none, so there it is the share of its parts down. Breaches sit on
  the hull at a dead part's `mount`: what you broke is what burns.
- **The Encounters preview** (`render/show.js`) shows a ship at rest, whatever is staged round it.

## 5. Show and fight
### 5.1 The rule for show *(Ruling)*
- **It reads the sim and never writes to it**; its variety is a hash of its own, never a stream of the run.
- **It never looks like a threat, a target or a pickup.** Show craft are in no list the HUD, radar, targeting or guns
  read. Lights are white, amber and green, never an enemy's red glow; nothing spins or pulses like a pickup; craft are
  under 5 long and slower than anything that fights.
- **They keep clear of you**: a craft within 25 of your ship slides aside, and none is drawn within 12 of the camera.
  Lined up on a bay within 250, its lane empties. Parked ships and crew leave the middle of the floor (8 either side)
  free: you land there.
- **Shoot a shuttle or a pod and nothing happens**: the shot passes through. No score, no mark, no sound, no penalty.
  The hangar command's pods (a named pilot's) are real, carry a mark and are never in this set.
- **A ship carrying its parts** (a raid, a battle) shows no craft and no parked fighters: its bays are real targets, and
  what looks like a ship there must be one. They keep lamps, office, crates and crew. A bay you destroy goes dark and
  burns.

### 5.2 Guns *(the turning: Owner; how, a Ruling)*
- **Your capital's mounts** (36 on a Meridian, 32 on a Bastion) come out of the merged hull into an instanced set of
  their own: they are not part ships, so `turrets.js` cannot draw them as it is. Each turns in 0.2 s along the `dir` of
  its `shot` event (the mount 4 from the event's `pos`, on ship `id`) and holds it 1.5 s; then it follows the nearest
  enemy in its reach and cone. A shot from a bay's mouth has no mount: it turns nothing. The bolt is the sim's, as
  today. No balance moves.
- **A rival's turrets** are aimed by the sim and stay exactly so: a turret must point where its next bolt goes.
- **The main batteries** are the queue's own approved build (they swing, recoil and fire the broadsides), not yet
  designed. This adds what they do with no rival capital to fight: swing slowly, 8° a second, to the nearest enemy
  within 1,500, never to you; with none, fore and aft.

### 5.3 Shooting down missiles *(Owner's idea; the answer a Proposal)*
Today nothing on a capital shoots at missiles; your own bolts and flares stop them. **Recommended: not now.**
- **Yours would rarely do it.** Missiles came within 200 of your capital in 2 of the 6 sectors, about 2.5% of the time
  over all six. A turret's bolt flies straight to a led point, and a homing missile turns off it: most would miss
  without a new kind of shot. It would also change what the capital's fire is worth, which the squadron bands take as a
  number measured by hand (`COVER_LANDED` in `tests/curvekit.js`); re-running the bands alone would show nothing.
- **If the owner wants it**, it is a build of its own: one mount a missile fires a short-fused burst at it in place of
  its next shot at a ship, your capital's only (a defend station shares `stepCover`); `COVER_LANDED` measured again,
  then `curvesquad-compact-capital` and `curvesquad-hegemony-capital`. No band is loosened: if one cannot hold, it is
  dropped.
- **A rival's: never, not even as show.** A raid's Meridian has 36 turrets, each firing every 4.7 s. If a third bear,
  that is about 2.5 shots a second at your missiles: seekers and swarms would mostly die, and the penetration missile,
  one or two shots with a 10–14 s reload, is built for exactly this target.

### 5.4 The Bastion's doors *(Proposal)*
Its bays hide behind doors that are solid while shut ("what you see shut is what you hit"), so show may not open them,
and you would never see its bays lit. **Your own Bastion holds its doors open while no enemy is within 200 of its hull**
(squadron sectors only): a small real rule, `openDoor` each step on the same test the view uses for battle stations, one
pure function in `sim/yourcapital.js`. The door's own 4 s hold then shuts it with the shutters. Docking and landing open
it as today. An open mouth changes what flies in and what its guns see, so `COVER_LANDED` for the Bastion is measured
again. A rival's doors do not change.

## 6. With the other designs
- **Hangar command** (`2026-12-21-hangar-command-design.md`): the ships it calls in and sends out are real and use the
  same bays and lead-in lights. Show traffic leaves a bay one is using. Neither build needs the other. **Landing**: you
  stand on the lit floor among the crew; the bay panel covers the right, so nothing that matters is only there.
- **Radio** (`2026-12-21-radio-voices-design.md`): a voice means a name, so a capital does not talk. **Parts**: its
  colours, sizes and rim light stand. **Flames**: dark once crippled, as that spec says.

## 7. Performance
Measured on the prototype: M2 Pro, 1728 × 1000 at ratio 2, one scene at a time, best of 4 rounds. **The machine was very
busy** (load about 50; other builds and a game were running), so whole-frame times are high and differences under about
0.4 ms are noise. The build measures again, quiet, with the graphics build's `npm run gpuframe`.

| Scene | High, today | High, with life | Low, today | Low, with life | Draws a frame | Triangles |
|---|---|---|---|---|---|---|
| Meridian from 250 | 18.4 ms | 18.1 ms | 2.8 ms | 2.6 ms | 31 to 45 | +29,000 |
| Along its flank | 13.5 | 13.8 | 0.7 | 0.9 | 31 to 45 | +29,000 |
| Two capitals at battle stations | 21.9 | 21.6 | 3.3 | 3.5 | 33 to 53 | +34,000 |

**All of it costs about 0.2 to 0.4 ms on High**, by switching it off and on in the same run, and about 0.2 ms on Low,
and 0.05 ms of the processor. What makes High slow is not here: the same scenes cost as much without it. That is the
graphics build's work, and **this waits for it**.

| Budget *(Ruling)* | High | Low |
|---|---|---|
| GPU, one ship / a battle's two | 0.5 / 0.8 ms | 0.3 / 0.5 ms |
| Draws, a ship (as PR 1 is built) | 7 | 7 |
| Windows (one draw; groups of rows as strips, panes cut in the shader) | 2,700 Meridian, 2,000 Bastion | the same, no people behind them |
| Bays (one merged mesh) | 11,000 triangles | the same |
| Craft, crates, trams, cranes | 80 | 30, no crates or trams |
| Figures on hull and deck | 70 | none |
| Lamps (one draw of points) | 340 | 160: strobes, lead-in lights, beacons |
| Breaches (today's effect pools), pods | 40 pods | 15 pods |

Low never drops the turning guns, shutters, the red, breaches, crippled or falling: they tell you how the fight goes.
Nothing is allocated a frame and no object made after the ship is first drawn. Past 1,500, craft, figures and bay
contents are not drawn, and each window fades to its share of its row so rows never shimmer.

## 8. The pictures
`meridian-600`, `meridian-200`, `bastion-600`, `bastion-200` (today over proposed; both halves carry the parts build's
paint), `bays-at-work`, `flying-the-flank`, `battle-stations`, `damaged`, `falling`, all `.jpg`, and
`going-to-stations.webp`, a 7 s loop from rest to two broadsides and back. **What stills cannot show**: rooms going dark
one at a time, trams and tugs moving, the lead-in lights running, people walking behind glass. Known faults: rows a
little striped on the Meridian's lit side at 600, bays that glare a little, a hard-edged smoke cloud in `damaged`. **Not
pictured**: a turret following a fighter, and 2,000 away.

## 9. Tests
- **Show is only show**: a seeded raid, battle and squadron sector step for step the same with the life drawn and not.
- **The states**: each from a sim put in it, both designs, both sides, and their order; no flapping as an enemy crosses
  200 and 900. **Guns**: every `shot` of your capital turns its own mount to `dir`, or is a bay's.
- **Clearances**: no craft's path enters a solid but through a bay's mouth; the landing spot is free. **No flicker**:
  `capitaldepth.test.js` covers the new windows and breaches (a layer of their own, `LAYER`).
- **Budget**: counts, draws and nothing allocated, in a test; `capitalperf` and `fleetperf` for the doors (§5.4); GPU
  times in the PR. `npm run shot` gains `capital-rest`, `capital-stations`, `capital-damaged`.

## 10. PR plan *(Ruling)*
After the parts build (which changes the same mounts and materials) and the graphics build merge. One at a time: every
one edits `render/capital.js`, as do the flames and broadsides builds. All full tier, Opus. Each has a changelog
fragment and a **minor** version bump.

1. **Windows and bays**: a new `render/capitallife.js`, the window shader, bay interiors, lamps in one draw, the states
   of §4 with shutters, the red and section power, the preview; `scripts/shot-scenarios.mjs`. Biggest effect.
2. **Guns that turn**: your capital's mounts (`capital.js`, a set in `capitallife.js`, `actors.js` for the event),
   beacons; the main batteries' idle swing if the broadsides build is in, else that build adds it.
3. **Damage and death**: breaches, repair crews, pods; `capitallife.js`, `capitalfight.js`.
4. **Traffic, crews and machinery**: craft, lanes, trams, cranes, barges, hull crews, keeping clear of you; the
   Bastion's doors (`world.js`, `yourcapital.js`; §5.4), with the Hegemony capital bands.
5. *Only if the owner wants it*: **missiles shot down** (§5.3), alone.

## For the owner *(answered 2026-12-21: the recommendation in each)*
1. **Should your own capital's turrets really shoot down missiles?** *Recommended: not now*: missiles seldom come near
   it, and it means re-measuring what the ship is worth to you. Its guns will turn and fire at fighters either way.
   **And a rival's, at yours?** *Recommended: never*; it would blunt seekers, swarms and the penetration missile against
   the target they are for.
2. **Should your Bastion keep its bay doors open until enemies come close?** *Recommended: yes*; otherwise its lit bays
   are hardly ever seen.
3. **Shuttles and escape pods cannot be hit, for good or ill.** *Recommended: yes.* The other way, a penalty for
   shooting pods, needs them real and marked, and punishes stray shots.
4. **The Meridian's rings stay still**, with lit trams running round them in place of the spin you agreed to.
   *Recommended: yes*; they are walls with guns on them.

## Built

### PR 1: windows and bays
`render/capitallife.js` holds the windows, bays, lamps and states; `render/capital.js` draws them; no sim change.
Draws a ship: 6, a Bastion 7. Bays 9,216 triangles (8,160 without craft, 6,528 at Low). Lamps 149 to 157 at High,
61 to 69 at Low.

Rulings made in the build:
- **A broadside holds battle stations `BROADSIDE_EVERY` + 1 s**, so a battle's ships do not flap between volleys.
  Holds run on sim time.
- **Damaged sections** are those with a part down; with a hull bar and no parts, two fixed sections.
- **Crippled and falling open the shutters.** Falling darkens from the core outward; the break-up finishes it.
- **Past 1,500** bay insides are not drawn. The windows fade to an even glow by their size on screen, not by distance.
- **Low quality** has no crates, crew or people behind windows.
- **Bay fittings** are held apart for the depth buffer at 600, not twice the ship's length. From 600 to 1,500 a bay's
  small fittings may shimmer faintly.
- **A ship's first build takes about 0.2 s** on a busy machine (0.03 to 0.08 s before), once a design; after that as
  before.
- **A destroyed bay only goes dark**; its burning breach is PR 3. Turret beacons are PR 2; traffic, pods and hull crews
  PRs 3 and 4.
- **A Bastion's bays are behind shut doors** until §5.4's door rule (PR 4), so its lit bays are seldom seen.

### PR 1 amended: fewer windows, calmer red
*(Owner, 2026-12-22, on seeing PR 1's pictures)* "Oh for the windows are too much. Tone it down a bit. I don't want a
windows covered ship. Yes calm the red".
- **Windows are in groups** (`WINDOWS` in `capitallife.js`): the bridge or citadel, over each bay, a few crew decks
  along the flanks or terraces, short arcs on the Meridian's ring sides. The rest of the plate is bare. Only the panes
  are drawn, so the hull's plating shows between them.
- **2,658 windows on a Meridian, 1,984 on a Bastion** (40,899 and 25,162 before). Lit pane area is about 12% and 20%
  of what it was: under the third first aimed at, chosen by eye.
- **The red is a short dim bar** under the lowest row over each bay and round the bridge, and the bays themselves,
  less strongly than before. There are no red lines along the hull. A shutter still leaves its slit of light.
- **The Bastion reads by its hull**: a pale edge along the top and foot of its blocks, its graphite a shade lighter.
  It is still the darker of the two on the shaded side.
- **Every pane can be seen**: a row stands only where hull is behind it and nothing is over it, no two rows cross, and
  none is cut mid-window (tested by casting a ray at the panes). A buttress may stand before its deck's windows.
- **The windows are a see-through layer** (only the panes are drawn), drawn after the solid ship and before smoke and
  glow.

### PR 2: guns that turn
Built after PRs 3, 4 and the main batteries. View only. `render/pointguns.js` (your capital's small mounts and the
turret beacons), `render/batteries.js` (idle swing, the slots they share), `render/capitalfight.js` (the broadside from
far off). `tests/pointguns.test.js`. Shots: `npm run shot -- capital-guns`.

- **18 mounts on a Meridian, 16 on a Bastion** (12 point-defence, 4 terrace): #290 halved §5.2's 36 and 32.
- **Posed by the hull's shader, not an instanced set of their own**: it is the main batteries' way, costs no draw, and
  keeps a Bastion within §7's 7 (a set would make 8). Each has a mantlet so its turn reads.
- A turret holds its shot 1.5 s, follows at 2 rad/s and stows at 0.8; its guns run back as it fires. A bay-mouth gun's
  shot turns nothing.
- **A dead section.** Only a ship carrying its parts loses one, and its turrets already droop and go dark
  (`turrets.js`), as its main batteries sag; this PR puts their beacons out. Your capital in a squadron sector carries
  none, so its small mounts have no dead state.
- **Cover's marks only.** The small guns follow what cover would fire on (never a bounty's ace); the main batteries
  never lie on a hidden ship.
- **Beacons** are a dim steady red with a slow swell, at battle stations, one over each turret's own top (parts ships'
  turrets stand taller than the hull's mounts); out while the turret is broken or dark.
- **To keep within 340 lamps at High and 160 at Low** with the beacons, a High bay's sill has 4 lamps, not 5, and a Low
  breach 6 smoke and 4 flame points, not 7 and 5.
- **The main batteries, with no rival**, swing at 8 degrees a second to the nearest enemy or wingman of the other side
  within 1,500, never you, keeping it until another is a fifth nearer; else fore and aft.
- **A beaten ship's guns stay as they lay** as it breaks up (its sections are built posed).
- **A broadside from far off is drawn larger**, from 200 to 1,100: shells up to 4 times as thick, with a tail, flash and
  smoke about twice, and a billow off the muzzles.
- **Measured** (`gpuframe`, High, best of 5, 1728x1000 at 2x, main before it then this): battle 5.6 to 5.5, fullbattle
  6.4 to 5.9, capital 5.9 to 5.9, bastion 5.5 to 5.5, flank 5.6 to 5.6, yours 5.4 to 5.3, yoursbastion 5.3 to 5.3, raid
  5.3 to 5.5, burning 5.7 to 5.6 ms. No draw more in any of them.

### PR 3: damage and death
Built before PR 2. View only. `render/breach.js` (which breaches burn, their shader, points and crews) and
`render/pods.js`; wired in `capitallife.js`, `capital.js` and `capitalfight.js`. `tests/capitaldamage.test.js`. Shots:
`npm run shot -- capital-burning` and `capital-fall`; GPU: `npm run gpuframe -- --draws --scenes burning,falling`.

- **No effect pool and no draw for a breach** (§7 had today's pools): the wound, its soot and its fire's light are in the
  hull's, windows' and bays' shaders; flames, smoke and welding are points in the lamps' draw; crews are figures in the
  bays' draw. All of it is moved by the GPU from the ship's clock, so a full field never starves it and a burning ship
  costs the processor next to nothing.
- **A breach burns from the first part broken**, not from *damaged* on: what you broke is what burns. Sections still
  flicker only once damaged.
- **The last five burn, but a fallen section keeps one**: the oldest makes room, unless it is the only fire in a
  section that has fallen. It is what tells a Bastion's dead section from far off. A part repaired (the fleet war's
  repairs, not built yet) is put out. A finisher's own parts, the couplings and the forge, leave no breach.
- **From past 180 a fire is drawn larger and brighter than it is**, up to 1.7 times by 900, so it still reads there.
- **A bay burns at its mouth**, where it can be seen, and has no crew. Three figures come to the others 7 s after the
  break, but none to the Bastion's engines, which have no plate round them to stand on; crippled or falling, they are
  gone. No repair craft (hull crews are PR 4). At Low, their lights only.
- **Crippled, a section's lights surge, stutter and die** in turn; PR 1 had them stutter and die. The guns' droop is the
  raid look's.
- **Pods**: 40 at once at High, 15 at Low, six from a ship crippled; four hatches a flank, each with a clear way out
  (tested). One draw for the sector, and only while any is out. A pod lives 8 s, so those launched last fly on 8 s after
  the split, not 4. A pod's body is under 5 long, as §5.1 has it, but its flame
  makes it about 12, and past 200 off it is drawn larger, up to four times: smaller, the stream did not read.
- **Measured** (`gpuframe`, best of 5, 1728x1000 at 2x, against main before it): a burning Bastion 130 off 5.0 to 5.3 ms at
  High and 1.1 to 1.4 at Low; a battle with one falling 5.3 to 5.3 and 1.2 to 1.3; a full battle 5.5 to 5.5 and 1.6 to
  1.6. No draw more for a burning ship, one while pods are out.
- **Your own capital in a squadron sector** carries no parts and cannot be hurt, so nothing burns there.
- **A torn ring takes its breaches with it**, even its section's last; the sections of a broken ship have the wreck's own fires.

### PR 4: traffic, crews and machinery, without the doors
Drawing only, no `src/sim/` change (a build had `world.js` to itself). `render/capitaltraffic.js` holds the items, their
routes, what each state shows and the GLSL; wired in `capitallife.js` and `capital.js`. `tests/capitaltraffic.test.js`.
Shots: `npm run shot -- capital-traffic`; GPU and heat scenes: `yours` and `yoursbastion`. **§5.4 (the Bastion's doors,
`world.js` and `yourcapital.js`, with the Hegemony capital bands) is not built: a small PR of its own follows.**

- **What there is.** Meridian: 4 tugs (2 at Low), 4 shuttles into four of its bays (2 at Low), 6 two-car trams on its
  rings' faces and 2 on its spine, 6 hull crews of three, each with a repair craft. Bastion, slower and in ones: 2 tugs,
  2 shuttles onto a pad on a sponson's roof, 2 ore barges into the forge, 4 gantry cranes, steam off the forge, 6 crews.
  The lead-in lights of each bay are PR 1's.
- **No draw of its own.** The boxes are merged into the bays' mesh and the lights are points in the lamps' draw, posed on
  the GPU from three uniform arrays the view writes each frame. So a ship stays at 6 draws (a Bastion 7), bay insides
  stay under 11,000 triangles, and past 1,500 only the lights show, as moving points.
- **Only a ship without its parts has any**: yours in a squadron sector, and the Encounters preview. §5.1 bars craft
  from one carrying its parts; its trams, cranes and hull crews are left out too, so nothing moves over a real target.
  A raid's rival never leaves battle stations, so only a fleet battle's quiet first seconds differ.
- **The states.** On watch the crews are in, what flies keeps to the far side from the nearest enemy (the barges, over
  the middle, stay in), a tram on the near side is dark and the cranes work on. At battle stations what flies and the
  crews clear off over 1.2 s, drawing away from the hull, and the trams and cranes stop and go dark where they are.
  Crippled, falling or still warping in, there is none.
- **Keeping clear.** A craft draws 25 across your path, at no more than 24 a second and never into the hull; one that
  cannot ducks out of sight in 0.3 s. None is drawn within 12 of the camera, a crew you come within 25 of goes in, and a shuttle's bay is left empty while you are lined up on it
  within 250 or landing in it, or a wingman is within 80 of its mouth. Shuttles fly in high over the landing spot.
- **A tug is over 8 long with its container and tow**, longer than §5.1's 5: shorter, the container did not read. It is
  3 wide and slow. Weld sparks fade out past 500 so they do not flicker from far off. The port cranes' trolleys hang
  outboard, clear of the turrets. On watch a side is kept at least 6 s.
- **A Bastion's shuttles use roof pads**, not its bays, whose doors are shut; the doors PR may send them in.
- **Counts** (§7): 30 items on a Meridian, 16 on a Bastion; 66 figures with the bay crews.


### PR 4: the Bastion's doors (§5.4)
`sim/yourcapital.js` `clearOfEnemies` (with `threatens` and `STATION_RANGE`, which the view's battle stations now read
from there), one line in `world.js` `stepHome`, and the shuttles in `render/capitaltraffic.js`. Shots:
`npm run shot -- capital-doors`.

- **Only yours, only in a squadron sector.** Each step with no enemy within 200 of its hull, every door is opened again;
  the door's own 4 s hold shuts it after. A rival's doors and a fleet battle's are untouched.
- **The sim keeps no memory of its own.** The view holds battle stations 4 s after the last enemy leaves; the doors
  reopen as soon as none is near. One that leaves within the hold never shuts them.
- **The shuttles**: onto the sponson roofs while the doors are shut, as before (so the Encounters preview is unchanged),
  and into two bays while they are open. A Bastion now has 18 items, two of them always hidden.
- **`COVER_LANDED` measured again** (`coverlanded.mjs`): Bastion 0.772 bolts landed a second before, 0.780 after;
  Meridian 1.311 both. The model keeps 0.78. The Hegemony's squadron bands hold, none loosened.
