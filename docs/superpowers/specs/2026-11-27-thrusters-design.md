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
so the sim's streams and every existing look are untouched, and the same plan always gets the same jets. A player's
ship is planned on its stock hull, so what it has fitted never moves them. The hull is measured from its bodies'
boxes: parts that stand out of it or are painted on it (`APPENDAGES`: fins, wings, canards, guns, barrels, antennas,
masts, spikes, prongs, muzzles, lamps, struts, greebles, panels, patches, stripes, eyes) carry no turning or braking jet
and do not set where the nose and tail are.

- **Fore and aft stations** at 22% of the hull's length in from the nose and from the tail. At each, a jet on each side
  face of the widest body spanning it, at that body's own height (exhausting ±X: yaw), and on the top and bottom of the
  body on the centre line (±Y: pitch; on a hull with nothing on the centre line, such as a twin boom, on the tallest
  body there).
- **Retro pair** on the fore station's side faces, exhausting forward (−Z): braking.
- **Wingtip quad** on the upright body, wing, fin or canard that reaches out furthest (a plate's outline point, or the
  middle of a box's side face), one jet up and one down on each tip: roll.

That is 14 jets on a fighter. A big ship (radius ≥ 20: the bosses) has no top or bottom jet at its tail (pitch comes
from its nose alone): 12 jets, each relatively smaller but far bigger in absolute size: fewer, larger jets.

Each jet is `{ at, dir, size, axis, push }` in plan units: where it sits, which way it exhausts (unit), its nozzle
width (0.09 of the radius on a ship, 0.05 on a big one), the axis it turns the ship about (pitch, yaw, roll, or none for
a retro), and whether it pushes (every jet but the wingtips'). Mirrored and lopsided hulls get symmetric jets.

## What fires them

The render reads what the flight state did over the sim's last step, not the controls, so the AI's ships, the
wingmen and a knocked ship all show it the same way as the player:

- **Angular velocity** `ω`, in the ship's own frame, from the quaternion before and after the step.
- **Push** `p`, in the ship's own frame: the acceleration across the nose (x and y, from the velocity before and after
  the step) and the deceleration, the speed lost (z). The engines' push along the nose and the velocity's turn onto it
  at a steady speed are not in it: no jet does those, so speeding up and a steady turn fire no retro.

A jet at `r` exhausting along `d` pushes the ship with `F = −d` and turns it with `τ = r × F`. Each jet answers only for
what it is for, so a turn never lights a jet for another axis; its level is the sum of the two, each ramped between a
dead zone and full (keeping its sign, so they can cancel), then clamped to 0–1:

- **Turning**, about the jet's own axis only: `sign(τ_axis) × ω_axis × R`, the speed the turn gives the hull at the
  ship's radius `R`. Dead below 2.4 u/s, full at 6.5 u/s (quiet jets; was 0.6 and 3). Measuring at the hull's speed sizes the threshold to the ship: a fighter (R 3) fires from 0.8 rad/s.
- **Pushing**, for a jet that pushes: `F · p`, scaled by `min(1, √(3 / R))` so a big ship's slower shove still shows. Dead below 4 u/s²,
  full at 30 u/s² on a fighter; on a dreadnought dead below 1 and full at 7.6.

In a steady right turn the nose's left jet carries both the yaw and the sideways bend of the velocity, while the
tail's two side jets cancel out; a pure sideways push fires both left jets; braking (a throttle cut, the end of a
boost) fires the retros; a roll fires only the wingtips. Flying straight at a steady speed changes neither `ω` nor `p`,
so nothing fires.

A ship still drawn sliding in from hyperspace, a cloaked player, and a dead ship show none.

## The look

- **A short flame:** a soft ellipsoid along the exhaust, its base at the nozzle and white-hot there, fading to black
  at its tip, drawn additive like a bolt's glow. End-on it reads as a bright disc. Length up to 3 nozzle widths at
  full, width one nozzle; both grow with the level, so a light touch is a small spark and full thrust a clear jet.
- **Colour:** one cold blue-white for every ship (`1.1, 1.25, 1.55`, past 1 so the bloom catches it), the colour of a
  gas thruster, so it never reads as a shot or a type colour.
- **Puffs:** a jet lights at once to its level and falls back over about 0.05 s, so short corrections read as puffs
  rather than flicker, and a light shimmer on its length (each jet out of step) keeps a held jet alive.

## Cost

One `InstancedMesh` in the actors' group, built with the actors (its colour buffer made up front so the first jet
changes no shader): one extra draw call, no extra pass, nothing allocated per frame. At most 160 jets are drawn; the
player's ship is drawn first, then the others in the order they arrived, so in a crowded fight the latest arrivals'
jets are the ones dropped. The per-ship work is a
dot product or two per jet.

## Tests

- Every design with engines plans thrusters (and those without plan none); a big ship plans fewer; the same plan
  always gets the same jets; every turning or braking jet sits on a body and every wingtip jet on its part; nothing
  fitted moves them.
- A turn fires only the jets for its own axis, on every small design: no retro, no jet for another axis.
- A turn fires a jet on the side opposite it (yaw right → the nose's left jet), a pitch up the nose's bottom jet, a roll
  right the right tip's up jet, a brake the retros, a sideways push the jets on the far side.
- Flying straight at a steady speed fires none.
- The pool never draws more than its maximum, however many ships are turning.

## Built: quiet jets (patch)

The owner found the side jets fired too much and too often. These numbers supersede the ones above (same rule, same
flight-state reading, no sim change):

- Turning dead below 2.4 u/s at the hull (was 0.6), full at 6.5 (was 3): a gentle yaw or pitch (a third of the stick) lights nothing; a roll lights only a faint spark until about half stick.
- Pushing dead below 16 u/s² on a fighter (was 4), full at 45 (was 30): a small sideways correction lights nothing.
- Flame up to 3 nozzle widths (was 4.5); colour `1.1, 1.25, 1.55` (was `1.5, 1.7, 2.1`, still past 1 for the bloom);
  fall-back 0.05 s (was 0.08), so a short correction is a brief puff.
- Ruling: tuned from the flight numbers (a fighter at full yaw is 4.8 u/s at the hull, full pitch 5.7, full roll 7.8) so
  a hard turn still lights its jets and half stick barely does. Tuned by eye in a browser: see the PR.
