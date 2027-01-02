// The Encounters tab's entries. Each encounter's name, what it is, how it fights and a tip are written here; its stats,
// weaknesses, places and parts are read from the game's own tables. Only the UI reads these (the dock, and the HUD for a
// role's name): the record of defeats (encounters.js) stays free of the sim, so the save layer never loads it.
import { FORT } from '../gen/fortplan.js';
import { AIRFIELDS_FROM, GUNS, RESERVE } from '../gen/airfieldplan.js';
import { createRng } from '../core/rng.js';
import { ENVIRONMENTS, ENVIRONMENT_NAMES, GAS_FROM } from '../gen/scene.js';
import { MIX_FROM } from './sectormix.js';
import { BLOOM_FROM, BORDER_FROM } from './territory.js';
import { BIOMES } from '../gen/terrain.js';
import { typeColor } from '../gen/palettes.js';
import { buildersOf, planRole } from '../gen/sidekits.js';
import { GROUND_CREATURES, GUARD_FROM, LAYOUTS, NEST, STAND_INS, STRUCTURES } from '../gen/sites.js';
import { CONVOY_FROM } from '../gen/convoys.js';
import { ESCORT_REACH, ROLE_STATS, SHOAL_SIZE, SIDE_FLARES, WARD_FACTOR } from './ai.js';
import { BOSS_PHASES } from './boss.js';
import { bossStats } from './stages.js';
import { bossParts, hostsParts } from './bossparts.js';
import { ENCOUNTER_SECTIONS, isEncounter } from './encounters.js';
import { layerHits } from './matchups.js';
import { AIRFIELD } from './airfield.js';
import { OPENS } from './bigmissile.js';
import { DRONES } from './deckdrones.js';
import { isDestroyer } from './destroyer.js';
import { DESTROYER_FROM } from './destroyerwaves.js';
import { SALVO, SNOW } from './destroyercompact.js';
import { RAILGUN } from './hegemonyattacks.js';
import { ACE_ROLES, BOSS_DRAW, CURVE_TOP, DART_PACK, ELITE_FROM, GRAZERS_FROM, WARDENS_FROM, PLANET_FROM, REAVER_FROM, REAVER_ODDS, REAVER_OPEN_ODDS, RIDER_FROM, SKIMMER_SHOAL, bloomMix, bossPool, roleMix, surfaceMix, SHEATH_FROM } from './run.js';
import { ITEMS } from './arsenal.js';
import { ACE_KIT, ACE_SHIELDS, KITS, KIT_GUN_FROM, KIT_MODULES, KIT_NEW_GUNS, aceSecondaries } from './kits.js';
import { ACE_DODGE } from './pilots.js';
import { POINTS, rockHp, targetKinds } from './world.js';
import { bossPay, capitalPay } from './bosspay.js';
import { SEAL_TIME } from './staying.js';
import { FADES, SIZES } from './parthold.js';
import { ENDS_FROM } from './storycard.js';
import { CAPITAL_PLANS } from '../gen/capitalplan.js';
import { CRESCENT_PLAN, PART_ROLES } from '../gen/crescentplan.js';
import { CRUISER_PLANS, PART_ROLES as NAVY_ROLES } from '../gen/cruiserplan.js';
import { RIVAL_SATS } from '../gen/rivalsatplan.js';
import { BELOW, BURNS, WRECK } from './satbelow.js';
import { BERTHS, CALL, SATS_FROM, SAT_PAY } from './rivalsat.js';
import { AT_ONCE, CRESCENT_FROM, IN_ALL } from './crescent.js';
import { PACK } from './crescentbrood.js';
import { HULL, NAVY_FROM, PAYS } from './cruiserwave.js';
import { GREAT_GUN, LAMP } from './cruiser.js';
import { BATTLE_FROM } from './battleroute.js';
import { THORNS } from '../gen/warships/crescent.js';
import { ROOT_TIME } from './hiveark.js';
import { RAIDED, CAPITAL_RAID_FROM, REPAIR_TIME } from './capitalraid.js';
import { DOOR_HOLD } from './capitaldoors.js';
import { SIDES, ownSide } from './sides.js';
import { SATELLITE_COUNTS, SATELLITE_MIDDLE } from '../gen/satellites.js';
import { HOSTILE_RANGE, RELAY_FROM, TENDER_FIELDS, TENDER_FROM } from './hostiles.js';
import { OBJECTIVE_FROM } from './objectives.js';
import { INTERCEPT_TIME } from './intercept.js';
import { KNEES_TO_OPEN } from '../gen/walkerplan.js';
import { WALKER_FROM } from '../gen/walkerpath.js';
import { FRONT_FROM } from './fronts.js';
import { ROGUE_BOSS, ROGUE_FROM } from './roguecard.js';
import { ENGINES, HULL as HULL_OF_SHEATH, LEAVES, PART_ROLES as SHEATH_ROLES, SHEATH } from './roguecruiser.js';
import { STAGES } from './roguecruiserguns.js';
import { PARTS } from '../gen/roguecruiserplan.js';
import { thirdsAt } from './vehicles.js';
import { CRAWLER } from './warcrawler.js';
import { BASE_NAME } from './base.js';
import { WAR_UNITS, unitHull, unitPoints } from './warunits.js';
import { walkerPay } from './walkerfight.js';

const SHEATH_PARTS = PARTS.filter((p) => p.off);
/** The engines it takes off it to keep it from leaving (it leaves on ENGINES of them). */
const PINNED = SHEATH_PARTS.filter((p) => p.kind === 'engine').length - ENGINES + 1;
const share = (x) => `${Math.round(x * 100)}%`;

/** A count as the prose writes it. */
export function countWords(n) {
  const words = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
  if (!Number.isInteger(n) || !words[n]) throw new Error(`no words for ${n}`);
  return words[n];
}

/** A share as the prose writes it ("a quarter of the damage"). */
export function shareWords(x) {
  const words = { 0.1: 'a tenth', 0.25: 'a quarter', 0.5: 'half', 0.75: 'three quarters' };
  if (!Object.hasOwn(words, x)) throw new Error(`no words for ${x}`);
  return words[x];
}


/** The creatures that come with the Bloom's raider groups (see run.js planWaves), each from its first sector. */
const WITH_RAIDERS = Object.freeze({ skimmer: BORDER_FROM, rider: RIDER_FROM });

/** A navy's satellite by the name the encounters have for it, its three sizes; none for anything else. */
const satelliteOf = (id) => Object.values(RIVAL_SATS).find((set) => set[0].known === id) ?? null;
const SAT_DOES = `It is there before the first wave. Its dish turns on you and calls ${CALL.at} seconds after you arrive, and the first wave waits for that. While the dish stands the next wave comes sooner, and a badly hurt raider flies to one of its berths and is whole ${BERTHS.takes} seconds later. The way down to the planet opens when the waves are over, whether it stands or not. Left whole, it fires down once you are on the ground: a marker comes over you or a squadmate, and ${BELOW.marks} seconds later the shot lands under it, ${countWords(BELOW.shots[0])} to ${countWords(BELOW.shots[2])} of them in all. Broken, its wreck comes down by their guns and takes up to ${countWords(WRECK.guns[2])}.`;
const SAT_TIP = 'Break its dish before it calls and the first wave comes later and a third smaller. Shoot at anything else of it and it calls at once. Leave it alone and you have only its waves to fight: its guns do not reach far. Until it has called your squadron leaves it to you, unless you target it or it shoots at them; only your own fire makes it call. On the ground, shoot its marker down and that shot is lost, or fly out from under it.';
/** Each encounter's (and each boss part's) name, what it is and how it fights, and a tip for beating it. */
const ENTRIES = {
  dart: {
    name: 'Dart', description: `Raider fighters that come in packs of ${countWords(DART_PACK)}. They dive in, fire a burst, then break away and swing round for another pass.`,
    tip: 'Light ships take extra from energy weapons. Catch them as they swing back round.',
  },
  strafer: {
    name: 'Strafer', description: 'A shielded fighter that circles you and fires in bursts.',
    tip: 'Energy strips its shield fast; kinetic rounds glance off it.',
  },
  grazer: {
    name: 'Grazer', description: 'Met only over a planet, and always in a pair. They skim the ground, pop up one at a time with their lamps lit, fire one burst, hang there a moment and drop again. Chased, they turn hard round the nearest rise.',
    tip: 'Look for the dust they raise and hit them from above. When the lamps light you have half a second to turn.',
  },
  rammer: {
    name: 'Rammer', description: 'Unarmed, and built to crash into you: it charges at full boost.',
    tip: 'Keep moving across its line. A charge that misses has to come all the way round again.',
  },
  sniper: {
    name: 'Sniper', description: 'Hangs far ahead and off to one side, then aims a long beam at you. A cue shows before it fires.',
    tip: 'Turn off its line when the cue shows. A stunned sniper loses its charge.',
  },
  minelayer: {
    name: 'Minelayer', description: 'Runs up beside your path and crosses it, sowing mines across the way ahead. A mine lies asleep until you come near, then wakes with a flash and flies after you for a few seconds.',
    tip: 'Bring it down before it crosses. MINE with its time to impact means one is after you: boost away from it, or shoot it.',
  },
  dropship: {
    name: 'Dropship', description: "A lander of the navy that attacks a Bloom pilot's home ground: a freighter's hull under armour, a gun on its back and one under its chin. It glides down, sets a flak gun and a burner on the ground, then climbs away to circle and fire. Those that attack Cairn are twice the size, carry tanks, and come down in a shield that never recharges and fails as they open. In a siege some bring a shield vehicle, whose wall of light stops all that is fired at its front.",
    tip: 'Kill it on its way down and what it carries goes with it. Explosives crack its armour. At Cairn, what strips shields opens it early, and once it stands open it has none. A wall of light you pass over or round, or shoot until it bursts.',
  },
  courier: {
    name: 'Courier', description: `Built to run, not to fight: a long sealed hull with no guns, its cargo racked down its flanks and its jump ring astern. In an intercept it warps in with an escort, crosses the sector to a warp point and charges its jump there; ${INTERCEPT_TIME} seconds into the sector it is gone. While you are within ${ROLE_STATS.courier.mines.reach} of it, it drops a mine astern every ${ROLE_STATS.courier.mines.gap} seconds, each of which goes after you once you are near it.`,
    tip: 'Meet it head-on as it comes, before its escort closes round it: a chase from astern flies into its mines.',
  },
  frigate: {
    name: 'Missile frigate', description: 'Keeps its distance, circling, and launches homing missiles.',
    tip: 'Close in on it. Flares fly out and meet its missiles. Its two racks can be shot off from the side, and a rack gone launches nothing.',
  },
  shielder: {
    name: 'Shield drone', description: `Shelters the ships around it: while it lives they take ${shareWords(WARD_FACTOR)} of the damage.`,
    tip: 'Kill the drone first, then its friends.',
  },
  aegis: {
    name: 'Aegis', description: `A Compact frigate: a long spine with a shield ring round it. While its ring stands, the Compact ships within its reach take ${shareWords(ROLE_STATS.aegis.ward.takes)} of the damage. It keeps among them and charges a lance along its spine; a cue shows before the beam fires, and the beam hurts whatever it crosses.`,
    tip: 'Shoot the ring off its spine, or kill the Aegis, and its shelter falls. Turn off its line when the cue shows: a stunned Aegis loses its charge.',
  },
  tether: {
    name: 'Tether', description: `A Hegemony frigate: an armoured spine with two long clamp arms reaching forward. It closes on you, guns firing, and a faint amber line shows as it aims its tractor; then the beam takes hold and reels you in before its guns for up to ${ROLE_STATS.tether.tractor.hold} seconds. It reels in your wingmen too.`,
    tip: `Boost hard against the pull: ${ROLE_STATS.tether.tractor.strain} second of boost breaks you free. Or shoot an arm off: it lets go at once and never takes hold again. A stun breaks its hold, and loses an aim it is charging.`,
  },
  destroyerhegemony: {
    name: 'Destroyer', description: `A Hegemony warship between a cruiser and a frigate, three armour plates down either flank. It holds its distance, nose on you, four small guns firing. Railgun: its tip slides apart and an orange lane follows its nose, then lies still for ${RAILGUN.hold} seconds; only planets, moons and great hulls stop its slug, and its line burns for ${RAILGUN.burn} seconds. Seismic charge: with you close astern it drops a charge, then a flat ring spreads out that cuts whatever it crosses. Big missile: its belly cradle lights, and one great missile comes at you and opens into ${countWords(OPENS.count)}. The slug and the ring hurt its own friends too.`,
    tip: `Step out of the lane once it stops, and climb or dive out of the ring's plane. Shoot the big missile before it opens. The gun shot off its nose ends the railgun. A strong blow throws a plate off and the bare place takes more. One engine gone halves its turn; both, and it cannot turn and barely moves.`,
  },
  destroyercompact: {
    name: 'Destroyer', description: `A Compact warship between a cruiser and a frigate, a fan dish folded on its back. It holds far off with its nose on you, four small guns firing. Eight missiles: hatches lift in pairs, the missile warning sounds, and each jumps ahead once. Penetrating missile: the great hatch opens with a blue rim; it goes past your shield. Turned back: its dish lights and a missile of yours comes round at you. Jamming: within ${SNOW.range} your radar is snow. Drones: lamps light on its racks, and ${countWords(DRONES.cells.length)} from each hang round it firing at whoever is near.`,
    tip: `Shoot its missiles down, use flares, or turn hard late: the eight follow for ${countWords(SALVO.steers)} seconds only. With the dish shot off they and the penetrating one follow for ${countWords(SALVO.blind)}, and it turns nothing back and jams nothing, but comes closer and lets its drones out sooner. Shoot a rack off and no more drones come from it. One engine gone halves its turn; both, and it cannot turn and barely moves.`,
  },
  gunboat: {
    name: 'Gunboat', description: 'A heavy raider that holds station off your side, its turrets firing at you whichever way it faces.',
    tip: 'Strip the shield with energy, then use explosives on the armour. Its engines and turrets can be shot off: with an engine gone it turns at half its rate, and a turret gone is silent.',
  },
  warden: {
    name: 'Warden', description: 'A heavy raider met only over planets. It keeps one site: it waits low beside it, comes up when you are within 500 or shoot it, and never goes more than 260 from it. The plough on its bow stops every shot from ahead.',
    tip: 'Come at it from the side, from above or from behind, or let a wingman draw its plough away from you. It turns slowly, and half as fast with a lift engine shot off. Its lamps light half a second before each burst.',
  },
  buzzsaw: {
    name: 'Buzzsaw', description: 'A small machine with a spinning saw on its nose. It circles in on you, then dashes: touch the saw and it grinds you for as long as you stay on it.',
    tip: 'Kill it as it circles: kinetic and explosive tear its armour. Its saw blazes as it turns its nose onto you: boost away then, before it dashes. An EMP stops its saw.',
  },
  pulsedrone: {
    name: 'Pulse drone', description: 'A small machine that escorts the ships around it, keeping between them and you. Its emitter glows before each pulse: a shockwave that hurts and shoves you, and sets off every missile it passes, yours and theirs. It pulses when you come close, or when a missile does.',
    tip: 'Kill it first, with guns: while it flies, missiles at the ships it guards are wasted. It needs a few seconds after each pulse, so fire just after one. An EMP stuns it, and boosting away through the glow outruns the wave.',
  },
  scavenger: {
    name: 'Scavenger', description: 'A small machine that sucks up drops and wreckage before you reach them, and spits what it has chewed back at you as shrapnel. Destroy it and everything it took spills out again.',
    tip: 'Get to the drops first, or kill it near them: it gives back all it took. Keep out of its nose when its maw flares: its pull is weak and its spit is short. Explosives and kinetic shots tear its armour.',
  },
  skimmer: {
    name: 'Skimmer', description: `The Bloom's own fighter: a manta of soft flesh veined with glowing aqua, in shoals of ${countWords(SKIMMER_SHOAL[0])} to ${countWords(SKIMMER_SHOAL[1])}. Fast and frail, it dives in spitting acid, then wheels away for another pass. It hunts anything that is not the Bloom's, not only you.`,
    tip: 'Kinetic weapons tear creatures, and acid eats shields: get your shots in as a shoal wheels round, and let a rival soak its spit.',
  },
  rider: {
    name: 'Rider', description: "A clawed creature of the Bloom that flies at a ship and rides it. A ship it holds goes limp, then turns and fights for the Bloom with its own guns; held long enough, it is the Bloom's for good, its own shape still showing under what the Bloom grows on it. It takes rival ships and your wingmen alike. It never takes yours: riding you, it pulls your aim off and jams your guns.",
    tip: 'Shoot it off a ship it holds and that ship is itself again at once. On you, boost hard to throw it, or throw flares. A wingman it has turned is fair game for your guns, but it is your wingman under it.',
  },
  leech: {
    name: 'Leech', description: 'Flies straight at you and latches on, draining your shield, then your hull.',
    tip: 'Boost to shake it off: it is flung away, stunned. Or throw flares: they fly to it, shake it off and burn it.',
  },
  jelly: {
    name: 'Spore jelly', description: 'Drifts near you and pulses a shock ring that hurts and shoves. It bursts into spores when it dies.',
    tip: 'Kinetic weapons tear creatures. Keep clear of the spores it leaves.',
  },
  spore: {
    name: 'Spore', description: 'A small creature that homes in and pops against your hull. It soon withers.',
    tip: 'Shoot them as they come, outfly them until they wither, or throw flares: each flies out and burns a spore.',
  },
  mimic: {
    name: 'Mimic', description: 'Looks like a rock and lies still until you come close, then circles you and lunges.',
    tip: 'Before it lunges it slows and turns to face you: that is the moment to move.',
  },
  veilwing: {
    name: 'Veilwing', description: 'A broad glider whose skin bends the light: veiled, it is only a shimmer, and nothing can target it. It glides round behind you, shows itself, rakes across you and veils again.',
    tip: 'Its markings flare just before it rakes. The EMP unveils and stuns it, and coming close or any hit or blast shows it for a while.',
  },
  barbshell: {
    name: 'Barbshell', description: 'A shell creature clamped to a hulk or a big rock. Shut, its shell turns most of every hit. Come before it and it opens, glowing within, looses a fan of slow barbs and stays open a moment. If its rock breaks it drifts loose, still fighting.',
    tip: 'Hit it while it is open, kinetic best. A penetration missile\'s breach lets your fire through the closed shell, and flares set its barbs off.',
  },
  striker: {
    name: 'Striker', description: 'A Bloom flyer grown round one long gun. It stops well off, and a line of light runs from it to where you will be, with a ring where its shot will reach you. A second and a half later it fires, and the shot bursts as it passes you.',
    tip: 'Get outside the ring: the line holds still just before it fires. Then it has some five seconds to wait, and it turns slowly. One shot in four is for your wing.',
  },
  gunner: {
    name: 'Gunner', description: 'A Bloom flyer with three twin guns that fire in turn, so there is hardly a gap in it. Its lamps come up before it opens fire.',
    tip: 'Its belly and its left side are bare: no gun of its reaches there. It cannot follow a fast turn. When it breaks off to fire into a shutter, that is your moment.',
  },
  shutter: {
    name: 'Shutter', description: 'A Bloom flyer shut in three great plates that puts itself between you and its friends. What hits the plates charges it, and its eye glows brighter. Full, it comes at you, then opens and throws it all back. Leave it alone and its friends charge it: a gunner breaks off to fire into it.',
    tip: 'Outfly it as it comes, or turn as it opens, and most of the throw misses. Shoot its eye while it is open, for double damage, or come round behind it, where it is always bare. Guns do little to its plates; missiles and other heavy weapons get through, but charge it faster. Kill whoever is charging it.',
  },
  needlefin: {
    name: 'Needlefin', description: `Small, quick, silver-finned creatures that fly as one shoal of ${countWords(SHOAL_SIZE)}. The shoal circles you, bunches into a ball, then streams through you in a line: each fin that touches you nips and flies on.`,
    tip: 'The ball tightens and its fins glint together just before the run. Scatter or flak into the ball, or throw flares as they run: each flare meets and burns a fin.',
  },
  derelict: {
    name: 'Derelict satellite', description: 'A dead satellite tumbling through the sector, one white light still blinking. Shoot it open and it leaves a hull patch one time in three, else a credit chip. Its hull grows with its size.',
    tip: 'A short burst opens one. Fly through what it leaves, but the fight comes first: it pays no score.',
  },
  relay: {
    name: 'Relay', description: 'A signal mast on a power pack, standing outside the waves: one great dish on the Compact\'s, a tower of sending lamps on the Hegemony\'s and the rogues\'. While it stands the sector\'s reinforcements come faster: shorter breaks between waves, groups closer together, one more group a wave, and dart packs while the boss fights.',
    tip: 'RELAY ACTIVE shows while one stands. Find it and kill it first: a seeker or the rail from range, flak up close.',
  },
  tender: {
    name: 'Mine tender', description: 'A squat drum with mine racks. It never fires, but keeps a loose shell of mines round itself, up to eight, sending one out every few seconds. Come near one and it wakes and flies after you.',
    tip: 'Its rack light flashes before each mine leaves. Flak through the shell, or the lance or rail from outside it. Boost away from a mine that wakes.',
  },
  generator: {
    name: 'Shield generator', description: 'One of the targets you are sent down to a planet for. It does not fight, and a thin shield is all it has: once that is down it stays down. In a city each one powers a shield dome nearby, which your fire cannot pass while it stands; out on the ground two or three stand round a shield network\'s dome as its relays, not required but marked while they power it, and a city may have relays on its roofs too.',
    tip: 'Energy for the shield, then explosives for the structure. A dome falls with the last of what powers it, or breaks for a while under heavy fire.',
  },
  reactor: {
    name: 'Yard reactor', description: 'The heart of a yard on the Breaking Shore: the reactor of the great ship behind it, dragged out over the sand before her bow and set running again. It feeds the guns the rogues have bolted along her back, stolen from either navy. It does not fight.',
    tip: 'Shoot the drum with the light in it. Once it bursts, every gun on that hull goes dead. Come in from inland, along the sand or over her back from the sea; what a hull hides from a gun, the gun cannot shoot.',
  },
  airfield: {
    name: 'Airfield', description: `A raised strip with three sheds and a control tower, one of the targets on some planets. Every dart, strafer and grazer you meet there comes off its strip, one after another, from a reserve of ${RESERVE.least} in sector ${AIRFIELDS_FROM} and one more each sector after, up to ${RESERVE.most}. The lamps over its sheds are the ships it has left. Hit it, or come within ${AIRFIELD.near}, and it sends up two groups at once. Its own guns stand along the strip, two at first and up to four later: flak batteries and pop-up guns, on you or one of your wing.`,
    tip: 'Hit it early and the ships still in its sheds go with it. Leave it and it runs dry, and then nothing else comes up but it is still a target. Those rolling down the strip are easy shots. Its guns cannot fire through its own sheds: come in low behind them, or shoot the guns off first.',
  },
  flak: {
    name: 'Flak gun', description: 'A ground gun that fires bursting shells up at you.',
    tip: 'Explosives level structures. Do not linger above it.',
  },
  battery: {
    name: 'Missile battery', description: 'A ground launcher that fires a salvo of three homing missiles at you while you are within reach.',
    tip: 'Its rails glow before a salvo. Throw flares, turn hard, or shoot the missiles down.',
  },
  beamtower: {
    name: 'Beam tower', description: 'A tall tower that tracks you with a thin aiming line, then fires a heavy beam along it.',
    tip: 'Put the ground, a rock or a building between you, or cross its line as the beam fires.',
  },
  popup: {
    name: 'Pop-up gun', description: 'Sunk under armoured lids that turn most of your fire. It rises to shoot one heavy shell, stands a moment, then sinks.',
    tip: 'Hit it while it is up. Turn when its barrel stops following you.',
  },
  flakbattery: {
    name: 'Flak battery', description: 'Ten barrels that throw a wall of bursts across your path. Rings show where, with a gap to one side of dead ahead.',
    tip: 'Turn a little into the gap, or go over or under the rings. They do not move once they show.',
  },
  rocketcarrier: {
    name: 'Rocket carrier', description: 'Drives to a new spot, stops, fans out three launchers and fires twelve rockets. They fly straight, in three lanes.',
    tip: 'It follows you till its last rocket is gone, so turn as it fires, not before. You can shoot its rockets down.',
  },
  repairrig: {
    name: 'Repair rig', description: 'Drives to what you have hurt and left, and mends it. It has five repairs, one for each lit cell on its back, and no gun.',
    tip: 'Finish what you start: one hit on what it mends stops it. Its repairs run out, so it can be left alone.',
  },
  smokegun: {
    name: 'Smoke gun', description: 'Lobs a slow, blinking smoke bomb ahead of you and to one side. It bursts into a dark cloud that hides what is far off. Wind tears it apart.',
    tip: 'Shoot the bomb: one hit breaks it. Or turn, or fly straight on out of the cloud. In it, guns and missiles lose you.',
  },
  mortar: {
    name: 'Mine mortar', description: 'Lobs floating mines that hang in the air over its site, and fly after you once you come near.',
    tip: 'Its mouth flashes as each mine leaves it. Climb over the mines, shoot them before you pass, or boost away from one that wakes.',
  },
  pointdef: {
    name: 'Point defense', description: 'A small turret that turns to your missiles and mines, then shoots them down. It never fires at you.',
    tip: 'Kill it with guns, the lance or the flak cannon before you send missiles in.',
  },
  radar: {
    name: 'Radar dish', description: 'A turning dish with no weapon. While one stands, enemy groups arrive sooner and ground guns aim better.',
    tip: 'RADAR ACTIVE shows while one stands. Find it and kill it first.',
  },
  hive: {
    name: 'Hive', description: 'A creature nest on the ground that sends spores at you while you are within reach.',
    tip: 'Kinetic weapons tear it. Thin out its spores or keep moving.',
  },
  burner: {
    name: 'Burner', description: "The rig a dropship leaves beside a flak gun on a Bloom pilot's home ground. Its fire spreads over the living ground and burns every nest it reaches, for as long as it stands. It never fires at you.",
    tip: 'It carries no shield. Go for the one nearest your nests first: its fire stops the moment it goes down.',
  },
  spitter: {
    name: 'Rooted spitter', description: 'A creature rooted in the ground of an alien world where a flak gun would stand. Its head turns to follow you and spits up at you as a flak gun fires.',
    tip: 'Kinetic weapons tear it. Do not linger above it.',
  },
  eggsac: {
    name: 'Hatching sac', description: 'A clutch of swollen egg sacs on an alien world, standing where a hive would. It sends spores at you while you are within reach.',
    tip: 'Kinetic weapons tear it. Its crown swells before each spore: thin them out or keep moving.',
  },
  truck: {
    name: 'Armoured truck', description: 'One of a convoy on a planet surface: a short column of trucks driving a road from one site to shelter by another, slowing on its slopes and bends. Each truck is one of the targets you are sent down for, and the last carries a flak gun on its back. A truck that reaches the shelter has escaped: it is off your targets, and pays nothing.',
    tip: 'Its road is drawn on the ground: follow it to cut the column off before the shelter. Explosives crack armour.',
  },
  railcar: {
    name: 'Armoured rail car', description: "A train's car, on a rail laid along a city's avenues or across a desert, driving to shelter at the line's end. Each car is one of the targets you are sent down for, and the last carries a flak gun on its roof. A car that reaches the shelter has escaped: it is off your targets, and pays nothing.",
    tip: 'Follow the rail to catch the train before its shelter. Explosives crack armour.',
  },
  crawler: {
    name: 'Crawling sac', description: 'One of a migrating brood on an alien world: a slow line of crawling sacs following a root-vein trail to a burrow by a new nest. Each sac is one of the targets you are sent down for, and a spitter rides the last. A sac that reaches the burrow has escaped: it is off your targets, and pays nothing.',
    tip: 'The trail glows on the ground: follow it to the line before the burrow. Kinetic weapons tear it.',
  },
  frontline: {
    name: 'Front line', description: 'Two armies fight for five places. Break what holds a place and your side takes it. Your guns fire at what you hit. Left alone, you lose.',
    tip: 'Dive on the gun and the bunker of the next post. The five marks at the top say who holds what.',
  },
  postbunker: {
    name: 'Bunker', description: 'It holds a post beside a flak gun: a low block with two quick guns that turn on whoever is near, tanks or you. It fires only the way it faces, along the strip.',
    tip: 'Come at it from the side or from behind. Explosives crack it. With it and its flak gun gone your tanks take the post.',
  },
  shieldvehicle: {
    name: 'Shield vehicle', description: 'It holds up a wall of light before the vehicles round it, which stops every shot from ahead. Shoot the wall long enough and it bursts, and comes back after a while.',
    tip: 'The wall stands on one side alone: fly over it or round it and hit the vehicle itself.',
  },
  greatrockets: {
    name: 'Great rockets', description: 'It sends up two great rockets: one for whatever stands closest together, the second for whoever has hurt it. Either can be shot down in the air.',
    tip: 'Shoot them on their rails: the pair goes up and takes what is beside it along. After a salvo it has none for 40 seconds.',
  },
  arcgun: {
    name: 'Arc gun', description: 'It fills for a moment, then strikes whoever is near, one who flies before one who drives, and the stroke jumps on to two more.',
    tip: 'Hit it from behind, where its coils take twice the harm. It reaches no further than 160.',
  },
  commandcrawler: {
    name: 'Command crawler', description: "An army's headquarters on tracks, behind its line with a guard of four. Its racks throw flares at your missiles and its guns shoot at whoever is near. With it gone two squads never come and the rest drive slower.",
    tip: 'Shoot off its two flare racks first, then use missiles. It need not fall for you to win.',
  },
  tank: {
    name: 'Fuel tank', description: 'Stands in a row with others. It goes up when shot, and its blast sets off the next.',
    tip: 'Hit one end of a row and let the chain do the rest, from a distance: the blast hurts you too.',
  },
  pod: {
    name: 'Spore pod', description: 'Grows in clusters round a hive. It bursts when shot, hurting everything near it.',
    tip: 'One pod sets off the next, as fuel tanks do.',
  },
  mast: {
    name: 'Mast', description: 'A tall, thin antenna mast at outposts and mining camps.',
    tip: 'Thin from every side: line up before you fire.',
  },
  silo: {
    name: 'Silo', description: 'A big storage silo: slow to bring down, and the structure worth the most.',
    tip: 'Explosives make short work of it.',
  },
  waybuoy: {
    name: 'Way buoy', description: "Marks the way between a gas giant's works: a weather mast on a small lift cell, tied down into the cloud.",
    tip: 'A burst holes its cell, and it goes down into the cloud.',
  },
  balloon: {
    name: 'Sounding balloon', description: 'Hangs high over a gas giant and listens to the weather, its instruments strung down its cable.',
    tip: 'Hardly anything holds it up: any hit will do.',
  },
  gasbarge: {
    name: 'Gas barge', description: "One of a line that carries gas round a gas giant's works by way of the loading station. It goes up when shot.",
    tip: 'Its blast hurts whatever is near, you too. Let a guard come close to the line first.',
  },
  walkercore: { // a great walker, by the part whose end is its own (see walkerfight.js)
    name: 'Great walker',
    description: "A machine of war that walks its own beat, never your target: it leaves you alone until you hit it or fly too close. The siege gun, on six legs, kills from far off, with a great shell down a red line and a cone of shot nearer in. The Keep, on five, has no front: two of its five guns are on you wherever you go, and they find you for its flak, which bursts where you are heading, and for the missiles from its crown; and once a knee is gone all its guns swing round together. The gantry, a bridge on four legs, sweeps a beam across your path at your own height, and back again for each knee gone; it has ten rockets for whoever is before it and a curtain of fire under its belly. All of them stamp when you fly low and have missiles for whoever is over them.",
    tip: "Any three knees bring it down and open its core: strike there, and pull off when it glows white. Turn off the siege gun's red line once it stops moving. Never settle into one turn round the Keep. Shoot out two of its guns side by side and the leg between them goes too, and that side stays quiet until it has slowly turned: come back in there. Climb or dive when the gantry's red line stops: the dashes run the way the beam will go, level with you. Its beam gun can be shot out, low, from before or behind. Fly far off and any of them goes back to its work.",
  },
  divercore: { // a diving warship, by its core likewise (see diverfight.js)
    name: 'Diving warship',
    description: "A warship that dives, never your target: it leaves you alone until you hit it or fly too close while it is up. It fights in rounds of 22 seconds. Under the water nothing you fire reaches it, and it sends missiles up at you and throws columns of water where you are heading. Then the sea boils, it comes up, and its two gun houses and its small guns all fire. It cannot go on for long without cooling: two long lids lift off its glowing vents, and that is when to hit it. They shut with a blast of steam, and down it goes.",
    tip: "Shoot the vents while the lids are up, and be clear of them when they shake and whistle. Hurt them badly in one go and it shuts them early and dives, a great salvo of missiles behind it. While it is under, turn off wherever the sea boils white ahead of you, or fly over 150, where only its missiles reach. A gun house shot out stops half its shells, but what is left comes quicker, with one missile more. Fly far off and it goes back to its work.",
  },
  fortcore: { // a sky fortress, by its core likewise (see fortfight.js)
    name: 'Sky fortress',
    description: "A fortress on four great fans, drifting high over cities, lava and the gas giant. It is never your target: it leaves you alone until you hit it or fly too close. Then its bow opens, again and again, and two to six ships of mixed kinds come out each time, fewer after the eighth. Three of its six guns are on whoever is near, and its flak bursts where you are heading. Rockets go up at whoever is above it, missiles at whoever is over its back or far off, and a beam burns straight down at whoever is under it. Two fans gone, it lists and sinks, its bow goes dark, and its core hangs bare under its keel.",
    tip: "Shoot out any two fans, then come at the core from below, between beams. A violet line follows you first: once it stands still, fly straight on out of it, never back. Turn out of the ring where the flak will burst, and go across the rockets' path. Each fan gone, its attacks come closer together. Its guns and its flak can be shot out too, but without its flak its missiles come at you anywhere. Fly far off and it goes back to its drifting.",
  },
  carrier: {
    name: 'Carrier', description: 'A command ship with a flight deck, an island aft and a hangar bay in each quarter, that runs past you on long straight legs and comes about level for the next. Deck guns guard it first, and the fighters standing on its deck roll to the catapults and take off two at a time. Hurt, its fore deck is torn off: it lies side-on to you and its bays open. Nearly broken, the shutters drop from its bridge, and it opens the range and scrambles its reserve from hatches in its belly, an elite among them. Flak guns on its hull burst shells where you are heading. Deeper in, mines drop from its keel and escorts guard its bays.',
    tip: `Its hull is armoured while a deck gun stands, then while a bay does. Fly low along the deck, where its guns cannot reach, and shoot the fighters where they stand: each is one fewer to take off. Come at its sides for the bays. Then go for the bridge: what lands on it does half as much again. When a red ring appears ahead, turn off it at once. Its flares come only off a side with a bay standing, never over the deck, burn ${SIDE_FLARES.life} seconds and chase you within ${SIDE_FLARES.leash} of its hull.`,
  },
  dreadnought: {
    name: 'Dreadnought', description: 'A command ship built round one great beam, over four hundred units long, that keeps its side to you. A row of great guns on each side fires together, rolling from bow to stern, its last shell flak. Armour slabs guard it first. Hurt, it drops them, and three missile racks on its spine open. Nearly broken, its bow falls away and bares a beam: it turns on you, charges, and sweeps it across and back, following you as it goes.',
    tip: 'BROADSIDE shows as its guns swing after you: turn hard the moment they stop, and every shell misses; a slight turn is caught by the last, a flak shell, which bursts beside you. Above and below it the great guns cannot reach. Come in close and break its slabs, then the racks along its top: its hull is armoured while any of them stands. Flare its missiles. When the beam charges, turn square across its line and boost; the open core in its bow takes half as much again.',
  },
  arsenal: {
    name: 'Arsenal', description: 'A stolen missile ship, with three frames of launch doors down each side, that passes you side-on like a warship. Five twin turrets fire at you as it goes, hardest between its waves of missiles. Off its bow, it fires rockets down a red lane. It steams past and comes about to show its other side, and its missiles hunt you from either. Hurt, it sends slow torpedoes. Nearly broken, what doors it has left jam open.',
    tip: 'Its hull is armoured while a frame of launch doors stands, and a frame can be hurt only while it is open. Its turrets can be broken at any time. A frame blown with missiles still in it tears far more off than an empty one. Boost across a wave, or shoot or flare it. Shoot a torpedo while it is still by the ship: it goes off in its own hull. Leave the red lane before the rockets come.',
  },
  devilfish: {
    name: 'Devilfish', description: "A great horned ray of the Bloom's that wheels round you and never stops: over your back, down and about, back beneath you and out again. Guns line the front of its wings, its horns shut on what it passes with a web of light between them, missiles leave its wings now and then, and the eye at the end of its tail burns whoever sits behind it. Hurt, it comes up from under you and draws fire round you, and it rolls on its side to shut the whole of itself on you. Whatever of it burns you leaves its glow on you, and your shield does not begin to come back till that fades.",
    tip: 'Its hull can be hurt from first to last, and nothing of it has to go first. Every attack shows on its body before it comes, and none needs your boost to get out of. Its two horns, its outer wings and its tail can each be shot off, and take their attacks with them. With a horn gone there is no web between them. Get out of its ring of fire and it gives it up at once. After its great move its joints stand open: hit it then.',
  },
  rayhorn: { name: 'Horn', description: "One of a Devilfish's two." },
  raywing: { name: 'Outer wing', description: "One of a Devilfish's two, four guns along the front of it. Without it, it turns wide that way." },
  raytail: { name: 'Tail', description: "A Devilfish's, with an eye at the end of it." },
  stormfort: {
    name: 'Storm Fort', description: "A station that holds its ground: a ring that is a dynamo, three bridges, and a keep in its middle. Its spear guns fire darts on wires that shock you while one is in you. Its coils lay gas after you and send lightning down it, and let go slow balls of lightning. It sends out rods that stand a live wall across your way, and spins its ring up to fling a surge out level with it. Hurt, its gas feels on from ship to ship and lightning runs the whole chain. Badly hurt, it lets go all its gas as its Thunderhead: a storm cloud that hangs there till it falls, with lightning running down glowing paths between its other attacks, and every sixteen seconds or so a great strike out of the fort. A bubble round it weakens what is fired from outside.",
    tip: "Its hull can be hurt from anywhere, through the bubble too, and each great coil lost weakens the bubble; the sixth bursts it. Move off the gas once it holds still. When it feels for ships, get off its end, spread out, or put a rock in its way: a big one takes it into the ground. Pull a wire till it snaps, or shoot its gun. Go round a wall, or shoot a rod: all beyond it goes dead. Go over or under the surge. In the Thunderhead, fly between the glowing paths, get in close where it is calm, or get out past its edge; every coil you have broken is one it cannot strike through. After each great strike it goes cold for a moment, its bubble down: rush in and hit it, and be off as its coils light again. Your fire does the most from under the bubble. The lane between ring and keep can be flown too, but arcs cross it, and if you stay under the bubble long a pulse throws you out: boost clear as the keep's coils light up, or let it.",
  },
  organ: {
    name: 'Organ', description: "A Hegemony fort that fights with sound. It stands off from you with a bank of great horns to you, and the sound they throw goes past shields and bites the hull; the satellites in its berths sound with them. Its turrets fire one after another. Hurt, it lets its satellites go, and they sound at you from the sides. At half its hull, its keel opens and sends out guards five at a time, and a sound that passes over a guard sets it firing twice as fast.",
    tip: 'Its horns shake for a second before each sound: climb, dive or turn away, out of the line they point down. Sound comes at whoever they face, your squadron too. Shoot the satellites, in their berths or loose: each one gone leaves fewer sounds. Once its keel is open, fire in there does more. Shoot its guards down as they come: no more come while two of them fly.',
  },
  barge: {
    name: 'Prison barge', description: "A prison ship the rogues took over: two cell blocks with a yard between, three drums of rockets on its decks, a beam on a tower that holds a ship where it is, and at its bow a heap of scrap to fire. It runs past you on long slow legs and turns its bow in for its scrap guns. The beam comes only from its own mouth: with its hull in the way it holds its fire and rolls to see you.",
    tip: 'A thin cold line finds you before the beam. It stops moving for half a second, then fires: be off it by then, or have a rock or the ship itself between. Held, you can still turn and shoot. Boost to strain loose, or hit the emitter on its tower; it lets go by itself soon after. It takes your squadron too. Stay off its bow when that glows. Each bank of its scrap guns, and the emitter, can be shot off for good.',
  },
  rocketdrum: { name: 'Rocket drum', description: "One of a prison barge's three, a ring of rockets in a cradle that turns after whoever it can see past its own hull." },
  catchbeam: { name: 'Holding beam', description: "A prison barge's, on a tower at its stern. It holds whoever its beam meets where they are. Hit hard, it lets go; destroyed, there are no more beams." },
  scrapbank: { name: 'Scrap guns', description: "One of a prison barge's three banks of three barrels at its bow. Each bank destroyed takes a third out of every blast." },
  greatgate: {
    name: 'The Gate', description: 'A ring of the Bloom\'s that has swallowed three warships and fires their guns as its own. It turns its face to you, and its great fires come from its rim, its hole and its ships.',
    tip: 'Its great fires go past your shield: a fifth of every hit burns the hull, however full the shield is. Each shows before it burns, and each has a way out of it.',
  },
  organgun: { name: 'Bolt turret', description: "One of an Organ's. They fire in turns, one bolt at a time, at whoever is on their side of the hull." },
  organsat: { name: 'Horn satellite', description: "One of an Organ's six, a horn with a small cannon. In its berth it sounds with the great horns; let go, it flies round you, shakes, and sounds by itself. Destroying one leaves the rest sounding less often." },
  organbay: { name: 'Keel bay', description: "The bay under an Organ, shut until half its hull is gone. Its guards come out of it, and a hit inside it does half as much again to the hull." },
  fork: {
    name: 'Fork', description: "Light and quick: it dives past you and fires both its guns together. One of an Organ's guards; over a gas giant it flies rounds from works to works.",
    tip: 'Its hull is thin. Turn into it as it comes, and it has one pass at you.',
  },
  anvil: {
    name: 'Anvil', description: "Heavy and slow: it stands off and throws a shell, its muzzles glinting half a second before. One of an Organ's guards; over a gas giant it stands between its works and you.",
    tip: 'Sidestep as it glints. Come at the works from another side: it is slow to follow.',
  },
  ghost: {
    name: 'Ghost', description: 'A slate fighter 54 long that dogfights you: it turns in on you with its nose guns, passes close by, takes your tail, then flies out ahead of you. Every so often four masts rise, it drops torpedoes and goes dark under a veil, then strikes from another side with a wall of shells that has one gap in it. Once worn down it leaves mines behind it, and brakes in front of you to get back on your tail; and held under steady fire it makes a phase jump, out beside or behind you, if it has the boost for it.',
    tip: 'It is soft for a few seconds each time it flies past you: that is your shot. On your tail, it goes by sooner if you turn hard, slow right down or boost. In the dark, watch for its grey wisps and shoot where they lead: hurt enough, it is forced out. As its lights run in to its middle it is about to jump: hit it hard then and the jump breaks, or turn for the light where it will come out, soft. A chase you turn hard in burns the boost it needs. Do not sit right behind it: its tail gun covers its six. Any part of it can be shot off, and each mast lost makes the dark shorter.',
  },
  falseghost: { name: 'False ghost', description: 'One of the two that come out of the dark beside a Ghost. It fires as the Ghost does and hurts nobody, a pale light runs over its hull now and then, and the first hit tears it.' },
  nose: { name: 'Nose guns', description: "A Ghost's, one long gun and a pair, let into the front of it." },
  drive: { name: 'Ghost engine', description: 'One of a Ghost\'s three. Each it loses slows it and widens its turns.' },
  veilmast: { name: 'Veil mast', description: "One of a Ghost's four, flush in its hull until it raises its veil." },
  tailgun: { name: 'Tail gun', description: "A Ghost's, behind a panel over its middle engine." },
  stormcoil: { name: 'Storm coil', description: "One of a Storm Fort's six great coils, over and under each of its three bastions. Its lightning leaves by them. Destroying one weakens the bubble, and the bolt it was laying never strikes." },
  speargun: { name: 'Spear gun', description: "One of a Storm Fort's six, two to a bastion. Destroying one frees whoever is on its wire, and no more darts come from there." },
  commanddrone: { name: 'Command drone', description: "One of the few that fly a Swarm's drones, each with its own squad. It can be marked only while it is lit: as its drones change shape, when few are round it, and for good once most of its own are gone. A shot that meets it dark still hurts it. At half its hull it calls the drones round itself, once. As it dies a few of its drones come to ram you, and the others take over the rest." },
  flagdrone: { name: 'Flag drone', description: "The biggest of a Swarm's command drones, and not in every Swarm. The drones build a warship round it, with a broadside, a bow gun and a cannon that throws drones: break aside as its lights reach the muzzle, or shoot the gun apart as it forms. Their armour stops shots: go in by a hole you tear, by the side that parts as it fires, or up the open stern." },
  droneswarm: {
    name: 'Swarm', description: 'Some hundreds of drones flown as one weapon by a few command drones. It does not always fight the same way. They stand in straight ranks and change from shape to shape: a wall across your way that fires where its guns light, rings round you that fire as a light runs round them, streams that dive past and loose missiles, a spear that charges, a cage that closes round you with one way out, and a drill that chases you and goes through rocks. Now and then a few leave the ranks, blinking, to clamp on to a ship and slow it. A hit tears drones out of the ranks, and a hole stays until the next change.',
    tip: 'Break the command drones: tear the drones from round one, or catch them lit as they change. Fly where the wall has a hole. In the rings, keep turning and boosting. Outrun the drill, or shoot its point away. Boost or roll to throw off those on your hull, and shoot them off a squadmate. An EMP sets every drone in reach loose.',
  },
  marker: { name: 'Marker', description: 'What a cruiser over your base, or a satellite of theirs over a planet, lets down through the clouds over whatever its next shot is for. It hangs still. Shot down, that shot is lost.' },
  stormrod: { name: 'Storm rod', description: "One of the four that hold up a Storm Fort's wall. Destroying one makes the wall beyond it go dead." },
  ovarch: {
    name: 'Ovarch', description: 'A grown warship of the Bloom, plated above and ribbed below round its brood bays, that hangs off you, turning slowly to keep its forked bow to you. It spits acid in shapes, each marked with a ring where it will burst: one glob where you are heading, a row across your path, a string that follows you and, once hurt, a ring round your course and three straight jets; nearly broken, a wall with a gap in it. Its belly doors part and its bays burst into a needlefin shoal of its own that runs straight at you as it is born. Now and then the sacs in its bays stand out, acid green, and burst a ring of acid out in every direction. Hurt, it lobs clutches of eggs that soon hatch into spores; nearly broken, it sheds its plates. Its acid clings, and holds your shield from refilling.',
    tip: 'Read the rings before they burst: turn square to a row, keep turning from a string, hold your course through a circle and fly for the gap in a wall. When a violet line stops, change course. When its bays turn green, boost straight away from it, get a rock between you, or fly through the gap a dead gland leaves: each gland feeds its own part of the ring, and the shell round its bays shows the gaps. It is armoured while a gland stands, and each gland lies under a plate on its back or flanks: explosives crack the plates, kinetic tears the glands. Meet a shoal head-on as it bursts from the bays, and shoot eggs before they hatch.',
  },
  prism: {
    name: 'Prism', description: 'Three warships locked into one round a single great lance, that hangs off you with its bow to you, and glides round you in silence between its lances. The Lancer carries the lance: a violet line follows you, stops, and a thick beam comes down it. The Splinter rides its stern and throws crystals in the gaps. The Guard holds them both, a face of polished steel on each of its cheeks that sends your bolts straight back along their line. Hurt, it comes apart into its three ships, each with work of its own, and locks together again if you leave all three alive long enough.',
    tip: "Boost across the line as it stops following you. Aim between the mirrors, over them or behind them: your own shots come back off the polished steel. Apart, the Guard covers whichever ship your bracket is on: change your mark, come round it, or wait until it turns its back to vent. Far from the Lancer, it leaves its cover to catch the Lancer's shot and send it on to you, much stronger: hit it hard while it glows white and the shot is lost. Kill any one of the three and they never lock again.",
  },
  meridian: {
    name: 'Meridian carrier', description: `The Compact's capital ship, ${CAPITAL_PLANS.meridian.length} long: its hull takes no harm, but its parts break. It carries a complement of fighters, launches them from its bays, and takes its hurt ones back in to repair them. It falls in three sections, in any order: break its shield\'s emitters, knock out the fire control behind it, then wreck its bay (the two on either flank burn together). With all three down it is crippled and the sector is yours. Then it tries to jump: fly down its flank past its three shells, breaking a coupling under each, and it breaks up for a finishing bonus; let it go and you lose nothing.`,
    tip: `The raid's line at the top names the one thing to break next. A fighter that limps home is back in ${REPAIR_TIME} s, whole: catch it before it reaches its bay, or take the bay.`,
  },
  bastion: {
    name: 'Bastion', description: `The Hegemony's capital ship, ${CAPITAL_PLANS.bastion.length} long: an ironclad with a castle aft and a forge glowing at its heart. Its hull takes no harm, but its parts break. It carries a complement of fighters and takes its hurt ones back in to repair them, through hangar bays behind armoured doors: a bay behind its shut door takes no damage. A door opens to launch fighters or take one in, and stays open about ${DOOR_HOLD} s. It falls in three sections, in any order: in each of its works, silence the two terrace batteries (which jams its doors open), knock out its fire control, then wreck its hangars (the two on either flank burn together); in the canyon, cut the two coolant lines, then its fire control. With all three down it is crippled and the sector is yours. Then it tries to jump: hit its forge from close by and it breaks up for a finishing bonus; let it go and you lose nothing.`,
    tip: `A terrace battery destroyed jams both doors of the bays below it open. The batteries fire explosive shells and the point defence kinetic shells that burst beside you, but a gun cannot fire low along the hull: fly close over it. A fighter that limps home is back in ${REPAIR_TIME} s, whole.`,
  },
  hiveark: {
    name: 'Hive-ark', description: `The Bloom's capital ship, ${CAPITAL_PLANS.hiveark.length} long: three old warships bound into one by the growth that would not stop mending them. Its hull takes no harm, but its parts break. Spitters are its guns, its sacs burst out skimmers, and its hurt ones fly into the maw between its prows to mend. It falls in three sections, in any order: tear out a section's two veil glands, kill its nerve knot, then burst its sacs (a pair bursts together). A burst sac bares a root for ${ROOT_TIME} s: burn it, or the pair grows back. With all three down it is crippled and the sector is yours. Then its maw gapes: hit the heart down its throat from close by, between its breaths, and it breaks up for a finishing bonus; let it go and you lose nothing.`,
    tip: 'Keep your guns on the socket as the sac bursts: the root is there at once, and gone soon after. A gland and a knot never grow back.',
  },
  crescent: {
    name: 'Crescent', description: `The Bloom's cruiser, ${Math.round(CRESCENT_PLAN.length)} long. It goes slowly round the middle of the sector and hauls in what has died near it: a line from one of its four winches to each wreck. A wreck goes in at its bow and right through it, and comes out of the gate at its stern a raider awake, against you: ${countWords(AT_ONCE)} alive at once, ${countWords(IN_ALL)} in all. It has ${countWords(CRESCENT_PLAN.parts.filter((p) => p.kind === 'spit').length)} spitters that turn on whoever is near, two or three of them wherever you are. And its horns throw thorns: the inner edge of one lights from root to tip, holds a moment, and ${countWords(THORNS[0].length)} go at you in a flat row. With no wreck near enough to haul, it bears ${countWords(PACK.pack)} skimmers of its own out of its stern. And it has a beam: it swings its bow round on you, or on one of your wing, and all but stops; its horns feed a ball of light ahead of its bow, a thin line shows where it will burn and holds still, and one beam goes from there. When it comes for Cairn it carries eight shell pods along the inside of its horns, a pack of soldiers in each, lets them go one by one, and is half as tough again.`,
    tip: 'Shoot its winches off, or its hull, or go after what it hauls: a wreck shot on its line is gone for good. Two spitters shot off one flank open that side. When a horn is lit to its tip, turn out of the row\'s plane; a horn with both its winches off throws nothing. Lids lift one after another down its flank before the gate opens: be there, and what flies out takes twice the harm till it is clear. When that line shows, break aside: the beam turns after you too slowly. Then it lies spent for some seconds, its flanks open, and all your fire on it does double. A peak shot off, the other horn fires alone, straight from its peak, half as hard; both off, it has no beam. An engine shot off, it goes slower.',
  },
  vigil: {
    name: 'Vigil', description: `The Compact's cruiser, ${CRUISER_PLANS.vigil.length} long, a crescent wing with six lamp guns, three to a side of it. Leading a wave, each lamp lights one of its ships within ${LAMP.reach} of it: while the light is on a ship, every hit on that ship does less. A lamp with no ship to cover burns you or a squadmate: a thin line follows, holds still a moment, then burns down it. It keeps coming after you, slowly, and four twin guns fire at whoever is near. Its lamps never touch your missiles. In a fleet battle it stands by its capital ship and burns down the missiles fired at it.`,
    tip: 'Break the ship and its wave is bare; break its ships and its lamps are free to burn you. Either order works. Every shot on its hull counts, and a lamp shot off takes a share of the hull with it. When a line holds still, turn out of it.',
  },
  bombard: {
    name: 'Bombard', description: `The Hegemony's cruiser, ${CRUISER_PLANS.bombard.length} long: one great gun with a ship built round it. Leading a wave, it goes round you and swings its whole length after you or a squadmate. Its breech opens and glows for ${countWords(GREAT_GUN.charge)} seconds, and a lane lights from its muzzle. The lane follows its mark, then lies still, then the shot goes down it, the length of the sector, through rocks but not through a planet. Four twin guns fire at whoever is near. In a fleet battle its gun is for the other side's capital ship.`,
    tip: 'Once the lane lies still, get out of it: the shot goes nowhere else. Or go for the breech while it glows: enough harm to it and the shot is spoiled. Break the breech and the gun is silent; break a recoil ram and its shots come slower. Close in, it cannot turn fast enough to follow you.',
  },
  ironstar: {
    name: 'Iron star', description: `The Hegemony's satellite over a planet of its own: a star of iron wedges round a keep, small, middling or great by the sector. ${SAT_DOES}`,
    tip: SAT_TIP,
  },
  lensstation: {
    name: 'Lens station', description: `The Compact's satellite over a planet of its own: a hull in crescents, a dish over it and a lens under it, small, middling or great by the sector. ${SAT_DOES}`,
    tip: SAT_TIP,
  },
  seedcrown: {
    name: 'Seed crown', description: `The Bloom's satellite over a planet it holds, grown and shelled in bone: a bud, a flower or a crown of ribs by the sector. Its eye is its dish. ${SAT_DOES}`,
    tip: `${SAT_TIP} The seed it drops burns where it lands for ${countWords(BURNS.for)} seconds.`,
  },
  ironmaw: {
    name: 'Ironmaw', description: 'The biggest thing out here: a mining engine with a railgun on its back. It never stands: it trudges round you, its front on you, and every so often its engines roar and it hauls in at you. Its capacitor banks light one by one down its spine as its rail charges; with the last lit it locks onto where you will be, its line showing, and fires one huge shot that nearly kills. Shock machines ride its flanks and back, pulsing waves that hurt and shove you and set off missiles early; it launches them to hunt you, more as it is hurt. A blade launcher on each flank spins a blade up in its mouth, then throws three, straight, to where you will be, from a rack of nine it feeds up again between bursts. When you are before its bow, the two halves part: its intake pulls you, rocks, wreckage and drops into the furnace inside, then it spits them back molten, harder for what it has chewed; the drops it took spill out again when it dies. Nearly broken, the halves become jaws: they swing wide, glowing, then slam shut on whatever is between them.',
    tip: 'It is armoured while a vent in its belly stands. Break its banks: each one lost slows the charge, and with none left it cannot fire. When the line shows, change course hard, or put a rock between you. Boost away from a machine whose dish glows, or shoot it first; and fire missiles past its waves, not through them. Turn or boost across a burst after its first blade, or break a launcher off. Keep off its front: when the furnace whitens, get out of the spit\'s way; cruise out of the intake\'s pull, and get out from before its jaws when they open wide. Shoot a gear on its flank to jam the launcher or the jaws it drives for a few seconds.',
  },
  maelstrom: {
    name: 'Maelstrom', description: 'An armoured warship whose bow is three great arms shut round a black energy ball. It keeps its bow on you, six turrets covering it all round while its arms are shut and its black orbs circling them, some flung at you. Then it draws the orbs into the ball, swings its arms open and fires two volleys of straight beams, each laid as still violet lines first. Hurt, it fires more of them, and more of those go wild.',
    tip: 'Its hull is armoured while a containment clamp stands: one on each arm, taking half while the arm is shut. When the orbs are drawn in, get moving. Every volley leaves one side of the ring round you open: boost through it before the lines fire. Shoot a glowing orb, or keep changing course.',
  },
  // A boss's, a machine's or a frigate's parts, described in its entry.
  tetherarm: { name: 'Clamp arm', description: "One of the two arms reaching forward from the Tether's nose, its claw round a tractor pad. Destroy either and the Tether lets go of what it holds, and can never take hold again; it fights on with its guns." },
  aegisring: { name: 'Shield ring', description: "The emitter ring round the Aegis's spine. While it stands the Compact ships near the Aegis are sheltered; destroying it drops their shelter, but the Aegis fights on." },
  buzzblade: { name: 'Saw', description: "The buzzsaw's saw ring, whirling across its nose. Touching it grinds you, again and again while you stay on it, and throws you off its face. Nothing breaks it; a hit on it passes half to the hull. An EMP stops it." },
  capacitor: { name: 'Capacitor bank', description: "Feeds the Ironmaw's railgun, lighting in its turn as the rail charges. Each one destroyed slows the charge; with all of them gone the rail cannot fire." },
  launcher: { name: 'Blade launcher', description: "One of the two on the Ironmaw's flanks. A blade drops into its mouth and screams up to speed, then it throws three, straight, and feeds its rack up again. It can be broken off, and half of what hits it goes to the hull too. The gear beside it jams it for a while." },
  gear: { name: 'Gear', description: "An exposed gear on the Ironmaw's flank, driving a blade launcher or its jaws. Nothing breaks it: shoot it through and it jams what it drives, stopped, for a few seconds, taking no more damage until it runs again." },
  pulser: { name: 'Shock machine', description: "Rides the Ironmaw's hull until it is launched. Its dish glows before each pulse: a wave that hurts and shoves you, and sets off every missile it passes. A socket gets a new machine a while after its own dies." },
  sheath: {
    name: 'Rogue cruiser', description: `The biggest ship the rogues send out raiding. Open, it glides round you with its nose on you and fires guns stolen from three navies. Closed, it is a red blade that can keep up with your boost until you hurt it. The more you hurt it, the more it attacks; under ${share(STAGES[1].above)} hull it combines its attacks. Shoot off its guns, fins or engines to take attacks away and slow it down. At ${share(LEAVES)} it runs. One that gets away comes back attacking harder, with a stripe for every escape and armour against the weapon that hurt it most.`,
    tip: `It leaves below ${share(LEAVES)} of its hull: with ${countWords(PINNED)} engines shot off it cannot. One that got away comes back whole, with signs to see: a stripe on its fin for each escape, plates against the kind of weapon that hurt it most, cages round its engines and a bigger bounty. It fights from the start as if you had already hurt it, and after three escapes it always combines its attacks. Hit the neck while it is open, and the engines from behind.`,
  },
  reaver: {
    name: 'Reaver', description: `The rogues' own frigate: a stolen Compact frigate, its shield ring broken off and Hegemony armour bolted round it. It jumps in with a rogue raid and two rogue fighters beside a wreck or a derelict hulk, strips them, bolting each one's plating onto its hull (up to ${countWords(ROLE_STATS.reaver.plating.most)}), and fires one stolen turret whose damage is the last wreck's side's: energy from the Compact's, kinetic from the Hegemony's. Its escorts and its turret turn on any hostile ship that comes within ${ESCORT_REACH} of it, and on whoever hurts it. It never runs, and it carries a big bounty.`,
    tip: `Get to it before it strips the wrecks: each plate standing takes ${Math.round(ROLE_STATS.reaver.plating.cover * 100)}% off every hit on it, and a plate shot away it can only replace from another wreck or hulk. In a wreck field it has hulks all round it. Come within its reach and its escorts come for you.`,
  },
  scrap: { name: 'Scrap plate', description: "Plating a Reaver tore off a wreck or a derelict hulk and bolted onto its flank. While it stands every hit on the Reaver lands lighter; shot away, it pays no bounty, and the Reaver bolts on another only from a fresh one." },
  plate: { name: 'Carapace plate', description: "Armour on the ovarch's back or flank, over a gland. Breaking it bares the gland; while it stands, whatever reaches the gland lands on it." },
  lancer: { name: 'Lancer', description: "One of the three warships a Prism comes apart into, long behind the great lance, its radiators and engines out. It stands far off: a violet line follows you, stops, and a thin lance comes down it. Without it the Guard has nothing to send on." },
  guard: { name: 'Guard', description: "One of a Prism's three: two armoured cheeks on one keel, a mirror on each, and no gun. It flies before the ship your bracket is on, its mirrors to you, one ship at a time, and turns its back now and then to vent. With you far from the Lancer it catches that ship's shot on a cheek and sends it on to you, much stronger, glowing white first: enough damage then and the shot is lost. The last of the three, it rams." },
  splinter: { name: 'Splinter', description: "One of a Prism's three: a flat gunship with a drum of barrels. It circles you and throws a spread of crystals, its drum flashing just before. Far off, they spread." },
  reflector: { name: 'Mirror', description: "Polished steel bolted over one cheek of the Prism's Guard. It sends your bolts, pellets and slugs back along their line as enemy shots, taking a quarter of each itself; missiles, blasts and your lance hurt it in full. Broken, that cheek is only armour. Both are mended as the three first part." },
  gland: { name: 'Gland', description: "Lies under one of the ovarch's plates, hidden until the plate breaks. Destroying it tears into the body." },
  turret: { name: 'Turret', description: "A gun on the hull. It fires at you while you are on its side of the ship." },
  clamp: { name: 'Containment clamp', description: "Holds one of the Maelstrom's arms over its ball, lit violet. It takes half while the arm is shut. Destroying it tears into the hull, and its arm hangs loose." },
  deckgun: { name: 'Deck gun', description: "Twin guns on the carrier's flight deck. They fire at you while you are over it, and cannot reach low along it. They guard it first: each one destroyed tears into the hull." },
  hangar: { name: 'Hangar bay', description: "Launches the carrier's fighters. It is shut until the carrier's first stage is over. Destroying it tears into the hull." },
  pdturret: { name: 'Point-defence turret', description: "One of a capital ship's small guns. It fires its side's shells, which burst beside you, while you are on its side of the hull; it cannot fire low along the hull. It goes dark with its section's fire control." },
  bay: { name: 'Bay', description: "A capital ship's hangar: it launches its fighters and takes its hurt ones in to repair them. Destroyed, it does neither, and the fighters aboard it are lost." },
  engine: { name: 'Engine', description: 'One of its engines. Each one down slows it and its turn; with all of them down it stops dead.' },
  terracegun: { name: 'Terrace battery', description: "A heavy gun on the shelf over two of the Bastion's bays. It fires explosive shells at you while you are on its side of the hull. Destroying it jams the doors of the bays below it open for good." },
  firenode: { name: 'Fire control', description: "The node that aims a section's small guns. Destroying it silences them at once." },
  coupling: { name: 'Coupling', description: "One under each of the Meridian's three shells, open once it is crippled in a raid or beaten in a fleet battle. Break all three and the ship breaks up." },
  forge: { name: 'Forge', description: "The Bastion's heart, open once it is crippled in a raid or beaten in a fleet battle. Only fire from close by harms it, between columns of flame; destroy it and the ship breaks up." },
  root: { name: 'Root', description: `Bared in the Hive-ark's flank where a sac burst, for ${ROOT_TIME} s. Burned, its pair of sacs is gone for good; left, they grow back.` },
  coolant: { name: 'Coolant line', description: "One of the two lines that cool the Bastion's forge, on the walls of its canyon. Both cut, only the canyon's fire control is left to break." },
  crawlerrack: { name: 'Flare rack', description: "A command crawler's, one on each flank: six flares as soon as two missiles are on their way to it, and none again for twelve seconds. Shot off, that flank throws no more." },
  crawlergun: { name: "Crawler's gun", description: 'A quick gun, which shoots down a missile coming close and else fires at whoever is near, or a flak gun. Shot off, it is silent.' },
  lampgun: { name: 'Lamp gun', description: "One of the Vigil's six. In a fleet battle it burns down missiles, one every three seconds; where the Vigil leads a wave it covers a ship of it, or burns you or a squadmate if it has none to cover, and never touches your missiles. With all six broken the ship breaks up." },
  breech: { name: 'Breech', description: "The Bombard's: it opens and glows for six seconds before each shot. Hurt it then and the shot is spoiled; break it and the gun is silent." },
  keellens: { name: 'Keel lens', description: 'The long lens a Vigil brings against a base. It gathers light, then burns down at it.' },
  satdish: { name: 'Dish', description: 'It turns on you as you arrive, and lights up as its call comes near. Broken, the satellite calls nobody.' },
  satheart: { name: 'Keep', description: 'The middle of a satellite, which every shot on its hull wears down. A great one has three such parts: with all three broken it comes apart.' },
  recoilram: { name: 'Recoil ram', description: "One of the two that run the Bombard's great gun out again. Each broken makes its shots slower to come." },
  hornpeak: { name: 'Peak', description: "The end of one of the Crescent's horns, which feeds its beam. One broken, the other fires alone, half as hard; both, it has no beam." },
  sterndrive: { name: 'Engine', description: 'One of the two engines of the Crescent that can be shot off. Each one gone, it goes slower.' },
  sheathfin: { name: 'Fin', description: "One of the three of the rogues' cruiser. Each is a jet that pushes it the other way as it glides round you. Shot off, that push is gone, and it has to run sooner." },
  sheathgun: { name: 'Stolen gun', description: "One of six round the neck of the rogues' cruiser, two from each navy. It lies under the skin while that is shut. Shoot off both from one navy and their attacks stop. Only the Bloom's great charge goes on: that comes from the ship's peaks." },
  sheathpoint: { name: 'Point', description: "The steel nose of the rogues' cruiser. Shot off, its lightning is over." },
  sheathpeak: { name: 'Stolen peak', description: "One of two off a Bloom horn, on the skin of the rogues' cruiser. Shot off, its charge has one beam and no point where two meet." },
  sheathengine: { name: 'Stolen engine', description: "One of the three of the rogues' cruiser, bare from behind, where a hit counts half as much again. Each one gone, it runs slower." },
  linewinch: { name: 'Winch', description: "One of the Crescent's four. It throws a line to a wreck and hauls it in; broken, its line drops and the wreck drifts free. Each is a quarter of the ship: with all four off it breaks up." },
  sterngate: { name: 'Stern gate', description: "Where the Crescent lets out what it has woken. It can be hit only while it stands open; broken, it never shuts again, and a wreck inside can be shot from astern." },
  emitter: { name: 'Shield emitter', description: "One of the pair on each of its rings. While one stands, the turrets, bays and fire control of that ring's section of the hull take no damage." },
  vent: { name: 'Vent', description: "A weak point set into a boss's hull. Destroying it tears into the hull." },
  broadside: { name: 'Great gun', description: "One of the row on a dreadnought's side. It fires three heavy shells in its turn, at where you were heading as its barrels stopped. The last shell of the whole row is flak, which bursts beside what it passes. Destroying it leaves a gap in the row." },
  slab: { name: 'Armour slab', description: "One of the long plates on a dreadnought's sides. The slabs guard its hull first: each one destroyed tears into it." },
  rack: { name: 'Missile rack', description: "One of three on a dreadnought's spine, shut until its armour is gone. Each throws a missile at you, and guards the hull until it is destroyed." },
  frame: { name: 'Launch doors', description: "One of an Arsenal's six frames of eight launch doors, three down each side. It can be hurt only while it is open: shut, it is armoured hull." },
  hatch: { name: 'Torpedo hatch', description: "One of two on an Arsenal's deck." },
  rockets: { name: 'Rocket box', description: "One of two in an Arsenal's bow, a cheek each." },
  bridge: { name: 'Bridge', description: 'The glass of its bridge, bare once the last shutters drop. It never breaks: what you land on it hurts the hull half as much again.' },
  core: { name: 'Beam core', description: 'The open breech of its beam, bare once its bow has fallen away. It never breaks: what you land on it hurts the hull half as much again.' },
  walkerknee: { name: 'Knee', description: `A joint of its legs, with a lit lamp. Any ${countWords(KNEES_TO_OPEN)} gone, in any order, bring it down and open its core. Each one gone, its attacks come closer together.` },
  walkergun: { name: "The Keep's gun", description: `One of its five. Where none of them points, its flak and its missiles cannot find you either, until it has slowly turned. Shot out, a gun goes up with its shells and breaks half of each knee beside it: two side by side bring down the leg between. It pays nothing itself, and leaves a gap when all of them swing round.` },
  fortfan: { name: 'Fan', description: 'One of the four that hold it up. Any two gone, it sinks and its core is bare. Each of the two pays a fifth, and makes its attacks come three tenths faster.' },
  fortgun: { name: 'Gun', description: 'One of its six turrets, or the flak on its deck. None has to go. Each one shot out is quiet for good; it pays nothing itself.' },
  divergun: { name: 'Gun house', description: 'One before its tower and one astern, two long guns in each. Neither has to go before its vents can be hit. Each one gone, the rest of its attacks come a quarter faster.' },
};

/** An encounter's (or a part's) name alone, for a line drawn every frame: none of encounterFacts' work. */
export const encounterName = (id) => ENTRIES[id].name;

export const CLASS_NAMES = Object.freeze({ light: 'Light ship', armoured: 'Armoured', creature: 'Creature', structure: 'Structure' });
const LAST_SECTOR = 12; // how far ahead "where found" looks for an encounter's first sector

/** What an enemy of role `id` (or a structure of that kind) is to the player's weapons, and what it pays. */
function statsOf(id) {
  if (Object.hasOwn(CAPITAL_PLANS, id)) { // a capital ship's hull takes no harm: what breaks is its parts, summed
    const parts = bossParts(CAPITAL_PLANS[id], 0).map((p) => ROLE_STATS[p.role]);
    const sum = (k) => parts.reduce((n, s) => n + s[k], 0);
    return { class: 'armoured', hull: sum('hull'), shield: sum('shield'), explodes: false, points: 0 };
  }
  if (id === SHEATH.design) return { class: ROLE_STATS[id].class, hull: HULL_OF_SHEATH, shield: 0, explodes: false, points: SHEATH_PARTS.reduce((n, p) => n + POINTS[SHEATH_ROLES[p.kind]], 0) };
  if (id === CRESCENT_PLAN.design) return { class: ROLE_STATS[id].class, hull: CRESCENT_PLAN.hull, shield: 0, explodes: false, points: CRESCENT_PLAN.parts.filter((p) => p.vital).length * POINTS[PART_ROLES.winch] }; // its winches', which go with it
  if (Object.hasOwn(CRUISER_PLANS, id)) return { class: ROLE_STATS[id].class, hull: HULL[id], shield: 0, explodes: false, points: Math.round(CRUISER_PLANS[id].parts.filter((p) => p.vital).reduce((n, p) => n + POINTS[NAVY_ROLES[p.kind]], 0) * PAYS[id]) };
  const sat = satelliteOf(id);
  if (sat) return { class: ROLE_STATS.rivalsat.class, hull: sat[0].hull, shield: 0, explodes: false, points: Math.round(10 * walkerPay(SATS_FROM) * SAT_PAY) }; // a small one's, where it is first met
  if (id === 'derelict') return { class: 'structure', hull: Math.round(rockHp(SATELLITE_MIDDLE)), shield: 0, explodes: false, points: 0 };
  if (Object.hasOwn(WAR_UNITS, id)) return { class: ROLE_STATS.vehicle.class, hull: unitHull(id), shield: 0, explodes: false, points: unitPoints(id, frontFrom(WAR_UNITS[id][0])) }; // (its share of the battle's pay, where it is first met)
  if (Object.hasOwn(STRUCTURES, id)) {
    const s = STRUCTURES[id];
    return { class: s.class, hull: s.hp, shield: 0, explodes: s.blast !== null, points: s.points };
  }
  if (id === 'walkercore') { // the core and the knees that must go before it
    const { class: cls, hull, shield } = ROLE_STATS[id];
    return { class: cls, hull: hull + KNEES_TO_OPEN * ROLE_STATS.walkerknee.hull, shield, explodes: false, points: 10 * walkerPay(WALKER_FROM) };
  }
  if (id === 'fortcore') return { class: ROLE_STATS[id].class, hull: ROLE_STATS[id].hull + FORT.falls * ROLE_STATS.fortfan.hull, shield: 0, explodes: false, points: 10 * walkerPay(WALKER_FROM) }; // …and the fans that must go before it
  if (id === 'divercore') return { class: ROLE_STATS[id].class, hull: ROLE_STATS[id].hull, shield: 0, explodes: false, points: 10 * walkerPay(WALKER_FROM) };
  const s = bossStats(id, Infinity); // a boss with forms at its last, the one it is met in longest
  return { class: s.class, hull: s.hull, shield: s.shield, explodes: false, points: POINTS[id] };
}

/**
 * The layers a hit meets, outermost first (the shield while it has one, then its class), with each kind's
 * multiplier.
 */
const weaknessesOf = ({ shield, class: cls }) => [...(shield > 0 ? ['shield'] : []), cls].map((layer) => ({ layer, hits: layerHits(layer) }));

const sectorsWhere = (test) => Array.from({ length: LAST_SECTOR }, (_, i) => i + 1).filter(test);

/**
 * Places, each `{ from, text }`, as an entry's `found`: the first sector any is met from, and each place's text, naming
 * its own sector when that is later (see foundLine).
 */
function placesFrom(list) {
  const from = Math.min(...list.map((p) => p.from));
  return { from, places: list.map((p) => (p.from > from ? `${p.text} from sector ${p.from}` : p.text)) };
}

const planetSectors = (test) => sectorsWhere((s) => s >= PLANET_FROM && test(s));

/** Where a convoy's vehicles drive (see gen/convoys.js): about one surface in three has a convoy. */
const CONVOY_PLACES = {
  truck: { text: 'Convoys on rocky, forest, icy, desert and lava worlds, about one surface in three' },
  railcar: { text: "A city's train, about one city in three, and half of a desert's convoys" },
  crawler: { text: 'Migrating broods on alien worlds, about one surface in three', from: BLOOM_FROM },
};

/**
 * Where a ground role or structure stands: as a surface's target (targetKinds; where creatures live, if only there),
 * on guard at the sites (GUARD_FROM, STAND_INS), and in the sites' layouts; a biome's own creature (GROUND_CREATURES) where the role
 * it stands for would, on that biome.
 */
function groundPlaces(id) {
  // A biome's own creature stands wherever the role it replaces would, on that biome's ground (an alien world's).
  const replaces = Object.values(GROUND_CREATURES).flatMap((swaps) => Object.keys(swaps).filter((role) => swaps[role] === id));
  if (replaces.length) {
    const [role] = replaces;
    return { from: Math.max(groundPlaces(role).from, BLOOM_FROM), places: [`Alien worlds, standing wherever a ${ENTRIES[role].name.toLowerCase()} would`] };
  }
  if (STRUCTURES[id]?.afloat) return { from: GAS_FROM, places: ['Gas giants, afloat round the works'] };
  const list = [];
  const target = planetSectors((s) => targetKinds(s, true).includes(id));
  if (target.length) {
    const anywhere = planetSectors((s) => targetKinds(s, false).includes(id)).length > 0;
    list.push({ from: target[0], text: anywhere ? 'Planet surfaces, as a target' : 'Planet surfaces where creatures live, as a target' });
  }
  if (Object.hasOwn(GUARD_FROM, id)) list.push({ from: Math.max(PLANET_FROM, GUARD_FROM[id]), text: 'Ground sites and nests, standing guard' });
  const other = STAND_INS[id];
  if (other) list.push({ from: Math.max(PLANET_FROM, other.from), text: `Ground sites, in place of a ${ENTRIES[other.for].name.toLowerCase()}` });
  const field = GUNS.find((g) => g.role === id);
  if (field) list.push({ from: field.from, text: 'Airfields, on guard' });
  if (id === 'generator') list.push({ from: PLANET_FROM, text: 'Shield networks, as their relays' });
  if (id === 'flak') list.push({ from: Math.max(PLANET_FROM, CONVOY_FROM), text: 'Convoys on planet surfaces, riding the last vehicle' });
  const convoy = CONVOY_PLACES[id];
  if (convoy) list.push({ from: Math.max(PLANET_FROM, CONVOY_FROM, convoy.from ?? 0), text: convoy.text });
  // The layouts it stands in (one line naming them all), and the nests: those same shapes dressed on living ground.
  const kindsOf = (l) => [...l.groups.map(([kind]) => kind), ...(l.walls ? ['wall'] : [])];
  const layouts = Object.values(LAYOUTS).filter((l) => kindsOf(l).includes(id)).map((l, k) => (k ? l.name.toLowerCase() : l.name));
  if (layouts.length) list.push({ from: PLANET_FROM, text: `${layouts.length > 1 ? `${layouts.slice(0, -1).join(', ')} and ${layouts.at(-1)}` : layouts[0]} on planet surfaces` });
  if (Object.values(LAYOUTS).some((l) => kindsOf(l).some((kind) => NEST[kind] === id))) list.push({ from: PLANET_FROM, text: 'Nests on alien worlds and round hives' });
  return placesFrom(list);
}

/** The first sector whose battles have a vehicle of `kind`. */
const frontFrom = (kind) => (kind === 'crawler' ? CRAWLER.from : sectorsWhere((s) => s >= FRONT_FROM && (kind === 'bunker' || kind === 'tank' || thirdsAt(s).includes(kind)))[0]);
const LANDING_ROLES = ['dropship', 'burner']; // a landing force's own (see landingforce.js)

/** Where an encounter in `section` is met, and from which sector. */
function foundOf(id, section) {
  // A destroyer is in no wave's mix: it joins a navy's sectors, fleet battles and attacks on a base (see destroyerwaves.js).
  if (isDestroyer(id)) return { from: DESTROYER_FROM, places: [`${SIDES[ownSide(id)].short} space`, `Fleet battles and attacks on your base from sector ${BATTLE_FROM}`] };
  if (id === 'relay') return { from: RELAY_FROM, places: ['Any space sector, in about a third of them', `Standing ${HOSTILE_RANGE.relay.join('–')} from where you arrive`] };
  if (id === 'tender') return { from: TENDER_FROM, places: [`In ${TENDER_FIELDS.map((e) => ENVIRONMENT_NAMES[e].toLowerCase()).join(' and ')} sectors, about a quarter of those without a relay`, 'Out where the fight passes, nearer than a relay stands'] };
  if (satelliteOf(id)) return { from: SATS_FROM, places: [`Over a planet in ${SIDES[satelliteOf(id)[0].side].short} space with a fight above it`, 'There before the first wave; larger from sectors 6 and 10'] };
  if (section === 'Satellites') {
    const byCount = Object.keys(SATELLITE_COUNTS).sort((a, b) => SATELLITE_COUNTS[b][1] - SATELLITE_COUNTS[a][1]);
    return { from: 1, places: ['Every environment', `Most in a ${ENVIRONMENT_NAMES[byCount[0]].toLowerCase()}, fewest in a ${ENVIRONMENT_NAMES[byCount.at(-1)].toLowerCase()}`, 'Twice as many in a salvage field'] };
  }
  if (section === 'Capital ships') {
    const side = Object.keys(RAIDED).find((s) => RAIDED[s] === id);
    return { from: CAPITAL_RAID_FROM, places: [side === 'bloom' ? 'Every Bloom incursion without a planet, for a Compact or Hegemony pilot' : `A capital raid in ${SIDES[side].short} space, rare and solo: a pilot whose rival it is meets it`] };
  }
  if (Object.hasOwn(CRUISER_PLANS, id)) {
    const space = SIDES[CRUISER_PLANS[id].side].short;
    return { from: NAVY_FROM, places: [`The last wave of a sector in ${space} space with no boss, for a Compact or Hegemony pilot whose rival it is, or one of no side`, `A fleet battle against the ${space}, from sector ${BATTLE_FROM}`] };
  }
  if (id === SHEATH.design) return { from: SHEATH_FROM, places: ['With a rogue raid, or lying dark out on the edge of the sector (one that got away before: with a raid only). Never in a fleet battle, over a planet or in rogue space'] };
  if (section === 'Cruisers') return { from: CRESCENT_FROM, places: ['The last wave of a Bloom incursion with no boss', `${BASE_NAME}, in any attack by the Bloom larger than a raid`] };
  if (section === 'Bosses') {
    if (id === 'greatgate') return { from: ENDS_FROM, places: ["The last sector of the story in the log; the route card says so"] };
    if (id === ROGUE_BOSS) return { from: ROGUE_FROM, places: ['The boss of rogue space, always; met nowhere else'] };
    const from = sectorsWhere((s) => bossPool(s).includes(id))[0];
    // Half the ordinary sectors have a boss, shared out by their weights (run.js BOSS_ODDS, BOSS_DRAW).
    if (!BOSS_DRAW[id]) return { from, places: ['No route card names it yet'] };
    return { from, places: [`The boss of ${BOSS_DRAW[id] > 1 ? 'some' : 'a few'} of the sectors from ${from}; the route card says which`] };
  }
  if (LANDING_ROLES.includes(id)) return { from: Math.max(PLANET_FROM, MIX_FROM), places: ["A Bloom pilot's own ground, in a home defence with a planet"] };
  if (id === 'fortcore') return { from: WALKER_FROM, places: ['Half of the cities, lava worlds and gas giants with no convoy, drifting high off to one side of the targets'] };
  if (id === 'divercore') return { from: WALKER_FROM, places: ['Half of all ocean worlds, sailing its round off to one side of the targets'] };
  if (id === 'walkercore') return { from: WALKER_FROM, places: ['Some forest worlds with no convoy, walking its beat off to one side of the targets', 'At the head of their army in a battle on a planet\'s ground'] };
  if (id === 'reactor') return { from: ROGUE_FROM, places: ['The Breaking Shore, under rogue space: one before the bow of each yard'] };
  if (id === 'airfield') return { from: AIRFIELDS_FROM, places: ['About half the rocky, desert and icy worlds the Bloom does not hold, one of the targets, in place of a generator'] };
  if (section === 'Ground') return groundPlaces(id);
  if (section === 'Ground war') return { from: frontFrom(WAR_UNITS[id][0]), places: ['A front line on a desert, forest, lava, icy or rocky world, for a Compact or Hegemony pilot, or one of no side who is hired; the map says which'] };
  if (section === 'Guards') return { from: GAS_FROM, places: ['Gas giants, on racks under the works', 'The bay of an Organ'] };
  if (id === 'grazer') return { from: GRAZERS_FROM, places: ['Every planet but the cities, the gas giants and those the Bloom holds, in place of half the strafers'] };
  if (id === 'warden') return { from: WARDENS_FROM, places: ['Beside one site on about six planets in ten, in place of the gunboats; not on a planet a great walker walks, the gas giants or the planets the Bloom holds'] };
  if (id === 'courier') return { from: OBJECTIVE_FROM, places: ["An intercept, for a pilot flying for a side: in a rival's space or a border it holds, that side's", "In open space, a rogue's"] };
  if (id === 'reaver') {
    return { from: REAVER_FROM, places: [`With a rogue raid: ${shareWords(REAVER_OPEN_ODDS)} of open space's raids, ${shareWords(REAVER_ODDS)} of the rest`, 'The whole raid: it and its two escorts, in place of the plain rogues'] };
  }
  if (id === 'spore') {
    const parents = Object.keys(ROLE_STATS).filter((role) => ROLE_STATS[role].brood === id);
    // The senders met from one sector share a place ("Sent by hives and hatching sacs"), so no sector is named twice.
    const bySector = new Map();
    for (const role of Object.keys(ROLE_STATS).filter((r) => ROLE_STATS[r].sends === id)) {
      const from = foundOf(role, 'Ground').from;
      bySector.set(from, [...(bySector.get(from) ?? []), `${ENTRIES[role].name.toLowerCase()}s`]);
    }
    return placesFrom([
      ...parents.map((role) => ({ from: foundOf(role, 'Creatures').from, text: `Burst from a dying ${ENTRIES[role].name.toLowerCase()}` })),
      ...[...bySector].map(([from, names]) => ({ from, text: `Sent by ${names.join(' and ')}` })),
    ]);
  }
  // A side-unique role is in its own side's waves alone (see run.js ownRoles).
  const own = ownSide(id);
  const firstIn = (env) => sectorsWhere((s) => roleMix(s, env, undefined, own ? { [own]: 1 } : null).some(([role]) => role === id))[0];
  const envs = ENVIRONMENTS.filter((env) => firstIn(env) !== undefined);
  // A creature of Bloom space's mix (see run.js bloomMix) is met in an incursion too, whatever the field; one that comes
  // with the Bloom's raiders (WITH_RAIDERS) is met there and in the Bloom's borders (see run.js planWaves) alone, from its
  // own sector.
  const raider = WITH_RAIDERS[id];
  const bloom = sectorsWhere((s) => s >= BLOOM_FROM && (s >= (raider ?? Infinity) || bloomMix(s).some(([role]) => role === id)))[0];
  const border = raider;
  const from = Math.min(...envs.map(firstIn), bloom ?? Infinity, border ?? Infinity);
  if (section === 'Ships' || section === 'Machines') {
    const where = envs.length === ENVIRONMENTS.length ? ['Every environment'] : envs.map((e) => ENVIRONMENT_NAMES[e]);
    return { from, places: own ? [`Only in ${SIDES[own].short} raids, rarely`, ...where] : where };
  }
  // A mimic lies dormant on a surface whose mix has mimics (see world.js's groundRoles; surfaceMix keeps creatures off
  // a city).
  const dormant = id === 'mimic' ? planetSectors((s) => ENVIRONMENTS.some((env) => BIOMES.some((b) => surfaceMix(s, env, b).some(([role]) => role === id)))) : [];
  const later = [
    ...(bloom === undefined ? [] : [{ from: bloom, text: 'Bloom incursions' }]), ...(border === undefined ? [] : [{ from: border, text: 'borders with the Bloom' }]),
    ...(dormant.length ? [{ from: dormant[0], text: 'lying dormant on planet surfaces' }] : []),
  ];
  // Places met from one later sector share a place ("Bloom incursions, and lying dormant on planet surfaces, from sector 3"),
  // so no sector is named twice.
  const bySector = new Map();
  for (const p of later) bySector.set(p.from, [...(bySector.get(p.from) ?? []), p.text]);
  const placeOf = (at, texts) => {
    const text = texts.join(', and ');
    const named = text[0].toUpperCase() + text.slice(1);
    return at > from ? `${named}${texts.length > 1 ? ',' : ''} from sector ${at}` : named;
  };
  return { from, places: [...envs.map((e) => ENVIRONMENT_NAMES[e]), ...[...bySector].map(([at, texts]) => placeOf(at, texts))] };
}

/** `ids` by item name, lower case but for a name in capitals (EMP), as "a, b or c". */
function orList(ids) {
  const names = ids.map((id) => ITEMS[id].name.split(' ').map((w) => (w === w.toUpperCase() ? w : w.toLowerCase())).join(' '));
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} or ${names.at(-1)}` : names[0];
}

const ELITE_TIP = 'An elite with flares throws them as your missile closes, and they fly out to meet it: spend one missile to draw a throw, or use guns, the lance or an EMP, which douses its flares.';
const EMP_TIP = ' Its EMP wipes a missile closing on it while you are outside its reach.';

/**
 * What a kit role's elites are, null for any other: from which sector a lone one joins a wave, what they may carry
 * (read from KITS: the primary, the secondary, then the module; overdrive only with a primary; then the new guns its
 * primary may be swapped for, KIT_NEW_GUNS, from their sectors, KIT_GUN_FROM), what more its ace may
 * carry (for one of ACE_ROLES; else null), and a tip.
 */
function eliteOf(id) {
  if (!Object.hasOwn(KITS, id)) return null;
  const { primary, secondaries } = KITS[id];
  const modules = KIT_MODULES.filter((m) => m !== 'overdrive' || primary.length > 0);
  const later = (KIT_NEW_GUNS[id] ?? []).map((g) => `from sector ${KIT_GUN_FROM[g]} ${/^[aeiou]/i.test(ITEMS[g].name) ? 'an' : 'a'} ${orList([g])}`);
  const carries = [primary, secondaries, modules].filter((ids) => ids.length > 0).map(orList).join('; ') + (later.length ? `; ${later.join(', ')} in place of its guns` : '');
  const wider = ACE_ROLES.includes(id) ? aceSecondaries(id).filter((s) => !secondaries.includes(s)) : null;
  const [low, mid, top] = ACE_KIT;
  const aces = wider
    ? `An ace also carries a ${orList(ACE_SHIELDS)}${wider.length ? `, and may carry ${orList(wider)}` : ''}. Its kit is at level ${low.level}, ${mid.level} from sector ${mid.from} and ${top.level} from ${top.from}, with a second secondary from ${top.from}, and from sector ${ACE_DODGE.from} it dodges once you line it up.`
    : null;
  const emp = secondaries.includes('emp') || Boolean(wider?.includes('emp'));
  return { from: ELITE_FROM, carries, aces, tip: ELITE_TIP + (emp ? EMP_TIP : '') };
}

/**
 * A plan of `id` to read its parts from: a capital ship's own, else a design of it by the first side that builds it (a
 * shared role's sides mount the same kinds of part, so any will do), else its own design.
 */
const planOf = (id) => CAPITAL_PLANS[id] ?? planRole(createRng(0), id, buildersOf(id)[0]);

/**
 * A host's kinds of part (a boss's, a machine's), in the order the sim adds them (see bossparts.js), then the ships it
 * shatters into, if it does (see shatter.js); each with what it is and its weaknesses. None for a ship with no mounts.
 */
/** What a design calls, and says of, a part it shares with others, where theirs is not true of it. */
const PARTS_OF = Object.freeze({
  crescent: Object.freeze({ pdturret: { name: 'Spitter', description: 'One of its six small acid guns: one over its stern and one under it, and two on the flanks of each horn. It turns on whoever is near, or is hurting the ship.' } }),
  vigil: Object.freeze({ pdturret: { name: 'Twin gun', description: 'One of its four small guns, two over its hull and two under it. It fires at whoever is near, or is hurting the ship.' } }),
  ironstar: Object.freeze({ pdturret: { name: 'Twin gun', description: 'One on each wedge. It fires at you and your wing, whoever is near.' } }),
  seedcrown: Object.freeze({ pdturret: { name: 'Spore pod', description: 'They stand on stalks round it. They spit acid at you and your wing, whoever is near.' } }),
  lensstation: Object.freeze({ pdturret: { name: 'Lamp gun', description: 'They stand on its first crescent. They fire at you and your wing, whoever is near.' } }),
  bombard: Object.freeze({ pdturret: { name: 'Twin gun', description: 'One of its four small guns, all on its deck. It fires at whoever is near, or is hurting the ship.' } }),
  hiveark: Object.freeze({
    pdturret: { name: 'Spitter', description: "One of the Hive-ark's rooted acid guns. It goes dark with its section's nerve knot." },
    emitter: { name: 'Veil gland', description: 'One of the pair that keeps the membrane over a section. While one stands, the sacs, nerve knot and spitters there take no damage.' },
    firenode: { name: 'Nerve knot', description: "The knot that drives a section's spitters. Destroying it silences them at once." },
    bay: { name: 'Sac', description: 'It sends out skimmers and fusions, a pair to a root. Burst, it grows back unless its root is burned.' },
    engine: { name: 'Bladder', description: 'One of the bladders that move it. Each one burst slows it and its turn; with all of them burst it stops dead.' },
  }),
});

/** The gantry's own of the role its guns share with the Keep's (`walkergun`). */
const GANTRY_GUNS = Object.freeze([
  { name: "The gantry's beam gun", description: 'It hangs from a rail under the bridge, and slides to the end its sweep will begin from. Shot out, the beam comes no more, and its charge runs up the rail and breaks half of both knees at the end it was at. With it gone the hatches on its back send missiles far off too.' },
  { name: "The gantry's turret", description: 'One at each end of its bridge, over a pair of knees. Shot out, its shells go up and break half of both.' },
]);

function partsOf(id) {
  if (id === 'fortcore') return ['fortfan', 'fortgun'].map((role) => ({ role, ...ENTRIES[role], weaknesses: weaknessesOf(ROLE_STATS[role]) }));
  if (id === 'divercore') return [{ role: 'divergun', ...ENTRIES.divergun, weaknesses: weaknessesOf(ROLE_STATS.divergun) }];
  if (id === 'walkercore') return [['walkerknee'], ['walkergun'], ...GANTRY_GUNS.map((entry) => ['walkergun', entry])].map(([role, entry = ENTRIES[role]]) => ({ role, ...entry, weaknesses: weaknessesOf(ROLE_STATS[role]) }));
  const { shatter, bodies, plating: hide } = ROLE_STATS[id] ?? {}, ships = shatter?.into ?? (bodies ? [bodies.into] : []), plating = hide?.into;
  const roles = [...new Set(id === SHEATH.design ? SHEATH_PARTS.map((p) => SHEATH_ROLES[p.kind]) : id === CRESCENT_PLAN.design ? CRESCENT_PLAN.parts.map((p) => PART_ROLES[p.kind]) : satelliteOf(id) ? satelliteOf(id)[0].parts.map((p) => NAVY_ROLES[p.kind]) : Object.hasOwn(CRUISER_PLANS, id) ? CRUISER_PLANS[id].parts.map((p) => NAVY_ROLES[p.kind]) : bossParts(planOf(id), 0).map((p) => p.role)), ...ships, ...(plating ? [plating] : [])];
  return roles.map((role) => ({ role, ...ENTRIES[role], ...PARTS_OF[id]?.[role], weaknesses: weaknessesOf(ROLE_STATS[role]) }));
}

/** The shares `marks` of a hull in words: "60% and again at 30%", "75%, 50% and again at 25%". */
const marksOf = (marks) => marks.map((m) => `${Math.round(m * 100)}%`).join(', ').replace(/, (?=[^,]*$)/, ' and again at ');

/** What `id`'s page says of parts that harden (parthold.js), and of its own hull where that hardens as they do. */
const partsHarden = (id) => `From sector ${FADES.none + 1} its ${['hull', 'ship'].includes(SIZES[id]) ? 'hull and its ' : ''}parts give way more slowly the harder they are hit at once, and glow orange where you hit them.`;

/** What the page of a ground defence says of its hull (see parthold.js). */
const HARDENS = `From sector ${FADES.none + 1} it gives way more slowly the harder you hit it at once, and glows orange where you hit it.`;

/** What a boss's page says of its hull (see staying.js): that it hardens, how that shows, where it seals, and whether its parts harden (`partly`). */
function stayingOf(id, partly) {
  const bodies = ROLE_STATS[id].bodies, past = ` Past sector ${CURVE_TOP} its own attacks hit harder the further you go.`;
  if (bodies) { // the hull is its bodies': each hardens and seals by itself
    const { marks } = ROLE_STATS[bodies.into], body = ENTRIES[bodies.into].name.toLowerCase();
    return `Under heavy fire a ${body}'s hull hardens: its seams glow, and the harder you hit it the less of each hit gets through. `
      + `At ${marksOf(marks)} of its hull it seals for ${SEAL_TIME} s, and nothing gets through.` + past;
  }
  const phases = BOSS_PHASES[id].slice(1), shows = statsOf(id).class === 'creature' ? 'its hide pales' : 'its seams glow';
  const at = marksOf(phases.filter((p) => !p.shatters && !p.opens).map((p) => p.at));
  return `Under heavy fire its hull hardens: ${shows}, and the harder you hit it the less of each hit gets through. `
    + (at ? `At ${at} of its hull it seals for ${SEAL_TIME} s, and nothing gets through. ` : '') + (partly ? partsHarden(id) : 'The parts of it that break never harden: spend that fire on them.')
    + past;
}

/**
 * Everything the Encounters tab shows about `id`: its name, description and tip; its class, traits, type colour (null
 * for none) and base hull, shield and points (a boss's: its whole pay where it is first found); its weaknesses layer by
 * layer (the matchup table's); what makes a boss's hull last, the parts of anything whose parts harden, or a ground defence (null on the rest); where it is found and from which sector; for a host (a boss, a machine with parts), its
 * parts; and for a kit role, its elites (see eliteOf).
 */
export function encounterFacts(id) {
  if (!isEncounter(id)) throw new Error(`unknown encounter '${id}'`);
  const section = ENCOUNTER_SECTIONS.find((s) => s.ids.includes(id)).title;
  const stats = statsOf(id), found = foundOf(id, section);
  const parts = section === 'Capital ships' || section === 'Cruisers' || satelliteOf(id) || id === 'walkercore' || id === 'divercore' || id === 'fortcore' || (ROLE_STATS[id] && (hostsParts(planOf(id)) || ROLE_STATS[id].plating || ROLE_STATS[id].bodies)) ? partsOf(id) : [];
  const partly = (parts.length > 0 || id in SIZES) && parts.every((p) => p.role in SIZES); // (a satellite's point defence hardens, but not its dishes or its heart)
  const traits = [CLASS_NAMES[stats.class], ...(stats.shield > 0 ? ['Shielded'] : []), ...(stats.explodes ? ['Explodes'] : [])];
  return {
    id, section, ...ENTRIES[id], class: stats.class, traits, color: typeColor(id), hull: stats.hull, shield: stats.shield,
    // a boss's pay grows with the sector (see bosspay.js), and a capital ship's
    points: section === 'Bosses' ? 10 * bossPay(id, found.from) : section === 'Capital ships' ? 10 * capitalPay(found.from) : stats.points,
    weaknesses: weaknessesOf(stats), staying: section === 'Bosses' ? stayingOf(id, partly) : section === 'Ground' && id in SIZES && !parts.length ? HARDENS : partly ? partsHarden(id) : null, found, parts,
    elite: eliteOf(id),
  };
}
