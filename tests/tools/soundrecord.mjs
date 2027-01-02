// The game's own sound recorded, to listen to: the built game flown by a scripted hand for some seconds, frame by frame, its
// sound rendered off line beside it, so a slow machine leaves no gap and nothing is played aloud. The same sector, seed
// and hand every time: two builds fly the same fight, and only their sound differs.
//
//   node tests/tools/soundrecord.mjs [--scenes dogfight,battle,raid] [--seconds 25] [--out shots] [--html before=x.html,after=y.html]
//                                    [--film] [--gain 6] [--only music|rest|warn|others] [--seed 10] [--calm piano-calm] [--fight synth-fight] [--page 3] [--balance] [--samples]
//
// Writes `<out>/sound-<scene>-<build>.m4a` and prints for each its peak (dBFS), its loudness (LUFS), its longest silence, its three largest falls in half a second,
// the sounds asked for and, from the game's own state, what music plays (a calm piece by name, or the band) each time it changes. It fails if one is silent for a second or its peak is at or over -0.1 dBFS or the page logged an error. Needs ffmpeg.
//
// The scenes `calm` (the recorded calm music, a wave, and back), `calmflight` (calm flight alone), `calmturns` (its pieces taking turns over five sectors), `skirmishes` (three short fights and the calms between), `bossmusic`, `battlemusic`, `raid`, `duel`, `incursion`, `ovarch`, `maelstrom`, `organ`, `organloose`, `organguards`, `organrun`, `prism` and `swarm` (their fights, damage
// on, your hull filled again when low; the Swarm's shapes in turn) are shows of their own length: a fight taken through
// its stages by the tool, which sets the hulls, breaks the parts and downs the pilots, while the game plays what it makes of them. --film: the picture too, as an .mp4, with what the
// music has just been told to do in big words (and when, printed). --gain: turned up evenly by so many dB, for a phone.
// --samples: what was recorded beside it, uncompressed (`.raw`, 16 bits, two channels, 44100 a second). `places`: the star map, hyperspace, run over and every join between them and the fights, from the real game. `home`: the title's music from the page's first click, the hangar's, a run lost at once, and the hangar again. `launch`: the start of a run, from the title through the hangar, the take-off and the tunnel to calm flight, each part told as it begins.
// --only: the music alone, all but the music, the warnings alone or all but those, of the same fight. --calm: this piece in calm flight. --fight: this style in every ordinary fight. --page: the page's own chance from this number, so another bag of the fights' styles. --balance: no file, but the same flight recorded five times over,
// whole, without its music, its music alone, its warnings alone and all but those, and from those how loud each is in calm flight and at each level of a fight, and how clear the warnings stand (soundbalance.mjs; `all,rest` after it: only those). `fightturns` (two fights, calm between) and `fightboss` (a fight, and its boss arriving) too; `fightmusic` (an ordinary fight to its recorded music, and calm again) flies the sector of --seed.
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome, seededRandomSource } from '../../scripts/shot-lib.mjs';
import { halves } from '../fightscene.js';
import { castFor, newWar } from '../../src/sim/campaign.js';
import { matesAt } from '../handskit.js';
import { seedFor } from '../../src/gen/scene.js';
import { OFFLINE, RECORDED } from '../../scripts/film/sound.mjs';
import { RATE } from '../../src/audio/baked/dsp.js';
import { balance, MUTED, samples, stages, table } from './soundbalance.mjs';
import { pageScript } from './soundpage.mjs';
import { SCENES, builtPage, launch, onlyPiece, openPage, root, setScene, toDock } from './gamepage.mjs';

const args = process.argv.slice(2), opt = { scenes: 'dogfight,battle', seconds: 25, out: join(root, 'shots'), gain: 0 };
for (let i = 0; i < args.length; i++) opt[args[i].slice(2)] = args[i] === '--film' || args[i] === '--samples' ? true : args[i] === '--balance' && !/^[a-z]+(,|$)/.test(args[i + 1] ?? '') ? 'all,rest,music,warn,others' : args[++i];
if (opt.only && !(opt.only in MUTED)) throw new Error(`no such part ${opt.only}: ${Object.keys(MUTED).join(', ')}`);
const silenced = (kinds) => Object.fromEntries((kinds ?? []).map((kind) => [kind, 0])); // `kinds` of the player's volume at nothing
const FILM_RATE = 30, builds = opt.html ? opt.html.split(',').map((s) => s.split('=')) : [['now', builtPage()]];
/** Page code, where what happens is told by `say`: `press(on)`, a button pressed; and the recorded pieces told as they are laid. */
const PRESS = `const press = (on) => { // as a mouse does
  const el = document.querySelector(on);
  if (!el || !el.getClientRects().length) throw new Error('nothing to press: ' + on);
  for (const type of ['pointerdown', 'pointerup']) el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: 'mouse', button: 0 }));
  el.click();
  say('pressed ' + on + ', "' + el.textContent.trim().slice(0, 24) + '"');
};`;
const LAID = `const { start } = AudioBufferSourceNode.prototype;
AudioBufferSourceNode.prototype.start = function (when = 0, from = 0, ...a) { // the recorded pieces as they are laid
  if (this.buffer?.duration > 3 && !this.loop) say('laid: ' + (this.buffer.duration - from).toFixed(2) + ' s of sound from ' + when.toFixed(2) + ' s');
  return start.call(this, when, from, ...a);
};`;
/** Page code, in a show: the boss's hull down to `share` of it; the last of it down to there, shot off (a phase, or its end); and a capital's bar, `ours` or `theirs`. */
const HULL = (share) => `boss.dmg.hull = ${share} * boss.dmg.hullMax;`, BREAK = (share) => `Object.assign(boss.dmg, { shield: 0, hull: ${share} * boss.dmg.hullMax + 1 }); boss.dmg.staying.seal = 0; strike(boss, 1e6);`, BAR = (whose, share) => `${whose}.hullBar.hp = ${share} * ${whose}.hullBar.max;`;
/** Page code: the first of a Swarm's command drones left, shot down to `share` of its hull. */
const COMMAND = (share) => `{ const c = sw.sim.swarm.commands.find((c) => c.ship.alive).ship; c.dmg.hull = ${share} * c.dmg.hullMax + 1; c.dmg.staying.seal = 0; strike(c, ${share ? 30 : 1e6}); }`;
/** Page code, cues of a raid: section `s` of its capital broken from second `from` on, two of the parts it still asks for at a time. */
const FELL = (s, from) => Array.from({ length: 16 }, (_, i) => [from + i * 0.4, `const cap = sw.sim.raidStatus().cap;
  for (const p of cap.parts.filter((p) => p.alive && (p.mount.section ?? p.mount.shields) === ${s} && ['emitter', 'terracegun', 'coolant', 'firenode', 'bay'].includes(p.role)).slice(0, 2)) strike(p, 1e6);`]);
/** Page code: the Prism's ship `role` shot down. */
const FALLS = (role) => `const ship = boss?.split?.bodies.find((s) => s.role === '${role}' && s.alive); if (!ship) throw new Error('no ${role} to shoot down'); Object.assign(ship.dmg, { shield: 0, hull: 1 }); if (ship.dmg.staying) ship.dmg.staying.seal = 0; strike(ship, 1e6);`;
/** Page code: one of theirs in a duel shot down. */
const DOWN = "const foe = sw.sim.duel.squad.ships.find((e) => e.alive); if (foe) { Object.assign(foe.dmg, { shield: 0, hull: 1 }); strike(foe, 1e6); }";
/** Page code: the sector of a show, with `changes` (page code), you unhurt in it. */
const SECTOR = (n, changes) => `if (!sw.jumpToSector(${n}, { boss: null, planet: false, twist: null, battle: null, capital: null, mix: { kind: 'solo', wing: 0 }, ${changes} })) throw new Error('no sector'); sw.sim.invincible = true;`;
/** Page code: you thick enough to live through a fight, and its music let up a level (`sw.letUp()`, asked often) only after `holds[level]` bars of the one before, from `first` on; `sw.again()`, another fight; `sw.say`, what is printed. A fill runs a bar into 3, two and to a phrase's start into 4. */
const HELD = (holds, first = 1) => `const { sim, audio } = sw, { setHeat } = audio;
  for (const k of ['hull', 'hullMax']) sim.player.dmg[k] *= 2; // thick enough to live through it
  globalThis.told = [];
  const from = sim.time, say = (what) => told.push((sim.time - from).toFixed(1) + ' s ' + what), HOLDS = ${JSON.stringify(holds)};
  let may = ${first}, since = null, wanted = 0;
  const heat = () => setHeat(sw.ended ? wanted : Math.min(wanted && 4, may)); // held at the level let in till the end
  audio.setHeat = (level) => { wanted = level; heat(); };
  sw.letUp = () => {
    if (may === 4 || audio.fightLevel() !== may) return;
    since ??= sim.time;
    if (sim.time - since < HOLDS[may] * 2.308 - 0.6) return;
    since = null;
    say('level ' + ++may + ' let in, the fight asks for ' + wanted);
    heat();
  };
  sw.say = say;
  sw.again = () => { sw.ended = false; may = ${first}; since = null; heat(); };`;
/** Page code: wave `left` from the last is called; and what is left of it shot down, only the nearest two in hearing, its music let go. */
const CALLED = (left) => `{ const { sim } = starwake; sim.phase = 'breather'; sim.waveIndex = sim.waveTotal - 2 - ${left}; sim.phaseTimer = 0; starwake.say('a wave is called'); }`;
const WON = `{ const { sim } = starwake, at = sim.player.flight.position, left = sim.enemies.filter((e) => e.alive && !e.friendly).sort((a, b) => a.flight.position.distanceTo(at) - b.flight.position.distanceTo(at));
  for (const e of left.slice(2)) e.flight.position.set(0, 0, 9e4).add(at); // no row of great blasts: only two are near enough to hear
  starwake.say(left.length + ' left, shot down, the nearest two in hearing'); starwake.ended = true; sim.skipWave(); }`;
/** Cues, ten a second for `seconds`: the music let up; you kept in the fight; no wave but at the `waves`, `[from, until]`, each called and then won. */
const FOUGHT = (seconds, waves, more = '') => Array.from({ length: seconds * 10 }, (_, i) => [i / 10, `{ const { sim } = sw, me = sim.player.dmg; sw.letUp(); sim.invincible = false; if (me.hull < 0.4 * me.hullMax) Object.assign(me, { shield: 0, hull: 0.7 * me.hullMax });
  ${waves.some(([from, until]) => i >= from * 10 && i < until * 10) ? '' : "if (!['wave', 'boss'].includes(sim.phase)) sim.phaseTimer = Math.max(sim.phaseTimer, 3); if (sim.gate) sim.gate.radius = 0;"}
  ${waves.map(([from, until], n) => (i === from * 10 ? `sw.again(); ${CALLED(waves.length - 1 - n)}` : i === until * 10 ? WON : '')).join('')} ${more} }`]);
/** Each scene: page code to set it, and for a show its length, what is playing as it opens, how many of its last seconds `fade`, and its `cues`, `[second, page code]`. */
const FIGHTS = {
  dogfight: { set: SCENES.space },
  battle: { set: `${SCENES.battle} sw.advance(45); // both fleets out in numbers` },
  bossmusic: { // the boss comes 4 s after the last wave falls
    seconds: 72, opens: ['THE CALM', 'the waves are over'],
    set: `if (!sw.jumpToSector(9, { boss: 'carrier', planet: false, twist: null, battle: null, capital: null, mix: { kind: 'solo', wing: 0 } })) throw new Error('no sector');
      sw.sim.invincible = true;
      for (let i = 0; i < 60 && sw.sim.phase !== 'boss'; i++) { sw.sim.killAllEnemies(); sw.sim.skipWave(); sw.advance(0.5); }
      if (sw.sim.phase !== 'boss' || sw.sim.boss) throw new Error('no boss to come');`,
    cues: [[10, HULL(0.86)], [14, HULL(0.7)], [18, BREAK(0.6)], [25, HULL(0.5)], [29, HULL(0.4)], [33, BREAK(0.3)],
      [46, `${HULL(0.29)} for (const p of boss.parts) if (p.alive && p.role === 'hangar') strike(p, 1e6); // both bays: its last stand`], [61, BREAK(0)]],
  },
  calm: { // the recorded calm music: 40 s alone in a sector, its waves held off; a wave; calm again, its waves held off again
    seconds: 100,
    set: `if (!sw.jumpToSector(2, { boss: null, planet: false, twist: null, battle: null, capital: null, mix: { kind: 'solo', wing: 0 } })) throw new Error('no sector'); sw.sim.invincible = true;`,
    cues: [...Array.from({ length: 200 }, (_, i) => [i / 2, `if (${i < 80 || i > 120} && sw.sim.phase !== 'wave') sw.sim.phaseTimer = 3;`]), [60, 'sw.sim.killAllEnemies(); sw.sim.skipWave();']].sort(([a], [b]) => a - b),
  },
  calmflight: {
    seconds: 50,
    set: `if (!sw.jumpToSector(2, { boss: null, planet: false, twist: null, battle: null, capital: null, mix: { kind: 'solo', wing: 0 } })) throw new Error('no sector'); sw.sim.invincible = true;`,
    cues: Array.from({ length: 100 }, (_, i) => [i / 2, `if (sw.sim.phase !== 'wave') sw.sim.phaseTimer = 3;`]),
  },
  fightmusic: { // the recorded music of an ordinary fight: calm flight, a sector's last wave fought for real and its music let up a level only after some bars of the one before, your hull set to a fifth for 7 s and mended, the last two near you shot down, calm again; what its music is told, as it is told
    seconds: 80, fade: 4,
    set: `${SECTOR(9, `sectorSeed: ${opt.seed ?? 10}`)}
      ${HELD([0, 4, 3, 3])}
      const { setHurt } = audio;
      audio.setHurt = (on) => { say(on ? 'badly hurt' : 'well again'); setHurt(on); };`,
    cues: Array.from({ length: 800 }, (_, i) => [i / 10, `sw.letUp(); const { sim } = sw, me = sim.player.dmg, set = (share, why) => { Object.assign(me, { shield: 0, hull: share * me.hullMax }); if (why) sw.say(why + ', hull set to ' + Math.round(100 * share) + ' %'); };
      ${i < 90 ? "sim.invincible = true; if (sim.phase !== 'wave') sim.phaseTimer = 3;" : ''}
      ${i === 90 ? "sim.invincible = false; sim.phase = 'breather'; sim.waveIndex = sim.waveTotal - 2; sim.phaseTimer = 0; sw.say('the last wave is called');" : ''}
      ${i > 90 && i < 550 ? "if (me.hull < 0.4 * me.hullMax) set(0.7, 'kept in the fight');" : ''}
      ${i === 550 ? "for (const k of ['hull', 'hullMax']) me[k] *= 3; set(0.2, 'badly hurt');" : i > 550 && i < 615 ? 'if (me.hull < 0.15 * me.hullMax || me.hull > 0.24 * me.hullMax) set(0.2);' : ''}
      ${i === 615 ? "set(0.8, 'mended');" : i > 615 ? "if (me.hull < 0.4 * me.hullMax) set(0.7, 'kept in the fight');" : ''}
      ${i === 675 ? WON : ''}
      ${i > 675 ? 'if (sim.gate) sim.gate.radius = 0; /* no jump: calm to the end */' : ''}`]),
  },
  fightturns: { // two fights with calm flight between, each to the top level and won, as the page's bag has their styles (--page)
    seconds: 102, fade: 4,
    set: `${SECTOR(9, `sectorSeed: ${opt.seed ?? 10}`)} ${HELD([0, 2, 2, 2])}`,
    cues: FOUGHT(102, [[5, 41], [62, 95]]),
  },
  fightboss: { // a sector's last wave from the third level up, won, and 4 s after its boss arrives: out of the recorded fight and into the band
    seconds: 50,
    set: `${SECTOR(9, `sectorSeed: ${opt.seed ?? 10}`).replace('boss: null', "boss: 'carrier'")} ${HELD([0, 0, 0, 1], 3)}`,
    cues: FOUGHT(50, [[4, 32]]),
  },
  skirmishes: { // three short fights in one sector with calm flight before, between and after: the calm pieces' turns, and the fights' styles'
    seconds: 185, fade: 4,
    set: `${SECTOR(9, `sectorSeed: ${opt.seed ?? 10}`)} ${HELD([0, 2, 2, 2])}`,
    cues: FOUGHT(185, [[24, 45], [78, 99], [132, 150]]),
  },
  calmturns: { // five sectors by the real way out and its jump, no jump trap on the way, each with its piece of the calm music: a fight of 15 s in the third, the Bloom's, half a minute into it, with no mine in it and no missile sent at you; a pause of 6 s in the fourth; something great near in the last
    seconds: 280, fade: 3,
    set: `${SECTOR(2, 'deadShip: false')} sw.sim.invincible = true; globalThis.told = []; globalThis.heardAt = 0;
      const get = window.fetch; window.fetch = async (url, ...a) => { const at = heardAt, from = performance.now(), answer = await get(url, ...a); told.push(at.toFixed(1) + ' s ' + String(url).split('/').pop() + ' asked for, there ' + (heardAt - at).toFixed(1) + ' s on (' + Math.round(performance.now() - from) + ' ms of this computer)'); return answer; };`,
    cues: [...Array.from({ length: 560 }, (_, i) => [i / 2, `globalThis.heardAt = ${i / 2}; sw.sim.invincible = true;
        if (${i <= 236 || i >= 274}) { if (sw.sim.phase === 'wave') throw new Error('a wave at ${i / 2} s, where it is to be calm' + (sw.sim.snare ? ': a jump trap' : '')); if (sw.sim.phase !== 'gate') sw.sim.phaseTimer = 3; }
        const shots = sw.sim.ordnance, { spawn } = shots; if (!shots.spared) Object.assign(shots, { spared: true, spawn: (m) => (m.target === sw.sim.player || m.kind === 'mine' ? null : spawn.call(shots, m)) });`]),
      ...[42, 82, 171, 212].flatMap((t, i) => [
        [t - 2.5, `if (!sw.warpToRoute([{ index: 9, sectorSeed: ${14 - i}, environment: 'belt', planet: false, biome: null, boss: null, twist: null, mix: { kind: 'solo', wing: 0 }, territory: { kind: 'open', sides: ['rogue'] }, capital: null, battle: null, spaceWaves: 3 }])) throw new Error('no route');
          sw.run.lastTrap = sw.run.sector; // none comes so soon after another`],
        [t, "const cards = document.querySelectorAll('.route-dest:not([data-base])'); cards[cards.length - 1].click(); told.push(heardAt + ' s the next sector');"]]),
      ...Array.from({ length: 122 }, (_, i) => [219 + i / 2, "const ship = sw.sim.deadShip, me = sw.sim.player.flight; if (!ship) throw new Error('no dead ship'); me.position.copy(ship.flight.position); me.position.y += ship.radius + 400; me.velocity.set(0, 0, 0);"]),
      [136, "told.push('136 s the fight is over'); sw.sim.killAllEnemies(); sw.sim.skipWave();"],
      [192, "told.push('192 s paused'); sw.flies = sw.advance; window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' })); window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Escape', key: 'Escape' })); if (sw.mode !== 'paused') throw new Error('not paused: ' + sw.mode); sw.advance = () => {};"],
      [198, "told.push('198 s back'); sw.advance = sw.flies; document.querySelector('#btn-resume').click(); sw.loop.setPaused(true);"],
    ].sort(([a], [b]) => a - b),
  },
  places: { // the music round the fights, and every join between: calm flight, a gate flown through, the star map, its jump, calm, the next gate, map and jump, a wave met for real by the same hand, your end by their fire, the run over and its summary, the hangar, silent once the run over has sunk (`rests`: the last seconds, where a silence is no fault). Led by where the game is, not by the clock; the game's own loop runs, and what loads and waits keeps the page's own time
    seconds: 112, rests: 6, real: true,
    set: `${SECTOR(6, 'deadShip: false, territory: { kind: \"open\", sides: [\"rogue\"] }')} globalThis.told = [];
      const stage = { at: 0, since: 0 }, CALM = [10, 7], MAP = [14, 7], KEPT = 18, OVER = 15; // s: of calm flight before each gate opens, at each map (the first long enough to hear hyperspace's tune), of the fight before you can fall, and of the run over
      const say = (what) => told.push(sw.heardAt.toFixed(1) + ' s ' + what), on = () => { stage.at++; stage.since = sw.heardAt; };
      const share = () => { const { shield, shieldMax, hull, hullMax } = sw.sim.player.dmg; return 'shield ' + Math.round(shield) + ' of ' + Math.round(shieldMax) + ', hull ' + Math.round(hull) + ' of ' + Math.round(hullMax); };
      let mode = null, struck = 0, left = Infinity; // (your shield's points: they wear down, they do not come back)
      const { start } = AudioBufferSourceNode.prototype;
      AudioBufferSourceNode.prototype.start = function (when = 0, from = 0, ...a) { // the tunnel's recorded pieces as they are laid: the lead in, the tune and the bed, and the lead out
        if (this.buffer?.duration > 3 && !this.loop && /jump/.test(sw.audio.music())) say('laid: ' + (this.buffer.duration - from).toFixed(2) + ' s of sound from ' + when.toFixed(2) + ' s');
        return start.call(this, when, from, ...a);
      };
      sw.lead = () => {
        const { sim } = sw, me = sim.player, lasted = sw.heardAt - stage.since, leg = Math.floor(stage.at / 4), step = stage.at % 4;
        if (sw.mode !== mode) say((mode = sw.mode) + (mode === 'playing' ? ', sector ' + sw.run.sector : ''));
        if (stage.at < 8) {
          if (step < 2 && sw.mode === 'playing') { // no wave here, and no harm
            sim.invincible = true;
            if (sim.phase === 'wave') throw new Error('a wave where it is to be calm');
            if (sim.phase !== 'gate') sim.phaseTimer = 3;
          }
          if (step === 0 && lasted >= CALM[leg]) { // the sector is clear: its gate, ahead of you
            const f = me.flight, normal = f.position.clone().set(0, 0, 1).applyQuaternion(f.quaternion);
            sim.gate = { pos: f.position.clone().addScaledVector(normal, -320), normal, radius: 40, hole: false, lit: false, given: 0 };
            sim.phase = 'gate';
            sw.audio.gateChime();
            say('the gate opens');
            on();
          } else if (step === 1 && sw.mode === 'route') { // as you pass it: one card more, to an ordinary sector, and no jump trap on the way
            sw.warpToRoute([{ index: 9, sectorSeed: 14 - leg, environment: 'belt', planet: false, biome: null, boss: null, twist: null, mix: { kind: 'solo', wing: 0 }, territory: { kind: 'open', sides: ['rogue'] }, capital: null, battle: null, spaceWaves: 3 }]);
            sw.run.lastTrap = sw.run.sector;
            on();
          } else if (step === 2 && lasted >= MAP[leg]) {
            const cards = document.querySelectorAll('.route-dest:not([data-base])');
            cards[cards.length - 1].click();
            say('the card picked');
            on();
          } else if (step === 3 && sw.mode === 'playing') on();
        } else if (stage.at === 8) {
          if (sim.enemies.some((e) => e.alive && !e.friendly)) { say('enemies are there'); me.dmg.hull = 0.35 * me.dmg.hullMax; on(); } // you come to it hurt
        } else if (stage.at === 9) {
          const d = me.dmg, now = Math.floor(sw.heardAt / 2);
          if (me.alive && now !== struck) { struck = now; say(share()); }
          left = d.shield = Math.min(d.shield, left);
          if (me.alive && lasted < KEPT) d.hull = Math.max(d.hull, 0.35 * d.hullMax);
          if (!me.alive) { say('you fall'); on(); }
        } else if (stage.at === 10) {
          if (sw.mode === 'summary') on();
        } else if (stage.at === 11 && lasted >= OVER) {
          document.querySelector('#btn-continue').click();
          say('Continue pressed');
          on();
        }
      };`,
    cues: Array.from({ length: 112 * 60 }, (_, i) => [i / 60, `sw.heardAt = ${i / 60}; sw.lead();`]),
  },
  home: { // the title's music and the hangar's: a fresh page, sound on, its first click at 2 s, a side picked and into the hangar, two of its pages and a tile opened, a run begun and lost at once, its summary, Continue, and the hangar again
    seconds: 158, waits: 2.5, real: true, fresh: true, // `waits`: its first seconds, silent till the click
    set: `globalThis.told = [];
      const say = (what) => told.push(sw.heardAt.toFixed(1) + ' s ' + what), IN = 90, FLOWN = 8, OVER = 12; // s: in the hangar, of the run, and of its summary
      ${PRESS} ${LAID}
      const HANGAR = [[20, '.dock-tab[data-tab="loadout"]'], [26, '.dock-tab[data-tab="encounters"]'], [62, '.dock-tab[data-tab="shop"]'], [66, '.dock-tab[data-tab="loadout"]'], [IN, '.dock-launch']];
      let mode = null, stage = 0, since = 0, next = 0;
      const on = () => { stage++; since = sw.heardAt; };
      sw.lead = () => {
        const { sim } = sw, lasted = sw.heardAt - since;
        if (sw.mode !== mode) say('mode: ' + (mode = sw.mode));
        if (stage === 0 && lasted >= 2) { press('#screen'); on(); }
        else if (stage === 1 && lasted >= 1.5) { press('#sides button[data-side="compact"]'); on(); }
        else if (stage === 2 && lasted >= HANGAR[next][0]) { press(HANGAR[next][1]); if (++next === HANGAR.length) on(); }
        else if (stage === 3 && lasted >= 3) { sw.settleJump(); on(); } // the take-off cut short: scene launch has its music
        else if (stage === 4 && sw.mode === 'playing') {
          if (sim.phase !== 'wave') sim.phaseTimer = 3;
          if (lasted >= FLOWN) { // shot down
            const p = sim.player, up = p.flight.position.clone().set(0, 1, 0);
            sim.invincible = false;
            Object.assign(p.dmg, { shield: 0, hull: 1, flesh: 0 });
            sim.projectiles.spawn({ pos: p.flight.position.clone().addScaledVector(up, p.radius + 4), vel: up.multiplyScalar(-400).add(p.flight.velocity), damage: 1e6, owner: 'enemy', life: 1, radius: 1 });
            say('shot at');
            on();
          }
        } else if (stage === 5 && sw.mode === 'summary') on();
        else if (stage === 6 && lasted >= OVER) { press('#btn-continue'); on(); }
      };`,
    cues: Array.from({ length: 158 * 60 }, (_, i) => [i / 60, `sw.heardAt = ${i / 60}; sw.lead();`]),
  },
  launch: { // the start of a run, from the real game: the title (a key wakes the sound and leaves you on it), the hangar (where the title's piece, some 46 s of it, plays out before the hangar's own), a take-off flown by itself over your base and into space, the tunnel, and the first sector's calm flight, its waves held off
    seconds: 160, waits: 2.5, real: true, fresh: true,
    set: `globalThis.told = [];
      const say = (what) => told.push(sw.heardAt.toFixed(1) + ' s ' + what), TITLE = 15, HANGAR = 25, CALM = 40; // s: on the title page, of the hangar's own music and the lead into it, and of calm flight at the least
      ${PRESS} ${LAID}
      let stage = 0, since = 0, part = null;
      const on = () => { stage++; since = sw.heardAt; };
      const began = (now) => { if (now !== part) say('BEGAN: ' + (part = now)); };
      sw.lead = () => {
        const { sim, mode } = sw, lasted = sw.heardAt - since;
        if (stage === 0 && lasted >= 2) {
          for (const type of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(type, { code: 'ShiftLeft', key: 'Shift' }));
          began('the title');
          on();
        } else if (stage === 1 && lasted >= TITLE) { press('#screen'); began('the hangar, the title piece playing on'); on(); }
        else if (stage === 2 && lasted >= 1.5) { press('#sides button[data-side="compact"]'); on(); }
        else if (stage === 3 && String(sw.audio.music()).includes('hangar')) { began('the hangar and its own music'); on(); }
        else if (stage === 4 && lasted >= HANGAR) { press('.dock-launch'); on(); }
        else if (stage === 5) {
          if (mode === 'takeoff') began({ strip: 'the take-off', air: 'over the base', cloud: 'the cloud', space: 'space over the planet' }[sw.takeoff.phase] ?? part);
          else if (mode === 'jump') began('the tunnel');
          else if (mode === 'playing') { began('calm flight'); on(); }
        }
        if (stage === 6) { // no wave here, and no harm
          sim.invincible = true;
          if (sim.phase === 'wave') throw new Error('a wave where it is to be calm');
          sim.phaseTimer = 3;
        }
      };
      sw.whole = () => { if (stage !== 6 || sw.heardAt - since < CALM) throw new Error('not ' + CALM + ' s of calm flight by the end: at ' + part); };`,
    cues: [...Array.from({ length: 160 * 60 }, (_, i) => [i / 60, `sw.heardAt = ${i / 60}; sw.lead();`]), [159.99, 'sw.whole();']],
  },
  battlemusic: {
    seconds: 73, opens: ['FLEET BATTLE: THE APPROACH', 'slow drums, both sides’ tunes'],
    set: `${SCENES.battle} sw.advance(51 - sw.sim.time);`,
    cues: [[17, BAR('ours', 0.68)], [32, `${BAR('ours', 0.68)} ${BAR('theirs', 0.72)}`], [41, `${BAR('ours', 0.68)} ${BAR('theirs', 0.44)}`], [55, BAR('theirs', 0.001)], [63, 'theirs.fall?.finish();']],
  },
  ovarch: { // its fight from your seat, hurt as you are: going round it, facing it, its hull made good when low, through its phases to its end
    seconds: 75, opens: ['THE OVARCH', 'its fight, from your seat'], orbit: 250,
    set: `${SECTOR(8, "boss: 'ovarch'")} sw.sim.invincible = false; for (let i = 0; i < 60 && !sw.sim.boss; i++) { sw.sim.killAllEnemies(); sw.sim.skipWave(); sw.advance(0.5); }
      if (!sw.sim.boss) throw new Error('no ovarch'); sw.advance(2);`,
    cues: [...Array.from({ length: 150 }, (_, i) => [0.5 * i + 0.5, 'const d = sw.sim.player.dmg; if (d.hull < 0.75 * d.hullMax) d.hull = d.hullMax;']), [23, BREAK(0.6)], [46, BREAK(0.3)], [69, BREAK(0)]].sort((a, b) => a[0] - b[0]),
  },
  carrier: { // its fight from your seat, hurt as you are: over its deck as the strikes leave, along its bays, at its bridge, and its end
    seconds: 76,
    set: `${SECTOR(8, "boss: 'carrier'")} for (let i = 0; i < 60 && !sw.sim.boss; i++) { sw.sim.killAllEnemies(); sw.sim.skipWave(); sw.advance(0.5); }
      if (!sw.sim.boss) throw new Error('no carrier'); sw.advance(1); // unhurt along its deck, so nothing flashes over it
      Object.assign(sw.sim.player.dmg, { hull: 250, hullMax: 250 }); // tough enough to be filmed through its salvos`,
    // [second, where you fly and what you look at (both in its frame), what you shoot]
    path: [[0, [70, 80, 45], [12, 22, -62]], [9, [62, 62, 5], [10, 22, -76]], [13, [58, 56, 0], [20, 22, -60], 'parked'], [19, [58, 56, -6], [20, 22, -60], 'parked'],
      [25, [80, 70, -110], [0, 20, -150]], [32, [230, 50, 0], [0, 0, 0]], [40, [150, 15, 60], [0, 0, 0], 'hangar'], [50, [170, 40, -60], [0, 0, 0], 'hangar'],
      [56, [120, 100, -120], [41, 50, 50], 'bridge'], [66, [95, 85, -90], [41, 57, 50], 'bridge'], [70, [260, 130, -220], [0, 0, 0]], [76, [320, 150, -260], [0, 0, 0]]],
    cues: [...Array.from({ length: 750 }, (_, i) => [0.1 * i + 0.1, 'const d = sw.sim.player.dmg; if (d.hull < 0.85 * d.hullMax) d.hull = d.hullMax;']), [25, 'sw.sim.invincible = false;'], [27, BREAK(0.6)], [52, BREAK(0.3)], [68, BREAK(0)]].sort((a, b) => a[0] - b[0]),
  },
  maelstrom: { // its fight from your seat, out of each volley's way, a clamp broken while its arm is open, through its phases to its end with its beams in the air
    seconds: 86, orbit: 340, round: true,
    set: `${SECTOR(8, "boss: 'maelstrom'")} sw.sim.invincible = false; for (let i = 0; i < 60 && !sw.sim.boss; i++) { sw.sim.killAllEnemies(); sw.sim.skipWave(); sw.advance(0.5); }
      if (!sw.sim.boss) throw new Error('no maelstrom'); sw.advance(2);`,
    cues: [...Array.from({ length: 172 }, (_, i) => [0.5 * i + 0.5, 'const d = sw.sim.player.dmg; if (d.hull < 0.6 * d.hullMax) d.hull = d.hullMax;']), [26, 'sw.clampDue = true;'], [30, BREAK(0.6)], [54, BREAK(0.3)], [70, 'sw.killDue = true;']].sort((a, b) => a[0] - b[0]),
  },
  swarm: { // from your seat, in a teal nebula, where its dark drones show: its launch ship, one shape at a time, a command drone falling and its wing coming to ram (some shot, some dodged, some taken), two shapes at once, the last one's throws and its end
    seconds: 80, among: true, captions: true,
    set: `${SECTOR(12, `boss: 'droneswarm', sectorSeed: 4685`)} sw.sim.invincible = false; for (let i = 0; i < 120 && sw.sim.phase !== 'boss'; i++) { sw.sim.killAllEnemies(); sw.sim.skipWave(); sw.advance(0.5); }
      if (sw.sim.phase !== 'boss' || sw.sim.boss) throw new Error('it is not on its way');`,
    cues: [...Array.from({ length: 800 }, (_, i) => [0.1 * i + 0.1, 'const d = sw.sim.player.dmg; if (d.hull < 0.85 * d.hullMax) d.hull = d.hullMax;']),
      [0.6, "sw.sim.skipWave(); caption('THE LAUNCH SHIP', 'it throws its drones out rack by rack, and jumps away');"],
      [7.5, "sw.sim.swarm.begin('wall'); caption('THREE LEADERS', 'one shape at a time');"], [14.5, "sw.sim.swarm.begin('guns');"],
      [21, `${COMMAND(0)} sw.ram = 'shoot'; caption('A LEADER FALLS', 'its drones light up and dive: shoot them');`],
      [24.8, "sw.ram = 'dodge'; caption('THEY HOLD THEIR LINE', 'boost aside');"], [27.6, "sw.ram = 'take'; caption('OR TAKE IT', 'one that meets you bursts on you');"],
      [31.5, "sw.ram = null; sw.sim.swarm.begin(); caption('TWO LEADERS LEFT', 'two shapes at once');"],
      [45, `${COMMAND(0)} sw.ram = 'dodge'; caption('ANOTHER FALLS', 'and its wing comes for you');`], [48.5, "sw.ram = 'shoot';"],
      [53.5, "sw.ram = 'shoot'; sw.sim.swarm.begin(); caption('THE LAST LEADER', 'desperate: short shapes, and it throws its own drones at you');"],
      [60, "sw.ram = 'dodge'; sw.sim.swarm.begin();"], [66, "sw.ram = 'shoot'; sw.sim.swarm.begin();"],
      [72, `${COMMAND(0)} sw.ram = null; caption('THE END', 'nothing rams you now: the lights go out');`]].sort((a, b) => a[0] - b[0]),
  },
  prism: { // its fight from your seat, out of each line as it holds: as one, apart (its Guard's cover and the shot it sends on), round the Guard, locked again, and its ships shot down one by one
    seconds: 84, prism: true,
    set: `${SECTOR(8, `boss: 'prism', sectorSeed: ${seedFor('belt', 4248)}`)} sw.sim.invincible = false; for (let i = 0; i < 60 && !sw.sim.boss; i++) { sw.sim.killAllEnemies(); sw.sim.skipWave(); sw.advance(0.5); }
      if (!sw.sim.boss) throw new Error('no prism'); sw.advance(2); sw.on = 'splinter';`,
    cues: [...Array.from({ length: 168 }, (_, i) => [0.5 * i + 0.5, 'const d = sw.sim.player.dmg; if (d.hull < 0.6 * d.hullMax) d.hull = d.hullMax;']), [15, 'boss.dmg.hull = 0.6 * boss.dmg.hullMax + 1; strike(boss, 20); // it parts'], [27, "sw.on = 'lancer';"], [29, 'sw.round = true;'], [34, 'sw.round = false;'],
      [56, "sw.on = 'splinter';"], [61, FALLS('splinter')], [62, "sw.on = 'lancer';"], [70, FALLS('lancer')], [71, "sw.on = 'guard';"], [79, FALLS('guard')]].sort((a, b) => a[0] - b[0]),
  },
  organ: { // its sound and its guns, from the seat of one who turns out of its way as they hear it, misses some and is struck, with a wing of three; a stretch of it seen from the side
    seconds: 41, organ: true, captions: true, side: [23, 31],
    set: `${SECTOR(8, "boss: 'organ'").replace("wing: 0", "wing: 3")} for (let i = 0; i < 60 && !sw.sim.boss; i++) { sw.sim.killAllEnemies(); sw.sim.skipWave(); sw.advance(0.5); }
      if (!sw.sim.boss) throw new Error('no organ'); sw.advance(2.5); sw.sim.invincible = false;`,
    cues: [[0.5, "caption('THE ORGAN', 'its horns fill for a second, then the sound comes');"], [5, "caption('', '');"], [23, "caption('FROM THE SIDE', 'the same fight, a moment of it');"], [27, "caption('', '');"],
      ...Array.from({ length: 80 }, (_, i) => [0.5 * i + 0.5, 'const d = sw.sim.player.dmg; if (d.hull < 0.5 * d.hullMax) d.hull = d.hullMax;'])].sort((a, b) => a[0] - b[0]),
  },
  organloose: { // its satellites leaving, singing at you from their own sides, one shot down; the same hand and wing
    seconds: 50, organ: true, captions: true, side: [11, 17, 'front'],
    set: `${SECTOR(8, "boss: 'organ'").replace("wing: 0", "wing: 3")} for (let i = 0; i < 60 && !sw.sim.boss; i++) { sw.sim.killAllEnemies(); sw.sim.skipWave(); sw.advance(0.5); }
      if (!sw.sim.boss) throw new Error('no organ'); sw.advance(2.5); sw.sim.invincible = false;`,
    cues: [[0.5, "caption('THE CHORD', 'its horns and its six satellites, all at once');"], [5, "caption('', '');"],
      [11, `${HULL(0.79)} caption('AT 80% THE SATELLITES LEAVE', 'the doors shut behind them');`], [18, "caption('EACH NOW SINGS BY ITSELF', 'a ring closes on it, it lights up as it takes aim: move then');"], [24, "caption('', '');"],
      [31, "sw.on = 'sat'; caption('SHOOT ONE DOWN', 'one fewer to sing');"],
      ...Array.from({ length: 10 }, (_, i) => [32 + 0.5 * i, "for (const p of boss.parts) if (p.role === 'organsat') p.dmg.hull = Math.min(p.dmg.hull, 20);"]), [41, "sw.on = null; caption('', '');"],
      ...Array.from({ length: 98 }, (_, i) => [0.5 * i + 0.5, 'const d = sw.sim.player.dmg; if (d.hull < 0.5 * d.hullMax) d.hull = d.hullMax; if (boss) boss.dmg.hull = Math.max(boss.dmg.hull, 0.55 * boss.dmg.hullMax);'])].sort((a, b) => a[0] - b[0]),
  },
  organguards: { // its keel opening, its guards riding out and fought, one ringing, and its fall with them in the air; the same hand and wing
    seconds: 52, organ: true, captions: true, under: [0.5, 10], close: [25, 31], side: [43, 52, 'front'],
    set: `${SECTOR(8, "boss: 'organ'").replace("wing: 0", "wing: 3")} for (let i = 0; i < 60 && !sw.sim.boss; i++) { sw.sim.killAllEnemies(); sw.sim.skipWave(); sw.advance(0.5); }
      if (!sw.sim.boss) throw new Error('no organ'); sw.advance(2.5); sw.sim.invincible = false;`,
    cues: [[0.5, `boss.phase = 3; ${HULL(0.45)} caption('AT HALF HULL ITS KEEL OPENS', 'guards hang in racks: five ride out at a time, 25 in all');`], [10, "caption('FORKS AND ANVILS', 'quick pairs of bolts, and one heavy shell after a glint');"],
      [17, "sw.on = 'guard'; caption('SHOOT THEM DOWN', 'the next five wait till one is left');"], [25, "sw.on = null; caption('ITS SOUND SETS THEM OFF', 'a guard it passes over rings, and fires twice as fast');"], [31, "sw.on = 'guard'; caption('', '');"],
      [43, `sw.on = null; ${BREAK(0)} caption('THE FORT FALLS', 'its guards go dark, then burst');`],
      ...Array.from({ length: 52 }, (_, i) => [17 + 0.5 * i, "for (const e of sw.sim.enemies) if (e.alive && !e.mount && (e.role === 'fork' || e.role === 'anvil')) e.dmg.hull = Math.min(e.dmg.hull, 15);"]).filter(([t]) => t < 25 || (t > 31 && t < 38)),
      ...Array.from({ length: 85 }, (_, i) => [0.5 * i + 0.75, 'const d = sw.sim.player.dmg; if (d.hull < 0.5 * d.hullMax) d.hull = d.hullMax; if (boss?.alive) boss.dmg.hull = Math.max(boss.dmg.hull, 0.42 * boss.dmg.hullMax);']).filter(([t]) => t < 42)].sort((a, b) => a[0] - b[0]),
  },
  organrun: { // the whole fight as a run meets it at sector 6, its three stages and its fall, by the same hand and wing, who for a while (`sw.deaf`) heeds none of it: its hull is taken down to each mark in its time, so that all is seen
    seconds: 57, organ: true, captions: true, side: [48, 57, 'front'],
    set: `${SECTOR(6, "boss: 'organ'").replace("wing: 0", "wing: 3")} for (let i = 0; i < 60 && !sw.sim.boss; i++) { sw.sim.killAllEnemies(); sw.sim.skipWave(); sw.advance(0.5); }
      if (!sw.sim.boss) throw new Error('no organ'); sw.advance(2.5); sw.sim.invincible = false;
      { const b = sw.sim.boss.flight, me = sw.sim.player.flight, ahead = me.position.clone().set(0, 0.12, -1).applyQuaternion(b.quaternion); // before its horns, and facing them
        me.position.copy(b.position).addScaledVector(ahead, 600); me.quaternion.copy(b.quaternion).multiply(me.quaternion.clone().set(0, 1, 0, 0)); sw.aim?.quaternion?.copy(me.quaternion); }`,
    cues: [[0.5, "caption('THE ORGAN', 'from sector 6 a run can meet it');"], [5, "caption('STAGE 1: ITS HORNS', 'they shake, then sound goes past your shield: climb or turn away');"], [10, "sw.deaf = true;"], [12, "caption('NOT DODGING NOW', 'caught, your hull rings: caught again while it does, it bites deeper');"],
      [20, "sw.deaf = false;"], [20.25, `${HULL(0.79)} caption('STAGE 2: ITS SATELLITES LEAVE', 'now the sound comes from the sides too');`], [27, "sw.on = 'sat'; caption('SHOOT ONE DOWN', 'one fewer to sing');"], [33, "sw.on = null; caption('', '');"],
      [34.25, `${HULL(0.49)} caption('STAGE 3: ITS KEEL OPENS', 'guards come out, five at a time');`], [40, "sw.on = 'guard'; caption('', '');"], [46, "sw.on = null;"], [48, `${BREAK(0)} caption('IT FALLS', '');`],
      ...Array.from({ length: 10 }, (_, i) => [28 + 0.5 * i, "for (const p of boss.parts) if (p.role === 'organsat') p.dmg.hull = Math.min(p.dmg.hull, 20);"]),
      ...Array.from({ length: 94 }, (_, i) => [0.5 * i + 0.75, `if (boss?.alive) boss.dmg.hull = Math.max(boss.dmg.hull, ${0.5 * i + 0.75 < 20.25 ? 0.82 : 0.5 * i + 0.75 < 34.25 ? 0.52 : 0.1} * boss.dmg.hullMax);`])].sort((a, b) => a[0] - b[0]),
  },
  raid: {
    seconds: 58, opens: ['CAPITAL RAID', 'her side’s tune over one held note'],
    set: `${SECTOR(8, "capital: 'bastion', territory: { kind: 'rival', sides: ['hegemony'] }")} sw.advance(8);`,
    cues: [...FELL(0, 9), ...FELL(1, 19), [31, 'sw.sim.skipWave(); // crippled: her finisher opens'], [45, 'sw.sim.skipWave(); // and is flown']].sort((a, b) => a[0] - b[0]),
  },
  duel: {
    seconds: 56, opens: ['THE FIRST SHIPS', 'a wave’s own band, before the duel'],
    set: `${SECTOR(8, `mix: { kind: 'squadron', role: 'attack', wing: 4, duel: { theirs: 5 } }, territory: { kind: 'rival', sides: ['hegemony'] }, war: { ...sw.run.war, pilots: ${JSON.stringify(castFor(newWar(1).campaign, 'compact'))}, squadron: ${JSON.stringify(matesAt('compact', 'veteran', 4))} }`)}
      for (let i = 0; i < 60 && sw.sim.phase !== 'wave'; i++) sw.advance(0.5);
      sw.advance(4);`,
    cues: [[2, 'sw.sim.killAllEnemies(); sw.sim.skipWave();'], [10, 'sw.sim.skipWave(); // formed up'], [23, DOWN], [26, DOWN], [30, DOWN], [47, 'sw.sim.skipWave(); // the rest break off']],
  },
  incursion: {
    seconds: 51, opens: ['BLOOM INCURSION', 'a slow heart, clicks, sliding voices'],
    set: `${SECTOR(12, "territory: { kind: 'rival', sides: ['bloom'] }")}
      const s = sw.sim, quiet = () => s.phase === 'wave' && s.waveIndex === Math.ceil(s.waveTotal / 2) - 1; // the last of its quiet waves
      for (let i = 0; i < 80 && !quiet(); i++) { if (s.phase === 'wave') { s.killAllEnemies(); s.skipWave(); } sw.advance(0.5); }
      if (!quiet()) throw new Error('no such wave');
      sw.advance(8);`,
    cues: [[15, 'sw.sim.killAllEnemies(); sw.sim.skipWave();'], [45, `const { sim } = sw, p = sim.player, by = sim.enemies.find((e) => e.alive && e.side === 'bloom'); // you fall to it
      sim.invincible = false;
      Object.assign(p.dmg, { shield: 0, hull: 1, flesh: 0 });
      const up = p.flight.position.clone().set(0, 1, 0);
      sim.projectiles.spawn({ pos: p.flight.position.clone().addScaledVector(up, p.radius + 4), vel: up.multiplyScalar(-400).add(p.flight.velocity), damage: 1e6, owner: 'enemy', life: 1, radius: 1, source: by.id });`]],
  },
};
for (const [name, { seconds }] of Object.entries(FIGHTS)) if (opt.film && !seconds && opt.scenes.split(',').includes(name)) throw new Error(`${name} is no show: --film is for ${Object.keys(FIGHTS).filter((n) => FIGHTS[n].seconds)}`);

/** In the page: `seconds` of the fight flown and heard, as 16-bit samples in base64, and how often each sound was asked for. A show has its `cues`; `film` frames a second of it are taken, or none. */
async function record({ seconds, opens, captions, cues = [], orbit, round, path, among, prism, organ, side, under, close, real, fresh, film, gain, mute }) {
  const sw = starwake, asked = {};
  if (fresh) __sound.ahead(); // on from the page's first click
  else for (const type of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(type, { code: 'KeyM' }));
  const { off } = __sound;
  if (!off) throw new Error('M built no sound');
  if (mute) sw.audio.setVolume({ ...sw.audio.volume, ...mute });
  if (!fresh) await __sound.baked(); // (a fresh page has asked for none yet)
  for (const [name, fn] of Object.entries(sw.audio)) if (typeof fn === 'function' && !name.startsWith('set')) sw.audio[name] = (...a) => { asked[name] = (asked[name] ?? 0) + 1; return fn(...a); };
  if (opens || captions) words(opens);
  // The hand: it turns after the nearest enemy, leads it, holds the trigger on it, and breaks off when it is close.
  const f = () => sw.sim.player.flight, V = f().position.constructor, M = sw.gfx.camera.matrix.constructor;
  let away = 0, safe = null, flown = 0, mark = null, marked = 0;
  const held = path && { at: new V(), turn: sw.sim.player.flight.quaternion.clone() }; // where its frame last was, to watch its end from
  const going = new V(), mind = {};
  let shown = null;
  const from = sw.sim.time;
  const { step } = sw.sim;
  sw.sim.step = function (dt, controls) {
    const me = f(), at = me.position;
    let on = null, best = Infinity;
    for (const e of sw.sim.enemies) {
      if (!e.alive || e.friendly || e.arrival > 0 || e.mount) continue;
      const d = e.flight.position.distanceTo(at);
      if (d < best) [on, best] = [e, d];
    }
    const { boss } = sw.sim;
    if (cues.length && boss?.alive) [on, best] = [boss, boss.flight.position.distanceTo(at) - 1.5 * boss.radius]; // a show is about it
    const raided = cues.length ? sw.sim.raidStatus()?.cap : null;
    if (raided?.alive) { // or about its capital: held off its side, going slowly round, all of it in sight
      const turn = sw.sim.time * 0.03;
      at.set(Math.cos(turn) * 560, 190, Math.sin(turn) * 560).applyQuaternion(raided.flight.quaternion).add(raided.flight.position);
      me.velocity.set(0, 0, 0);
      [on, best, away] = [raided, 400, 0];
    }
    if (prism && boss?.alive) { // 400 off the ship it is on (or the whole), going slowly round; round the Guard at a cue; off each line on you once it holds
      const on = boss.split?.bodies.find((s) => s.role === sw.on && s.alive) ?? boss, off = at.clone().sub(on.flight.position), up = new V(0, 1, 0);
      const round = off.clone().cross(up).normalize(), way = round.clone().multiplyScalar(sw.round ? 150 : 25).addScaledVector(up, sw.round ? 60 : 12 * Math.sin(sw.sim.time * 0.7)).addScaledVector(off.normalize(), ((sw.round ? 260 : on.role === 'lancer' ? 640 : 400) - at.distanceTo(on.flight.position)) * 0.8);
      const line = sw.sim.lines.find((l) => l.phase !== 'follow');
      let speed = sw.round ? 170 : 60;
      if (line) { // out to the side of it nearest
        const from = at.clone().sub(line.from), miss = from.addScaledVector(line.dir, -from.dot(line.dir));
        if (miss.length() < line.spec.width + 25) { way.copy(miss.lengthSq() < 1 ? round : miss).setLength(150); speed = 150; }
      }
      at.addScaledVector(going.lerp(way.clampLength(0, speed), Math.min(1, 5 * dt)), dt);
      me.velocity.set(0, 0, 0);
      sw.aim.quaternion.rotateTowards(me.quaternion.clone().setFromRotationMatrix(new M().lookAt(at, on.flight.position, up)), 2.2 * dt);
      controls.throttle = 0;
      controls.fire = sw.sim.time % 3 < 2;
    } else if (close && sw.sim.time - from >= close[0] && sw.sim.time - from < close[1] && boss?.alive) { // held close by a guard that rings, kept to while it does
      const guards = boss.ai.bay.guards.filter((g) => g.alive && !g.mount);
      if (!(shown?.alive && shown.ai.rings > 0)) shown = guards.find((g) => g.ai.rings > 2) ?? (shown?.alive ? shown : guards[0]);
      if (shown) {
        const to = shown.flight.position, away = to.clone().sub(boss.flight.position).setLength(-13).add(to); // the fort behind you, space behind it
        away.y += 2;
        at.lerp(away, 0.15);
        me.velocity.copy(shown.flight.velocity);
        sw.aim.quaternion.rotateTowards(me.quaternion.clone().setFromRotationMatrix(new M().lookAt(at, to.clone().add(new V(0, -4, 0)), new V(0, 1, 0))), 4 * dt); // above your sights
      }
      controls.throttle = 0;
      controls.fire = false;
      return step.call(this, dt, controls);
    } else if (organ && boss?.alive) { // in toward it from 620 off, the nose on it, then round and out again; out of its sound's way as a pilot turns, but for one sound in four
      const out = sw.deaf ? null : organHand.offTheSound(sw.sim, boss, mind, dt, { hears: 0.35, stays: 0.3, misses: 0.25 });
      // The fort, or (a cue's `sw.on`) a satellite or a guard of it, kept to till it is down.
      if (!sw.on) mark = null;
      else if (!mark?.alive || mark.flight.position.distanceTo(boss.flight.position) > 560) [mark, away] = [(sw.on === 'sat' ? boss.parts.filter((p) => p.role === 'organsat') : boss.ai.bay.guards.filter((g) => !g.mount && g.flight.position.distanceTo(boss.flight.position) < 500)).filter((p) => p.alive).sort((p, q) => p.flight.position.distanceTo(at) - q.flight.position.distanceTo(at))[0] ?? null, 0];
      const to = (mark ?? boss).flight.position.clone(), toward = to.addScaledVector(mark ? mark.flight.velocity : new V(), to.distanceTo(at) / 420).sub(at), off = toward.length(), up = new V(0, 1, 0);
      toward.divideScalar(off);
      if (off < (!mark ? 330 : sw.on === 'sat' ? 170 : 60)) away = 1;
      else if (off > 620) away = 0;
      const way = away ? new V(toward.z, 0.15, -toward.x).addScaledVector(toward, -1.2).normalize() : toward.clone();
      if (out) way.multiplyScalar(0.75).add(out).normalize(); // across its line, with the fort still in sight as it comes in
      sw.aim.quaternion.rotateTowards(me.quaternion.clone().setFromRotationMatrix(new M().lookAt(at, at.clone().add(way), up)), (out ? 3.2 : 2.2) * dt);
      controls.throttle = out || away ? 1 : -0.3;
      controls.boost = away > 0;
      controls.fire = !away && (mark !== null || !out) && new V(0, 0, -1).applyQuaternion(me.quaternion).angleTo(mark ? toward : way) < 0.2 && (mark !== null || sw.sim.time % 3 < 2.2);
    } else if (path) {
      if (boss?.alive) { held.at.copy(boss.flight.position); held.turn.copy(boss.flight.quaternion); }
      const t = flown += dt, next = path.findIndex((k) => k[0] > t), b = path[next < 0 ? path.length - 1 : next], a = path[next < 0 ? path.length - 1 : Math.max(0, next - 1)];
      const u = Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0] || 1))), eased = u * u * (3 - 2 * u);
      const inIt = (i) => new V(...a[i]).lerp(new V(...b[i]), eased).applyQuaternion(held.turn).add(held.at);
      const shot = a[3];
      let mark = null;
      if (shot === 'parked') mark = sw.sim.enemies.find((e) => e.alive && e.onStrip?.mode === 'parked');
      else if (shot) mark = boss?.parts.filter((p) => p.alive && p.role === shot).sort((p, q) => p.flight.position.distanceTo(at) - q.flight.position.distanceTo(at))[0];
      at.copy(inIt(1));
      me.velocity.set(0, 0, 0);
      const look = mark ? mark.flight.position : inIt(2);
      sw.aim.quaternion.rotateTowards(me.quaternion.clone().setFromRotationMatrix(new M().lookAt(at, look, new V(0, 1, 0))), 2.2 * dt);
      controls.throttle = 0;
      controls.fire = !!mark && new V(0, 0, -1).applyQuaternion(me.quaternion).angleTo(look.clone().sub(at)) < 0.06 && t % 2 < 1.4;
    } else if (orbit && boss?.alive) { // round it, in and out and up and down, the nose on it
      const t = sw.sim.time, out = orbit + 60 * Math.sin(t * 0.45);
      const turn = round ? Math.atan2(at.z - boss.flight.position.z, at.x - boss.flight.position.x) + 0.3 : t * 0.14; // on from where you are, never through it
      let to = new V(Math.cos(turn) * out, 45 * Math.sin(t * 0.7), Math.sin(turn) * out).add(boss.flight.position), speed = 45;
      const lines = sw.sim.lines.filter((l) => l.ship === boss && l.spec.dark);
      if (!lines.length) safe = null;
      else { // out from between its beams: the clearest of a ring of spots near where you are
        const clear = (p) => Math.min(...lines.map((l) => { const d = p.clone().sub(l.from); return d.addScaledVector(l.dir, -d.dot(l.dir)).length(); }));
        if (!safe || clear(safe) < 9) {
          const way = boss.flight.position.clone().sub(at).normalize(), u = way.clone().cross(new V(0, 1, 0)).normalize(), w = u.clone().cross(way);
          safe = [20, 40, 60].flatMap((r) => Array.from({ length: 16 }, (_, k) => at.clone().addScaledVector(u, r * Math.cos(k * Math.PI / 8)).addScaledVector(w, r * Math.sin(k * Math.PI / 8)))).sort((a, b) => clear(b) - clear(a))[0];
        }
        [to, speed] = [safe, 80];
      }
      if (sw.clampDue && boss.ai.mode === 'clear') { // a clamp shot off its bare arm
        const clamp = boss.parts.find((p) => p.alive && p.role === 'clamp');
        if (clamp) strike(clamp, 1e6);
        sw.clampDue = false;
      }
      if (sw.killDue && lines.some((l) => l.phase === 'burn')) { // and its end, its beams in the air
        for (const p of boss.parts) p.alive = false;
        Object.assign(boss.dmg, { shield: 0, hull: 1 });
        boss.dmg.staying.seal = 0;
        strike(boss, 1e6);
        sw.killDue = false;
      }
      me.velocity.copy(to).sub(at).clampLength(0, speed);
      at.addScaledVector(me.velocity, dt);
      me.velocity.set(0, 0, 0);
      sw.aim.quaternion.rotateTowards(me.quaternion.clone().setFromRotationMatrix(new M().lookAt(at, boss.flight.position, new V(0, 1, 0))), 2.2 * dt);
      controls.throttle = 0;
      controls.fire = t % 3 < 2;
    } else if (among && sw.sim.swarm) { // in the middle of a Swarm: drifting, the nose on a lit command drone, or a drone before you; out of the spear's way as it charges
      const { swarm } = sw.sim, { shape, act, t: into, way } = swarm, ahead = new V(0, 0, -1).applyQuaternion(me.quaternion);
      const lit = swarm.commands.filter((c) => c.ship.alive && c.lit > 0).sort((a, b) => a.pos.distanceTo(at) - b.pos.distanceTo(at))[0];
      if (sw.sim.time > marked || !(swarm.state[mark] === 1)) [mark, marked] = [swarm.nearestDrone(at.clone().addScaledVector(ahead, 120)), sw.sim.time + 1.2];
      const look = swarm.launch ? swarm.launch.flight.position : lit ? lit.pos : mark >= 0 ? new V(swarm.px[mark], swarm.py[mark], swarm.pz[mark]) : swarm.bound, dodges = shape === 'spear' && act === 'hold' && into > 1.2;
      let rammer = null, near = 420, diving = null; // those come to ram: the nearest before you, and one about to arrive
      for (let i = 0; i < swarm.N; i++) {
        if (swarm.state[i] !== 4 || !(swarm.tell[i] > 0)) continue;
        const p = new V(swarm.px[i], swarm.py[i], swarm.pz[i]), off = p.clone().sub(at), d = off.length();
        if (swarm.dive[i] > 0 && d < 150) diving = new V(swarm.vx[i], swarm.vy[i], swarm.vz[i]);
        const score = d * (1.6 - off.normalize().dot(ahead));
        if (score < near) [rammer, near] = [p, score];
      }
      const aim = sw.ram && sw.ram !== 'take' && rammer ? rammer : look, leads = lit && aim === lit.pos;
      const side = new V().crossVectors(dodges ? way : sw.ram === 'dodge' && diving ? diving : ahead, new V(0, 1, 0)).normalize();
      at.addScaledVector(side, (dodges || (sw.ram === 'dodge' && diving) ? 95 : sw.ram === 'take' ? 0 : 30 * Math.cos(sw.sim.time * 0.5)) * dt);
      me.velocity.set(0, 0, 0);
      sw.aim.quaternion.rotateTowards(me.quaternion.clone().setFromRotationMatrix(new M().lookAt(at, aim, new V(0, 1, 0))), (aim === rammer ? 2.6 : 1.6) * dt);
      controls.throttle = 0; // its command drones fall by the cues, not by your gun
      controls.fire = !swarm.done && !swarm.launch && !leads && ahead.angleTo(aim.clone().sub(at)) < 0.12 && (aim === rammer || sw.sim.time % 4 < 2.2);
    } else if (real && sw.sim.gate) { // through it
      const { pos } = sw.sim.gate;
      sw.aim.quaternion.rotateTowards(me.quaternion.clone().setFromRotationMatrix(new M().lookAt(at, pos, new V(0, 1, 0).applyQuaternion(me.quaternion))), 2.2 * dt);
      controls.throttle = 1;
    } else if (on) {
      if (best < 35) away = on === boss ? 2.5 : 1.2;
      away -= dt;
      const lead = on.flight.velocity.clone().sub(me.velocity).multiplyScalar(best / 420).add(on.flight.position).sub(at).normalize();
      if (away > 0) lead.negate();
      const up = new V(0, 1, 0).applyQuaternion(me.quaternion), want = me.quaternion.clone().setFromRotationMatrix(new M().lookAt(at, at.clone().add(lead), up));
      sw.aim.quaternion.rotateTowards(want, 2.2 * dt);
      const nose = new V(0, 0, -1).applyQuaternion(me.quaternion);
      controls.throttle = best > 150 || away > 0 ? 1 : 0.4;
      controls.boost = best > 350 && !raided;
      controls.fire = away <= 0 && best < 420 && nose.angleTo(lead) < 0.1 && sw.sim.time % 3 < 2.4;
    }
    return step.call(this, dt, controls);
  };
  /** A shot of yours, `damage` hard, on `ship` from just off it. */
  const strike = (ship, damage) => {
    const up = new V(0, 1, 0).applyQuaternion(ship.flight.quaternion);
    sw.sim.projectiles.spawn({ pos: ship.flight.position.clone().addScaledVector(up, ship.radius + 4), vel: up.multiplyScalar(-400), damage, owner: 'player', life: 1, radius: 0.6 });
  };
  /** The same moment seen from beside the line between you and its boss, and a little above it. */
  const seenFromTheSide = () => {
    const { camera } = sw.gfx, at = f().position, it = sw.sim.boss.flight.position, line = it.clone().sub(at), across = line.clone().cross(new V(0, 1, 0)).normalize();
    camera.position.copy(at).addScaledVector(line, 0.3).addScaledVector(across, Math.max(520, 1.2 * line.length())).add(new V(0, 0.35 * line.length(), 0));
    camera.up.set(0, 1, 0);
    camera.lookAt(at.clone().addScaledVector(line, 0.55));
    camera.fov = 58;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
    sw.view.redraw();
  };
  const seenFrom = (eye, look, fov) => {
    const { camera } = sw.gfx;
    camera.position.copy(eye);
    camera.up.set(0, 1, 0);
    camera.lookAt(look);
    camera.fov = fov;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
    sw.view.redraw();
  };
  /** Where `p`, in its boss's frame, is. */
  let stood = null;
  const onBoss = (...p) => { if (sw.sim.boss) stood = sw.sim.boss.flight; return new V(...p).applyQuaternion(stood.quaternion).add(stood.position); };
  /** The same moment seen from before its boss, its whole face in view; or from under its bow, where an Organ's bay is. */
  const seenFromInFront = () => seenFrom(onBoss(210, 130, -640), onBoss(0, 0, -60), 58);
  const seenFromUnder = () => seenFrom(onBoss(55, -215, -105), onBoss(0, -95, 40), 50);
  const due = cues.map(([at, code]) => [at * 60, new Function('sw', 'strike', 'boss', 'ours', 'theirs', code)]);
  const played = []; // `[second, the sim's phase, the music heard]`, each time it changed
  // `real`: never ahead of the page's own clock, so what loads is there no later than for a player, and its timers run by what has been recorded.
  const { setTimeout: wait, clearTimeout: forget } = window, began = performance.now(), timers = new Map();
  let clock = 0, made = 0; // (ids under 0: none of the page's own)
  if (real) {
    window.setTimeout = (fn, ms = 0, ...a) => { timers.set(--made, { at: clock + ms / 1000, go: () => fn(...a) }); return made; };
    window.clearTimeout = (id) => { if (!timers.delete(id)) forget(id); };
  }
  let drawn = []; // what the page does at its next refresh: its own loop
  if (real) {
    window.requestAnimationFrame = (fn) => { drawn.push({ id: --made, fn }); return made; };
    window.cancelAnimationFrame = (id) => { drawn = drawn.filter((d) => d.id !== id); };
    sw.loop.setPaused(false);
  }
  const keepTime = async (t) => {
    clock = t;
    const ahead = t * 1000 - (performance.now() - began);
    if (ahead > 4) await new Promise((go) => wait(go, ahead));
    for (const [id, { at, go }] of timers) if (at <= t) { timers.delete(id); go(); }
  };
  const frame = async (n) => {
    if (real) await keepTime(n / 60);
    while (due.length && due[0][0] <= n) {
      const side = (own) => sw.sim.capitals.find((c) => c.battle && (c.side === sw.sim.ship.side) === own);
      due.shift()[1](sw, strike, sw.sim.boss, side(true), side(false));
    }
    if (real) for (const { fn } of drawn.splice(0)) fn(began + n * 1000 / 60);
    else sw.advance(1 / 60);
    const level = sw.audio.fightLevel?.() ?? -1, stands = [sw.sim.phase, sw.audio.music() + (level < 0 ? '' : ` at level ${level}`)], before = played.at(-1);
    if (stands.some((x, i) => x !== before?.[i + 1])) played.push([n / 60, ...stands]);
    if (opens || captions) wordsDue(n / 60);
    const now = (span) => span && n >= 60 * span[0] && n < 60 * span[1];
    if (now(under) && sw.sim.boss) seenFromUnder();
    if (now(close) && shown) seenFrom(sw.gfx.camera.position.clone(), shown.flight.position, 26); // drawn close on it
    if (now(side) && (sw.sim.boss || stood)) (side[2] === 'front' ? seenFromInFront : seenFromTheSide)();
    if (film && n % (60 / film) === 0) await filmFrame();
  };
  const pcm = await __sound.render(seconds, frame, gain);
  if (real) told.push(`${seconds} s recorded in ${Math.round((performance.now() - began) / 1000)} s`);
  return { pcm, asked, played, told: globalThis.told };
}

/** In the page: big words over the picture: what the music is told, `opens` first; or, with none, only what a show's cues say (`caption`). */
function words(opens) {
  const box = document.body.appendChild(document.createElement('div')), big = box.appendChild(document.createElement('b')), small = box.appendChild(document.createElement('span'));
  box.style.cssText = 'position:fixed;z-index:99999;left:0;right:0;top:13%;text-align:center;font:600 24px system-ui;color:#fff;text-shadow:0 0 6px #000,0 0 14px #000,0 2px 3px #000;pointer-events:none';
  big.style.cssText = 'display:block;font-size:46px;line-height:1.1;letter-spacing:.02em';
  const told = globalThis.told = [];
  let now = 0;
  const say = ([a, b]) => { big.textContent = a; small.textContent = b; told.push(`${now.toFixed(1)} s ${a}`); };
  const SAID = {
    sector: [['THE CALM', 'quiet chords'], ['FIRST WAVES', 'the band, no hats yet'], ['A WAVE', 'the whole band'], ['LAST WAVE', 'low drums come in'], ['GATE OPEN', 'lighter, an octave up']],
    boss: [['BOSS: PHASE 1', 'its side’s own tune, over great drums'], ['PHASE 2', 'faster, brass joins'], ['PHASE 3', 'faster again, strings run'], ['LAST STAND', 'at once: a heartbeat under everything']],
    march: [['THE APPROACH', 'slow drums'], ['THE CLASH', 'all the drums'], ['TURNING POINT', 'faster, brass and voices'], ['THE KILL', 'nearly bare, a heartbeat']],
    raid: [['CAPITAL RAID', 'her side’s tune over one held note'], ['A SECTION DOWN', 'the drums join'], ['TWO SECTIONS DOWN', 'faster: brass and voices join'], ['THE FINISHER', 'at once: a heartbeat and strings, climbing']],
    duel: [['THE DUEL', 'your side’s tune asks, theirs answers'], ['THE LAST PAIR', 'a heartbeat and strings join']],
    incursion: [['BLOOM INCURSION', 'a slow heart, clicks, sliding voices'], ['ROUSED', 'faster: drums that never quite land']],
    mood: { losing: ['LOSING', 'their tune, darker'], even: ['', 'their tune, then yours'], winning: ['WINNING', 'your tune, brighter'] },
  };
  globalThis.caption = (...said) => say(said);
  globalThis.wordsDue = (t) => { now = t; };
  if (!opens) return;
  const { audio } = starwake, { setScene, endMusic } = audio;
  let ending = 0; // while its words stand, till this clock time of the sim's
  const later = [];
  audio.setScene = (state) => {
    setScene(state);
    if (!state) return;
    const { scene, stage, mood } = state, said = scene === 'march' ? [0, 1].map((i) => [SAID.march[stage][i], SAID.mood[mood][i]].filter(Boolean).join(i ? ' · ' : ': ')) : (SAID[scene] ?? SAID.boss)[stage];
    if (starwake.sim.time < ending) later[0] = said;
    else say(said);
  };
  audio.endMusic = (won, side) => {
    endMusic(won, side);
    ending = starwake.sim.time + 5.5;
    say(won ? ['WON', 'the drums stop: three chords home'] : ['LOST', 'the winner’s tune, alone']);
  };
  say(opens);
  globalThis.wordsDue = (t) => { now = t; if (later.length && starwake.sim.time >= ending) say(later.pop()); };
}

mkdirSync(opt.out, { recursive: true });
let bad = 0;
for (const scene of opt.scenes.split(',')) for (const [name, file] of builds) {
  const show = FIGHTS[scene], seconds = show.seconds ?? Number(opt.seconds), cuts = {};
  for (const cut of (opt.balance ?? opt.only ?? 'all').split(',')) {
    const browser = await chromium.launch({ executablePath: findChrome(), headless: true, args: chromeArgs({ gpu: true }) });
    try {
      const tab = await openPage(browser, resolve(file), { size: [960, 540], ratio: 1, scripts: [OFFLINE(seconds), ...(show.fresh ? [`localStorage.setItem('starwake:volume', '${JSON.stringify({ off: false, ...silenced(MUTED[cut]) })}');`] : []), ...(opt.page ? [seededRandomSource(Number(opt.page))] : []), ...[opt.calm, opt.fight].filter(Boolean).map(onlyPiece), ...(show.organ ? [await pageScript("import { offTheSound } from '../organkit.js'; globalThis.organHand = { offTheSound };")] : [])] }), to = join(opt.out, `sound-${scene}-${name}.${opt.film ? 'mp4' : 'm4a'}`), picture = `${to}.h264`;
      const faults = new Set();
      tab.on('pageerror', (e) => faults.add(e.message));
      tab.on('console', (m) => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) faults.add(m.text()); }); // (the web fonts are refused)
      if (show.fresh) await tab.evaluate(`(() => { const sw = starwake; ${show.set} })()`);
      else {
        await toDock(tab);
        await launch(tab);
        await setScene(tab, show.set);
      }
      let reel = null;
      if (opt.film) {
        reel = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'mjpeg', '-framerate', `${FILM_RATE}`, '-i', '-', '-c:v', 'libx264', '-crf', '24', '-pix_fmt', 'yuv420p', '-f', 'h264', picture], { stdio: ['pipe', 'inherit', 'inherit'] });
        await tab.exposeFunction('filmFrame', async () => { reel.stdin.write(await tab.screenshot({ type: 'jpeg', quality: 88 })); });
      }
      await tab.evaluate(`globalThis.words = ${words}`);
      const { pcm, asked, played, told } = await tab.evaluate(record, { ...show, seconds, gain: Number(opt.gain), mute: show.fresh ? null : MUTED[cut] && silenced(MUTED[cut]), // (a fresh page opens with its volume so: to set it wakes its music)
        film: opt.film && FILM_RATE });
      if (opt.balance) {
        cuts[cut] = pcm;
        if (cut === 'all') {
          cuts.spans = stages(played, told, seconds - (show.fade ?? 0));
          if (told) console.log(`  ${told.join(', ')}`);
        }
        for (const x of faults) console.log(`  page error: ${x}`), bad++;
        continue;
      }
      if (reel) {
        reel.stdin.end();
        await once(reel, 'close');
      }
      const made = spawnSync('ffmpeg', ['-y', '-v', 'error', '-f', 's16le', '-ar', `${RECORDED}`, '-ac', '2', '-i', '-', ...(reel ? ['-r', `${FILM_RATE}`, '-i', picture, '-c:v', 'copy', '-movflags', '+faststart'] : []), ...(show.fade ? ['-af', `afade=t=out:st=${seconds - show.fade}:d=${show.fade}`] : []), '-c:a', 'aac', '-b:a', '192k', to], { input: Buffer.from(pcm, 'base64') });
      if (made.status !== 0) throw new Error(`ffmpeg: ${made.stderr ?? made.error}`);
      if (reel) rmSync(picture);
      if (opt.samples) writeFileSync(`${to}.raw`, Buffer.from(pcm, 'base64'));
      const heard = spawnSync('ffmpeg', ['-i', to, '-af', 'silencedetect=n=-60dB:d=0.2,volumedetect,ebur128=framelog=quiet', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
      const peak = Number(heard.match(/max_volume: (\S+)/)[1]), loud = heard.match(/I:\s+(\S+) LUFS/)[1], gap = Math.max(0, ...[...heard.matchAll(/silence_start: (\S+)[^]*?silence_duration: (\S+)/g)].filter((m) => Number(m[1]) + Number(m[2]) > (show.waits ?? 0) && Number(m[1]) < (show.seconds ?? Infinity) - (show.rests ?? 0)).map((m) => Number(m[2])));
      const both = samples(pcm), ear = (n) => Float32Array.from({ length: both.length / 2 }, (_, i) => both[2 * i + n] / 32768), loudnesses = halves({ left: ear(0), right: ear(1), rate: RATE }, seconds - (show.fade ?? 0)), falls = [];
      for (const fall of loudnesses.map((v, i) => ({ at: i / 10, dB: (loudnesses[i - 5] ?? v) - v })).sort((a, b) => b.dB - a.dB)) if (falls.length < 3 && falls.every(({ at }) => Math.abs(at - fall.at) > 1)) falls.push(fall);
      const wrong = peak >= -0.1 || gap >= 1 || faults.size > 0;
      if (wrong) bad++;
      console.log(`${to}\n  peak ${peak} dBFS, ${loud} LUFS, longest silence ${gap.toFixed(2)} s, largest falls ${falls.map(({ at, dB }) => `${dB.toFixed(1)} dB at ${at.toFixed(1)} s`).join(', ')}${wrong ? '   WRONG' : ''}\n  ${Object.entries(asked).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([n, c]) => `${n} ${c}`).join(', ')}${told ? `\n  ${show.captions ? 'shown' : 'the music'}: ${told.join(', ')}` : ''}
    played, as the game has it: ${played.map(([t, phase, music]) => `${t.toFixed(1)} s ${music || 'nothing'} (${phase})`).join(', ')}${[...faults].map((x) => `\n  page error: ${x}`).join('')}`);
    } finally {
      await browser.close();
    }
  }
  if (opt.balance) { const { spans, ...pcms } = cuts; console.log(`${scene} ${name}${[opt.calm, opt.fight].filter(Boolean).map((x) => `, ${x}`).join('')}\n${table(balance(pcms, spans))}`); }
}
if (bad) process.exitCode = 1;
