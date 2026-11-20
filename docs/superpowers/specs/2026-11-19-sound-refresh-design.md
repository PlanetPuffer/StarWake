# Sound refresh: music and a voice per weapon

Date: 2026-11-19. Status: written overnight under the user's "keep building" instruction; the calls below are
mine. Project-sized, but the shape was set by the user's request, so this is the short design.

## Intent

Playtest feedback: "can we update the bgm? Its just a hum and isnt very useful. More diff sounds based on
weapons." Music should give a fight its pulse and a breather its calm, and each weapon should be
recognisable by ear, yours apart from the enemy's.

## How it works today

`src/audio/audio.js` synthesises everything with Web Audio, with no samples (the game is one HTML file
under 200 KB). The "music" is a pad: four detuned oscillators on an open fifth under a slow filter sweep,
with no rhythm and no change. Each weapon has a short synth sound, but most are a pitch-dropping oscillator
plus a filtered noise burst. Pulse, scatter, flak, the enemy blaster and the hits blur together.

## Approaches

- **Samples.** The best sound per byte spent, but a few seconds of audio would blow the 200 KB budget, and
  the game generates everything else. Rejected.
- **Generative synth music plus redesigned weapon voices (chosen).** A small step sequencer on Web Audio's
  clock: chords, bass, arpeggio and drums from a seeded pattern per sector, with layers that follow the
  fight. Weapons get distinct timbre families. Costs a few KB of code.
- **A fixed composed loop.** Simpler than a generator, but it repeats the same 30 seconds every sector.
  Rejected: the game's identity is "every sector is new".

## Design (my calls)

Music (`src/audio/music.js`, pure planning in `planMusic(seed, environment)` so it is testable):

- Each environment has a key and mode: belt D minor, ringed F lydian, corona A phrygian, nebula E dorian,
  wrecks C minor. The sector seed picks one of four 4-bar chord progressions and the arpeggio pattern.
- Tempo is 96 BPM in 16th-note steps, scheduled about 120 ms ahead on the audio clock by a 25 ms timer
  (started with the first sector's music), so it keeps time through menus.
- Layers by intensity:
  - **calm**: arriving and breathers. Pad chords and a soft arpeggio. (The title, hangar, summary and pause
    screens stay silent, as before: the audio context only runs in flight, and starts on the first launch.)
  - **fight**: waves. Adds the bass line, kick and hats.
  - **lift**: the gate is open. Fight minus the kick, the arpeggio up an octave.
  - Layers fade in and out over a bar, never cut: every voice always plays, and the layer gains (pad, arp,
    bass, kick, hat) alone thin the band out or fill it in (found in review: the first build stopped the
    notes at the end of a wave, so the fade had nothing to fade).
  - The arpeggio sits an octave over the pad (two in a lift), so it stays under about 2.7 kHz.
- The pad replaces today's hum. The engine noise stays as it is.
- Music sits under the effects (about -10 dB against weapons) and follows M (mute) and pause like
  everything else.

Weapons (same calls from `main.js`, new insides):

| Sound | Voice |
|---|---|
| Pulse | A bright two-oscillator "pew" with a click transient, and a little pitch jitter so a stream isn't a buzz. |
| Scatter | A shotgun: a low thump, a wide noise blast and, just after, a band-passed rattle of the pellets. |
| Rail | A sharp crack, then a ringing metallic tail (two inharmonic sine partials, like struck metal) and a sub drop. |
| Enemy blaster | A lower, buzzier saw with a wobble (FM), so incoming fire never sounds like yours. |
| Missiles | An ignition pop, then a rising whoosh. |
| Lance | A charge whine, then a heavy sweep (unchanged: it was already its own). |
| Flak | A pop (unchanged: already its own). |
| Mines | A dull thunk. |
| EMP | A deep wub. |
| Hits | Shield hits ring like glass; hull hits crunch. |

Every sound keeps the existing distance falloff.

## Non-goals

Stereo panning by position (a good follow-up), samples, a music volume slider.

## Tests

- `planMusic` is deterministic per seed, stays in its environment's scale, and differs between seeds.
- Every voice plays at every intensity; layer gains follow intensity: calm has no bass or drums, fight has
  all layers, lift has no kick.
- Driven through a fake context and a hand-driven timer: the music plays every voice it plans, never in the
  past, on one timer however often the sector changes; a wave's end fades the layers rather than stopping
  the notes; the layers start at their calm levels.
- The scheduler queues notes only up to its lookahead and never twice for a step (fake clock).
- Every weapon voice uses a distinct set of oscillator and filter types (a fingerprint over a fake
  AudioContext), so two weapons can't silently collapse into the same sound again.
- The silent fallback still has the full interface.
