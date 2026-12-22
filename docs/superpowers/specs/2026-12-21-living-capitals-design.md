# Capital ships that feel alive

Designed 2026-12-21 from the owner's request of that day. Builds on `2026-11-26-capital-ships-design.md` (the ships and
their parts), `2026-11-26-fleet-battles-design.md` (broadsides, the break-up) and `2026-11-26-landing-design.md` (the
bay). **Draft, awaiting the owner.** Marks: *(Owner)* decided by the owner; *(Proposal)* awaits approval with this spec;
*(Ruling)* a detail this spec settles. Pictures, from a throwaway prototype in the real game:
`docs/mockups/living-capitals/`.

## Intent

*(Owner, 2026-12-21)* "The capital ships look very... dead. The defense mechanisms don't really move, nothing about it
feels alive. Is there a way to make it feel like a proper capital ship that in the lore holds ships and thousands of
people. Obviously we can only see the outside." On guns that move, traffic, people, machinery and a ship that reacts:
"Let's do that, yes."

Not here: the Bastion being too dark (the parts build, branch `capital-parts`), and the engine flames
(`2026-12-21-brake-and-flames-design.md` §4).

## 1. What it is today

Read from main at `2adec9b`.

- **Three still meshes** (`render/capital.js`): hull, lights and lamps, and a Bastion's doors. The lamps blink. About
  2,200 windows a ship, 72% lit by a fixed rule, never change. Low quality has none.
- **A bay is a dim back wall** and a lamp. Nobody and nothing is in it.
- **The main batteries are part of the hull**: six on the Meridian, nine on the Bastion, for ever aimed at the nose.
- **Point-defence turrets turn only on a ship carrying its parts** (a raid or a battle, `render/turrets.js`). **Your own
  capital in a squadron sector does shoot**, from every mount, at the nearest enemy within 250 (`stepCover`); but its
  mounts are drawn into the hull, so bolts leave guns that never move. That is much of the "dead".
- **The only reaction** is crippling: lamps off, lights at a fifth.
- **A quiet capital is rarely seen**: 3 s on arrival, 4 s between waves, then from the last kill until you warp. So the
  life has to work in the middle of a fight, not only at rest.

## 2. What sells it, best effect for its cost first *(Proposal)*

| | What | Why it is there |
|---|---|---|
| 1 | **Living windows**: decks of small windows in rows, rooms going on and off over 14–64 s, people crossing behind the near ones | They set the scale. Eleven to eighteen times as many as today, for one draw |
| 2 | **Lit bays**: ceiling lamps, a deck office, parked fighters and a shuttle, crates, crew, a marked lane | The clearest proof that it holds ships |
| 3 | **Guns that turn**: each point-defence mount to what it really shoots at; the main batteries to the rival | The owner's first complaint |
| 4 | **It reacts** (§4): shutters, red lines, breaches, power dying in sections, escape pods | People are only believed when something happens to them |
| 5 | **Small traffic with lights**: tugs towing containers, shuttles in and out, lead-in lights running to each bay | Motion you can see from 600 |
| 6 | **Hull crews**: suited figures with work lights, a repair craft beside them | The best ruler for size within 200 |
| 7 | **Each ship's own machinery** (§3) | Cheap once the craft are there: the same draw |

**Cut** *(Ruling)*: **spinning rings** (the Meridian's are solid and carry its main guns, turrets and shield emitters:
turning them would move targets and walls under you); radiators and swinging dishes (nothing to see past 100); large
moored freighters (you would fly through one); a show patrol of fighters on a rival's ship (they would look like
targets; its real fighters are its patrol).

**What reads at each distance**
- **2,000**: engine flames (the flames build), two strobes, the glow of lit decks, traffic as moving points.
- **600**: rows of lit decks, bays as bright boxes, which way the main guns point, a shutter wave going down the hull.
- **200**: containers on a tow, crews, turrets turning, the parked ships.
- **Along its flank**: people in the windows, crew on the bay floor, the office over it.

## 3. Two characters *(Proposal)*

- **The Meridian**: orderly and bright. Long unbroken decks, 95% of rows lit, white with a little blue. **Trams** run
  round the ring faces and along the spine's rails, evenly spaced. Traffic keeps lanes. Shutters close in one clean
  wave, bow to stern, in 2 s.
- **The Bastion**: heavy and industrial. Fewer, deeper-set rows (62%), amber with some red. **Gantry cranes** crawl
  along the terraces; **ore barges** sink into the glowing forge and come up empty; steam vents from it. Traffic is
  slower and in ones. Shutters close terrace by terrace, unevenly, in 3 s.

## 4. The life cycle *(Proposal)*

One state a ship, worked out by the view each frame from what the sim already holds; the sim never knows.

| State | When | What you see |
|---|---|---|
| **At rest** | no live enemy of it within 900 of its hull for 3 s | everything in §2; dockers, crews out, full traffic |
| **On watch** | an enemy within 900, none within 500 | the decks stay lit; crews go in; half the traffic, none on the side the enemy is; guns already turn |
| **Battle stations** | an enemy within 500, or one of its mounts fired, or a broadside either way; held 8 s after | a wave of shutters, bow to stern; red lines along the decks; red beacons on the turrets; bays dimmed to red, still working; no traffic |
| **Damaged** | its bar under 70%, or a fifth of its parts down; on top of the state above | a burning breach where each of the last five parts broke, sections flickering, a repair crew at each breach |
| **Crippled** | `cap.crippled` | the shutters fail open on dark rooms; power goes section by section over 6 s; guns droop where they stopped; a few pods |
| **Falling** | `coreExposed`, then the break-up | pods stream from both flanks for up to 25 s, lights die from the core outward, the break-up's own blasts, and dark |

- **Yours and the rival's use one rule.** A rival's in a raid arrives at battle stations. Yours in a squadron sector
  cannot be hurt, so it only ever moves between the first three.
- **The bar** is `cap.hullBar` in a battle; a raid has none, so there it is the share of its parts down. Breaches sit at
  a dead part's `mount`, so what you broke is what burns. *(Ruling)* A breach is drawn on the hull, never on a live
  part.

## 5. Show and fight

### 5.1 The rule for show *(Ruling)*
- **It reads the sim and never writes to it.** Its variety is a hash of its own, never a stream of the run; its motion
  is a function of the view's clock.
- **It never looks like a threat, a target or a pickup.** Show craft are in no list the HUD, radar, targeting or guns
  read. Lights are white, amber and green, never an enemy's red glow; nothing spins or pulses like a pickup; craft are
  under 5 long and slower than anything that fights.
- **They keep clear of you**: a craft within 25 of your ship slides aside, and none is drawn within 12 of the camera.
  Lined up on a bay within 250, its lane empties and its lead-in lights run to it. Parked ships and crew leave the
  middle of the floor (8 either side) free: you land there.
- **Shoot a shuttle or a pod and nothing happens**: the shot passes through. No score, no mark, no sound, no penalty.
  The hangar command's pods (a named pilot's) are real, carry a mark and are never in this set.
- **A rival's ship keeps its craft home** in a fight. Only its guns, lights, crews and pods show.

### 5.2 Guns *(the turning: Owner; how, a Ruling)*
- **Your capital's mounts** are lifted out of the hull into one instanced set and turned, in 0.2 s, along the `dir` of
  the `shot` event the sim already sends (matched to the nearest mount of ship `id`). Between shots they keep following
  that enemy while it is in reach. The bolt is the sim's, as today. No balance moves.
- **A rival's turrets** are aimed by the sim and stay exactly so: a turret must point where its next bolt goes.
- **The main batteries** are their own approved build (they swing, recoil and fire the broadsides). It lifts them out of
  the hull; this spec adds only what they do otherwise: at rest fore and aft, tracking the nearest hostile capital from
  "on watch", drooping when crippled.

### 5.3 Shooting down missiles *(Owner's idea; the answer a Proposal)*
Today nothing on a capital shoots at missiles; only your own bolts can.

- **Yours: real.** A mount with an enemy missile in reach and in its cone (the same 250 and 80°) fires at it before a
  ship. It takes that mount's next shot rather than an extra one, so the ship's total fire is what it was. Its bolts
  must then be able to strike a missile (`owner: 'cover'` beside `'player'` in the bolt step). Only `kind: 'missile'`:
  never mines, eggs or globs. It gives you a place to run to with a missile behind you.
- **A rival's: no, not even as show.** A raid's Meridian has 36 turrets, each firing every 4.7 s. If a third of them
  bear, that is about 2.5 shots a second at your missiles: seekers and swarms would mostly die, and the penetration
  missile, one or two shots with a 10–14 s reload, is built for exactly this target. Tracers that never hit would only
  mislead you.
- **Bands**: `curvesquad-compact-capital`, `curvesquad-hegemony-capital` and `yourcapitalsim`, before and after; in a
  battle your capital's turrets are parts, not cover, so the battle bands do not move. If a band leaves its range, fewer
  mounts may fire at missiles; the band is never loosened. If it cannot hold, this part is dropped.

### 5.4 The Bastion's doors *(Proposal)*
Its bays hide behind doors that are solid while shut ("what you see shut is what you hit"), so show may not open them,
and at rest you would never see its bays. **Your own Bastion holds them open until battle stations**, then shuts them,
opening for each ship as today. A small real rule in the sim (`openDoor`, on enemies within 500), in a squadron sector
only. A rival's doors do not change.

## 6. With the other designs

- **Hangar command** (`2026-12-21-hangar-command-design.md`): the ships it calls in and sends out are real and use the
  same bays and lead-in lights. When one is on its way in or out, show traffic leaves that bay. Neither needs the other.
- **Landing**: you stand on the lit floor and see the crew, the office and the parked ships round you. The bay panel
  covers the right of the screen, so nothing that matters is only on that side.
- **Radio** (`2026-12-21-radio-voices-design.md`): a voice means a name, so a capital does not talk. The view's states
  are not facts the radio may use; it has the sim's own (`capitalCrippled`, `coreExposed`).
- **Parts**: its colours, sizes and rim light are used as they are. **Flames**: dark once crippled, as that spec says.
- **The break-up**: the drawn ship is removed when it splits (`capitalBreak`), so pods live apart from it and drift on 4
  s.

## 7. Performance

Measured on the prototype: M2 Pro, 1728 × 1000 at ratio 2, one scene at a time, best of 4 rounds. **The machine was very
busy** (load about 50; other builds and a game were running), so whole-frame times are high and differences under about
0.4 ms are noise. The build measures again, quiet, with the graphics build's `npm run gpuframe`.

| Scene | High, today | High, with life | Low, today | Low, with life | Draws a frame | Triangles |
|---|---|---|---|---|---|---|
| Meridian from 250 | 18.4 ms | 18.1 ms | 2.8 ms | 2.6 ms | 31 to 45 | +29,000 |
| Along its flank | 13.5 | 13.8 | 0.7 | 0.9 | 31 to 45 | +29,000 |
| Two capitals at battle stations | 21.9 | 21.6 | 3.3 | 3.5 | 33 to 53 | +34,000 |

**All of it costs about 0.2 to 0.4 ms on High**, by switching it off and on in the same run, and about 0.2 ms on Low. No
one part stood out of the noise. It takes 0.05 ms of the processor a frame. What makes High slow is not here: the same
scenes cost as much without it. That is the graphics build's work, and **this waits for it**.

| Budget *(Ruling)* | High | Low |
|---|---|---|
| GPU, one ship / a battle's two | 0.5 / 0.8 ms | 0.3 / 0.5 ms |
| Draws, a ship | 14 | 9 |
| Windows (one draw; rows as strips, windows cut in the shader) | 41,000 Meridian, 25,000 Bastion | the same, no people behind them |
| Bays (one merged mesh) | 11,000 triangles | the same |
| Craft, crates, trams, cranes | 80 | 30, no crates or trams |
| Figures on hull and deck | 70 | none |
| Lamps (one draw of points) | 340 | 160: strobes, lead-in lights, beacons |
| Tracers, breaches, pods | through today's effect pools, and 40 pods | the same, 15 pods |

- **Never dropped**: turning guns, shutters and red lines, breaches, crippled and falling. They tell you how the fight
  goes.
- **Nothing allocated a frame, no object made after the ship is first drawn.** Motion is worked out from the clock into
  fixed buffers. Instanced sets are shared by both capitals, so a battle does not double the draws.
- **Far off** (over 1,500) craft, figures and bay contents are not drawn; the windows' shader fades to an even glow so
  rows never shimmer.

## 8. The pictures

`meridian-600`, `meridian-200`, `bastion-600`, `bastion-200` (today over proposed; both halves carry the parts build's
paint), `bays-at-work`, `flying-the-flank`, `battle-stations`, `damaged`, `falling`, all `.jpg`, and
`going-to-stations.webp`, a 7 s loop: at rest, shutters and guns, two broadsides, at rest again.

**What stills cannot show**: rooms going dark one at a time, trams and tugs moving, the lead-in lights running, people
walking behind glass. Known faults: the rows look a little striped on the Meridian's lit side at 600 (break them up
more), the bays glare a little, and `damaged` has a hard-edged smoke cloud. **Not pictured**: a turret following a
fighter, and 2,000 away.

## 9. Tests

- **Show is only show**: a seeded raid, battle and squadron sector step for step the same with the life drawn and not.
- **The states**: each from a sim put in it, for both designs and both sides; no flapping as an enemy crosses 500 and
  900.
- **Clearances**: no craft's path enters a solid (every design, a full loop, except through a bay's mouth); the landing
  spot is free; no figure stands off a surface.
- **No flicker**: `capitaldepth.test.js` covers the new windows, shutters and breaches (a layer of their own, `LAYER`).
- **Guns**: a mount ends a turn facing its shot's `dir`; every `shot` of your capital finds its mount.
- **Budget**: counts, draws and nothing allocated, in a test; `capitalperf` and `fleetperf` for the sim's parts (§5.3,
  §5.4); GPU times in the PR. `npm run shot` gains `capital-rest`, `capital-stations`, `capital-damaged`.

## 10. PR plan *(Ruling)*

After the parts build and the graphics build merge. One at a time: every one edits `render/capital.js`, as do the
broadsides and flames builds. Those two may go before or after any of these. Each has a changelog fragment and a
**minor** version bump.

1. **Windows and bays** (full, Opus): a new `render/capitallife.js`, the window shader, bay interiors, lamps in one
   draw, the states of §4 with their shutters, red lines and section power. Biggest effect.
2. **Your capital's guns turn** (small, Sonnet): `capital.js`, `turrets.js`, `actors.js`.
3. **Damage and death** (small, Sonnet): breaches, repair crews, pods; `capitallife.js`, `capitalfight.js`.
4. **Traffic, crews and machinery** (full, Opus): craft, lanes, trams, cranes, barges, hull crews, keeping clear of you;
   the Bastion's doors (`world.js`, `capitaldoors.js`; §5.4), with the Hegemony capital bands re-run.
5. **Missiles shot down** (full, Opus; `world.js`): §5.3 alone, so it can be dropped alone.

## For the owner

1. **May your own capital's turrets really shoot down missiles near it?** *Recommended: yes*, in place of a shot at a
   ship, as its own build with the bands measured. **And the rival's yours?** *Recommended: no*; it would blunt seekers,
   swarms and the penetration missile against the target they are for.
2. **Should your Bastion keep its bay doors open until enemies come near?** *Recommended: yes*; otherwise its lit bays
   are never seen.
3. **Shuttles and escape pods cannot be hit, for good or ill.** *Recommended: yes.* The other way, a penalty for
   shooting pods, needs them real and marked, and punishes stray shots.
4. **The Meridian's rings stay still**, with lit trams running round them in place of the spin you agreed to.
   *Recommended: yes*; they are walls with guns on them.
