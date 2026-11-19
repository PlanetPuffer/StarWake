# Starwake feel patch — design

A short design for a small change: the fixes from the first playtest of
checkpoint 1, delivered before the weapons and hangar work.

## Why

From the user's first playtest:

- "It's kind of hard to control and shoot. I feel like I am spinning around
  trying to shoot and aim."
- "It takes me like a whole 10 min to get my first kill, the ships keep just
  zooming past me."
- Shots aimed at the lead ring never land.

What was measured:

- **The lead ring is correct.** A bolt fired with the nose exactly on it
  passes 1.1–1.5 units from a dart's centre, inside its ~2-unit hit radius,
  at every range from 100 to 400 units.
- **Holding the nose there is the problem.**
  - The wing guns sit about 1.1 units either side of the nose.
  - A dart's hit radius is under 2 units.
  - So at 250 units the nose has to stay within about 0.2° of the ring.
- **The mouse steers like a joystick**, setting the turn *rate*. That makes
  the nose overshoot back and forth around a target instead of settling on
  it: the "spinning around".
- **Darts joust.** They fly at the player at 75 units/s against the player's
  60, break off 25 units out, and boost away. The firing window is a fraction
  of a second at a 135 units/s closing speed.
- **New enemies appear in any direction**, 400–600 units out, often behind
  the player.

## Goals

- Aiming feels like pointing. The nose goes where you point and stays there
  without overshooting.
- A first kill comes within about a minute of launching, not ten.
- Putting your aim on the lead ring and firing lands hits.

## Non-goals

- New weapons, the hangar, upgrades, shields or cloak. Those are the next
  checkpoint, designed separately.
- New enemy types.
- Gamepad or touch.

## Anti-goals

- Aim help so strong the game plays itself. There is no auto-fire, and the
  help only bends shots that were already close.
- A camera that snaps or swings enough to make the player queasy.
- Losing roll control or the ability to fly loops.

## Approaches

1. **Point-to-fly (chosen).**
   - The mouse moves an aim point freely, and the ship's autopilot turns the
     nose toward it at the ship's own turn rates, easing in so it settles
     exactly.
   - The camera follows the aim, so the aim point stays at the screen centre
     and the ship visibly swings to catch up.
   - This is the standard fix for mouse flight that overshoots: you aim the
     way you would in a shooter, and the flight model still limits how fast
     the ship turns.
2. **Keep the joystick, tune it, and add strong aim assist.**
   - A bigger deadzone, a softer response curve, lower turn rates and bolts
     that home within about 5°.
   - Smallest change. But it keeps the overshoot and covers it with assist
     heavy enough to brush against the "plays itself" anti-goal.
3. **Direct mouse-look.** Mouse movement rotates the ship one-to-one, like an
   FPS.
   - Precise, but turning becomes instant, which breaks the flight feel and
     makes enemies trivial.
   - Capping the turn speed brings back a gap between mouse and nose, which is
     approach 1 done less cleanly.

The user picked "feel patch first" after these proposals. Point-to-fly is
Claude's call on the how.

## Design

### Controls: point-to-fly

- **The aim point.**
  - The mouse turns an *aim frame*: a direction to fly toward, plus an "up"
    for the view.
  - Horizontal movement turns it about its own up axis, and vertical movement
    about its own right axis, so loops work and there is no world "up" to get
    stuck on.
  - Invert-Y still applies.
  - Sensitivity is a new tuning key, `mouseSensitivity` (degrees per pixel).
- **The autopilot.**
  - Each step the ship pitches and yaws its nose toward the aim direction,
    using its own pitch and yaw rates.
  - It slows as it closes in, so it settles on the aim without overshooting.
  - It rolls to match the aim frame's up, with a little bank into turns.
  - The sim takes the aim direction and up as the player's controls, so this
    stays testable in Node.
- **The leash.** The aim may lead the nose by at most about 70°. Pushing
  further holds it at the edge until the ship catches up. This keeps the ship
  on screen and the view readable.
- **A / D roll the aim frame**, so the whole view rolls and the ship follows.
  W / S throttle and Space boost are unchanged.
- **Without pointer lock** (if a page refuses it), mouse movement still turns
  the aim. When the cursor nears the window edge, the aim keeps turning toward
  that edge, so you can still make a full turn.
- **The camera.**
  - It sits behind and above the ship along the aim frame and looks along the
    aim, with light smoothing.
  - The ship lags the aim, so it is drawn swinging toward the screen centre:
    the visible cue that it is turning.
- **The old joystick is removed:** the joystick mapping and the centre-to-
  cursor line.

### HUD

- **Aim circle** at the screen centre: where you are telling the ship to go.
- **Gun sight** (the white cross): where the nose points now, projected at the
  target's distance. It slides into the aim circle as the ship catches up.
- **Lead ring**: unchanged, and now easy to use. Put the aim circle on it, the
  ship turns there, then fire.
- **On-target cue**: the gun sight turns warm when a shot fired now would be
  helped onto the target (below). It tells you when to pull the trigger.

### Aim help

- **Targeting moves into the sim.** The bracketed target is chosen by the sim
  (the enemy closest to the nose, inside a cone, in front), not by the HUD, so
  the guns and the HUD use the same target.
- **The guns converge.** Each wing gun angles its bolt to meet the boresight at
  the target's distance, or about 250 units with no target, so a centred aim
  hits the centre.
- **Aim assist.** When the player fires and the target's lead point is within a
  small cone of the nose, the bolt is turned onto the lead point.
  - The cone is a new tuning key, `aimAssist`, in degrees. The default is
    about 2.5°, and 0 turns it off.
  - Enemies get no assist.
- **Hit tests count the bolt's own radius.** It is currently ignored.

### Enemies

- **Darts stop jousting.**
  - Top speed drops to about the player's.
  - Break-offs no longer boost away. They turn back across the player's nose,
    so a dart passes through the view and returns instead of streaking off.
- **Strafers' attack runs come in from the side**, crossing the player's view.
- **First contact eases in.** The first group of a fight spawns ahead of the
  player, flying across their path rather than at them. Later groups keep
  spawning around the player as now.

## Success measures (tested)

- **Settling.** With a fixed aim, the nose settles within 0.1° of it and never
  overshoots by more than 0.5°.
- **Assisted shot.** With the lead point inside the assist cone, a bolt hits a
  crossing dart at 100–400 units. With `aimAssist` at 0, bolts leave exactly
  along the converged guns.
- **First kill.** A human-like bot scores its first kill within 45 s on at
  least 7 of 8 seeds.
  - It aims at the lead point but only updates every 0.2 s and adds about 0.7°
    of random error.
  - It fires only when the on-target cue is lit.
- **The existing smoke, determinism and bot-fight tests stay green**, with the
  bot switched to point-to-fly controls.

## Left to the builder

- All numbers above marked "about", tuned in the browser and exposed on the
  tuning panel where they are feel numbers.
- How the autopilot eases in, provided the settling test holds.
- The aim circle's and on-target cue's exact look.

## On approval

The main design doc's controls section and its "Calls Claude made" list are
updated to match: point-to-fly instead of the virtual joystick, and Space
boost instead of Shift.
