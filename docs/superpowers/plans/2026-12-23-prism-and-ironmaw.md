# The prism and the Ironmaw: presence and difficulty (boss presence PR plan, step 7)

Spec: `docs/superpowers/specs/2026-12-21-boss-presence-design.md` §2 (the haul, the glide), and the boss offence
spec's "Built: PR 5" (the Ironmaw's growth). Test-first, in this order:

1. A drift the mind sets (`flight.js`): the velocity eases to it at the ship's acceleration, whatever the nose does.
2. The Ironmaw trudges on an arc, front on you, and hauls every 12 s; the prism glides round you after each lance and
   settles before the next charge (`ai.js`).
3. What kills the scripted pilot, measured by source, is fixed at its cause: the Ironmaw's unwarned spit, the weight of
   its attacks; the prism's mirrors. Its growth is turned back on and `grows: false` goes.
4. Fight bands, fight times, wins at none and half dodged; pictures; docs; review.

`world.js` gets only the acts' events (other builds are in it).
