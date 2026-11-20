# Changelog

All notable changes to Starwake are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- The flight and combat sandbox, built as one HTML page
  (`dist/starwake.html`):
  - Arcade flight with throttle, roll and boost (Space).
  - Point-to-fly mouse controls: the mouse turns an aim circle at the screen
    centre, the camera follows it, and the ship flies toward it. The game
    holds the mouse (pointer lock) until Esc where the browser allows it.
    Resuming takes it again, and if the browser refuses for a moment, a
    click in flight tries again.
  - Where the mouse can't be held (such as the Claude app's browser pane),
    the cursor's offset from the centre steers instead, so it never has to
    leave the game. Steering starts once you bring the cursor into the
    centre ring after launch, resume or respawn. The HUD shows the cursor as
    a steer marker and a line explaining why. The steer rate is on the
    tuning panel.
  - Aim help:
    - the target is the enemy nearest the aim within 20°, and it stays
      selected until it leaves the cone or a rival sits much nearer the aim;
    - the guns converge on the nose line at the target's range;
    - inside a small assist cone, shots fly to the target's lead point;
    - the gun sight lights up while a shot would hit.
  - A procedurally generated sector from a seed: an asteroid belt, a planet
    (some with rings), a star and a nebula backdrop. Every star looks equally
    bright, with a glow small enough not to wash out the view.
  - Every asteroid breaks apart under enough fire: the smallest in one shot,
    the largest in about fifty. Rocks darken as they take damage, and big
    ones split into pieces. Crashing into rocks or the planet damages you,
    and the star's heat burns.
  - Three enemy types, each with its own generated ship design:
    - Darts fly in packs of three. They make firing passes and break off
      across your nose, then come back round.
    - Strafers circle ahead of you and make firing runs in from the side.
    - Rammers charge and explode.
    - The first group of a fight arrives from ahead, flying across your
      path.
  - Shields recharge. You respawn after two seconds, and the sector edge
    turns you back.
  - The HUD shows:
    - shield, hull and boost gauges;
    - the aim circle;
    - a gun sight where your shots go;
    - a target bracket with a lead marker;
    - arrows to off-screen enemies;
    - directional hit flashes;
    - a kill counter and FPS.
  - Six secondary weapons on the right mouse button, each with five levels
    and charges that refill one at a time:
    - Seeker missile: hold on the target until the lock lands, then release
      to fire a homing missile.
    - Swarm pod: hold to paint enemies in a cone, then release to send two
      micro-missiles at each.
    - Lance: hold to charge, then release a beam that hurts every enemy and
      rock on its line.
    - Flak cannon: a shell that bursts beside the first enemy it passes.
    - Mine dropper: mines dropped behind you arm after half a second and blow
      when an enemy comes close.
    - EMP burst: strips enemy shields, stuns enemies (they drift and hold
      fire) and wipes out their shots nearby.
  - Up to three secondary slots. `1` / `2` / `3` pick a slot and the mouse
    wheel cycles through them.
  - A Loadout screen, opened from the title and pause screens: how many
    secondary slots are open, the item in each and its level, with the
    item's numbers at that level. Every item and level is open in the
    sandbox. Changes apply at launch, or at your next respawn once you are
    flying, so weapons are never swapped or refilled mid-fight.
  - The HUD shows a secondary panel (charge pips and a recharge bar per slot)
    and, while a trigger is held, a lock diamond closing on the target, marks
    on painted enemies, or a charge ring around the aim circle.
  - Synthesized sound: an ambient drone, engine hum, blasters, hits,
    explosions, boost and a shield-down alarm, plus lock ticks and tone,
    missile and flak launches, the lance beam, mines and the EMP.
  - Title and pause screens. The pause screen has Resume, Quality (High/Low)
    and Sound options.
  - Tuning panel (`` ` `` key): a slider for every flight, aim, weapon and
    enemy number (including mouse sensitivity and the aim-assist cone, which
    0 turns off), plus invert mouse Y and the sector seed. It can copy
    settings as JSON and reset to defaults.
  - Debug keys: `I` invincible, `Shift+1`/`Shift+2`/`Shift+3` spawn enemies
    ahead, `K` destroy all, `N` new sector, `M` mute.
  - Settings (tuning, quality, mute, loadout) are remembered in the browser
    when storage is available.
