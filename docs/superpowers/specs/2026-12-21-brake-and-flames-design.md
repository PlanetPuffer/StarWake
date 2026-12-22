# The brake, and flames that show your speed

Designed 2026-12-21 from the owner's requests of that day. Builds on `2026-11-26-key-rebinding-design.md` (the
bindings, and Shift as the debug layer) and `2026-11-27-thrusters-design.md` (the small jets, and the motion read from
the flight's last step). **Approved by the owner on 2026-12-21**, with the recommended answer to each of the four
questions at the end; so every *(Proposal)* below is approved. Marks: *(Owner)* decided by the owner; *(Proposal)* awaits the owner's approval with this
spec; *(Ruling)* a detail this spec settles. Numbers in a proposal are starting points the builder tunes by eye.

## Intent

*(Owner, 2026-12-21)*

- "having shift button to slow down. I am not sure how that works given we have a few cmds using shift, feel free to
  swap them to another key."
- "We also need to tie the speed of the ship to the amt of flame showing. Obviously size of the ship matters too, so
  bigger ships come with bigger flames."

Two small builds. Not here: a reverse gear, a new gauge on the HUD, any ship's size.

## 1. What it is today

Read from the code on main after #248. Speeds are a stock ship's; a ship's speed multiplier scales all but the least.

- **Throttle.** W and S move a throttle setting at 0.8 a second (`flight.js` `THROTTLE_RATE`), and the speed chases it:
  8 at none, 60 at full, 150 boosting. It gains and loses 40 a second (gains 120 boosting). Slowing from full throttle to
  the least takes about 1.3 s of holding S, and as long holding W to undo.
- **Shift is only the debug layer.** Every use in flight is a debug command (`main.js` `debugKey`), beside the plain
  debug keys (I, J, K, L, N, O, P, T, Y). While it is held, the modules, the side ability, consumables, secondary picks,
  pause, sound and tuning keys do not answer (`bindings.js` `pressAction`, `input.js` `controlsFromInput`); steering,
  W, S, A, D, Space and firing do. No modifier may be bound (`MODIFIER_CODES`).
- **The flame follows the throttle setting, not the speed** (`actors.js`: `setEngines(throttle, boosting)`). Its length is
  0.5 of the engine's drawn size at no throttle, 2.1 at full, and 3.5 more while boosting. It drops the moment a boost
  ends though the ship is still at 150, and never shows a ship slowing down.
- **That size is 0.38 of the ship's radius for every engine** (`ships.js` `engineSize`): it grows with the ship but not
  with the engine, and the player ships are close in radius (2.2 to 4.2), so their flames look alike.
- **The capital ships have no flame**, only lit discs in their engine mouths (`render/capital.js`).

## 2. The brake

- **Hold Shift to slow down** *(Owner)*, either Shift key. *(Proposal)* The ship slows to its least speed whatever the
  throttle, losing speed at twice its own ordinary rate (a stock ship: about 0.65 s from full throttle, 1.8 s from a
  boost). Let go and it returns to the throttle you had set, at its ordinary rate. The throttle setting is not touched;
  W and S still move it while you brake.
- **With the boost** *(Ruling)*: the brake wins. It ends a boost, and a Space held through it stays spent: release it and
  press again to boost. The bar refills after its usual delay.
- **Your other keys keep working** *(Ruling)*: every action answers with Shift held. The wheel's secondary pick must too:
  with Shift, browsers report a wheel turn sideways (`deltaX`), so the input reads whichever axis moved.
- **Over a planet** *(Proposal)* the brake holds at 1.1 times the stall speed (the stall is 0.4 of the ship's top speed,
  so about 26 for a stock ship), so a level ship never drops. It never speeds you up: with the throttle set lower
  already, that stands. S can still take you under, as today.
- **A flight control like the others** *(Ruling)*: a `brake` action in the Controls list, default Shift, saved and
  rebindable; an old save gets the default. Shift is the one modifier that may be bound, and only to the brake: Ctrl, Alt
  and Meta chords are the browser's (Ctrl+W closes the tab). Both Shift keys read as one. A swap that would hand Shift to
  another action is refused with its own words. A lost window clears it, as every held key.
- **It reaches the ship through the world** *(Ruling)*: `world.js` rebuilds the player's controls before each flight step,
  so it passes the brake on. Under the Hegemony's siege lock the ship is held already: the brake neither ends the lock
  nor counts as a move, and a Space held with it does not either.
- **What shows it** *(Ruling)*: the forward retro jets, which already fire while a ship loses speed, fire fully for as
  long as it is slowing; the flame draws in (§4); the engine's note falls with the speed (`main.js` passes the speed's
  share in place of the throttle, in PR 1). The title's key list, the Controls section and `docs/how-to-play.md` say
  "Shift: slow down (hold)".
- **What a page cannot stop** *(Ruling)*, said in `docs/how-to-play.md` beside "or bind another key": five quick taps of
  Shift open Windows' Sticky Keys prompt, and Firefox opens its menu on Shift with a right click, the secondary's
  trigger. The builder checks Chrome, Safari and Firefox by hand.
- **Only the player brakes.** No enemy, wingman or rival flies differently, so no difficulty band moves. A pilot who
  brakes can make a chaser overshoot; that is the reward.

## 3. The debug layer moves off Shift

- *(Proposal)* **Hold Tab** in place of Shift: Tab+X is the fleet battle, Tab+Z the raid, Tab+9 the carrier, every letter
  as today. Tab has no job in flight. Ctrl and Alt cannot serve: the browser keeps several of their chords.
- **A held Tab silences your actions** *(Ruling)*, as Shift does today: Tab+X must not also fire the side ability, nor
  Tab+C a module. Steering, throttle, roll, boost and firing still answer.
- **Only in flight** *(Ruling)*: there the page keeps Tab from moving the focus, repeats included. Everywhere else (the
  dock, the title, the bay, the route and pause screens, the tuning panel) Tab moves the focus as today, and the
  credits key in the dock between runs stays Shift+C.
- The plain debug keys do not change. `DEBUG_KEYS`, the tuning panel, `docs/how-to-play.md`, `CLAUDE.md`, the roadmap's key
  list, the shot tool's key form and the open lines of `docs/verify-checklist.md` (57 name a Shift key) all move in the
  same PR.

## 4. Flames that show speed and size

- **Length follows real speed** *(Owner)*. *(Proposal)* In the engine's drawn size E: 0.3 at the ship's least speed, 2.1 at
  its top speed without boost, 5.6 at its boost speed, straight lines between and flat past either end. Each ship is
  read against its own flight numbers as they stand (a cloak changes yours). A ship whose boost is no faster than its
  top has no boost part; one that cannot move has no flame.
- **And effort** *(Proposal)*: read from the change in speed over the last flight step (`thrusters.js` `shipMotion`), for
  every ship whatever caused it. Gaining at its ordinary rate or more, the flame is up to a third longer; losing at that
  rate or more, it draws in to the 0.3. So a braking ship shows a small flame at once, not a long one that fades.
- **Size follows the ship and the engine** *(Owner; the numbers a Proposal)*. E is the larger of today's (0.38 of the
  radius) and 1.7 times the engine's nozzle width, so no flame gets smaller and a big nozzle gets a big one. Measured at
  one look: the Gunship's main pair goes from 0.93 to about 1.3 wide, the Interceptor's from 0.68 to 0.77, the Nightjar
  keeps its 0.61. And bigger ships burn longer: the length is multiplied by (radius / 2.7) to the power 0.2: 1.1 for a
  Mattock, 1.9 for a carrier.
- **The capital ships get flames too** *(Proposal)*: one at each engine mouth, as wide as the mouth, by the same rule
  against their own slow cruise; dark once crippled. These are new meshes, built in `render/capital.js`.
- **Every other ship** *(Ruling)* goes through the one `setEngines` call: yours, wingmen, enemies, bosses, rivals,
  freighters, and a wingman drone. Missiles and creatures stay. The dock's preview holds a gentle cruise flame and the
  warp tunnel its full one.
- **No flicker** *(Ruling)*: the level eases over about 0.15 s, so a knock does not flash.
- **The glow round each engine** *(Ruling)* brightens with the same level but is never drawn larger than today's at the
  same speed on your own ship, which sits close to the camera and would otherwise hide the target ahead.

## 5. Tests and performance

- **Brake:** from full throttle and from a boost to the least speed in the times of §2; letting go returns to the same
  throttle; it ends a boost, and a held Space does not restart one; over a planet a level ship never stalls and a slower
  one is not sped up; it leaves a siege lock alone; every action answers with Shift down, the wheel too; Shift binds to
  the brake and to nothing else; an old save gets the default.
- **Debug layer:** every `DEBUG_KEYS` chord fires with Tab and fires no action with it; none fires with Shift in flight;
  Shift+C still works in the dock and Tab still moves the focus there. The tests that pin today's rule change with it
  (`bindings`, `input`, `abilityui`, `controls`).
- **Flames:** pure functions of speed, its change, the flight numbers, the nozzle and the radius: the ends, the ships of
  no boost or no speed, and always growing with speed and with size. A `npm run shot` scenario: one ship at least, top
  and boost speed; the six ships, a gunboat, a frigate and a carrier side by side, before and after.
- **Performance:** no new draw calls but the capital ships' (three on a Meridian, a few more on a Bastion); nothing
  allocated a frame; the perf tests run.

## 6. PR plan *(Ruling)*

1. **The brake and the debug keys** (small, but it touches the flight step: Opus): `bindings.js`, `controls.js`,
   `input.js`, `flight.js`, `world.js`, `main.js`, `screens.js`, the texts. It edits every debug key's line, so it lands
   when no other build is open on the verify checklist.
2. **The flames** (small, Sonnet): `ships.js`, `actors.js`, `capital.js`, `shipplan.js`, `sidekits.js` and `droneplan.js`
   (the engines' points carry their nozzle's width, which the scaling drops today), the other `setEngines` callers
   (`view.js`, `drone.js`, `preview.js`, `turrets.js`). After the capital parts build, which edits the same files.

Each with a changelog fragment and checklist lines. A **minor** version bump: a new control, and debug keys that move.

## For the owner *(answered 2026-12-21: the recommendation in each)*

1. **Let go of Shift: back to the speed you had?** *Recommended: yes*, so it is a quick brake and not a new setting.
2. **Is holding Tab right for the debug commands?** *Recommended: yes*: Tab+X where you press Shift+X today.
3. **On a planet, should the brake stop short of stalling?** *Recommended: yes*, so it can never drop you.
4. **Should flames also swell when speeding up and shrink when braking?** *Recommended: yes*: speed alone would leave a
   long flame on a braking ship.

## Built: the brake and the debug keys (PR #265)

As §2 and §3. The brake is a control of the flight step (`flight.js` `BRAKE`: twice the ordinary rate, 1.1 times the
stall over a planet) that only `world.js` hands the player's ship; no other ship's controls carry it. The debug keys are
one table, `src/input/debugkeys.js` (each row its label, text, keys and command), which the tuning panel's list, the key
handling and the tests all read; `main.js` holds what each command does.

Rulings:

- **A chord's key stays silent until it is let go.** With Shift, letting go of the modifier before the letter fired the
  module or ability under it. A key that was down at any moment with Tab is now no action until pressed afresh.
- **With Tab held in flight the page keeps every key's own browser action**, not only Tab's: Tab+' and Tab+/ would open
  Firefox's Quick Find, which Shift+' did not. Ctrl, Alt and Meta chords stay the browser's.
- **Tab silences the wheel's secondary pick too**, since it silences 1 to 4. The triggers go on answering.
- **The plain debug keys (I, J, K …) answer with Shift held**, as every key does; only the chords left it. So Shift+K,
  pressed from habit, is K (destroy all enemies), and Shift+N is N.
- **In the dock Shift+C is the credits key whatever is bound to C**, as before. Tab+C is no command there.
- **The wheel reads whichever axis moved more**, with Shift or without, so a sideways swipe on a trackpad picks too.
- **Two Shifts held**: letting one go brakes on. Windows sends no event for the first of two let go, so a Shift coming up
  with none left down clears both.
- **A siege lock:** a Space held with the brake stays spent past the lock's end too, and so does one held until the boost
  ran dry, which a lock used to give back (the one change for a pilot who never brakes). A fresh W with Shift held still ends
  the lock: it is a thrust.
- **While landing** the stick is the game's, so the brake does nothing there.
- `O` (the battle-size sector) had no line in the tuning panel's list; it has one now.
- The engine's note is the speed's share from the least speed to the top; the boost's own part on top is as it was.

Seen in Chrome (headless, the installed one, on real key events): §2's times, the boost's end and its held Space, the
rebind and its save, every chord, Tab in the dock, the pause, route and tuning screens, 26.4 held level over a planet.
Not tried: Safari and Firefox by hand, a real mouse wheel turned with Shift held (the sideways event was sent), Windows.

## Built: the flames (PR #274)

As §4 and §5. The rule is one pure module, `src/render/flames.js`; `ships.js` and `capital.js` draw what it says. Each
ship is read against its own flight numbers: `makeShip` now keeps them on the ship (`params`), so the view needs no
table by role. `setEngines(length, steady)` takes the flame's length and the length its speed alone would give.
`npm run shot -- flames` shows it.

Rulings:

- **The nozzle's width is the engine can's** (twice the radius the engine was built with), in both sides' kits. It gives
  the spec's own measures for the Gunship (wider) and the Nightjar (as before).
- **The glow round an engine follows the level in size and brightness**, on every ship (`glowSize`, `glowBright`): 0.4
  of its old size and a third of its brightness at the least speed, the old look at the top speed and at boost, never
  more than it at any speed. It is fed by the flame's length but never past what the speed alone gives: a surge
  lengthens the flame and leaves the glow. Each engine sprite already had its own material, so it dims by its opacity.
- **The lit nozzle face dims too**, to 0.1 at the least speed (`nozzleBright`): its colour is far past white, so it was
  two white discs over the hull with the glow dimmed. A `nozzle` mark on those vertices and one uniform on the ship's
  own `glow` and `engine` materials: no new material, mesh or draw, and its other lights stay as they were.
- **The dock's bay** shows a ship at level 1, so its glow and nozzles are softer there than before.
- **The easing's time constant is 0.15 s**, and the level is eased, not the speed.
- **A capital's flames are one instanced mesh**, one draw each, not one a mouth. Their width is the mouth's; they have no
  surge or draw-in (a capital has no rate of its own to gain or lose speed at). A mouth whose engine part is broken burns
  nothing.
- **The wingman drone** has no flight of its own: it is read against a ship's stock numbers.
- **The warp tunnel** holds the boost's flame; the dock's preview, 1 (a gentle cruise).

Seen (`npm run shot -- flames`): a bigger ship's flame is bigger, but among your six only modestly (their radii are
close and the length grows by the radius's fifth root). Your own flame points at the camera and your glow is as it was,
so it hides no more of what is ahead. Not seen: any of it moving.

