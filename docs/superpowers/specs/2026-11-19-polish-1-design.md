# Polish 1: mouse stays in the game, tamer stars, rocks you can break

Status: my calls, made under the user's standing instruction to keep building
without waiting for approval. Each call is marked so the user can check it
when they playtest.

## Why

After the feel patch the user reported three problems and asked for one
larger thing:

1. "When I use mouse to move, I inevitably move my mouse out the browser tab
   because the turn and mouse move doesn't equate and cause the game to
   pause. Should we lock the mouse in the browser, unless ESC?"
2. "Can we have destroyable asteroids? If I shoot them enough times it
   destroys (based on size)."
3. "Some stars are too bright and doesn't allow us to see anything else."
4. "Can we add more variability in space? Everything gets repetitive
   eventually."

This step covers 1 to 3. Item 4 is its own step (sector variety), later in
the build order.

## What I found

### The mouse

- The game already asks for pointer lock when you launch or resume, and
  Esc already releases it. In Chrome and Edge the mouse is held and can't
  leave.
- The Claude desktop app's browser pane refuses pointer lock. Without it the
  game turns the aim by how far the mouse moves. The cursor itself still
  moves, so a long turn walks it off the game. Clicking to fire with the
  cursor outside the game then focuses something else, and the game pauses
  on losing focus.
- Edge push (hold the cursor near an edge to keep turning) only helps once
  the cursor is in the edge band. It does nothing once the cursor is outside
  the page, and the page is a small part of the screen in a side pane.
- So "turn by mouse movement" can't work without pointer lock. However far
  the aim turns, the cursor has to travel that far too.

### The stars

- The sector's star is drawn as a bright sphere (2.2 to 3.8 times its colour)
  plus two additive glow sprites, 4.5 and 11 times its radius. Bloom spreads
  everything above 0.72.
- Measured at 1280×720 looking straight at the star (share of the screen
  brighter than 30%):
  - a white star from 1300 units: 58%;
  - a red star from 1300 units: 18%;
  - a white star from 900 units: 72%.
- The five star colours differ in brightness by about 2×. The white and blue
  stars are the problem.

### The asteroids

- Only rocks under radius 12 can be broken (hp 4 per unit of radius).
  Bigger rocks soak shots forever.
- Fragments are appended to the rock list up to 200 extra and never reused.
  Once 200 fragments have been made, broken rocks vanish without pieces.

## Goals

- In a browser that allows pointer lock, the mouse stays in the game until
  Esc. If the lock is lost while flying (alt-tab), clicking the game takes
  it back.
- Where pointer lock is refused, you can fly without the cursor leaving the
  game, and the game says why the mouse isn't locked.
- No star washes out the screen. Every star colour gives off about the same
  light.
- Every asteroid can be shot apart. Bigger rocks take more shots, and you
  can see a rock taking damage.
- Rocks keep breaking into pieces however many you break.

## Non-goals

- Sector variety: environment kinds, hazards, new bodies. That is a later
  step.
- Changing the locked (pointer-lock) controls. They stay exactly as the
  feel patch made them.
- Asteroids that drift, or rocks that hurt enemies when they break.

## Anti-goals

- A control scheme that needs the cursor to travel off the game to turn.
- A star so dim the sector stops looking like it has a sun.
- Big rocks that take so long to break that shooting them feels pointless.

## Approaches

### Mouse without pointer lock

1. **Keep turning by mouse movement, widen edge push.** This doesn't fix it:
   the cursor still leaves the page, and the browser stops reporting it.
2. **Cursor position steers (chosen).** Hold the cursor off-centre and the
   aim turns toward it, faster the further out it is. Hold it at the centre
   and the aim holds still. The cursor never needs to travel further than
   the edge of the game, because how long you hold it sets how far you turn.
   Flight games built for unlocked mice use this scheme.
3. **Fullscreen.** The pane refuses fullscreen as well, so this doesn't help.

Call: option 2, only while the mouse isn't locked. With pointer lock the
controls are unchanged. Edge push goes away, because position steering
covers what it did.

### Stars

1. **Turn bloom down.** This would also dim bolts, explosions and engines,
   which read well now.
2. **Smaller, dimmer star glow, with every colour scaled to the same
   brightness (chosen).**

### Asteroids

1. **Hit points by area (radius²).** The largest rock would take about 170
   shots, which feels pointless.
2. **Hit points by radius^1.5 (chosen).** The smallest rock breaks in one
   shot and the largest in about 50 (six seconds of fire). Tougher weapons
   in the arsenal step will cut that down.

## Design

### Mouse

- **Re-lock on click.** While flying without the lock, a click on the game
  asks for it again. A browser that allows it locks.
- **Unlocked steering:**
  - The cursor's offset from the screen centre is measured against half the
    shorter side, so it reads the same in every direction, and capped at 1.
  - A dead zone of 6% means a resting hand doesn't drift the aim.
  - Past the dead zone the turn rate rises on a curve (power 1.5), which
    gives fine control near the centre. It reaches full rate at 85% of half
    the shorter side, short of the edge, so a hard turn doesn't push the
    cursor off the page. (Changed after review.)
  - **Steering waits for the centre.** Launch, resume, closing the tuning
    panel and respawn all leave the cursor wherever the last click was.
    Steering starts only once the cursor has rested in the dead zone since
    flight last started, or since a death. Until then the marker is dim, the
    ring pulses, and the notice adds "BRING THE CURSOR INTO THE RING TO START
    STEERING". (Added after review: without it every resume yanked the aim
    toward the Resume button.)
  - While a lock request is still on its way, the game is neither locked nor
    in cursor steering. This avoids a flash of the unlocked HUD in browsers
    that do lock.
  - The rate at full deflection is a new tuning value, `cursorSteerRate`,
    default 1.8 rad/s (the ship's own turn rates are 1.6 to 1.9). Its slider
    uses the panel's usual range (0.01 to three times the default).
  - Mouse movement does not also turn the aim while unlocked.
  - If the cursor leaves the page, steering stops and the ship flies straight
    on. Steering resumes when the cursor comes back.
  - Invert Y applies.
- **What you see when unlocked:**
  - The system cursor is hidden over the game, including while dead.
  - A small steer marker sits at the cursor, with a faint line from the aim
    circle to it once it's outside the dead zone and steering.
  - A faint ring shows the dead zone.
- **Notice:** after a lock request fails, a dim line under the top status
  row explains it:
  - If a lock has never landed on this page: "MOUSE LOCK UNAVAILABLE HERE ·
    HOLD THE CURSOR OFF-CENTRE TO TURN · CHROME OR EDGE CAN LOCK IT".
  - If one has, the refusal is passing (Chrome refuses for about a second
    after Esc): "CLICK TO LOCK THE MOUSE · UNTIL THEN, HOLD THE CURSOR
    OFF-CENTRE TO TURN".

  The notice disappears when a lock lands. A page with no pointer lock at
  all counts as refused.
- **First event after locking:** some Chrome builds send one large jump on
  the first mouse event after locking. That event is dropped.
- Esc, losing focus and hiding the tab still pause, as now.

### Stars

- Every star colour is scaled so that its brightness (linear luminance)
  matches the orange star's. Hue is kept.
- The sphere is drawn at about half its current intensity. It stays above
  the bloom threshold, so it still glows.
- The glow sprites become 2.4× radius at 0.55 opacity and 5.5× radius at
  0.14 opacity.
- Target, measured as above: a white star from 1300 units covers at most 25%
  of the screen above 30% brightness, and from 900 units at most 40%. Every
  colour's mean screen brightness is within 25% of the others'. The final
  numbers are tuned against these targets in the browser.

### Asteroids

- Every rock's hit points are 1.6 × radius^1.5:
  - radius 3: 8 hp, one pulse shot;
  - radius 12: 67 hp, 7 shots;
  - radius 45: 483 hp, 49 shots.

  Fragments follow the same rule.
- Breaking is unchanged: a rock over radius 5 splits into 2–3 pieces of half
  its radius. Smaller rocks crumble to dust.
- **Slot reuse.** A broken rock's slot is reused by later fragments, which
  take its look (variant). The list never grows past the starting rocks
  plus 200, and fragments never run out. If 200 more rocks are alive than
  the field started with, a big rock's break makes one piece (in its own
  slot) until some are cleared. That takes well over a hundred big breaks
  with no small rocks cleared.
- **Damage shows.** A rock darkens toward charcoal as it loses hit points,
  up to 65% of the way at zero.
- The `destructible` flag goes away.

## Success measures (tested)

- Cursor steering:
  - centre and dead zone give no turn;
  - full deflection turns at `cursorSteerRate`;
  - the curve is monotonic;
  - invert Y flips pitch;
  - an unknown cursor gives no turn;
  - while locked, cursor position never steers.
- Mouse movement turns the aim only while locked.
- A click on the game while flying unlocked asks for the lock.
- A failed lock request sets the notice flag, and a lock clears it.
- The first mouse event after locking is ignored.
- Every rock's hit points follow 1.6 × radius^1.5.
- The largest rock in a seed breaks under steady fire in 4–9 s.
- After 60 big rocks are broken, broken rocks still split into pieces. The
  list stays at or under the starting count plus 200.
- The asteroid view draws a reused slot at the fragment's position and size,
  and darkens a damaged rock.
- Star colours are scaled to the same luminance, within 1%.
- Browser checks: the glare numbers above, the notice and steer marker in the
  pane, and the lock taking hold after a click (in a browser that allows it).
