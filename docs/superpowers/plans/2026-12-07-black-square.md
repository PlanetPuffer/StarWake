# No black square when an enemy missile lands

Symptom (the owner's report, 2026-12-07): "My screen has a black square on it, whenever an enemy missile lands."

Lead: a pixel that is not a finite number (NaN or infinity) anywhere in the frame. The bloom (UnrealBloomPass on the
composer's half-float buffer) blurs it down its mip chain into a block, and the tone mapping turns the block black. A
missile landing on you lights your shield bubble, whose rim term in `effects.js` is
`pow(1.0 - abs(dot(normalize(vNormal), normalize(vView))), 2.5)`: where the bubble faces the camera square on, rounding
can lift `abs(dot)` a hair over 1, the base goes negative, and `pow` of a negative base is NaN.

1. Measure it in the browser on a build of this branch (own port): show that one NaN pixel makes the black square, that
   this GPU's `pow` of a negative base is NaN, and how often the shield's `abs(dot)` passes 1 over many views of the
   bubble. Try to catch it in play (missile frigates firing on a shielded player, the frame read back).
2. Test first (Node): every `pow` in the GLSL under `src/render` takes a base that cannot go negative (wrapped in
   `max`/`clamp`/`saturate`, or a name declared from one, or an allowlisted case with its reason), and no
   `1.0 - abs(dot(` or `1.0 - max(dot(` stands unclamped. Seen failing on `main`.
3. Fix at the source: clamp the facing term in the shield bubble (effects.js), the domes (domes.js), the zones
   (zones.js), the planets' fresnel (bodies.js) and the sea's (water.js); the backdrop's dust band squares its term
   rather than `pow(x, 2.0)` of a negative x.
4. Belt and braces, at no extra pass: the bloom's high-pass reads every pixel of the frame already; there a texel
   that is not finite counts as black, so whatever puts one in the frame can never grow into a square again. Test
   first (Node) that the patched shader carries the guard, and that the patch fails loudly if three changes the
   shader it patches.
5. Audit the rest of the custom shaders for the same class (normalize of a vector that can be zero, division by a value
   that can be zero) and record the result.
6. Full suite, a fresh review, CHANGELOG under [Unreleased], a verify-checklist line, PR (not merged).

## Built

**What was found (measured in Chrome on this machine: ANGLE over Metal, Apple M2 Pro, a build of this branch on its
own port, the frame read back from the composer's half-float buffer and from the canvas):**

- One pixel that is not a number makes the square. A 2-pixel NaN dot drawn in front of the camera turned about 55% by
  70% of the 1024×768 view pure black for that frame (the bloom's mips blur it into a block, the tone mapping turns
  the block black).
- On this GPU `pow(x, 2.5)` of a negative `x` is NaN (`pow(x, 3.0)` and `pow(x, 2.0)` happen to come out finite).
- The shield bubble's `abs(dot(normalize(vNormal), normalize(vView)))` does pass 1 in real renders of the bubble's own
  shaders: in 5 of 15,942 random views (512×384, one sample a pixel), one pixel each, where the bubble faces the camera
  square on. The game's 2048×1536 shades about 16 times as many pixels a view (4× multisampling still shades once a
  pixel), so about 16 times the chances. A GPU whose `normalize`
  overshoots further (Direct3D's approximate reciprocal square root, for one) passes 1 far more often: with the error
  exaggerated to 1e-5 the original shader made NaN in 20 of 100 views, the fixed one in none.
- Not caught in play on this machine: about 12 missile hits on a shielded player (6 on the shield), and 300 to 1,400
  frames of forced shield flashes on the player from varied headings, showed no NaN and no black square. So the owner's
  square is pinned to the bubble by the evidence above, not by a capture: the bubble lights exactly when an enemy
  missile lands on your shield, and of everything a landing missile draws (the explosion's particles, the sparks,
  the bubble) it is the only shader whose arithmetic can make NaN.

**Rulings:**

- The facing term is clamped to [0, 1] before `pow` in the shield bubble (`effects.js`), a city's domes
  (`domes.js`), the danger zones (`zones.js`), the planets' fresnel (`bodies.js`, `max(dot, 0)` became
  `clamp(dot, 0, 1)`) and the sea's (`water.js`, likewise). The backdrop's dust band squares its term by hand instead of
  `pow(x, 2.0)` of an `x` that is often negative. Every result is the same wherever the old one was defined.
- The bloom's high pass (it reads every pixel of the frame already, so no extra pass) takes a texel whose exponent bits
  are all set (NaN or an infinity) as black. Tested on the bits, not with `isnan` or `x != x`, which a compiler's fast
  maths may drop. A stray pixel from anywhere now shows as itself (one dark pixel), not as a square. `renderer.js`
  patches three's shader by its texel read and throws if three ever changes it, so the guard cannot quietly fall off.
  Low quality has no bloom, so nothing there grows.
- `tests/shadernan.test.js` scans every shader string under `src/render`: each `pow` base must be `max`/`clamp`/
  `saturate` with a literal bound, `1.0 -` a value clamped into [0, 1], or a name declared from one of those; the two
  warp-tunnel bases built on `fract` are allowlisted with their reasons. No `1.0 - abs(dot(` or `1.0 - max(dot(` may
  stand unclamped.
- **Audited, left as they are:** the particles' `gl_PointSize = aSize * uScale / max(-mv.z, 0.1)` cannot divide by 0
  and a point closer than the near plane (0.5) is clipped anyway, so the 0.1 never binds; the other `normalize` calls
  take vectors that cannot be zero (a sphere's normals, `normalize(position)` on a sky sphere, the sea's normal with
  its 1.0 up, the buildings' facade axis with its 1e-5, the weather's streak with its length test), or zero only with
  the camera exactly on a vertex (the bubble's and the zones' view vectors); the divisions are by uniforms set non-zero
  (a planet ring's widths, window and street sizes, a crust's scale) or guarded (the weather's clipped streak, the
  growth's lobed edge, whose lobes sum under 1). `atan(d.y, d.x)` in the ground's growth mask is undefined only on the
  growth's exact centre point.
- Particle sizes near the camera are left alone: a big dark smoke puff in your face is a soft disc, not a square, and
  the GPU clamps its size (511 px here).
- **Review (fresh opus subagent), what was fixed:** the branch conflicted with main's #210 (`BLOOM_THRESHOLD`): rebased,
  `createBloom` uses it and the test compares against it. The scan's name lookup could pass a name declared twice, a
  parameter or a reassigned one: a name now passes only when declared once in its file and assigned only there. A
  clamp's bounds must both be literals, low at least 0 and no higher than high (`null >= 0` was true in JS). The scan
  skips comments and walks subfolders. Each was seen failing in the scan's own-rules test first. The 64× density claim
  became 16×; the checklist's frigates come from sector 3, not 5.
- **Review, dismissed:** four `smoothstep` calls with their larger edge first (bodies.js, weather.js, camera.js) are
  undefined by the letter of GLSL ES 3.00 but work as a reversed step everywhere and never have equal edges, so they
  make no NaN; pre-existing and out of this fix's scope (backlog). A broad region of huge finite values could overflow
  the half-float buffer to infinity after the bloom's composite; no shader comes within three orders of magnitude.
