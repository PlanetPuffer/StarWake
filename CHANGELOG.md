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
  - Synthesized sound: an ambient drone, engine hum, blasters, hits,
    explosions, boost and a shield-down alarm.
  - Title and pause screens. The pause screen has Resume, Quality (High/Low)
    and Sound options.
  - Tuning panel (`` ` `` key): a slider for every flight, aim, weapon and
    enemy number (including mouse sensitivity and the aim-assist cone, which
    0 turns off), plus invert mouse Y and the sector seed. It can copy
    settings as JSON and reset to defaults.
  - Debug keys: `I` invincible, `1`/`2`/`3` spawn enemies ahead, `K` destroy
    all, `N` new sector, `M` mute.
  - Settings (tuning, quality, mute) are remembered in the browser when
    storage is available.
