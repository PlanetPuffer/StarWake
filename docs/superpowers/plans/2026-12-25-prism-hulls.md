# The Prism's hulls (four-bosses design, §5, §7 and §12, PR 5)

The approved drawing (the fitted-together ship) becomes four warships (`src/gen/warships/prism.js`): the locked ship and the
three it comes apart into, drawn from the same three pieces of code so that each parts from just where it lay. The sim flies
plans cut to the drawing (`prismPlan`, `prismShipPlan`), and today's fight works on them: the three are its three shards, each
with a form of its own. `src/render/prismview.js` turns the sim's lance, parting and locking into the hulls' dials. The
crystal prism, shard and plate drawings, and the crystal paint, go.

Tests first where they can be: the mirrors are hit where they are drawn, on both sides; every lance leaves a drawn lamp; the
three are the locked ship's own parts; and killed by your own shot each breaks into its pieces, drawn after it through
`actors.js` (`tests/prismhull.test.js`). The fight's length and danger are held to what they were.
