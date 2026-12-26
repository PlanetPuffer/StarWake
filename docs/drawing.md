# Drawing a new ship or machine, and showing it

## Draw it
Draw into the ship kit (`src/gen/shipkit/kit.js`): forward is -z, up is y. Moving parts are `k.move`, or separate
`pieces` posed by a `pose(state, hinges)` (`scripts/studio/check.js` says what a model is).

## The parts shelf
Take a mechanism from here before drawing one (`docs/mockups/parts-shelf/contact.jpg`). Each says in its own comment
what it takes.

| Part | Call | From |
|---|---|---|
| Ram | `ram` (`shipkit/shelf.js`) | Switchblade |
| Folding arm, hinged joint on joint | `foldingArm` (`shipkit/shelf.js`) | Grafter tender's crane |
| Telescoping landing leg | `landingLeg` (`shipkit/shelf.js`) | Dropship |
| Track pod | `trackPod` (`shipkit/shelf.js`) | Convoy trucks |
| Lift engines, square and round | `squareLiftPod`, `roundLiftPod` (`shipkit/shelf.js`) | Dropship |
| Capacitor bank | `capacitorBank` (`shipkit/shelf.js`) | Storm Fort |
| Hinged launch doors, great hatch | `bank`, `hatch` (`warships/fittings.js`) | Arsenal |
| Engine nozzle, and one in its seat | `k.bell`; `engine` (`shipkit/raiderparts.js`) | Every ship |
| Hung cable | `cable` (`warships/ringwork.js`) | The warships |
| Pipe run, buried cable | `run`, `cable` (`shipkit/groundparts.js`) | Ground works |

A boss's own weapons are not parts: the Maelstrom's turret and the Storm Fort's coils and spear gun stay theirs.
Moving drawing code onto the shelf must change nothing: `node tests/tools/samedrawing.mjs <checkout of main>`.

## Show it
A design file needs only its models and a short list of scenes (`docs/mockups/studio-proof/design.js`):

```js
export const MODELS = [{ name: 'flak gun', draw, palette, unit: 1, ground: 0, travel, poses: { Open: { act: 1 } } }];
export const FILMS = [{ name: 'it opens', model: 'flak gun', biome: 'desert', seconds: 6, from: 'seat', state: (t) => ({ act: t / 6 }), captions: [[0, 'It opens']] }];
```

A film looks `from` `'seat'` (your ship's, `away` units off) or a direction; `state`, `spot`, `yaw` are of the time, and
`sky` is rose, blue or dark.

`node scripts/studio/draw.mjs <design.js> <out dir> [--before <old design.js>]`: a sheet a model (front quarter,
side, behind, above, outline, beside your ship, each pose) with triangles, draws, lightness and the drawing check, and
the films with their flicker figures. A model with `ground: 0` is stood on a planet (`biome`), and its lightness is
not measured: the rule is the space designs'. `node tests/tools/modelcheck.mjs --from <design.js>` runs the check alone. Fix
what it finds, or declare what is meant with `allow` and why. Look at the sheet yourself before the owner does.

## After a redraw: the war map
The war map shows a flat drawing of every boss, capital, player ship and raider, traced from its model. Whoever adds or redraws
one runs `node scripts/mapshapes.mjs <name>` (it writes `src/ui/mapshapes.js`) and looks at it with `--views <out.html> <name>`; one its side does not
tell gets a line in `BEST` (`scripts/mapshapes-page.js`). A test holds that a shape is there, not that it is current.

## The owner's rules
**Look**
- Nothing basic or old-fashioned: the ground's machines should look as detailed as the new turrets, not too earthy,
  and a working vehicle need not be very science-fiction.
- Calm: few colours, red and lights sparing. Readable against the sky; say whose it is, or keep it neutral.
- Not comical or oversized: a gun or blade is in proportion to what carries it.
- A favourite part is not put on everything: each new enemy gets weapons of its own kind.

**Motion**
- Everything that opens stays joined to what carries it, and moves as a thing with weight does. A ship moves as a ship,
  not as a spinning prop. A thrown thing must make physical sense; if its return cannot, do not have it return.
- Guns that must cover a flank or above can look up, not only turn. Nothing shoots into its own parts.
- A warning shows before a shot and is gone once it has fired.

**Play**
- Any order, any weapon, any stock ship can win: cover and mirrors slow, never block, and nothing makes you hide.
- Enemies fight the whole squadron. A warning says who is meant.
- Nothing annoying: what blinds or slows is short, and you can fly out of it. No new buttons. Few words; messages go
  to the comms unless something is about to hit.

**Showing**
- Few, large pictures with whole-word labels, read on a phone. A film long enough to see the whole move.
