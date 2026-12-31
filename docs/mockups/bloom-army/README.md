# The Bloom's ground army, and the shell pods it lands in (design round, December 2026)

Mockups only: nothing here is in the game. The Bloom's creatures are an old ship's repair drones gone wild, so each is shell and
bone grown over a machine, whose joints, pistons and engines show at the seams.

- `FLYERS.md`: the flyers, how they fire, and the basic soldier, the bell, in three ways of standing.
- **The units chosen by the owner, 30 December: `units-sheet-3.jpg`**, in the Bloom's own colours (bone in two tones, magenta and plum bands, acid green light 0x86e010; no orange or amber). There is no runner: the soldier does its job.
  - The soldier (`units.js`, 'soldier'): a bare heart in a broken ring, afloat; some 7 high with the air under it, at `SOLDIER` (0.66). 2,992 triangles.
  - The bulwark (`units.js`, 'bulwark'): a gate of great slabs ahead, two shields to a side behind it, each of its own height and apart, six flares in the trench between them under two lids; hung low. 12.8 wide, 15 long at `SCALE` (0.78). 3,866 triangles.
  - The digger (`units.js`, 'digger'): a ring of five lapped blades that turns round a hot heart. 10 high. 1,950 triangles.
  - The sky guard ('A sky guard' of `otherworld.js`), at 0.7 of its size there: 15 long. 20,430 triangles, too many for the game as it is.
  - The flyers (`sky.js`, see `FLYERS.md`): the drawings the owner liked, 11.3 long where a navy's gunboat is 9.4. 7,734 (shutter), 8,016 (striker), 9,040 (gunner).
  - To draw it: `npm run round -- docs/mockups/bloom-army/small-flyers-sheet.js docs/mockups/bloom-army` (its foot, what is not on Cairn), then `units-sheet-3.js` the same way. `units-try.js`: each from three sides, and what `modelcheck --from` reads.
  - Watch for in any redraw: one dome of plates on the bulwark reads as a tortoise, narrow ones as ribs or fingers; loose pieces close in under a floating thing read as its feet.
  - The soldier's bell, its shots and the flyers are green in the code now; the older sheets and films show them in amber. The shell pods (`crescent-pods.js`, `pod.js`) are still amber.
- `units-sheet-2.jpg`: the round before, two takes of each and simpler flyers, in amber: what the owner chose from. Its source is in commit eca8aa7ff.
- `units-sheet.jpg`: the round before (the bulwark, digger and sky guard on the bell's skirt), turned down. Its source is in commit fbce20170.
- **How the pods arrive, a rough round:** the Bloom's cruiser, the Crescent, carries eight on the inner shoulders of its horns (`crescent-sheet.js`, `crescent-sheet.jpg`: seated, or hung in its open middle, which stands in
  the way of its beams and of what it hauls). The film is in three parts, for a round has one place: `crescent-space.js`, `crescent-ground.js`, `crescent-front.js`, each with `npm run round -- <it> <out> --film`, joined
  with ffmpeg's concat, then `crescent-sound.mjs <joined.mp4> <out.mp4>`. `crescent-pods.js` holds the seats, the letting go, the planet and the ship as the ground sees it.
  The ship is the game's own model with nothing changed: the seats are stood on it. A pod is 38 long and 28 wide, the ship 361 long, its gate 42 across.
- `trooper-sheet.jpg`, `-1-2`, `-3-4`: the round before, the common soldier in four takes; the owner took the second, the bell, with changes. Their sources are in commit e71d748b4 (`troopers.js`).
  Watch for in any redraw: a hook curled up ahead reads as a rhino from the air, two blades over the hood as ears, a mouth with lips as a snout, a round dome on four corner legs as a tortoise.
- `shell-pods.js`, `sound.mjs`: the first film, the pods at Cairn, which the owner took ("Yes pods is good").
- `ground-sheet.js` (`ground-sheet.jpg`, and `-a`, `-b`, `-c`): the round before, stills only, turned down: three armies that are not animals, a runner, a bulwark and a sky guard in each, with
  their outlines beside a navy's tank. The owner turned the animal bodies down ("too animal oriented", "rhinos, pumas, etc") and machines merely taken over ("fully adapted for blooms
  feeling of otherworldly"). The test is the outline: nobody may name an animal from it. A, the rollers, is the first choice: the flyers' own thick unlike shells, turning round a lit core.
  Drawn in `otherworld.js`, with `shells.js` (the flyers' first kit) and `pieces.js` (long shells along a curve).
- Everything below draws the animal bodies, set aside with them; what carries over is their timing: the runner's attack (`biting.js`), the flares, which take 20 seconds to refill
  (`REFILL` in `movers.js`), the digger on foot and boring into a wall (`digging.js`, `wall.js`), and a guard that aims ahead or up. `army-moves.js` and `sheet-3` still show the older guard and its quills.
- `army-moves.js`, `moves-sound.mjs`: the second film, army A on the move and firing, after the owner's notes on it. A film is made with
  `npm run round -- docs/mockups/bloom-army/<film>.js <out> --film`, then `node docs/mockups/bloom-army/<its sound>.mjs <out>/<film>.mp4 <film with sound.mp4>`.
  One round at a time: two side by side in one worktree take each other's models. The films are not in the repository.
- `movers.js`: army A in jointed parts (`rig.js`), with its gaits. Every foot is planted by how far the beast has come, so none slides:
  the runner's bound is 17 long (1.4 a second at 24), the bulwark's round of four single steps 9 long (0.67 a second at 6).
- `digging.js`, `ground.js`: the digger in, along, up and thrown out by a rocket; the ground it breaks, whose every piece stays in its own place.
- `field.js`: Cairn's plain, the wall's guns and their fire, for both films. `dub.mjs`: what lays the game's sounds under either.
- `sheet-1`: the pod, and the runner, the ram and the burrower in two makes. `sheet-3`: the three that shoot from the ground, the longhorn, the lobber and the sky guard.
- `sheet-4.jpg`: the first round of the three middle-sized flyers (`sky.js` in commit 6baf53992); now see `FLYERS.md`.
- `army-a.js`: the shellbacks, four legs under lapped pale plates, amber light. `army-b.js`: the blackhorns, not gone on with. `pod.js`: the pod, its crater, a jaw broken off.
- `bulwark-moves.js` (drawn in `bulwark-takes.js`): the bulwark on the move, two takes for the owner to pick from: A afloat, its slabs breathing from gate to stern; B carried on its own four walls. Both shoot four small missiles from under their lids; neither has a loose piece.
- `beast.js` (legs, joints, pistons, bells, jaws, lames) and `shellwork.js` (plates, horns, their light) are what they are drawn with.

The owner has turned down the giant ("No giant"), and growth on buildings.
