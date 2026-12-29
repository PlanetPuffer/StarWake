# The Bloom's ground army, and the shell pods it lands in (design round, December 2026)

Mockups only: nothing here is in the game. The Bloom's creatures are an old ship's repair drones gone wild, so each is shell and
bone grown over a machine, whose joints, pistons and engines show at the seams.

- `shell-pods.js`, `sound.mjs`: the first film, the pods at Cairn, which the owner took ("Yes pods is good").
- `army-moves.js`, `moves-sound.mjs`: the second film, army A on the move and firing, after the owner's notes on it. A film is made with
  `npm run round -- docs/mockups/bloom-army/<film>.js <out> --film`, then `node docs/mockups/bloom-army/<its sound>.mjs <out>/<film>.mp4 <film with sound.mp4>`.
  One round at a time: two side by side in one worktree take each other's models. The films are not in the repository.
- `movers.js`: army A in jointed parts (`rig.js`), with its gaits. Every foot is planted by how far the beast has come, so none slides:
  the runner's bound is 17 long (1.4 a second at 24), the bulwark's round of four single steps 9 long (0.67 a second at 6).
- `digging.js`, `ground.js`: the digger in, along, up and thrown out by a rocket; the ground it breaks, whose every piece stays in its own place.
- `field.js`: Cairn's plain, the wall's guns and their fire, for both films. `dub.mjs`: what lays the game's sounds under either.
- `sheet-1`: the pod, and the runner, the ram and the burrower in two makes. `sheet-3`: the three that shoot from the ground, the longhorn, the lobber and the sky guard.
- `sky.js`, `sheet-4`: the three middle-sized flyers, as the owner asked on 29 December: neither an animal nor a ship with shell on it, but a hull in a few
  great parts that hang apart, held by light. The cradle carries a pod, the shutter is a roof over those on the ground, the striker hunts ships. A fifth of each at most is
  found (a cargo keel and an engine; a broken shield ring; a cruiser's gun and an engine). Its two earlier tries, both turned down: animals in outline (the yoke, the visor,
  the hammerhead) with a film's scenes, in commit 016c1e212; navy ships with shell on them were never kept. No film until the army's own direction is chosen.
- `army-a.js`: the shellbacks, four legs under lapped pale plates, amber light. `army-b.js`: the blackhorns, not gone on with. `pod.js`: the pod, its crater, a jaw broken off.
- `beast.js` (legs, joints, pistons, bells, jaws, lames) and `shellwork.js` (plates, horns, their light) are what they are drawn with.
- `try.js`: the digger's moves in tiles, to look at while drawing.

The owner has turned down the giant ("No giant"), and growth on buildings.
