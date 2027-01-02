# Starwake

![Starwake title screen: an asteroid field, a ringed blue planet and the game's controls](docs/screenshots/title.jpg)

**A roguelike space shooter in one HTML page. Every ship, rock, planet and
city in it is made by code while you play, and every sound but the recorded music.**

You launch from a dock with whatever you can afford, warp from sector to
sector, and fight your way through raiders, space creatures and bosses that
fill the sky. When you're shot down the run ends, your
score turns into credits, and you go back to the dock to spend them and try
again. No two runs fly through the same sectors.

Some things Starwake does not have: image files, 3D models, sound files or a
loading screen. It has a seed and a lot of opinions about what a carrier
should look like.

## Why it exists

As a kid I watched Star Wars and spent hours imagining the space game I
wanted to play: dogfights through asteroid fields, warships big enough to
blot out a star, and diving from orbit straight into a fight on the ground.
Starwake is a fun project to finally build that game, the way I pictured it.

It is also an experiment in building a game with AI. Starwake is written with
[Claude](https://www.anthropic.com/claude), Anthropic's AI model, through
Claude Code. I decide what the game should be and how it should feel, play
it, and approve every change; Claude writes the code, the tests and the docs.
Every pull request in this repository went through that loop.

Starwake is an original game inspired by Star Wars, not a Star Wars game. It
is not affiliated with or endorsed by Lucasfilm or Disney, and uses none of
their names, characters, art or sound.

## One page, and its music

- **The whole game is a single HTML page**, `dist/starwake.html`, with the
  recorded music beside it in `dist/music/`. Serve the `dist` folder from any
  static web server and play it in a desktop browser (`npm run serve` also
  keeps save files on disk).
- **About 2 MB, around 750 KB gzipped.** The first design budgeted 250 KB
  and the game has grown well past that, but all of it is still code: the game
  loads no art and no mesh. The recorded music, for calm
  flight, fights, hyperspace and the end of a run (1.5 MB a piece at most), is
  fetched while you play, if the music is on; without it the game plays music
  of its own making.
- **Built on [Three.js](https://threejs.org/)**, loaded from a pinned CDN
  version (0.170.0), so the page needs an internet connection to start.
  Everything else (generation, simulation, HUD, menus and the synthesized
  sound) is inside the page.
- **Deterministic.** The world comes from seeded random streams, so a seed
  rebuilds the same sector, and the simulation runs in Node with no browser at
  all. That is how the test suite flies bot pilots through whole fights.

## Features

<table>
<tr>
<td width="50%"><img src="docs/screenshots/space-combat.jpg" alt="A carrier boss inbound near a blazing star in a magenta nebula"></td>
<td width="50%"><img src="docs/screenshots/desert-surface.jpg" alt="Flying low over a desert planet between mesas in a dust haze"></td>
</tr>
<tr>
<td><img src="docs/screenshots/city-surface.jpg" alt="Flying through a rainy city of lit towers with a shield dome over one district"></td>
<td><img src="docs/screenshots/shield-network.jpg" alt="A shield dome on desert ground, fed by relays you must shoot down first"></td>
</tr>
</table>

**A run that never ends until you do.** Each sector sends waves of enemies,
then a boss, then a warp gate. Sectors get harder, add elites and aces, and
start throwing in twists: ion storms, ambushes, bounty hunters, salvage
fields. Your hull carries over between jumps. There is no respawn.

**Ten bosses, each a puzzle.** Shoot off the carrier's
turrets, then its hangar bays as they open. Hide behind a rock when the dreadnought sweeps its beam.
Fly in under the Storm Fort's bubble, or break the coils that hold it up.
Dogfight the Ghost, and find it again when it goes dark.
Break the ovarch's plates, shoot its eggs before they hatch, and get behind
it when its maw lights up.

**Space that is alive.** Asteroid belts, ringed giants, wreck fields, nebulas
and star coronas, each with its own creatures: mimic rocks that wake up when
you get close, leeches that latch on and drain your shield, needlefin shoals
that ball up and stream through you, and veilwings that hunt you while
invisible.

**Planets you can dive into.** Some sectors send you down to a planet: dive
through the atmosphere and fight over rocky, ice, desert, lava, ocean, city and alien
worlds, each with its own weather, ground defences, shield domes, convoys and
nests.

**A war you pick a side in.** Fly for the Meridian Compact, the Corvane
Hegemony or the Bloom (a swarm of fused flesh and stolen hulls). Your side
gives you its own refit, gear and abilities, sends squadrons of wingmen into
its sectors with you, and gains or loses ground depending on how you fly.

<table>
<tr>
<td width="50%"><img src="docs/screenshots/route-screen.jpg" alt="The warp tunnel route screen: a war map with sector cards and a warp shop"></td>
<td width="50%"><img src="docs/screenshots/dock.jpg" alt="The dock's shop: side gear and abilities unlocked by rank, and the Wayfarer ship"></td>
</tr>
</table>

**Choose your route.** Between sectors, the warp tunnel shows you the next
sectors to pick from: who holds each one, its environment, its planet, its
boss and what it pays. A warp shop sells supplies for the road.

**A dock to come home to.** Seven ships (Wayfarer, Interceptor, Gunship,
Tender, Nightjar, Mattock and Switchblade), a hangar full of guns, missiles, shields,
modules and consumables, upgrade tracks for each ship, and ranks with your
side that unlock its best kit.

## Play it

You need Node 22 or later and a desktop browser with WebGL 2. Chrome and Edge
play best: they let the game hold the mouse while you fly.

```bash
npm install
npm run build
npm run serve
```

Then open <http://localhost:5173> and click to start. The game is played
with mouse and keyboard: aim with the mouse, left click to fire, right click
for the secondary weapon, Space to boost, Esc to pause. The title screen
lists all the keys.

[**How to play**](docs/how-to-play.md) is the full manual: every control, and
how runs, sectors, bosses, planets, the dock and the war work.

## Develop

```bash
npm test                       # about 4,900 tests, run in Node with no browser
npm run shot -- --list         # screenshot scenarios, drawn in headless Chrome
npm run shot -- boss           # e.g. a sector boss arriving, saved to shots/
```

The tests use Node's built-in runner. They cover the simulation, including a
bot-flown fight, and also rebuild the page. Most files run in parallel; the
step-time tests (`tests/<name>perf.test.js`) then run on their own, one file
at a time, because they time the simulation and the other files' load would
skew them. A full run takes about 12 minutes.

| Path | Contents |
|---|---|
| `src/core`, `src/gen`, `src/sim` | Seeded RNG and noise, procedural plans, and the simulation. No DOM, WebGL or audio, so Node can test them. |
| `src/platform` | Browser services the simulation must not touch: the `requestAnimationFrame` loop and `localStorage`. |
| `src/render` | The Three.js view, which mirrors the simulation. |
| `src/input`, `src/audio`, `src/ui` | Mouse and keyboard, synthesized sound, HUD, screens and tuning panel. |
| `src/main.js` | Wires everything to the fixed-step game loop. |
| `build.mjs` | Bundles `src/main.js` into `dist/starwake.html`, and puts the music beside it. |
| `music/`, `scripts/music/` | The packs of recorded music, and what makes them. |
| `scripts/shot.mjs` | The screenshot tool. |
| `docs/` | The [design](docs/2026-11-17-space-game-design.md), specs, the [roadmap](docs/roadmap-status.md) and the backlog. |

What changed and when is in the [changelog](CHANGELOG.md).

## Credits

The recorded music is played on the notes of
[VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) by Versilian
Studios, public domain (CC0 1.0).

## License

[MIT](LICENSE): free to play, copy, change and share, including in your own
projects. Keep the copyright notice and the license text with the code.
