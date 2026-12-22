# The brake, and flames that show your speed

Designed 2026-12-21 from the owner's requests of that day. Builds on `2026-11-26-key-rebinding-design.md` (the
bindings, and Shift as the debug layer) and `2026-11-27-thrusters-design.md` (the small jets, and the thrust read from
the flight's last step). Marks: *(Owner)* decided by the owner; *(Proposal)* awaits the owner's approval with this
spec; *(Ruling)* a detail this spec settles. Numbers in a proposal are starting points the builder tunes by eye.

## Intent

*(Owner, 2026-12-21)*

- "having shift button to slow down. I am not sure how that works given we have a few cmds using shift, feel free to
  swap them to another key."
- "We also need to tie the speed of the ship to the amt of flame showing. Obviously size of the ship matters too, so
  bigger ships come with bigger flames."

Two small builds. Not here: a sideways drift or a reverse gear, a new gauge on the HUD, the size of any ship.

## 1. What it is today

Read from the code on main after #248:

- **Throttle.** W and S move a throttle setting up and down at 0.8 a second (`flight.js` `THROTTLE_RATE`), and the ship's
  speed chases it: 8 at none, 60 at full, 150 boosting (`FLIGHT_DEFAULTS`, before a ship's multipliers), gaining or
  losing 40 a second. So slowing from full to a crawl takes about 1.3 s of holding S, and as long holding W to undo it.
- **Shift is only the debug layer.** No player action uses it: every use is a debug command (`main.js` `debugKey`,
  Shift+C, Shift+X, Shift+1 and so on), beside the plain debug keys (I, J, K, L, N, O, P, T, Y). But while Shift is held
  the game ignores your real keys: modules, the side ability, consumables and secondary picks all ask for "no Shift"
  (`bindings.js` `pressAction`, `input.js` `controlsFromInput`), and a modifier may not be bound (`MODIFIER_CODES`).
- **The flame follows the throttle setting, not the speed** (`actors.js` calls `setEngines(throttle, boosting)`). Its
  length is 0.5 of the engine's drawn size at no throttle, 2.1 at full and 5.6 boosting. It drops the moment a boost ends
  though the ship is still at 150, and never shows a ship slowing down.
- **Its size is 0.38 of the ship's radius, for every engine** (`ships.js` `engineSize`). So it does grow with the ship,
  but not with the engine: the Gunship's four engines each burn as big as if it had one, and the player ships are close
  in radius (2.5 to 4.1), so theirs look alike.
- **The capital ships have no flame**, only lit engine mouths (`render/capital.js` `engineAndBayLights`).

## 2. The brake

- **Hold Shift to slow down** *(Owner)*, either Shift key. *(Proposal)* While held, the ship slows to its least speed,
  whatever the throttle, twice as hard as it slows today (80 a second: from cruise to a crawl in about 0.65 s, from a
  boost in under 2 s). Let go and it returns to the throttle you had set, at its ordinary acceleration. It is the
  boost's opposite: a hold, not a setting. W and S work as today, held or not.
- **With the boost** *(Ruling)*: the brake wins. Pressing Shift ends a boost, and Space does nothing until Shift is up.
  The boost bar refills while you brake, as in any flight without boost.
- **Your other keys keep working** *(Ruling)*: firing, modules, the ability, consumables, secondary picks and roll all
  answer while Shift is held. This is the point of moving the debug layer (§3).
- **Over a planet** *(Proposal)* the brake holds just over the stall speed (0.4 of the top speed, 24 for a stock ship)
  instead of the crawl, so it never drops you out of the sky. S still can, as today.
- **It is a flight control like the others** *(Ruling)*: a `brake` action in the Controls list, default Shift, saved and
  rebindable. Shift is the one modifier that may be bound, and only to the brake: Ctrl, Alt and Meta belong to the
  browser (Ctrl+W closes the tab). Left and right Shift count as one key. A lost window clears it, as every held key.
- **What shows it** *(Ruling)*: the forward retro jets, which exist and already fire on slowing down, fire at full; the
  main flame gutters (§4); the engine's note falls. The title's key list, the pause screen and `docs/how-to-play.md`
  say "Shift: slow down (hold)".
- **Windows' Sticky Keys** *(Ruling)*: five quick taps of Shift open a Windows prompt. The page cannot stop it, so
  `docs/how-to-play.md` says how to turn it off, and the key can be rebound.
- **Nothing for the enemies.** Only the player's controls carry the brake, so no enemy, wingman or rival flies
  differently and no difficulty band moves. A pilot who brakes can make a chaser overshoot; that is the reward.

## 3. The debug layer moves off Shift

- *(Proposal)* **Hold Tab** in place of Shift: Tab+X is the fleet battle, Tab+Z the raid, Tab+C the credits, Tab+9 the
  carrier, and so on, every letter the same as today. Tab has no job in flight, and the page can keep the browser from
  using it. Ctrl and Alt cannot serve: the browser keeps several of their chords (Ctrl+W, Ctrl+N, Ctrl+T, and on Windows
  Alt+F and Alt+D).
- In the dock Tab moves the focus, so the one debug key that works there, the credits, stays Shift+C *(Ruling)*: there
  is no ship to brake.
- The plain debug keys do not change. `DEBUG_KEYS`, the tuning panel, `CLAUDE.md`, the roadmap's key list and every
  open line of `docs/verify-checklist.md` say Tab, in the same PR.

## 4. Flames that show speed and size

- **Length follows real speed** *(Owner)*: the flame reads how fast the ship is going, as a share of its own top
  speed, not where the throttle stands. *(Proposal)* A small pilot flame at a crawl (0.3), today's length at cruise
  (2.1), growing smoothly to today's boost length (5.6) at boost speed. So it stretches as you gather speed and draws in
  as you lose it.
- **And effort** *(Proposal)*: on top of that it swells by up to a third while the ship is gaining speed, and gutters to
  the pilot flame while it brakes, whatever its speed. Without this a braking ship would still show a long flame.
- **A slow giant still burns** *(Ruling)*: speed is a share of each ship's own top speed, so a carrier at its full 16
  shows a full flame. The boss presence spec, being drafted, may ask more of a boss's engines; it uses this same call.
- **Size follows the engine and the ship** *(Owner; the rule a Proposal)*: each flame is as wide as the nozzle it comes
  from, and longer the bigger the ship, a little more than in proportion, so a Gunship or a Mattock plainly burns bigger
  than an Interceptor, a frigate than a dart, a boss than all of them. Many small engines make many small flames, one
  big engine one big flame. The plan already knows each nozzle's size where it is built and will hand it on.
- **Every ship** *(Ruling)*: yours, wingmen, enemies, bosses, rivals and freighters, by the one `setEngines` call. Missiles
  and creatures stay as they are. The dock's preview shows a gentle cruise flame.
- **The capital ships get flames too** *(Proposal)*: one at each engine mouth, as wide as the mouth (the biggest in the
  game), its length by their speed as any ship's; dark when crippled.
- **No flicker** *(Ruling)*: the level eases over about 0.15 s. The engine's sound follows the same level.
- **Reads, not blinds** *(Ruling)*: your own ship's glow is close to the camera and must not hide the target ahead. If a
  bigger ship's flame does, its length grows and its glow does not.

## 5. Tests and performance

- **Brake:** a held brake brings a ship from cruise and from boost to its least speed in the time above, and letting go
  returns it to the same throttle; it ends a boost and blocks a new one; over a planet it never stalls a level ship;
  every action key answers with Shift down; Shift binds to the brake and to nothing else; an old save without the
  action gets the default. The control step stays pure, so replays and seeds do not change.
- **Debug layer:** every `DEBUG_KEYS` entry fires with Tab and none with Shift in flight; Shift+C still works in the
  dock; Tab in the dock still moves the focus.
- **Flames:** pure functions of speed, change of speed, nozzle and radius, tested for the ends and for always growing
  with speed and with size. `npm run shot` gets a scenario: one ship at a crawl, cruise and boost, and the six ships and
  a gunboat, a frigate and a carrier side by side, before and after.
- **Performance:** the same meshes and draw calls, only their scale; nothing allocated a frame; the perf tests run.

## 6. PR plan *(Ruling)*

1. **The brake and the debug keys** (small, Sonnet; Opus reviews `flight.js`): `bindings.js`, `input.js`, `flight.js`,
   `main.js`, the texts. It moves every debug key, so it lands when no other build is editing the verify checklist.
2. **The flames** (small, Sonnet): `ships.js`, `actors.js`, `capital.js`, `shipplan.js` (the nozzles' sizes), the audio
   level, the shot scenario. After the capital parts build, which edits the same files.

Each with a changelog fragment and checklist lines. A **minor** version bump: a new control, and debug keys that move.

## For the owner

1. **Let go of Shift: back to the speed you had?** *Recommended: yes*, so it is a quick brake and not a new setting.
2. **Is holding Tab right for the debug commands?** *Recommended: yes*: Tab+X where you press Shift+X today.
3. **On a planet, should the brake stop short of stalling?** *Recommended: yes*, so it can never drop you.
4. **Should flames also swell when speeding up and shrink when braking?** *Recommended: yes*: speed alone would leave a
   long flame on a braking ship.
