# Manoeuvring thrusters — design

Owner-approved detail pass: ships have main-engine exhausts but no small jets, so turning, braking and the sideways
push of a turn look like sliding. This adds short RCS-style jets: small bright puffs from the right spots on a hull,
firing against the change the ship is making. The looks and thresholds below are the builder's calls, recorded here so
the owner can check them on the bench.

## Who gets them

Every plan with main engines (`plan.engines.length > 0`) gets thrusters: the player's six ships, the raiders (darts,
strafers, rammers, snipers, minelayers, frigates, shielders, gunboats), elites and aces (they wear the same plans),
wingmen, the distress freighter, and the engined bosses (carrier, dreadnought). Creatures, ground targets, satellites,
boss parts, the ringfort and the ovarch have no engines and get none: they are animals, buildings or fortresses.

## Where the jets sit

Planned in `src/gen/thrusters.js` from the scaled plan's own parts, after `planShip` sizes the ship: no random draws,
so the sim's streams and every existing look are untouched, and the same plan always gets the same jets. The hull is
measured from its parts' boxes (outline plates — wings and fins — count for the wing span only):

- **Fore and aft quads** at 22% of the hull's length from the nose and from the tail: one jet on each side face
  (exhausting ±X) and on the top and bottom (±Y), set on the hull's cross-section there. These give yaw, pitch and the
  sideways push.
- **Retro pair** on the fore station's side faces, exhausting forward (−Z): braking.
- **Wingtip quad** at the widest point of the span, one jet up and one down on each tip: roll.

That is 14 jets on a fighter. A big ship (radius ≥ 20: the bosses) gets the fore and aft quads and the retro pair
only, 10 jets, each relatively smaller but far bigger in absolute size: fewer, larger jets.

Each jet is `{ at, dir, size }` in plan units: where it sits, which way it exhausts (unit), and its nozzle width,
0.09 of the radius on a ship and 0.05 on a big one. Mirrored and lopsided hulls get symmetric jets.

## What fires them

The render reads what the flight state did over the sim's last step, not the controls, so the AI's ships, the
wingmen and a knocked ship all show it the same way as the player:

- **Angular velocity** `ω`, in the ship's own frame, from the quaternion before and after the step.
- **Acceleration** `a`, in the ship's own frame, from the velocity before and after the step.

A jet at `r` exhausting along `d` pushes the ship with `F = −d` and turns it with `τ = r × F`. Its level is the sum of
how well each lines up with the motion, each ramped between a dead zone and full, then clamped to 0–1:

- **Turning:** `(τ̂ · ω) × R`, the speed the turn gives the hull at the ship's radius `R`. Dead below 0.6 u/s, full at
  3 u/s. Measuring at the hull's speed sizes the threshold to the ship: a fighter (R 3) fires from 0.2 rad/s and is
  full at 1 rad/s; a dreadnought (R 47, turning at 0.22 rad/s) is full at 0.064 rad/s.
- **Pushing:** `F · a`, scaled by `min(1, √(3 / R))` so a big ship's slower shove still shows. Dead below 4 u/s²,
  full at 30 u/s² on a fighter; on a dreadnought dead below 1 and full at 7.6.

The engines' own forward push lines up with no jet (none exhausts backward), so speeding up fires none. Summing means
the jets share the work the way a real thruster mix would: in a steady right turn the nose's left jet carries both the
yaw and the sideways bend of the velocity, while the tail's two side jets cancel out; a pure sideways push fires both
left jets; braking (a throttle cut, the end of a boost) fires the retros. Flying straight at a steady speed changes
neither `ω` nor `a`, so nothing fires.

A ship arriving from hyperspace, a cloaked player, and a dead ship show none.

## The look

- **A short flame:** a soft ellipsoid along the exhaust, its base at the nozzle and white-hot there, fading to black
  at its tip, drawn additive like a bolt's glow. End-on it reads as a bright disc. Length up to 4.5 nozzle widths at
  full, width one nozzle; both grow with the level, so a light touch is a small spark and full thrust a clear jet.
- **Colour:** one cold blue-white for every ship (`1.5, 1.7, 2.1`, past 1 so the bloom catches it), the colour of a
  gas thruster, so it never reads as a shot or a type colour.
- **Puffs:** a jet lights at once to its level and falls back over about 0.08 s, so short corrections read as puffs
  rather than flicker, and a light shimmer on its length (each jet out of step) keeps a held jet alive.

## Cost

One `InstancedMesh` in the actors' group, built with the actors (its colour buffer made up front so the first jet
changes no shader): one extra draw call, no extra pass, nothing allocated per frame. At most 160 jets are drawn; the
player's ship is drawn first, so in a crowded fight the far ships' jets are the ones dropped. The per-ship work is a
dot product or two per jet.

## Tests

- Every design with engines plans thrusters (and those without plan none); a big ship plans fewer; the same plan
  always gets the same jets; every jet sits within the ship's radius.
- A turn fires a jet on the side opposite it (yaw right → the nose's left jet), a pitch up the nose's bottom jet, a roll
  right the right tip's up jet, a brake the retros, a sideways push the jets on the far side.
- Flying straight at a steady speed fires none.
- The pool never draws more than its maximum, however many ships are turning.
