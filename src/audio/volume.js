// How loud the player has the sound: `{ overall, music, yours, guns, hits, ships, warn, menus, off }`, the sliders of the
// settings page's Sound tab (0 to 1) and whether it is all off (M, or the page's switch), which leaves the sliders to come
// back to. With every slider full it is as loud as the mix is made (mix.js BUSES).

/** Where it is saved. */
export const VOLUME_KEY = 'volume';

/**
 * The kinds of sound the player sets apart, in the page's order: the mix's buses each turns, and the sound (sounds.js:
 * its name, then its arguments) that is played as an example of it. The music is its own example.
 */
export const KINDS = Object.freeze({
  music: { label: 'Music', buses: ['music', 'recorded'] },
  yours: { label: 'Your weapons and abilities', buses: ['yours'], example: ['blaster'] },
  guns: { label: 'Enemy and friendly weapons', buses: ['guns'], example: ['foe', 'energy'] },
  hits: { label: 'Hits and explosions', buses: ['hits', 'blasts'], example: ['explosion', 1] },
  ships: { label: 'Ships and engines', buses: ['ships'], example: ['jumpIn'] },
  warn: { label: 'Warnings and messages', buses: ['warn'], example: ['lockTone'], caution: 'These warn you of missiles.' },
  menus: { label: 'Menus and pickups', buses: ['dock'], example: ['pickup', 'consumable'] },
});

const FADERS = ['overall', ...Object.keys(KINDS)];
const levels = (at) => Object.fromEntries(FADERS.map((id) => [id, at(id)]));
const FULL = Object.freeze(levels(() => 1));
const share = (v) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 1);

/**
 * A saved volume made good. A save from the two sliders has `music` and `effects`: the effects' level is every kind's but
 * the music's. A save from before any has only `muted` (false for on): on is everything full, as loud as it was; off, or
 * nothing saved at all, is off, with everything full to come back to.
 */
export function mergeVolume(saved, muted) {
  if (saved === null || typeof saved !== 'object') return { ...FULL, off: muted !== false };
  const levelOf = (id) => share(id === 'music' || id === 'overall' ? saved[id] : saved[id] ?? saved.effects);
  return { ...levels(levelOf), off: saved.off !== false };
}

const LOUDNESS = 2; // a gain is the slider's square, so its low half is not all loud
/** The gain `volume` asks for on each of the mix's buses (see mix.js `hear`). */
export function gainsOf(volume) {
  const gains = {};
  for (const [id, { buses }] of Object.entries(KINDS)) {
    const gain = volume.off ? 0 : (volume.overall * volume[id]) ** LOUDNESS;
    for (const bus of buses) gains[bus] = gain;
  }
  return gains;
}

const allDown = (volume) => Object.keys(KINDS).every((id) => volume[id] === 0);
/** Whether nothing at all is to be heard. */
export const silent = (volume) => volume.off || volume.overall === 0 || allDown(volume);

/** Off, or back on as it was (what had been turned down to nothing comes back full, were it why nothing was heard). */
export function toggled(volume) {
  if (!silent(volume)) return { ...volume, off: true };
  const back = { ...volume, off: false };
  if (back.overall === 0) back.overall = 1;
  return allDown(back) ? { ...FULL, overall: back.overall, off: false } : back;
}
/** Slider `id` moved to `to`: it turns the sound on. */
export const moved = (volume, id, to) => ({ ...volume, [id]: share(to), off: false });
/** Every slider full again, the sound left on or off as it is. */
export const normal = (volume) => ({ ...FULL, off: volume.off });
