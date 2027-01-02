// One sector's simulation: player, enemies, bolts, asteroids, wreck hulks and big bodies, and in a run the
// sector's waves, its boss and its warp gate. Pure logic — no DOM, WebGL or audio. The view reads state and
// drains events.
import { berthsOf } from './wreckcourse.js';
import { Matrix4, Quaternion, Vector3 } from 'three';
import { createRng } from '../core/rng.js';
import { asNebula } from '../gen/places/nebula.js';
import { planSector, shellOf, CLEAR_RADIUS, STAR_HEAT_RANGE } from '../gen/scene.js';
import { hulkSide, hulkSpheres } from '../gen/hulks.js';
import { LANDER_RADIUS, OVARCH_GROWN, ROLE_RADIUS, planAirfieldFor, planBaseFlak, planLander, planShip, planStation, planVehicle } from '../gen/shipplan.js';
import { BASE_SHIP_PAINT, DEFENCE_PAINTS, DROPSHIP_PAINTS, RAIDER_FINISH, VEHICLE_PAINTS, broodPaint, convoyPaint, fieldPaint, markPaint, pickPalette, hullPalette, starwakeFoePalette, violetPalette, tenderPalette, wornPalette } from '../gen/palettes.js';
import { SIDE_ROLES, buildersOf, planSideShip, withoutBounty } from '../gen/sidekits.js';
import { pickSidePalette } from '../gen/sidepaints.js';
import { CRUISER_PLANS } from '../gen/cruiserplan.js';
import { capture, growthPlan, overgrow } from '../gen/fusion.js';
import { fuse, fusionStats } from './fusion.js';
import { HUSK_OVER, HUSK_SHARE, HUSK_SIZE, WAKE_CAP, WAKE_HULL, WAKE_SCORE, WAKE_TIME, wakeAs, wakesIn } from './wake.js';
import { createErratic, erraticControls } from './erratic.js';
import { markHull, playerLook } from '../gen/playerlook.js';
import { DRONE_RADIUS } from '../gen/droneplan.js';
import { DRONE_STATION, berthOf } from '../gen/shipkit/gunberth.js';
import { addSideCounts, isEncounter } from './encounters.js';
import { bossParts, hostsParts, mountOn } from './bossparts.js';
import { CLAW_HULL, clearField, createSnare, lighten, snapClaw, survivorsOf, tearPoint } from './snare.js';
import { SNARE_MOUNTS } from '../gen/snareplan.js';
import { FIELD_ROOM, ballsOf, clearRound, layDeadShip } from './deadship.js';
import { after, createWreckGuide } from './wreckguide.js';
import { createGreatGuide, hidden } from './greatguide.js';
import { INSIDE_REGEN, createWreckInside } from './wreckinside.js';
import { ATTACK_WIN, BOSS_CLEAR_SHARE, FINISH_SHARE, battlePay, bossPay, capitalPay } from './bosspay.js';
import { ATMOSPHERE, createFlightState, knockFlight, scaledParams, stepAtmosphere, stepFlight, steerTo, forwardOf, rightOf, upOf, CLIMB_MOST } from './flight.js';
import { GAS, SHORE, SURFACE, createTerrain, planSurface, withoutShaping } from '../gen/terrain.js';
import { fieldClearings, planBattlefield } from '../gen/battlefield.js';
import { LARGER, createGroundWar } from './groundwar.js';
import { WAR_WALKER } from './warwalker.js';
import { CRAWLER } from './warcrawler.js';
import { AIR_MOST, OURS_FIRE, OURS_HULL, SALVOS, WIDER } from './warair.js';
import { createFloats, floatRoom } from './gasfloats.js';
import { createDive, createWorks, dealSeats, stepDive } from './gasgiant.js';
import { WORKS_GUARDS, WORKS_RACK, createWorksGuard, hurtOn } from './worksguard.js';
import { BASE_PLAN, DOME_REACH, LEVEL, wallAt } from '../gen/baseplan.js';
import { createProps, fieldChunks } from '../gen/props.js';
import { GROUND_SINK, GUARD_FROM, GUARD_GROW, PAD_RADIUS, PAD_RIM, STRUCTURES, TARGET_GROW, groundRole, livingGround, siteSteps, structureSpheres } from '../gen/sites.js';
import { CONVOYS, convoySiteSteps, planConvoyDistricts, shelterSpheres } from '../gen/convoys.js';
import { createConvoy, poseAt, stepConvoy } from './convoys.js';
import { createWalker } from './walkerfight.js';
import { GRAZER, pairUp } from './grazer.js';
import { AIRFIELD_BIOMES, DECK, MIDDLE, gunsAt, planAirfield, fieldSiteSteps, spotAt } from '../gen/airfieldplan.js';
import { FIELD_ROLES, createAirfield, fieldHull } from './airfield.js';
import { WARDEN, ploughStops, postBy, stationWarden } from './warden.js';
import { plateShare } from './bulwark.js';
import { SKYGUARD } from './skyguard.js';
import { DIGGER } from './digger.js';
import { FLYERS_FROM, FLYER_ROLES, GUNNER, SHUTTER, STRIKER, fillShutter, shutterTakes, thrownWay } from './bloomflyers.js';
import { hasWalker, planBeat, planMarch, shapesFor } from '../gen/walkerpath.js';
import { createDiver } from './diverfight.js';
import { hasDiver, planLoop } from '../gen/diverloop.js';
import { createFortFight } from './fortfight.js';
import { builderOf, hasFort, planFortLoop } from '../gen/fortloop.js';
import { spheresOf } from '../gen/formations.js';
import { inOneGo } from '../core/steps.js';
import { districtClear } from '../gen/districts.js';
import { planLandmark } from '../gen/landmarks.js';
import { planRuins } from '../gen/ruins.js';
import { roomOf, worksOf } from '../gen/places/foundry.js';
import { gravityAt } from './gravity.js';
import { createWell, placeWell, pullOfWells, wellDrag } from './wells.js';
import { createDebris, dropHold, fling, holdDebris, inBall, stepDebris } from './debris.js';
import { clampTakes, stepMaelstrom } from './maelstromfight.js';
import { inTrail, mendIn, newTrail, stepTrail } from './trail.js';
import { createDamageable, applyDamage, clingTo, loseHull, stepDamageable } from './damage.js';
import { breakDark, createDark, heldLit, stepDark, strikeMul } from './dark.js';
import { bossStats, guarding, isGuarded } from './stages.js';
import { openTubes } from './dreadnought.js';
import { createFall, fallHulks, piecePose, rideHulk, stepFall } from './breakup.js';
import { createDeck, parkCraft, stepDeck } from './carrierfight.js';
import { createWings, stepWings, wingsMul } from './swing.js';
import { createStaying, seal, stepStaying } from './staying.js';
import { partHold } from './parthold.js';
import { TARGET_RANGE, closedBy, createTargeting, hurtable } from './targeting.js';
import { effectOf, kindOf, multiplier, sporeKind, structureClass } from './matchups.js';
import { BLOOM_HEAL, ROGUE_BOUNTY, ROGUE_RINGS, OWN_SIDE, SIDES, SIDE_IDS, UNALIGNED, classFor, fireKind, hostile, leanRole, ownSide, wingRefit } from './sides.js';
import { createBaseTerrain } from './baseground.js';
import { GARAGE } from '../gen/garageplan.js';
import { DROPS_MOST, attackPay } from './baseattack.js';
import { FRONT_WIN, frontPay } from './fronts.js';
import { FRONT_PAGE, unitPage } from './warunits.js';
import { tear, tornFrom } from './lander.js';
import { tearLeg } from './stalkers.js';
import { baseThink } from './baseships.js';
import { beginBoth } from './baseboth.js';
import { raidersOf } from './baseroster.js';
import { DOWN_TO, createBaseSpace, overCairn, spaceStart } from './basespace.js';
import { DROPSHIP_FIRE, DROPSHIP_HULL, DROPSHIP_SHIELD } from './basedrops.js';
import { FIGHT_START, createBaseFight, towerFire } from './basefight.js';
import { RAIDER_FIRE, bringsDestroyer } from './baseraiders.js';
import { FLAK_GROUND, SIEGE, fallTo, siegeSpot } from './baseguns.js';
import { APART, FLIER_GAP, NESTS, SPITTERS, createLandingForce, planLanding, planSpots } from './landingforce.js';
import { placeSkyGate } from '../gen/skygate.js';
import { INCURSION_PAY, ROGUE_HELD, alienWorld, bloomHeld, homeGround, raiderSide, rogueHeld } from './territory.js';
import { GROUND } from '../gen/shipkit/ground.js';
import { ATTACKERS, onField } from '../gen/shipkit/vehicles.js';
import { MAX_FIELD_ROOM, fieldRoom, isSquadron, wingOf } from './sectormix.js';
import { isObjective, settleObjective } from './objectives.js';
import { BEACON_ROUTE, TENDER_TOUGH, beaconMission, createBeacon, planBeacon, LIGHT_TIME } from './beacon.js';
import { ATTACK_FLANK, BESIDE, CONVOY_SIZE, FAIR_START, FLANK_AHEAD, FORMATION, laneCourse, laneStart, planEscort, progressOf, routeAt } from './escort.js';
import {
  BESIDE as BY_STATION, DEFEND_TIME, STATION_HULL, STATION_REGEN, STATION_REGEN_DELAY, STATION_ROOM, STATION_SHIELD, STATION_STEPS, TURRET_DAMAGE, TURRET_EVERY, TURRET_REACH,
  STATION_FLIGHT, planDefend, stationHealth, stationSaved,
} from './defend.js';
import { INTERCEPT_TIME, REAR_BEHIND, ROUTE_LENGTH as COURIER_ROUTE, START_OFF, WARP_HOLD, planIntercept } from './intercept.js';
import { applyBreach, breachFactor, breached, chainLinks, createBreach, isBig, stepBreach, structureBig } from './breach.js';
import { HULK_DRAG, HULK_FADE, HULK_FILL, HULK_KICK, HULK_LIFE, HULK_MOMENTUM, MAX_WRECK_HULKS, WRECK_CHUNKS, WRECK_HULKS, createHulk, cutPlan, hulkRadius, wreckClass } from './wreck.js';
import { createProjectiles } from './projectiles.js';
import { reflectBolt } from './reflect.js';
import { createArc } from './arc.js';
import { createMineHunt, hunting } from './minehunt.js';
import { createPasses } from './passes.js';
import { createRicochet } from './ricochet.js';
import { fuseReady, pooledHull, wholeAt } from './shatter.js';
import { ON_AIM, barrel, createPivots, gunCentre, gunPoint, pivotOf, pivotPoint, turnPivot } from './pivots.js';
import { BOXES, LAST_BLAST, SMALL, strikesPart, bears, createPlates, createTurns, dishStands, isDestroyer, plateAt, throughPlate, REACH, isBare } from './destroyer.js';
import { GREAT_MISSILE, OPENS } from './bigmissile.js';
import { RAILGUN, createAttacks, dropAttacks, stepAttacks, stepLeft } from './hegemonyattacks.js';
import { BREACH, SALVO, createAttacks as createSalvos, dropAttacks as dropSalvo, TURNBACK, stepAttacks as stepSalvos, stepTurnback, SNOW } from './destroyercompact.js';
import { createSmallGuns, stepSmallGuns } from './smallguns.js';
import { DRONES, dropDrones, stepRacks } from './deckdrones.js';
import { createPieces, gunGone, hurtPiece, launchPasses } from './pieces.js';
import { createCityTraffic } from './citytraffic.js';
import { createSpatialGrid, segmentSphereHit } from './collision.js';
import { makeSolid, obstacleHit, solidGap, solidOut } from './solids.js';
import { LOOSE } from '../gen/roguesolids.js';
import { MOUNT } from '../gen/shore.js';
import { createRing, heldBy } from '../gen/roguework.js';
import { eachMet, shotChunks } from './broadphase.js';
import { BLADES } from './ironmawfight.js';
import { attackAim, attackTurn, GUARD_TIME, HULL_FLAK, SIDE_FLARES, RAIL, QUARRY_ROLES, aiControls, aiGuns, armsStand, clamped, createAiState, createShoal, curveAhead, dormant, flightOf, leadCurve, leadTarget, leftToYou, spewCount, target as enemyAim, targetable, hunts, preyShip, quarry, LEECH_MAX, MIMIC_GAP, MORTAR_FLASH, ESCORT_REACH, REAVER_ESCORTS, RELAY_FLASH, ROLE_STATS, SHOAL_SIZE, standingPlates, stripSpot, strippable, VEIL_EXPOSE, sideQuarry, visible, interrupt, rideable, KEEL_MINES, STUNNED } from './ai.js';
import { TUNING_DEFAULTS } from './tuning.js';
import { attach, detach, hostsOf, pinLatched, ridersOn } from './latch.js';
import { HYPERSPACE_TIME, arriving, holdCourse } from './hyperspace.js';
import { MINE_DRAG, createOrdnance } from './ordnance.js';
import { bearsDown, clingsFor, jointsOpen, RAY, stepRay } from './devilfishattacks.js';
import { RAY_TEARS, standRay } from './devilfishfight.js';
import { flyRay } from './devilfishflight.js';
import { attacking, breakOpen, changeOf, deadGate, gapTakes, layGate, losePart, scatter, stepGateBody, stepWreck, strays } from './gatebody.js';
import { flyGate } from './gateflight.js';
import { burnGate, ofGate, throughIt } from './gateattacks.js';
import { stepThrown } from './gatebroken.js';
import { lightFire } from './gatehelm.js';
import { SHOWN } from './gateshapes.js';
import { stepGuns } from './gateguns.js';
import { startBurst, stepBurst, BURST } from './ovarch.js';
import { GLOB, stepAcid } from './ovarchfight.js';
import { CRYSTALS, RAM, boosting, breakOff as breakOffPrism, charging, ofPrism, rejoined, stepPrism, struckGlowing } from './prismfight.js';
import { CLING, LOB_PUFF, createCloud } from './cloud.js';
import { createFlares } from './flares.js';
import { createSecondary, lanceDamage, overcharge, resetSecondary, secondaryStats, spendCharge, stepSecondary } from './weapons.js';
import { DEFAULT_LOADOUT, seatOf } from './loadout.js';
import { AGAIN_TURN, AGAIN_WIDE, FALL_TURN, MOTES, emptyShell, layShot, stepShell } from './starfall.js';
import { GOLDEN, SPRAY_BURN_KIND, createPrimary, primaryShot, scatterPattern, stepPrimary, taperAt } from './guns.js';
import { createModule, endModule, moduleStats, relayCooldowns, shieldFor, stepModule } from './modules.js';
import {
  ATTACKS, CALLS, FIGHTERS, STRIKE_FALL, STRIKE_HEIGHT, clampRefusal, createAbility, drainProof, filling, freshMove, holdRefusal, inGout, movingOf, phased, reelIn,
  regrowInto, regrowRefusal, riderRefusal, running, shellLeaves, shoalSpots, siegeBoost, soakBubble, strikePattern, surgePierce, takenMul, wallCrossing, wreckFor,
} from './abilities.js';
import { addOne, carryRefusal, cleanPick, copyCarry, nextPick, spendOne } from './consumables.js';
import { CONSUMABLE_IDS, ITEMS, statsFor } from './arsenal.js';
import { BASE_SHIP, SHIPS, shipStats, startingProgress } from './progress.js';
import { bountyFor } from './twists.js';
import { createCloseCalls } from './closecall.js';
import { TWISTS_APART, createSpaceEvents, drawSpaceEvent, shows, spaceEvent } from './spaceevents.js';
import { BOLT, BOULDER, GEYSER, GUST_PUSH, SPOUT_AGAIN, SPOUT_HURT, SPOUT_LIFT, VENT_CLEAR, boulderRadius, funnelLean, inBolt, inFire, inSpout, inStorm, planHazards, stepHazards, ventLevel } from './hazards.js';
import { SKIMMER_SHOAL, DART_PACK, FINALE_PAY, GRAZERS_FROM, GRAZER_TURNS, ROGUE_PAY, SHORE_CAP, WARDENS_FROM, WARDEN_ODDS, bossGrowth, difficulty, extraGroup, WAVE_WEIGHT, packOf, pickRole, planWaves, roleMix, surfaceMix } from './run.js';
import { HOSTILE_RANGE, planHostile } from './hostiles.js';
import { KITS, gunsAtRank, gunsAtSector, kitLoadout, kitSecondaryStats, kitShot, planKit } from './kits.js';
import { DUEL, duelists, halfWave } from './duel.js';
import { createDuelFight } from './duelfight.js';
import { drawFlight } from './seating.js';
import { offsetOf } from './squad.js';
import { createRivalSquad, squadLost, squadScored, stepRivalSquad } from './rivalsquad.js';
import { ACE_DODGE, ACE_FLYING, aceDodgeAt, fullName, pilotFlying, rivalFlying } from './pilots.js';
import { MATE_HULL, flyingMates, mateArmour, mateShip, mateSpec, rivalToughness, waveWorth } from './squadron.js';
import { CAPITAL_PLANS } from '../gen/capitalplan.js';
import { CAPITAL_GRIND, capitalDrift, capitalHull, clearBroadside, createCapital, hullAvoidance, stepCapital } from './capital.js';
import { sectionDrift } from './capitalbreak.js';
import { createCruisers } from './cruiser.js';
import { createWaveCruiser, leadsLast } from './cruiserwave.js';
import { REACH as CRUISER_REACH, createRogueCruisers } from './roguecruiser.js';
import { FRESH, bountyOf } from './roguecruiserback.js';
import { createRivalSat, lighter, satelliteStand } from './rivalsat.js';
import { RIVAL_SAT_PLANS } from '../gen/rivalsatplan.js';
import { createSatBelow } from './satbelow.js';
import { IN_ALL, IN_THE_GATE, bringsFor, createCrescents } from './crescent.js';
import { BURNS, fromLine, isSpent } from './crescentbeam.js';
import {
  APPROACH, BAY, BAY_VIEW, BAY_WAIT, ESCORT_OUT, ESCORT_SPREAD, FLARE_TIME, FOLLOWER, FOLLOW_BEHIND, FOLLOW_CLEAR, HAUNT_OUT, IDLE_PARTS, LAUNCH_GAP, LAUNCH_RIPPLE, LINED_UP, RAID_AHEAD, REPAIR_TIME, RETREAT_AT, ENGINE, SCRAMBLE, HIVE_FOLLOWER, SECTION_ROLL, TURRET, behindDoor, crippled, driveOf, keeperOf, open as openPart, paidParts, raidJob, scrambleOf, sectionOf, settle, stepsOf, works,
  shielded,
} from './capitalraid.js';
import { WHOLE_PERKS, brokenBy, meetShip, readyShip } from './capitalstate.js';
import { createGuards } from './capitalguard.js';
import { createCrew } from './capitalcrew.js';
import { createOwn, wear } from './capitalown.js';
import { MORE_BOMBERS, MORE_RAIDERS, bought, createOldShip } from './oldship.js';
import { setFor } from './boltarmour.js';
import { FORGE, isFinisherPart, openFinisher } from './finisher.js';
import { createHive, mendPlace } from './hiveark.js';
import { createHiveHome } from './hivehome.js';
import { doorShut, jamDoor, openDoor, stepDoors } from './capitaldoors.js';
import { SHELL_DAMAGE, SHELL_THROW, shellStrike } from './broadside.js';
import { BROADSIDE_FLAK, shellLife, takeShell } from './dreadnought.js';
import { blowFrame, deckPace, fireArsenal, torpedoTears } from './arsenalfight.js';
import { endFalses, stepFalses } from './ghostfalse.js';
import { GHOST_PILOT, GHOST_TEARS, breakVeil, fireGhost, noteGhostHit, outOfPhase } from './ghostfight.js';
import { lastBursts } from './bargebreak.js';
import { beamOn, stepBarge } from './bargefight.js';
import { yetToCome } from './bargehatch.js';
import { plateTakes } from './bargeriot.js';
import { stepSound } from './organfight.js';
import { BALL, bubbleTakes, firstTime, stepStorm } from './stormfortfight.js';
import { stepLines } from './lineshot.js';
import { BROADSIDE_DAMAGE, MAX_CAPITALS, armHull, fightHeading, fightPace, stepCapitalFight } from './capitalfight.js';
import {
  BATTLE_APART, BATTLE_BESIDE, DESTROYERS_AT, DESTROYER_WEIGHT, destroyersOf, BATTLE_ESCORT, BATTLE_ESCORT_OUT, BATTLE_ESCORT_SPREAD, FLEET_FIRE,
  OPENING_BAY, PART_REGEN_DELAY, SCATTER_GAP, YOUR_FIRE, battleDesign, gunScale, perkHull,
} from './battle.js';
import { ARRIVE_OUT, HOME_TIME, SQUADRON_AT, SQUADRON_MOST, STRIKER_FIRE, createStrike, enemySquadron, strikeQuarry } from './enemysquad.js';
import {
  FLEET_OUT, FLEET_OUT_MOST, HEAVY, makeRoom, createTask, createWar, fleetGroups, groupGap, loseShare, onDuty, postOf, rejoin, stepTasks, wasHit,
} from './fleetjobs.js';
import { WAVE_BEHIND, WAVE_HULL, WAVE_OVER, WAVE_SPREAD, calls, pierce, waveFor } from './extrawave.js';
import { LOOK_EVERY, THINK_EVERY, TURNING_POINT, broke, createCommander, order, viewOf, watch } from './commander.js';
import {
  FREIGHTER_FLIGHT, FREIGHTER_HULL, FREIGHTER_OFF, FREIGHTER_REGEN, FREIGHTER_REGEN_DELAY, FREIGHTER_SHIELD, JUMP_TIME, RAID_BEHIND,
  freighterControls, planCall, planDistress, rescueFor,
} from './distress.js';
import {
  DODGE, DODGE_GREEN, ELITE_WING_HULL, ELITE_WING_SHIELD, MAX_WING, WING_GUN, WING_HULL, WING_REGEN, WING_REGEN_DELAY, WING_SHIELD, createFlying, createMind, dockControls, dodgeControls, foeOf, hasPrey, homeOf, huntable, nerveGone, planWing, rivalThink, think,
  wingControls, wingGrowth, wingShip, bulk,
} from './wing.js';
import { broodWave, createSeedDrops } from './brood.js';
import { createBroodWing, sporeWing } from './broodwing.js';
import { createLead, createTurn, inSquad, noteKill, noteShot, stepTurns } from './pairs.js';
import { HURT_SHARE, KILL_COUNTS, LAST_HULL, RADIO_GAP, createRadio } from './radio.js';
import { createOnAir } from './voices/onair.js';
import { createVoyage } from './voyage.js';
import { ROOM as STANDOFF_ROOM, clearOfShips, createStandoff, layStandoff, offLine, planStrikes, standoffMission } from './standoff.js';
import { BEHIND_ROUND, BEHIND_YOU, provoke } from './storystrikes.js';
import { ARC, STRIKE } from './starwakeanswers.js';
import { BREATH } from './starwakebreath.js';
import { TWIN, twinPilot } from './starwakeagain.js';
import { BURSTS as STAR_BURSTS, CHARGES } from './starwakestars.js';
import { AHEAD as STAR_AHEAD, FLIES as STAR_FLIES, HIT as STAR_HIT, HULL as STAR_HULL, PILOT as STAR_PILOT, SIZE as STAR_SIZE, STARWAKE, createStarwakeFight, starwakeMission } from './starwakefight.js';
import { THE_GATE_AHEAD, createLastSector } from './voyageend.js';
import { STARWAKE_SEED } from './storycard.js';
import { LEVEL as WATCH_LEVEL, ROAD, STANDS, THORNS, TOUGH as WATCH_TOUGH, createLastWatch, watchMission } from './lastwatch.js';
import { LAYS, SLUG, NAMES as GUARD, PILOT as OLD_GUARD, SHIP as GUARD_SHIP, createPost, kitAt, postTakes, postTurns, shipOf as guardShip } from './oldguard.js';
import { HULL_ROOM, HULL_TOUGH, clearOfHull, createWound, planWound, woundMission, woundStart } from './wound.js';
import { createGangs } from './roguegangs.js';
import { createYards } from './yards.js';
import { createShoreWaves } from './shorewaves.js';
import { DRAWN_RADIUS, tankerSolids } from '../gen/shipkit/freighters.js';
import { createWreckCrews } from './wreckcrews.js';
import { gateMends } from './litgate.js';
import { NO_AID, createAid } from './aid.js';
import { answeredRoom, createOrders, extraShips, liftControls } from './bayorders.js';
import { createRepairs } from './battlerepairs.js';
import { healParts, soundAsIs } from './partsheal.js';
import { createRescue } from './rescue.js';
import { NO_PARLEY, createParley, yoursToAnswer } from './parley.js';
import { DRONE, PACK_SOURCE, createPack, createPackState } from './pack.js';
import { mateOf, noteHarm, spend } from './bossquarry.js';
import { WAYS, createDroneSwarm, wayOf } from './droneswarm.js';
import { TWO_GUNS, createTwoGuns } from './twoguns.js';
import { GUARD_TOUGH, HELP as GUARD_HELP, createGuardHelp } from './guardhelp.js';
import { ROCKETS, stepDrive } from './groundcrew.js';
import { rocketOf } from './rocketsalvo.js';
import { FLAK_WALL, POPUP } from './groundguns.js';
import { SMOKE_BOMB, SMOKE_TELL, createSmoke, inSmoke, openCloud, stepSmoke } from './smoke.js';
import { TURRET_SOURCE, createBatteries, createBatteriesState, mayFire } from './batteries.js';
import { RACK_SOURCE, createRack, createRackState, grownSet } from './rack.js';
import { blowAt, remembers } from './memory.js';
import { NEMESIS, oaths } from './story.js';
import { NO_AIR, asking, killsOf, aboutRival, noticed } from './voices/facts.js';
import { createDome, liveSources, powerLost, stepDome } from './domes.js';
import { meets, strainStop } from './stops.js';
import { createWall, ontoSheet } from './walls.js';
import { jumpsTo } from './arcgun.js';
import { CALL_HOME, COVER_CONE, COVER_DAMAGE, COVER_EVERY, COVER_IDLE, COVER_REACH, HURRIED_REPAIR, SQUAD, YOURS_AHEAD, capitalOf, clearOfEnemies, homeRows } from './yourcapital.js';
import {
  BEAMS, BOSS_ARMOR, BOSS_PHASES, CARRIER_FIGHTERS, GUARD_TEARS, SQRT3, awayFrom, bodily, bossForm, isShut, phaseReached, shutInto, solidContact, createMount,
  emitterOf, mawOf, hullBounds, hullEntry, hullGap, hullOf, hullPoint, nearHull, phaseOf, pin, riding, shipGap, shipHit, shotRadius, solidsAlong,
  toLocal,
} from './boss.js';
import {
  BAY_TIME, FLING_SPEED, GLIDE_TIME, LAND_SPEED, LAUNCH_GUARD, approachOf, bayCrossed, bayOpen, besideBay, deckLocal, deckPose, depthOf, docksOf, holdsAboard, inBay, startGlide, stepGlide, takesIn,
} from './landing.js';

export const EVENT_TYPES = [
  'destroyerIn', 'destroyerBare', 'destroyerDisarmed', // an enemy's destroyer is on the field, two plates of one of its sides are gone, its gun or dish is off
  'destroyerCharge', 'destroyerHush', 'destroyerRing', // the Hegemony's destroyer's seismic charge (seismic.js) rolls off its stern, its fuse is out, and its ring goes out
  'yourSat', // your satellite over your base (satellite.js), by `what`: it is 'struck' by their cruiser or 'broken', its 'shield' is back, it 'mends' a ship, a berth is 'free' for you, you have 'docked', its great gun is 'ready' or 'fires', it 'wakes' from its searing, it has 'held'
  'satSees', 'satCalls', 'satSilenced', 'satMends', 'satPart', // a navy's satellite over a planet (rivalsat.js): it has seen you, calls, has lost its dish, takes a raider in, has lost a part
  'satBelow', // …and that satellite over the ground under it (satbelow.js), by `what`: it stands 'above' you, is 'dark' (its gun gone) or 'falls'; it 'marks', 'fires', 'lands', has 'lost' a shot or 'spent' its last; its wreck has 'struck'
  'walker', // a planet's great walker's (walkerfight.js): `what` of it
  'diver', // an ocean's diving warship's (diverfight.js), likewise
  'fort', // a sky fortress's (fortfight.js), likewise
  'shellLands', // a tank's shell between two armies (groundwar.js), on a hull or the ground
  'rails', // great rockets' (vehicles.js): `what`: they rise, or the pair goes up on them
  'greatRocket', // one of them leaves
  'warArc', // an arc gun's horns: `what`: they fill, they strike, they die
  'placeTaken', // of two armies' five (groundwar.js): `n`, and `by` whom
  'warWave', 'warOver', // …the breath before wave `wave` of army `by`; it is won or lost (`how`)
  'shot', 'hit', 'explode', 'spawn', 'despawn', 'asteroidBreak', 'asteroidSpawn',
  'playerHit', 'shieldDown', 'arc', 'ricochet', 'playerDestroyed', 'boundary', 'waveStart', 'waveClear', 'gateOpen', 'warp',
  'kill', 'sectorClear', 'drop', 'pickup',
  'sheath', // the rogues' cruiser (roguecruiser.js), by `what`: it 'comes', it 'opens' its fins, its skin is 'home', it 'launch'es, a fin's 'jet' lights (`push`, 0 to 1: how hard), it 'leaves' hurt and is 'gone'; its attack `attack` 'warns' (for `time` s; `mate`: at that one of your wing), then a line of it 'strikes' (from `gun`, -1 its nose, for `time` s), it throws 'thorns', looses its 'rockets' or begins to 'spit', or it 'stops' with nothing fired; its lightning 'shocks' `who`
  'cruiserIn', 'lampTurns', 'crescentIn', 'crescentLeaves', 'thornsLit', 'thornsThrown', 'lineThrown', 'lineHeld', 'lineLost', 'cradleShut', 'raiderOut', 'raiderClear',
  'starwakeNext', 'starwakeOver', 'starwakeAboard', 'starwakeTurns', 'starwakeJoins', 'starwakeBreath', 'starwakeCasts', 'starwakeRuns', 'starwakeLoose', 'starwakeWindow', 'starwakeShell', 'starwakeAgain', 'starwakeCommunion', 'starwakeHint', 'starwakeHome', 'starwakeJump', 'starwakeWreck', 'starwakeFalters', 'starwakeClamp', 'starwakeDash', 'starwakeGoes', 'starwakeRam', 'starwakeLight', 'starwakeBare', 'starwakeArm', 'starwakeBoost', 'starwakeSpent', 'starwakeWinds', 'starwakeCloak', 'starwakeSears', 'starwakeStops',
  'digger', // the Bloom's (digger.js), by `what`: it 'rolls', 'tips', 'cuts', is 'under', the ground 'breaks' over it, it 'rises', 'drills', is thrown 'out', 'stands' there, 'dies'
  'skyguard', // the Bloom's (skygun.js), by `what`: 'lights' (its gun: 0.8 s before it fires)
  'bulwarkFlares', 'bulwarkMissile', 'bulwarkHit', 'broodStirs', 'broodOut', 'crescentTurns', 'crescentWinds', 'crescentFires', 'crescentSpent',
  'domeHit', 'domeBreak', 'domeBack', 'domeDown', 'wallHit', 'wallBreak', 'wallUp',
  'lock', 'paint', 'overcharged', 'missile', 'ordnanceHit', 'beam', 'destroyerRail', 'destroyerSlug', 'destroyerCradle', 'destroyerHatches', 'destroyerDish', 'missileTurned', 'destroyerSnow', 'destroyerRack', 'destroyerDrones', 'missileOpens', 'missileLeaps', 'intercept', 'flakFire', 'flakMark', 'flakWall', 'weld', 'trailMend', 'trailShake', 'smokeMark', 'smokeFire', 'mortarFire', 'podFire', 'spores', 'refract', 'burst', 'mineDrop', 'mineArm', 'mineWake', 'emp', 'module', 'cloak', 'wings', 'flares', 'flareOut', 'breach',
  'strikeCue', 'strike', 'gunnerLamps', 'shutterRuns', 'shutterOpens', 'throwBack', 'shutterFills', 'shutterFed', // the Bloom's middle-sized flyers' (bloomflyers.js)
  'consumable', 'consumableRefused', 'supply', 'sporeBurst', 'brood',
  'oldShipUses', 'raiderPlateOff',
  'pulledBack', 'sheltered', 'foundryIdle', 'plateOff', 'veiled', 'falseOrder', 'orderAway', 'orderRefunded', 'enemyAnswers', 'rivalHeals', 'podAboard', 'podFetched', 'shuttleLost',
  'ability', 'abilityRefused', 'arcBurst', 'blink', 'clamp', 'strikeMark', 'aegis', 'barrierStop', 'ram', 'screenShot', 'siegeLock', 'starfall',
  'riderLaunch', 'wreckRaised', 'shoalCall', 'calledGone', 'regrow', 'acidGout', 'burning', 'shedSkin',
  'klaxon', 'doorsJammed', 'frameBlow', 'rocketLane', 'storm', 'organ', 'barge', 'worksGuard', 'ray', 'ghost', 'greatgate', 'glint', 'lockWarn', 'empWind', 'kitModule', 'eliteArrive', 'aceArrive', 'pilotArrive', 'pilotDown', 'pilotPulls', 'pilotOut', 'flightBreaks', 'oath',
  'snipe', 'bossWarning', 'bossArrive', 'swarm', 'capitalIn', 'capitalArrived', 'groupAway', 'reservesOut', 'extraWave', 'finisherOpen', 'shellTorn', 'shellFlash', 'relight', 'shellAway', 'shellStrike', 'capitalFinished', 'capitalJumpOut', 'capitalCrippled', 'capitalRaid', 'decoysOut', 'flaresOut', 'dronesMended', 'salvaged', 'fighterRetreat', 'fighterDocked', 'fightersLost', 'alarm', 'bayFlare', 'sectionShield', 'sectionDark', 'repairDone', 'repairLost', 'repairStopped', 'rootExposed', 'rootBurned', 'sacRegrown', 'battleOpen', 'battleOver', 'fleetOut', 'broadside', 'broadsideHit', 'coreExposed', 'capitalDown', 'capitalBlast', 'capitalBreak', 'lampBurn', 'cruiserCharge', 'shotSpoiled', 'cruiserDown', 'cruiserOut', 'sectionGone', 'landing', 'landed', 'launch', 'bayClear', 'bayRefused', 'refit', 'bossPhase', 'bossSeal', 'bossUnseal', 'lastStand', 'bossShatter', 'lockingUp', 'bossFuse', 'maelstrom', 'debrisFling', 'debrisStrike', 'debrisBreak', 'hulkCrush', 'scramble', 'beamCharge', 'gunsLaid', 'birth', 'clutch', 'acidVolley', 'acidMark', 'acidJets', 'sacTell', 'sacBurst', 'prismLance', 'facets', 'crystals', 'boost', 'ramTell', 'covering',
  'railCharge', 'railLock', 'gearJam', 'chew', 'stripped', 'reaverArrive', 'spew', 'bladeSpin', 'bladeThrow', 'bladeHit', 'bowOpen', 'jawsOpen', 'jawsSlam', 'haul', 'spewGather',
  'tractorCue', 'tractor', 'tractorMiss', 'tractorBreak',
  'leechLatch', 'leechShed', 'riderLatch', 'riderShed', 'riderTurn', 'riderFree', 'riderFuse', 'misfire', 'shockRing', 'mimicWake', 'shoalRun', 'ward', 'contact', 'sawRev',
  'closeCall', 'wreckGunWakes', 'grazerRise', 'wardenRises', 'wardenLamps', 'airfieldScramble', 'airfieldLaunch', 'airfieldRun', 'airfieldBurst', 'yardDown', 'pieceOff',
  'traffic', // a city's: what a shot or your ship did to one of its craft (citytraffic.js)
  'geyserTell', 'geyser', 'gustTell', 'gust', 'spout', 'boltTell', 'bolt', 'tooDeep', 'rockTell', 'rockfall', 'rockLand',
  'targetDown', 'vehicleEscaped', 'objectiveDone', 'dropship', 'dropshipDown', 'pod', 'landerShield', 'landerTorn', 'legTorn', 'crawlerTorn', 'stalkerBail', 'stalkerJets', 'stalkerCrouch', 'stalkerLeap', 'stalkerLand', 'beachhead', 'nestBurning', 'nestLost', 'groundLost', 'lowFlight', 'descent', 'atmosphere', 'structureDown', 'bounty',
  'helpCall', 'helped', 'rescue', 'tailWarned',
  'quarterAsked', 'quarterGiven', 'quarterRefused', 'calledOut', 'challengeTaken', 'challengePassed', 'challengeOff', 'challengeWon', 'rivalHolds',
  'warpIn', 'arrived', 'wingOut', 'wingLeaving', 'wingDown', 'allyRetreat', 'allyDocked', 'allyLaunched', 'callout', 'recording',
  'distress', 'freighterSafe', 'freighterLost',
  'tenderArrive', 'tenderDocked', 'beaconStall', 'beaconLit', 'woundTorn', 'huntersBehind', 'droneMend', 'crewMend', 'twinBlast',
  'convoyArrive', 'convoySafe', 'convoyThrough', 'convoyLost',
  'standoffStrike', 'standoffWarn', 'standoffLost', 'standoffWon',
  'holdPost', 'guardBeaten', 'guardFree', 'thornWind',
  'courierArrive', 'courierCharge', 'courierDown', 'courierJump',
  'garage', 'formUp', 'duelOver', 'droneDown', 'wakeClaim', 'wakeRise', 'wakeStop', 'boostRefill', 'tendril', 'tendrilSlip', 'gunTaken', 'rogueRaid', 'gangStir', 'gangAway', 'haulerStopped', 'stationWarn', 'stationHeld', 'stationLost', 'standDown', 'baseBroken', 'baseStruck', 'cruiserAbove', 'baseRise', 'baseShipHome', 'dropshipPast', 'bothCrossed', 'squadAlone', 'baseSpared', 'towerWarn', 'towerLeft', 'lastFliers', 'waveNext', 'dropEscort', 'armourRaid', 'bombRun', 'gunsLay', 'landingSoon', 'raidSoon', 'postRaid', 'postHeld', 'postShield', 'postLift', 'baseShips', 'towerDown', 'baseBlast', 'baseFell',
];
export const MAX_ENEMIES = 8;
/** The most enemies any field holds at once: MAX_ENEMIES and the most room a sector adds (see sectormix.js). */
export const MAX_FIELD = MAX_ENEMIES + MAX_FIELD_ROOM;
const ESCORT_SPAWN = 30; // a Reaver's escorts spawn this far off its flanks (see spawnEscorts)
const ARRIVE_GAP = 40;   // a raid's Reaver arrives this far off what it has come to strip (see arriveBeside)…
export const ARRIVE_NEAR = ESCORT_REACH + 50; // …at least this far from you: out of its group's reach, so it sets to work first
/** Rock hit points per radius^1.5: the smallest rock breaks in one pulse shot, the largest in about fifty. */
export const ROCK_TOUGHNESS = 1.6;
/** A sector: seconds of quiet on arrival, and between waves. */
export const ARRIVE_TIME = 3;
export const BREATHER = 4;
const EDGE_LEAST = 900, EDGE_COVER = 25; // the rogues' cruiser lies dark on the edge at least so far from where you start, behind a body or a rock of at least that radius (see edgeSpot)
const STIR_HULL = 0.7; // under this much of your hull you are worn, and it wakes (see stirCruiser)
const BEHIND_LEAST = 300, BEHIND_MOST = 900, BEHIND_OF = 5, BEHIND_APART = 40; // in the rogues' space a group comes from behind a great piece so far from you, one of the nearest few with no ship still so near the spot (see findBehind)
const GROUP_GAP = [1, 2];          // a wave's groups come this far apart (seconds)…
/** …and while a relay (any role that `calls`) stands: the breather passes in this long, groups come this far apart… */
export const RELAY_BREATHER = 1.5;
export const RELAY_GAP = Object.freeze([0.6, 1]);
/** …each wave brings one more group, and in the boss stage it calls a dart pack this often while there is room. */
export const RELAY_PACK_EVERY = 20;
/**
 * Needlefins take one ship's room toward MAX_ENEMIES for every FINS_PER_SLOT of them, rounded up (a shoal of six, two;
 * a lone fin left, one), and at most MAX_SHOALS shoals live.
 */
export const FINS_PER_SLOT = 3;
export const MAX_SHOALS = 2;
/** A fin touching the player on a run nips for this (times the damage scale), once a run. */
export const FIN_NIP = 4;
const FIN_GAP = 1.5;           // …touching: this close to the hull
/** The warp gate opens this far from the player, with this radius, and this far clear of rocks and hulks. */
export const GATE_AHEAD = 400;
const FALSE_SHOTS = 160; // a Ghost's false ghosts have no more shots in the air
export const GATE_RADIUS = 30;
export const GATE_CLEAR = 60;
/**
 * Scoring: points per kill times the combo, which rises by one per kill inside the window, up to ×8. A boss and its
 * parts are paid apart (see bosspay.js): their POINTS only split their share of the boss's pay between them.
 */
export const POINTS = Object.freeze({
  dart: 100, strafer: 150, grazer: 150, rammer: 120, sniper: 175, minelayer: 150, courier: 400, frigate: 200, shielder: 200, gunboat: 300, destroyerhegemony: 380, destroyercompact: 380, warden: 300, aegis: 350, aegisring: 100, tether: 375, tetherarm: 75, pulsedrone: 180, scavenger: 220, buzzsaw: 160,
  carrier: 2000, droneswarm: 0, commanddrone: 800, flagdrone: 1600, turret: 100, deckgun: 100, hangar: 250, dreadnought: 2500, vent: 250, broadside: 150, slab: 250, rack: 250, arsenal: 2500, frame: 250, hatch: 150, rockets: 150,
  leech: 90, rider: 140, jelly: 160, spore: 20, mimic: 200, devilfish: 3000, rayhorn: 200, raywing: 200, raytail: 200, greatgate: 4000, gatebow: 250, gategun: 200, gatehood: 100, gatehorn: 250, gatepetal: 50, gateeye: 0, gateheart: 0,
  generator: 300, airfield: 300, reactor: 1800, flak: 250, hive: 350, // (a yard's reactor, one of two or three, pays for its guns too, most of which die with it unpaid, so that the shore pays what another ground does)
  dropship: 450, burner: 250, // the landing force on a Bloom pilot's own ground
  spitter: 250, eggsac: 350, // an alien world's flak gun and hive, paid as they are
  battery: 275, beamtower: 300, mortar: 250, pointdef: 200, radar: 300, popup: 275, flakbattery: 350, rocketcarrier: 325, fieldgun: 275, repairrig: 300, smokegun: 275,
  vehicle: 300, // an attacker's on your base's ground
  shellpod: 150, bell: 75, bulwark: 225, digger: 200, skyguard: 210, // the Bloom's there: four soldiers to one of those, and three
  truck: 300, railcar: 300, crawler: 300, // a convoy's vehicles (one escaped pays nothing)
  relay: 300, tender: 250, needlefin: 30, veilwing: 260, barbshell: 220, skimmer: 60, striker: 260, gunner: 300, shutter: 260, stormfort: 3000, stormcoil: 200, speargun: 150, stormrod: 0, falseghost: 0, deckdrone: 0, marker: 100, barge: 3000, rocketdrum: 150, catchbeam: 200, scrapbank: 120, organ: 3500, organgun: 100, organsat: 0, organbay: 0, fork: 150, anvil: 300, ghost: 2500, nose: 200, drive: 200, veilmast: 150, tailgun: 150, ovarch: 3500, plate: 150, gland: 250, prism: 4000, lancer: 300, guard: 300, splinter: 300,
  ironmaw: 4500, capacitor: 200, pulser: 100, launcher: 150,
  maelstrom: 3200, clamp: 250,
  reflector: 200,
  reaver: 400, scrap: 50, // the rogues' frigate, above a gunboat; a plate it bolted on
  pdturret: 60, terracegun: 150, bay: 300, engine: 300, emitter: 250, firenode: 400, coolant: 200, // a capital ship's parts, paid as a boss's are (see capitalPay)
  crawlerrack: 0, crawlergun: 0, // a command crawler's (warcrawler.js), which pay nothing
  lampgun: 150, breech: 500, recoilram: 250, keellens: 0, satdish: 0, satheart: 0, linewinch: 150, sterngate: 150, hornpeak: 50, sterndrive: 50, // a cruiser's (see cruiser.js, crescent.js)
  sheathfin: 50, sheathgun: 40, sheathpoint: 30, sheathpeak: 30, sheathengine: 40, // …the rogues' (roguecruiser.js), 600 in all
  coupling: 0, forge: 0, // its finisher's: the finishing bonus pays for them (see finisher.js)
  root: 0, // a Hive-ark sac's, bared: its sac paid
  wingman: 150, // a wingman the Bloom has fused (see fuseHost), paid as the fighter it now is: a strafer's; yours pays nothing
  rival: 165, // a named rival (see addRival), kitted, so at ELITE_POINTS: what a named pilot paid as a lone elite, on average over the roles they flew
});
/** After the last wave, the boss arrives this long after its warning. */
export const BOSS_DELAY = 4;
/** On a surface in a run, destroying every ground target pays this × the sector. */
export const SURFACE_BONUS = 400;
/** What a part shot off a standing destroyer pays, by what it does (the others nothing), flat: no combo, and it raises none. */
const PART_POINTS = Object.freeze({ dish: 60, rack: 30, plate: 20 });
/** The most ground targets a surface has. */
export const MAX_TARGETS = 6;
/** On a surface, each full second flown under LOW_HEIGHT over it at over LOW_SPEED of top speed pays this × the combo. */
export const LOW_POINTS = 20;
const LOW_HEIGHT = 40;
const LOW_SPEED = 0.7;
export const COMBO_WINDOW = 3;
export const COMBO_MAX = 8;
/** A cleared sector pays this × its number, and again this × its number when the hull took no damage. */
export const CLEAR_BONUS = 500;
export const FLAWLESS_BONUS = 300;
/** Drops: a player kill leaves a hull patch or a credit chip this often; they fade after DROP_LIFE seconds. */
export const DROP_HULL = 0.10;
export const DROP_CHIP = 0.12;
export const HULL_PATCH = 0.15; // of the maximum hull
export const CHIP_CREDITS = 25;
export const DROP_LIFE = 20;
export const MAGNET = 50;       // a drop this close is pulled to the ship
export const MAX_PICKUPS = 12;

// Twists (see twists.js), in a sector's space legs.
export const ION_REGEN = 0.5;     // an ion storm: the shield recharges at this share of its rate
export const DERELICT_HULL = 3;   // a derelict's drop is a hull patch one time in this many, else a credit chip
export const SALVAGE_DROPS = 2;   // a salvage field: kills drop this many times as often, as do consumables from elites and derelicts…
export const SALVAGE_EVERY = 6;   // …and a piece of salvage drifts in this often (seconds) through the waves…
const SALVAGE_NEAR = 70;          // …this far from the ship…
const SALVAGE_FAR = 120;
const SALVAGE_DRIFT = 20;         // …closing on it at this speed
// Consumable drops, each decided and its kind drawn (evenly from the list) on the sector's own `supply drops` stream:
export const ELITE_SUPPLY = 1 / 3;    // an elite or an ace leaves one this often beside its chip…
export const DERELICT_SUPPLY = 3 / 8; // …a derelict's drop that would be a chip is one this often (a quarter of them)…
export const SALVAGE_SUPPLY = 1 / 6;  // …and a piece of drifting salvage is one this often
const AMBUSH_GAP = 0.4;           // an ambush: its first wave's groups arrive this far apart, from either side
/** In Bloom space a group planned as a clump (see run.js planWaves) comes this soon after the one before it. */
export const CLUMP_GAP = 0.25;
export const ELITE_HULL = 2;      // an elite wave's enemies have this many times the hull, shield and flesh
/**
 * A bounty's ace has this many times the hull and shield of its role, by role: a gunboat's lower than the rest's, its
 * dodging doing more for it than the hull did (the bounty ace design, §4; measured in tests/aces.test.js).
 */
export const ACE_HULL = Object.freeze({ gunboat: 2.8, frigate: 4, sniper: 4, strafer: 4 });
/** An ace's kit primary deals this many times what the enemy kit rule gives its role: what dodging costs its aim, won back. */
export const ACE_FIRE = 1.5;
/**
 * A gunboat ace's hull and fire in the sectors where its dodge is still coming in (before pilots.js ACE_DODGE `full`): it
 * keeps the hull its dodge does not yet replace, and its gun is held down, as an ace that dodges less lands more.
 */
export const ACE_EASED = Object.freeze({ hull: 4, fire: 0.8 });
const eased = (role, s) => role === 'gunboat' && s < ACE_DODGE.full;
/** What an ace of `role` in sector `s`, its place on the difficulty curve, multiplies its role's hull and shield by, and its kit's fire. */
export const aceHull = (role, s) => (eased(role, s) ? ACE_EASED.hull : ACE_HULL[role]);
export const aceFire = (role, s) => (eased(role, s) ? ACE_EASED.fire : ACE_FIRE);
/** A named pilot's ship downed by a hit of at least this share of its hull broke up at once; any other burned. */
export const BREAKUP_SHARE = 0.35;
/**
 * A rival (the rival flights design, §4) fires their kit primary by the enemy kit rule (kits.js kitShot: KIT_DPS, the
 * homing cut) on the `rival` role's own fire rate (ai.js ROLE_STATS), times this: measured in tests/rivals.test.js.
 */
export const RIVAL_FIRE = 1;
/** A rival flight of one arrives this far ahead of the group it joins (see spawnPlanned), at its head… */
export const FLIGHT_AHEAD = 40;
/** …two or more, as a squad in formation, its leader this far beside that group. */
export const FLIGHT_BESIDE = 160;
/** …and one brought with no place named (the console, see spawnFlight) this far ahead of you. */
const FLIGHT_AHEAD_OF_YOU = 500;
/** A formation's place with nowhere clear is taken this far above the leader's, a place each, so no two ships share one. */
const FLIGHT_STACK = 14;
/** A rival's fire on your side's wing does this share of its damage: their sector's growth is not your mates' (the squadron duel design, §3). */
export const RIVAL_ON_MATE = 0.5;
export const ELITE_POINTS = 2;    // an elite scores this many times its role's POINTS…
export const ACE_POINTS = 3;      // …and an ace this many (both before the combo); each always drops a credit chip
export const WING_SHARE = 0.25; // a kill by the wing pays this share of its points, with no combo (all of them in a squadron sector)…
const WING_BOUNTY = 0.5;   // …and an ace it kills this share of its bounty
                                  // (an elite here is a kitted ship: a creature in an elite wave gets only ELITE_HULL)
export const RAIL_GLINT = 0.4;    // a kit rail driver glints this long before its slug leaves
// When a kitted ship fires a kit secondary (stepEnemyKits, at you; stepWingKits, an elite wingman at its enemy, with no
// wind-up; a sniper's lance and a frigate's missiles go on their acts):
export const KIT_GAP = 1.5;       // one kit secondary this often at most: the enemy elites take turns (an ace and a wingman wait on their own)
const SEEK_RANGE = 600;           // a seeker or swarm locks or paints its prey this close…
const SEEK_CONE = 30;             // …within this many degrees of its nose
const FLAK_RANGE = 400;           // flak, at its prey this close…
const FLAK_CONE = 10;             // …this nearly dead ahead
const BROADSIDE_FLAK_SIZE = 2.4;  // a Dreadnought's flak shell is drawn this many times another's size, to be told from its shells
const MINE_BEHIND = 250;          // a mine, for its prey this close behind
const EMP_IN = 0.8;               // an EMP winds up once its prey has been inside this share of its radius…
const EMP_DWELL = 0.5;            // …this long; the wind-up lasts…
const EMP_WIND = 1;               // …this long before the pulse
// A kit's module (kits.js KIT_MODULES), run by stepKitModule, and an ace's shield (ACE_SHIELDS; the nova's burst in hurt):
const REPAIR_AT = 0.5;            // repair starts once its hull is down to this share
const REFRACT_LIFE = 2;           // seconds a bolt a refractor shield turned back flies
const OVERDRIVE_RANGE = 500;      // overdrive starts with its prey this close inside SEEK_CONE
export const NOVA_SCALE = 0.5;    // a kit nova's burst deals this share of the item's damage (times kitDamage)
export const ELITE_THROWS = 2;    // a flares module's throws: an elite's…
export const ACE_THROWS = 3;      // …and an ace's, never recharged in the sector
const FLARE_COUNT = 3;            // an elite's throw is this many flares…
const FLARE_GAP = 8;              // …at least this far apart (a flare burns 4–6 s)…
const FLARE_WARN = 1.6;           // …once one of the other side's homing missiles is this many seconds from it…
const FLARE_REACT = 0.3;          // …and has been for this long
const FLARE_RESERVE = ITEMS.flares.l5.count; // an elite's throw leaves this many flare slots free: the player's biggest throw
/** Each role's kit items its own act fires (the sniper's snipe, the frigate's launch), not stepEnemyKits. */
const ACT_ITEMS = Object.freeze({ sniper: ['lance'], frigate: ['seeker', 'swarm'] });
/** The aces a bounty is put on. */
export const ACE_NAMES = Object.freeze(['VEX', 'SABLE', 'KORRIN', 'MARROW', 'ASHKA', 'TALON', 'NYX', 'CRANE', 'HOLLOW', 'JUNO']);

/** One of the rogues' loose things of a plan as it stands in the world: a rock whose shape is a box, and as tough as a rock its thickness, not its length. */
const looseThing = ({ pos, radius, litter }) => ({ litter, tough: radius * 0.5, box: makeSolid({ type: 'box', center: pos, half: litter.half, turn: new Quaternion(...litter.turn) }) });
export const rockHp = (radius) => ROCK_TOUGHNESS * radius ** 1.5;

const MAX_PROJECTILES = 400;
const EXTRA_ASTEROIDS = 200; // the rock list holds at most this many more than the field starts with
const BARE_SPIN = 0.1;       // rad/s: a bare field's rocks tumble this fast (a derelict's own tumble is 0.04–0.2)
export const BOLT_RADIUS = 0.6;
const DRONE_FOLLOW = 6;          // per second: how fast the wingman drone eases back onto its station
const BEACON_WING = 2;            // a beacon brings this many wingmen…
const LIFT_UP = 6;                // a ship lifting off starts this far above the middle of its bay…
const WING_LIFT_RADIUS = 3;       // …and this far off its back wall beyond its own size, about: a wingman's,
const GUARDS_LAST = 2;            // s an Organ's guards take to burst, once it is down
const BOMBER_LIFT_RADIUS = 6;     // a gunboat's or a frigate's
const SHUTTLE_SHIP = 'wayfarer';  // the rescue shuttle flies as a wingman in this ship does
const WING_BEHIND = 60;           // …warping in this far behind you…
const WING_SPREAD = 30;           // …this far apart across your wake…
const GUARD_PACE = 1.25;          // the old guard flies at least this many times as fast as you can without a boost, to hold his place beside you
const GUARD_RUN = 240;            // the old guard comes in over a planet with the ground this far ahead of him under him
const GUARD_ROOM = 40;            // the old guard comes in this far clear of any great hull
const WING_DROP = 40;             // …and on a surface dropping in from this far above that
const FREIGHTER_TURNS = [0, 25, -25, 50, -50]; // a freighter's spot is turned this many degrees from straight off your side…
const ROUTE_TRIES = 12;               // an escort's route is turned this many times at most…
const ROUTE_TURN = (2 * Math.PI) / 12; // …this far each time…
const ROUTE_CLEAR = 150;              // …until its line keeps this far out of every body's heat
const ATTACK_SPREAD = 40;             // an attack's groups come in this far apart…
const ATTACK_STEP = 30;               // …each stepped this much farther out for a clear spot,
const ATTACK_TRIES = 12;              // this many times at most
const RAID_SPREAD = 30;    // …and its raid's groups this far apart across its wake,
const RAID_STEP = 25;      // each stepped this much farther back for a clear spot,
const RAID_TRIES = 12;     // this many times at most
const WING_WARN = 5;       // a beacon wing says it is breaking off this long before it goes
const ENEMY_BOLT_LIFE = 2;
const HAULER_BLAST = 60;   // the rogues' hauler goes up no bigger than this, long as it is
const ROOM_TO_JUMP = 180;   // between a destroyer that jumps in and any ship, middle to middle; with no room it tries so far about, and on
const ABOUT = Object.freeze([-1, 0, 1].flatMap((x) => [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((z) => new Vector3(x, y, z)))).filter((v) => v.lengthSq() > 0).map((v) => v.normalize()));
const OWN_NAVY = 0.5;       // of what a destroyer of your own side does to others, to you in its way
const HIT_SCALE = 0.9;      // bolts hit inside 90% of a ship's bounding radius
const MAX_DEBRIS = 32;      // the pieces of debris every host holds and flings, at most, at once (see debris.js)
const COLLIDE_SCALE = 0.8;  // ships bump terrain at 80% of it
const RESTITUTION = 0.1;  // of the closing speed, bounced back: a crash, not a ball
const IMPACT_FULL = 40;   // closing speed (u/s) of the hardest knock and the most friction
const FRICTION = 0.35;    // of the speed along the surface, lost at full severity
const HEART_AHEAD = 1750, KNOT = 7, SLIDES = 70; // the last duel's: how far ahead the dead Gate's heart lies; the size of a knot of the thread there; how near a piece of it the Starwake begins to go along it
const BEARS = 0.3;        // what a ship touches bears it up if its face looks up this much (the height of its normal): a steeper one is a wall
const CRASH_SPEED = 2;    // closing speed above which a contact hurts and knocks
const RAMMER_TRIGGER = 6;
const RAMMER_BLAST_RADIUS = 14;
export const RAMMER_BLAST_DAMAGE = 40;
const BODY_CONTACT_DPS = 30;
const STAR_HEAT_DPS = 8;
const BOUNDARY_TURN_RATE = 2.5;
const HOME_CLEAR = 120; // past the edge, the way home passes at least this far outside a body's harm (see homeward)
const SPAWN_MIN = 400, SPAWN_MAX = 600;
const FIRST_CONTACT_RANGE = 350; // a fight's first group spawns this far ahead of the player…
const FIRST_CONTACT_SIDE = 120;  // …and this far off to one side, flying across their path
const DEG = Math.PI / 180;
export const NEAR_SHOT = 200;  // the player's damage to a ship closer than this is times its ship's falloff.near (Knife fighter)…
export const FAR_SHOT = 600;   // …and farther than this, times its falloff.far (Marksman)
const TWIN_KINDS = ['twinblue', 'twinamber']; // how each of the two guns' shots is drawn
export const CONVERGE_RANGE = 250; // where the player's guns meet with nothing targeted
const MAX_ORDNANCE = 160;
const MAX_FLARES = 32;         // a press burns out before the next (level 5: 12 flares, 6 s, 10 s): room to spare
const GREAT_LIFE = 9, GREAT_SIZE = 3, GREAT_CLEARS = 45; // a great rocket at whoever flies burns so long (s); how large a mark it is; and how far it goes up its rail's way before it turns
const MISSILE_FUSE = 2;        // a missile hits inside a ship's radius plus this
const LAUNCH_AHEAD = 1.2;      // ordnance leaves this many ship radii ahead of the centre (a mine: behind)
const _rackUp = new Vector3();
const SWARM_SPREAD = 20;       // degrees: micro-missiles fan out from the nose, then home
const KEEL_DROP = 30;          // a carrier's keel mine falls from its hatch at this, then drags to a stop
const OVER_DECK = Object.freeze({ high: 25, wide: 60 }); // over a carrier's flight deck: this far above its middle, this near its spine
const MINE_DROP_SPEED = 0.5;   // a dropped mine keeps this share of the ship's velocity, then drags to a stop
/**
 * A player bolt passing this close to an enemy missile destroys it, to an enemy mine sets it off, to an ovarch's egg
 * bursts it, to an acid glob bursts it where it is (see splashAcid).
 */
const SHOOT_REACH = Object.freeze({ missile: 1.5, mine: 2, egg: 2.5, glob: 5, smoke: 4, star: 1 });
const SNIPE_BEAM = 1.5;        // a lance's beam (a sniper's, an Aegis's) hits a ship within its radius plus this of the line
const RAIL_SHOVE = 40;         // a rail shot shoves the player it hurts this fast along its line
const FUEL_SIZE = 9;           // how large a mark a prison barge's fire drum is to a shot (times a mine's)
const TOWER_REACH = 900;       // a beam tower's line runs this far (or to the first rock, prop, structure or ground)…
const TOWER_DAMAGE = 34;       // …and its beam burns a ship on it once a shot for this (times the sector's damage scale),
const TOWER_BEAM = 2;          // within its radius plus this of the line
const PD_RANGE = 250;          // point defense brings down a shot of the player's this close, in clear sight…
const PD_GAP = 0.35;           // …one this often…
const BASE_PD_GAP = 1.2;       // …your base's this often: a raid's shells come in handfuls, and some get by it…
const SOFT_REACH = 3; // a siege gun's shell (see vehicles.js), which no other is
const BASE_PD = new Set(['missile', 'mine', 'shell']); // what your base's brings down
export const PD_TURN = 0.25;   // …once it has been turned to it this long (its tell)
const DOME_SKIN = 0.5;         // what of the player's stops at a dome stops this far out of its surface, so its burst stays outside
/** Every enemy's mine; what it hunts by: see minehunt.js. Not frozen, so tests/tools/mines.mjs can tune it. */
export const ENEMY_MINE = { damage: 22, blast: 18, fuse: 12, arm: 1, life: 25, reach: 100, speed: 85, accel: 60, chase: 5 };
const ENEMY_MINES = 6;         // live minelayers' mines at most: the oldest goes
const MORTAR_HANG = [30, 120]; // a mortar's mine comes to rest this high over the ground…
const MORTAR_SPREAD = 50;      // …within this of the mortar,
const MORTAR_ARM = 1.5;        // arming once it has risen this long
/** A mine tender's mine comes to rest this far from it, in any direction… */
export const TENDER_SHELL = Object.freeze([90, 150]);
const TENDER_MINE_LIFE = 60;   // …and lives this long, so its shell fills to TENDER_MINES before the first goes
/** An ovarch's shoal bursts out this far past its radius, along the line from its centre through its sac. */
const BROOD_CLEAR = 8;
/** An ovarch lobs this many eggs a clutch, while fewer than EGG_MAX of its own are in flight… */
export const EGG_CLUTCH = 3;
export const EGG_MAX = 6;
/** …each from where its shoals burst, to hatch this far off toward the player, within EGG_SPREAD of the line to them… */
const EGG_REACH = Object.freeze([100, 170].map((d) => d + 2 * OVARCH_GROWN)); // its station and its vent both stand that much farther out (see gen/shipplan.js)
const EGG_SPREAD = (25 * Math.PI) / 180;
/** …hatching this long after it is lobbed, unless shot first, into this many spores (those there is room for). */
export const EGG_HATCH = 1.5;
export const EGG_SPORES = 2;
export const ENEMY_MISSILE = Object.freeze({ speed: 95, turnRate: 1.2, life: 6, damage: 18 });
const RAIL_SPREAD = 4; // a missile off a launcher's rail (on a gun mount) leaves within this many degrees of along it
export const FLARE_STAGGER = 0.12; // a press releases its flares one after another, this many seconds apart…
const FLARE_THROW = 40;        // …each leaving the ship's tail at this speed (the ship's own is not added: they fall behind)…
const FLARE_SPLAY = 20;        // …straight back, turned this many degrees to the left and the right in turn…
const FLARE_TILT = 10;         // …and this many up
const FLARE_SPEED = 160;       // a flare flies at what it seeks at up to this speed (above a leech's, a missile's or a seeker's)…
const FLARE_ACCEL = 240;       // …gaining this much speed a second…
const FLARE_TURN = 6;          // …and turning at most this fast (rad/s): out of the tail, round for a threat ahead in time
const FLARE_LIFT = 1;          // over a surface a flare is held at least this high above the ground
const FLARE_TOUCH = ITEMS.flares.base.touch; // a flare meets what comes this close (past a ship's radius); an enemy shot this close goes off on it
export const DECOY_THROW = 15;  // a decoy leaves your tail this fast on top of your own velocity…
export const DECOY_DRAG = 0.6;  // …and keeps this share of its speed each second, so it drifts on with you and slows
export const DECOY_LIFT = 3;    // over a surface it is held at least this high above the ground
const DECOY_RADIUS = 1;         // a missile homing on it goes off this close (plus MISSILE_FUSE)
const _rel0 = new Vector3(), _rel1 = new Vector3(), ORIGIN = new Vector3(); // flareOn's paths, relative to a flare's
const UNTYPED = Object.freeze({ shield: 1, flesh: 1, hull: 1 }); // the layers' multipliers for untyped damage (see matchups.js)
const WING_SPEEDS = ['maxSpeed', 'boostSpeed', 'accel']; // the flight numbers a Switchblade's wings change (as a ship's `speed` does: flight.js SHIP_FLIGHT)
const BOSS_AHEAD = 600;        // the boss arrives this far from the player…
const BOSS_EDGE = 300;         // …at least this far inside the boundary…
const BOSS_BODY = 120;         // …and this far beyond a body's heat
const BOSS_OFF_MIN = 20;       // …20 to 28 degrees off the nose (the view's half-height is 35: clear of the edge by the boss's size)
const BOSS_OFF_MAX = 28;
const BOSS_NEAR = 500;         // …500 to 750 away, around BOSS_AHEAD
const BOSS_FAR = 750;
const ON_THE_WAY = 200;       // …you fly about so far toward it as it is warned of…
const ANY_OF = 1.5;           // …toward any of the berths that cost no more than this over the best…
const VIEW_WIDER = 1.6;       // …and see this much wider than high
const BOSS_TRIES = 24;         // spots tried in the cone, then random directions, when one has no room
const _bossUp = new Vector3();
const LAUNCH_SPEED = 40;       // a fighter leaves its bay at this speed
const STANDING = Object.freeze({ flight: Object.freeze({ velocity: Object.freeze(new Vector3()) }) }); // what one that sets out from the ground leaves
const LAUNCH_OUT = 6;          // …this far beyond the bay's mouth
const NO_BODIES = Object.freeze([]);
const FLYERS = new Set(FLYER_ROLES);
const isCreature = (role) => ROLE_STATS[role].creature === true; // a creature palette, not a raider's; floats on a surface
const LATCH_GAP = 1;           // a leech or a rider this close to the hull latches on
export const LEECH_DRAIN = 10; // per second, a latched leech's drain on the shield…
const LEECH_BITE = 3;          // …and on the hull once the shield is gone (times the sector's damage scale)
const SHAKE_TIME = 0.5;        // seconds of boost that throw a leech off…
const SHED_SPEED = 50;         // …flung away this fast,
const SHED_STUN = 1.5;         // …stunned this long,
export const RELATCH = 4;      // …and unable to latch again for this long (a rider too, shed)
// A rider (the creature expansion, §2) on an NPC ship or a wingman takes it: for LIMP_TIME it holds it limp (its `stun`,
// as an EMP holds a ship), then the ship fights for the Bloom, and at FUSE_TIME the rider is consumed and the ship is a
// fusion for good. On you it never takes your ship: your aim drifts by up to RIDER_DRIFT (radians, a slow wander over
// DRIFT_RATES) and each shot of your primary misfires with RIDER_MISFIRE, until RIDER_SHAKE of boost throws it off.
export const LIMP_TIME = 3;
export const FUSE_TIME = 15;
export const RIDER_SHAKE = 1;
export const RIDER_DRIFT = 0.05;
const DRIFT_RATES = Object.freeze([0.9, 1.3]); // its yaw's and its pitch's wander, radians a second
export const RIDER_MISFIRE = 0.25;
const BLINK_STEP = 10;         // a phase blink that would land in rock tries this much shorter, and again…
const BLINK_CLEAR = 1.5;       // …until it lands this many of its radii clear
export const BROOD = 3;        // a jelly bursts into this many spores…
const BROOD_SPEED = 25;        // …thrown out this fast
const BROOD_RISE = 1.5;        // a ground target's brood is thrown up, within asin(1 / 1.5) (about 42°) of the sky's up
const SPORE_POP = 2;           // a spore this close to the hull pops…
export const SPORE_DAMAGE = 8; // …for this (times the damage scale)
const MIMIC_WAKE = 130;        // a dormant mimic wakes when a ship it would hunt comes this close
const LURK_NEAR = 250, LURK_FAR = 400; // a mimic lurks this far ahead of the player…
const LURK_CONE = 40 * Math.PI / 180;  // …within this of their heading
const BITE_GAP = 2;            // a lunging mimic this close to the hull bites…
export const BITE_DAMAGE = 16; // …for this (times the damage scale)…
const BITE_SHOVE = 30;         // …shoving its prey this fast
export const VEIL_NEAR = 90;   // a veiled veilwing this close to its prey shows itself
const RAKE_GAP = 2;            // a raking veilwing this close to the hull rakes it, once a pass…
export const RAKE_DAMAGE = 22; // …for this (times the damage scale)…
const RAKE_SHOVE = 35;         // …shoving its prey this fast
const PERCH_ROCK = 16;         // a barbshell clamps to a hulk or a rock this big or bigger…
const PERCH_RANGE = [200, 650]; // …this far from the player (to its surface)…
const PERCH_LEAN = 0.8;        // …its mouth toward them, leaning off by a random unit vector this long (at most asin 0.8, 53°);
const PERCH_LIFT = 0.25;       // it sits this share of its radius off the surface,
const PERCH_TRIES = 16;        // clear of every other obstacle and barbshell, in this many tries
export const SHELL_TAKES = 0.25; // shut and unbreached, a barbshell's shell or a pop-up gun's lids take this share of any damage
const SHELLED = new Set(['barbshell', 'popup']);
export const BARB_COUNT = 5;   // a barbshell's volley: this many barbs…
const BARB_FAN = 6 * DEG;      // …this far apart…
export const BARB_SPEED = 120; // …this fast…
const BARB_LIFE = 5;           // …for this long…
export const BARB_DAMAGE = 8;  // …each hurting for this (times the damage scale)
const BARB_RADIUS = 0.9;       // …and this big (a bolt is 0.6)
const GLOB_RADIUS = 8; // an acid glob is shot within this of it
/** A player inside its acid cloud takes this a second (times the damage scale), as acid: no hit, no shove. */
export const CLOUD_DPS = 12;
/** A ship your acid set burning (see stepBurns) smokes this often, seconds. */
const BURN_PUFF = 0.4;
/** Your spore pods' clouds hold up to this many puffs: SPORE_PUFFS a pod, several pods' clouds at once. */
const MAX_SPORES = 48;
/** A spore pod's cloud: this many puffs, one on its burst and one out along each of the six ways of its flight's frame. */
export const SPORE_PUFFS = 7;
/** A ship whose role has a `contact` hurts a player this close to it, past both their hulls (see stepContact). */
export const CONTACT_GAP = 1;
const WORKS_SWAY = 12;         // a floating works' hull may come this much nearer the gate as it sways
const START_HEIGHT = 250;      // on a surface the player starts this high over the centre…
const BASE_LOOK = 3;           // the seed your base's guns are drawn from (see render/base.js)
const START_THROTTLE = 0.7;    // …at this throttle, level
const ORBIT_GAP = 60;          // a planet sector's orbit leg starts this far outside the planet's atmosphere…
const ORBIT_TILTS = [0, 0.17, 0.35, 0.52]; // …straight towards the arena's centre, or tilted off it this far (rad, 8 ways), to start clear of rocks
export const GROUND_CRASH = 30; // closing speed (u/s) at which hitting the ground (or water) destroys a ship
const GROUND_HIT = 2;          // below that, a hit hurts this per unit of closing speed (at least 10, at most 60)…
const SCRAPE_DPS = 40;         // …and touching it scrapes this off per second
const LAVA_DPS = 60;           // touching lava burns this per second on top
const SPAWN_HEIGHT = 60;       // a surface spawn point is at least this high over the ground
const GROUND_STEP = 8;         // a segment is tested against the ground at points at most this far apart
const _pose = { x: 0, z: 0, y: 0, dx: 0, dz: 1, nx: 0, ny: 1, nz: 0 }, _poseFwd = new Vector3(), _poseRight = new Vector3(), _poseBack = new Vector3(), _poseBasis = new Matrix4(); // a convoy's (see poseConvoy)
/** A surface's required ground target is hit out to this share of its drawn radius, a little past its look (see spawnGround). */
export const TARGET_HIT = 1.15;
const STAND_SINK = 1;          // a district's stand's foot sits this far under the levelled ground, as a building's does
/** What you are told on the radio soon after you arrive where one walks. */
const WALKER_HERE = Object.freeze({
  siege: "Siege walker on the ground here. Not our target. There's pay in it if you want it.",
  keep: "Walking keep on the ground here. Not our target. There's pay in it if you want it.",
  gantry: "Gantry walker on the ground here. Not our target. There's pay in it if you want it.",
});
const DIVER_HERE = 'Warship out there, one of the diving kind. Leave it or sink it, it pays.';
const FORT_HERE = 'Sky fortress up there. Not our job today. Good pay if you want it.';
const SHELL_FUSE = 5, SHELL_SIZE = 3; // a great walker's shell bursts this near a ship, and is drawn this many times a flak shell's size
const WALKER_CLEAR = 125;       // the props too big to step on keep this far off a great walker's beat
const TARGET_FIELD = 1500;     // ground targets stand within this of the surface's centre…
const TARGET_CLEAR = 500;      // …at least this far from the start…
const TARGET_SPREAD = 350;     // …and from each other…
const SITE_SPREAD = 200;       // …and this past everything a site keeps clear (see gen/sites.js)…
const TARGET_LEVEL = 0.85;     // …on dry ground whose normal is at least this near straight up, with a footprint this
const TARGET_FOOTPRINT = 16;   // far round that is dry and within FOOT_RISE of its height (no crevasse, cliff or shore
const FOOT_RISE = 6;           // under its edge), checked on FOOT_RINGS rings of FOOT_POINTS points
const FOOT_RINGS = 4, FOOT_POINTS = 16;
const SPOT_GRID = 40;          // ground spots are drawn from a grid this fine over the field, each moved within its cell
const PROP_START_CLEAR = 150;  // props keep this far from the surface's start…
export const SPOT_CLEAR = TARGET_FOOTPRINT + 30; // …and from each ground spot
const MIMIC_BURIED = 0.4;      // a dormant mimic on the ground sits this share of its radius over it
const GRAZERS_APART = 22;      // each comes in this far to a side of the middle of its pair
const AIRFIELD_MARK = 26;      // how far round the middle of an airfield its marks are drawn: about its sheds (what hits it goes by its hull)
const SURFACE_GAP = [6, 10];   // on a surface in a run, a group arrives this often (seconds) while the objective stands,
const RADAR_GAP = 0.6;         // this share as long while a radar dish stands (several do not stack),
const RADAR_SPREAD = 0.5;      // when ground guns' spread is this share of the raiders'
const NONE = Object.freeze([]);
const OVERCHARGE = statsFor('overcharge'); // an overcharge cell's numbers, read by the guns every step
const NO_SCALING = Object.freeze({ hull: 1, damage: 1 });
const DROP_CARRY = 0.3;      // a drop keeps this share of the dead ship's velocity…
const SPILL_KICK = 6;        // …and a hoard's spill drifts out from it at this, laid on a spiral this far round
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
const PICKUP_DRAG = 0.8;     // …and slows by this rate (per second) unless pulled
const PICKUP_PULL = 120;     // inside the magnet it closes on the ship at this speed…
const PICKUP_STEER = 6;      // …turning onto that course at this rate
const PICKUP_REACH = 4;      // collected within the ship's radius plus this
const GATE_EDGE = 200;       // the gate stays this far inside the arena's edge…
const GATE_BODY = 100;       // …and this far beyond a body's heat
const GATE_DISTANCES = [GATE_AHEAD, 250, 550];
const GATE_TRIES = 60;       // random spots tried near the ship when no turn of the nose finds a clear one, then anywhere
// Where the gate looks first: the nose, then the nose yawed and pitched (degrees).
const GATE_TURNS = [
  ['yaw', 0], ['yaw', 30], ['yaw', -30], ['yaw', 60], ['yaw', -60], ['pitch', 30], ['pitch', -30],
  ['yaw', 90], ['yaw', -90], ['pitch', 60], ['pitch', -60], ['yaw', 135], ['yaw', -135], ['yaw', 180],
];
const BURSTS = new Set(['flak', 'shell', 'pod', 'glob', 'mine', 'star']); // the ordnance that bursts where it stops (see goesOff and meetMine)
// What hitsTerrain met when it was a big body or the ground: no obstacle of the grid, so no rock or structure to hurt.
const BODY_OR_GROUND = Object.freeze({});

const UP = new Vector3(0, 1, 0);
const NOSE = new Vector3(0, 0, -1); // a ship's nose, in its own frame
const _m = new Matrix4();
const _q = new Quaternion();
const _v = new Vector3();
const _w = new Vector3();
const _n = new Vector3();
const _g = new Vector3();
const _near = [];
const _own = new Vector3(); // pushOutOfHull's: the ship in its host's frame
const _touched = []; // and the hull's solids near it, by their places in it
const _lo = new Vector3();
const _hi = new Vector3();
const _home = new Vector3();
const _homeTo = new Vector3(); // homeward's: toward a body, and the point the way home looks at
const _heading = new Vector3(); // the way a capital turns to fight (see capitalfight.js fightHeading)
const _entry = { t: 0, cap: null }; // capitalEntry's answer
const _homeUp = new Vector3();
const _rel = new Vector3();
const _gunLead = new Vector3();
const _off = new Vector3(); // where a Starfall's shot leaves the ship
const _fwd = new Vector3();
const _from = new Vector3();
const _to = new Vector3();
const _c = new Vector3();
const _lost = []; // the missiles that lose you in the cloud this step
const _ground = new Vector3(); // groundHit's own: it is called with the other scratch vectors in hand
const _mid = new Vector3();
const _right = new Vector3();
const _up = new Vector3();
const _dir = new Vector3();
const _nose = new Vector3(); // a wingman's nose, as its swarm paints along it
const _pattern = [];
const _prevPos = new Vector3();
const _was = new Vector3();
const SOFT_RIM = 2; // a bay of your side's capital turns you away unhurt within this many collide radii of its box (see softBay)
const _dockTurn = new Quaternion(); // the deck's turn, in a capital's frame
const _flungFrom = new Vector3(); // the deck a launch flings you from (see flingOut)
const _hitShips = [], _hitTs = []; // the ships one bolt's step crosses and where (0–1 along it), nearest first
const _at = new Vector3(), _bounce = new Vector3(), _face = new Vector3(); // where a reflected shot turns, its way back, and the face of the mirror it met
const STILL = Object.freeze(new Vector3());
const _hostile = []; // the enemy missiles, mines, eggs, globs and smoke bombs live this step, which the player's bolts can shoot
const _flung = [];   // …and the flung debris
const _flingAim = new Vector3();

const lookRotation = (from, to, out) => out.setFromRotationMatrix(_m.lookAt(from, to, UP));
const _slotAt = new Vector3();
const _slotOpen = new Vector3();
const _clearEnd = new Vector3();
const _aim = { seen: false, aim: 0, facing: 0 };
const _bayAt = new Vector3(), _coverAt = new Vector3(), _coverUp = new Vector3(), _coverRel = new Vector3(), _coverAim = new Vector3(); // your capital's (see stepCover)
const BY_ITSELF = new Set([PACK_SOURCE, TURRET_SOURCE, RACK_SOURCE]); // the sources of what fires by itself beside your own gun
const HOME_GUNS = Object.freeze({ reach: COVER_REACH, every: COVER_EVERY, damage: COVER_DAMAGE }); // your capital's turrets (see stepCover)
const STATION_GUNS = Object.freeze({ reach: TURRET_REACH, every: TURRET_EVERY, damage: TURRET_DAMAGE }); // a defend's station's
const STATION_WARNS = [0.5, 0.25]; // a defend's station warns as its health falls past each of these shares, once each
const COVER_MUZZLE = 4; // a turret of your capital's bolt leaves this far off its mount, clear of the hull
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/**
 * The kinds of a surface's required targets in sector `sector`, `creatures` when its mix has some: generators and
 * flak guns, hives among creatures, and missile batteries and beam towers from the sectors they stand guard from.
 */
export const targetKinds = (sector, creatures) => [
  'generator', 'flak', ...(creatures ? ['hive'] : []),
  ...['battery', 'beamtower'].filter((role) => sector >= GUARD_FROM[role]),
];

function randomUnit(rng, out) {
  const z = rng.range(-1, 1), a = rng.range(0, Math.PI * 2), s = Math.sqrt(1 - z * z);
  return out.set(s * Math.cos(a), s * Math.sin(a), z);
}

const AXIS_X = new Vector3(1, 0, 0);
const _u = new Vector3();
const _t = new Vector3();
const _mateAim = new Vector3();

/**
 * Your ship's `unseen`: cloaked, in a storm, in smoke or landing. The enemies then fly to sim.lastSeen and hold fire. One getter for every sector's: an
 * engine that meets a second one on the same layout makes the ship a dictionary, slow to read, in any sector made while the last is still in memory (tests/shipshape.test.js).
 */
const UNSEEN = Object.freeze({ get() { return this.alive && (this.cloaked || this.stormed || this.smoked || this.landing !== null); } });

/** A unit direction drawn uniformly from the cone of `degrees` half-angle around `dir`. `out` may be `dir`. */
export function spreadDirection(dir, degrees, rng, out) {
  const cosT = 1 - rng.next() * (1 - Math.cos((degrees * Math.PI) / 180));
  const sinT = Math.sqrt(Math.max(0, 1 - cosT * cosT));
  const phi = rng.next() * Math.PI * 2;
  _u.crossVectors(dir, Math.abs(dir.y) < 0.99 ? UP : AXIS_X).normalize();
  _t.crossVectors(dir, _u);
  return out.copy(dir).multiplyScalar(cosT)
    .addScaledVector(_u, sinT * Math.cos(phi))
    .addScaledVector(_t, sinT * Math.sin(phi))
    .normalize();
}

/**
 * `loadout` is a valid loadout (see mergeLoadout); the player is armed from it. `environment` (one of the scene's
 * ENVIRONMENTS) overrides the one the seed picks. `ship` is the player's ship and upgrades (see progress.js
 * shipStats): its design and paint come from its seed, and its multipliers scale the tuning's flight numbers, hull and
 * shield without touching the tuning itself. `sector` (`{ number, curve, boss, hull, score, slot }`, see run.js) makes
 * this a sector of a run: its waves come from its curve (see below), it ends with `boss`, and the hull, selected
 * secondary and consumables (`consumables` and the selected `pick`, see consumables.js) carry over from the last
 * sector. Without one nothing spawns on its own, and the player carries no consumables. `surface` (`{ biome, ground }`, one of the
 * terrain's BIOMES and optionally its palette) puts the sim on a planet's surface instead of in space: a heightfield
 * (`sim.terrain`) in place of the rocks, hulks and bodies, a square arena under a ceiling, and atmospheric flight.
 *
 * A planet sector (`sector.planet`) is flown in legs, one sim each (`sector.stage`): `space` (one wave, then the
 * descent: diving into the planet's atmosphere ends the leg), `surface` (climbing past the ceiling ends it) and
 * `orbit` (beside the planet, the boss, then the gate). A leg's end is an `atmosphere` event; the next leg is the
 * caller's to build. `sector.carry` (`{ shield, boost, combo, comboTimer, flawless, … }`, see run.js foldLeg) is what
 * the last leg left. `sector.arena` is the arena's radius in space (see planSector; ARENA_RADIUS when left out), read
 * from `sim.plan.arena` wherever the sim needs the arena's edge.
 *
 * `bare` (`{ rocks }`, for a sim with no sector: the encounters show) leaves out the surroundings: in space no field,
 * derelicts, hulks or bodies (so no star's heat or pull), only `rocks` (`[{ pos: [x, y, z], radius, satellite }]`, a
 * derelict where `satellite` names its design); on a surface no props, hazards or landmark, and the ground levelled
 * at the centre as a site's pad is. Its raiders fly for `raiders`, in that side's look, as anywhere (the show stages
 * an entry's side by it). `lamp`: the old guard's fitted, as a sector's is.
 *
 * `sector.number` is the run's sector number, the route's: shown, and what the sector pays by. `sector.curve` is its
 * place on the difficulty curve (see run.js curveOf; its number when left out), what it is built and scaled by: its
 * waves and objective plans, enemy scaling, wing, distress calls, a surface's targets and fliers.
 *
 * `sector.territory` (see territory.js) is who holds the sector: each wave group flies for the side its plan gives it
 * (see run.js planWaves). `sector.mix` (see sectormix.js) is the sector's kind: a squadron's wing flies with you from
 * its first leg, in your space or the rival's. `raiders` is the side every other raider role flies for (a boss, its
 * parts and adds, an objective, a surface's fliers, a relay's call; the creatures are always the Bloom's): the holder,
 * the territory's first side, or the rogues' in no one's space and in the Bloom's (see territory.js raiderSide).
 */
export const createSim = (options) => inOneGo(simSteps(options));

/** createSim in steps, for where frames are drawn meanwhile: a generator that returns the sim. */
export function* simSteps({
  seed, tuning = TUNING_DEFAULTS, loadout = DEFAULT_LOADOUT, environment = null, ship = BASE_SHIP, sector = null, surface = null, bare = null, place = false,
  raiders: given = raiderSide(sector?.territory ?? null),
}) {
  if (sector && bare) throw new Error('a bare sim has no sector');
  const curve = sector ? sector.curve ?? sector.number : 0; // the sector's place on the difficulty curve (see run.js curveOf)
  // A jump trap (stage 'trap', see snare.js): the sector's own first wave, rushing you, round the Snare in a bare field.
  const trapped = sector?.stage === 'trap';
  const dealt = planSector(sector?.mix?.story ? STARWAKE_SEED : seed, environment, { // (the story's last sector has the one sky, and draws of its own)
    descent: sector?.planet === true, sector: sector?.number ?? 0, salvage: sector?.twist === 'salvage', arena: sector?.arena,
    alien: alienWorld(sector?.territory ?? null, ship.side),
  });
  const planned0 = place && !surface && !bare && dealt.environment === 'nebula' ? asNebula(dealt) : dealt; // `place`: the nebula laid out by its seed (gen/places/nebula.js); off in play
  const wounded = sector?.mix?.kind === 'wound' && !sector.stage; // the story's living hull drifts here (wound.js)
  const starDuel = sector?.mix?.kind === STARWAKE && !sector.stage; // the last duel, in open dark (starwakefight.js)
  const lay = sector?.mix?.kind === 'standoff' && !sector.stage ? layStandoff(planned0) : null; // how the story's two warships lie, nose to nose (standoff.js)
  const deadShip = sector?.deadShip ? layDeadShip(seed, planned0) : null; // a dead ship adrift in it (see deadship.js)
  const guide = deadShip && createWreckGuide(deadShip); // how ships find their way through it…
  let round = null; // …and round the great pieces of one (see greatguide.js)
  const overhead = !surface && sector?.fight ? sector.fight : null; // an attack on your base fought in space, over it (see basespace.js)
  const plan = overhead ? overCairn(planned0) : trapped ? clearField(planned0) : deadShip ? clearRound(planned0, deadShip) : wounded ? clearOfHull(planned0) : lay ? clearOfShips(planned0, lay) : planned0;
  const raiders = plan.litter || surface?.biome === SHORE ? 'rogue' : given; // the rogues' space is theirs and so is the shore under it, whoever's the sector is
  const stage = sector?.stage ?? null; // the leg of a planet sector, or null
  // A surface in a run: the roles of its required targets first, which decide its sites; the sites, planned on the
  // ground as it is (round the start at the centre); then the ground with their pads levelled.
  const onBase = surface && sector?.fight ? sector.fight : null, attack = onBase ?? overhead; // over your own base (see basefight.js), whose ground is its own: `{ by, base }`, the navy that attacks and the base as the save has it
  const front = surface && !attack && sector?.front ? sector.front : null; // two armies fight over this ground (see groundwar.js): `{ theirs, role, walker, forces, first }`, the navy yours is up against, who holds what, whether a great walker leads theirs (true, or its shape), and the armies in place of the usual ones (warforces.js)
  const flies = front?.hired ?? ship.side; // whose side you and yours are on here: a pilot of no side is hired to a battle's navy (fronts.js), the ship as it is
  const groundRng = surface && sector && !attack && !front ? createRng(seed).fork('ground') : null;
  const home = Boolean(groundRng) && surface.biome === 'alien' && homeGround(sector.territory ?? null, ship.side); // a Bloom pilot's own ground (see landingforce.js)
  const overCloud = surface?.biome === GAS; // over a gas giant: its works carry what stands on the ground elsewhere (see gasgiant.js)
  const overShore = surface?.biome === SHORE; // the Breaking Shore: its yards are its targets (see yards.js)
  const ground = home ? { roles: Array(NESTS).fill('hive'), mimics: 0 } : groundRng ? overShore ? { roles: [], mimics: 0 } : groundRoles(groundRng) : null;
  const surfacePlan = onBase ? BASE_PLAN : surface ? front ? withoutShaping(planSurface(seed, surface.biome, surface.ground ?? null, surface.country)) : planSurface(seed, surface.biome, surface.ground ?? null, surface.country) : null;
  const shore = surfacePlan?.shore ?? null; // the Breaking Shore's hulls and all that stands about them (see gen/shore.js)
  const field = front && planBattlefield(seed, createTerrain(surfacePlan).heightAt, { walker: Boolean(front.walker) && curve >= WAR_WALKER.from, crawler: curve >= CRAWLER.from, land: surfacePlan, keep: surfacePlan.country?.works ? [roomOf(surfacePlan.country.works)] : [] });
  // A city in a run has districts (see gen/districts.js) in place of sites. Either may have a convoy (see
  // gen/convoys.js), its vehicles in place of some of its fixed targets, its road between two of them.
  const city = ground && surface.biome === 'city' ? planConvoyDistricts(createTerrain(surfacePlan), seed, { sector: curve, start: { x: 0, z: 0 } }) : null;
  const districts = city?.districts ?? [];
  const siting = ground ? { roles: ground.roles, sector: curve, start: { x: 0, z: 0 } } : null;
  yield;
  // An airfield in place of one of its generators (see gen/airfieldplan.js); `surface.airfield`: one wherever it fits (true) or none (false), for the tests and tools.
  const fielded = !ground || home || surface.airfield === false || !AIRFIELD_BIOMES.includes(surface.biome) || bloomHeld(sector.territory ?? null) ? null
    : yield* fieldSiteSteps(createTerrain(surfacePlan), seed, siting, surface.airfield === true);
  yield;
  const open = fielded ?? (!ground || districts.length || overCloud || overShore ? null
    : home ? { sites: yield* siteSteps(createTerrain(surfacePlan), seed, siting), convoy: null } : yield* convoySiteSteps(createTerrain(surfacePlan), seed, siting));
  const shown = surface && bare && surface.airfield ? planAirfield(createTerrain(surfacePlan), seed, { sites: [], start: { x: 0, z: 0 } }) : null; // (the encounters show asks for one on a bare ground)
  const sites = open?.sites ?? (shown ? [shown] : []);
  const convoyPlan = (districts.length ? city.convoy : open?.convoy) ?? null;
  const pads = [
    ...sites.flatMap((s) => s.pads), ...districts.flatMap((d) => [d.pad, d.generator.pad, ...d.relays.map((relay) => relay.pad)]), ...(convoyPlan?.pads ?? []),
  ];
  if (surface && bare) pads.push({ x: 0, z: 0, radius: PAD_RADIUS, rim: PAD_RIM, level: createTerrain(surfacePlan).surfaceAt(0, 0) });
  const levelled = onBase ? createBaseTerrain(GARAGE.id in onBase.base.lots) : surface ? createTerrain(surfacePlan, pads, field) : null;
  yield;
  // What is built on a country of its own (gen/places/foundry.js): the foundry, and the few things left about it that are in no target's way.
  const taken = surfacePlan?.country && !bare ? [...pads.map((p) => ({ x: p.x, z: p.z, r: p.radius + p.rim })), ...sites.flatMap((s) => s.clear), ...(convoyPlan?.clear ?? []), ...(field ? fieldClearings(field, curve >= CRAWLER.from) : [])] : [];
  const countryWorks = surfacePlan?.country && !bare ? worksOf(surfacePlan.country, taken, levelled.heightAt) : [];
  // Every surface's landmark, in a run or not, clear of its sites, its domes and generators, and the start (see gen/landmarks.js).
  const landmark = levelled && !bare && !attack && !front && !overCloud && !shore ? planLandmark(levelled, seed, {
    start: { x: 0, z: 0 }, sites, clear: [...districts.flatMap(districtClear), ...(city?.rails.clear ?? []), ...(convoyPlan?.clear ?? []), ...countryWorks.map((w) => w.clear)],
  }) : null;
  yield;
  // A ruins overlay's cluster (see gen/ruins.js), clear of the sites, the start and the landmark, its pads levelled
  // last: the sites and the landmark stand where they would without it.
  const ruins = levelled && !bare && !front && surfacePlan.overlay?.kind === 'ruins'
    ? planRuins(levelled, surfacePlan.overlay, { start: { x: 0, z: 0 }, sites, landmark, clear: convoyPlan?.clear ?? [] })
    : null;
  const terrain = ruins ? createTerrain(surfacePlan, [...pads, ...ruins.pads]) : levelled;
  const cloud = terrain?.cloud ?? null; // the level of a gas giant's cloud, or null
  // A twist plays out in space, never in a fleet battle nor an objective sector (whose card never has one, see
  // objectives.js: a debug key may hand it one); the surface keeps its own rules.
  const twist = terrain || trapped || sector?.battle || isObjective(sector?.mix) ? null : sector?.twist ?? null;
  const rng = createRng(seed).fork('sim');
  const hazardRng = createRng(seed).fork('hazard steps'); // its own stream, so a hazard leaves the rest of the sim alone
  let events = [];
  let nextId = 0;
  let onAir = null; // the other side on the radio (voices/onair.js), which hears every event
  let voyage = null; // the story's recording here (voyage.js), likewise, or null
  const emit = (ev) => {
    events.push(ev);
    onAir?.saw(ev);
    voyage?.saw(ev);
  };
  const air = { ...NO_AIR, ...sector?.radio }; // what the run brings the radio (run.js airOf)

  // A defend sector (see defend.js): its station stands at the arena's middle, in a clearing of STATION_ROOM. The story's
  // living hull (wound.js) is defended likewise, in a wider one.
  const defending = wounded || (Boolean(sector) && !terrain && stage === null && sector.mix?.kind === 'defend');
  /** Whether a planned rock or derelict at `pos` of `radius` is left in the sector: none in a defend's clearing, nor near the standoff's ships. */
  const kept = ({ pos, radius }) => !starDuel && (lay ? offLine(lay, pos) - radius >= STANDOFF_ROOM : !defending || Math.hypot(...pos) - radius >= (wounded ? HULL_ROOM : STATION_ROOM));
  const destroyerTurns = {}; // whose turn to attack it is among a side's destroyers, by side
  // The field's rocks, then its derelict satellites (see gen/satellites.js): rocks with a `satellite` design and no variant.
  // A bare field's are its own, each turning slowly about the up axis.
  const asteroids = terrain ? [] : (bare
    ? (bare.rocks ?? []).map(({ pos, radius, satellite = null }) => ({ pos, radius, axis: [0, 1, 0], spin: BARE_SPIN, variant: satellite ? null : 0, satellite }))
    : [
      ...plan.asteroids.filter(kept).map((a) => ({ pos: a.pos, radius: a.radius, axis: a.axis, spin: a.spin, variant: a.variant, satellite: null, ...(a.litter ? looseThing(a) : null) })),
      ...plan.satellites.filter(kept).map((s) => ({ pos: s.pos, radius: s.radius, axis: s.axis, spin: s.spin, variant: null, satellite: s.design })),
    ]).map((a, index) => ({ ...a, index, pos: new Vector3(...a.pos), hp: rockHp(a.tough ?? a.radius), hpMax: rockHp(a.tough ?? a.radius), alive: true }));
  const heldPlates = terrain || bare || !plan.litter ? [] : heldBy(plan.litter).map((a, i) => ({ ...a, ...looseThing(a), index: asteroids.length + i, pos: new Vector3(), alive: false }));
  for (const p of heldPlates) { p.hp = p.hpMax = rockHp(p.tough); asteroids.push(p); } // what the gangs carry (roguegangs.js): nothing solid until they let it go
  for (const a of asteroids) if (a.box) a.box.center = a.pos; // one place: what drags the thing drags what is solid of it
  const derelictRng = createRng(seed).fork('derelict drops'); // its own stream, so a derelict's drop shifts no kill's
  const grazerRng = createRng(seed).fork('grazers'); // whether a surface's strafer is a pair of grazers, and where they come from, so they shift no other draw
  const wardenRng = createRng(seed).fork('warden'); // whether a surface has a warden, which site it keeps and where it waits, so they shift no other draw
  const hostileRng = createRng(seed).fork('hostile satellites'); // the sector's hostile satellite and what it calls
  const ovarchRng = createRng(seed).fork('ovarch'); // where an ovarch's eggs go, the same way
  const swarmRng = createRng(seed).fork('droneswarm'); // the Swarm's drones, the same way
  /** What the Swarm's formation needs of the world (see droneswarm.js). */
  const swarmIo = {
    rocks: asteroids,
    get hulks() { return greatPieces.length ? greatPieces : hulks; }, // (where there are great pieces there are no derelicts)
    get wrecks() { return wreckHulks; },
    damageScale: (boss) => damageScale(boss),
    harm: (id, amount) => { if (sim.wing.length > 0 && sim.boss === sim.swarm.boss) noteHarm(sim.boss, id, amount, sim.time); },
    hurt: (ship, amount, dir) => hurt(ship, amount, null, dir, null),
    goesOff: (o, at) => (o.kind === 'mine' ? (burst(o, at, 'mine'), true) : goesOff(o, at)),
    emit: (event) => emit(event),
    seal: (ship) => sealHull(ship),
    /** How far `p` is from the nearest planet's face or the arena's edge. */
    room: (p) => Math.min(plan.arena - p.length(), ...bodies.map((b) => b.pos.distanceTo(p) - b.radius)),
    /** Whether its drill chews through rock `a`, and that rock broken up by it. */
    breaks: (a) => a.hp !== Infinity && !a.structure && !a.hold,
    crumble: (a) => crumble(a),
  };
  const heavy = {}; // its flight numbers, made once
  /** `ship`'s flight numbers `params`, its cruising speed less for the Swarm's drones clamped on it: never its boost or its turning. */
  function dragged(ship, params) {
    const left = sim.swarm ? sim.swarm.dragOn(ship) : 1;
    if (left === 1) return params;
    Object.assign(heavy, params);
    heavy.maxSpeed = params.minSpeed + (params.maxSpeed - params.minSpeed) * left;
    return heavy;
  }
  const wreckRng = createRng(seed).fork('wrecks'); // how a destroyed ship breaks, so a wreck shifts no other draw
  const capitalBreakRng = createRng(seed).fork('capital break-ups'); // how a capital breaks up (see capitalbreak.js)
  const capitalLookRng = createRng(seed).fork('capital looks'); // a capital's parts' designs, so they shift no other draw
  const maxAsteroids = asteroids.length + EXTRA_ASTEROIDS;
  const deadRocks = []; // indices of broken rocks, reused by later fragments (each keeps the slot's variant)
  // The field's derelict hulks (see gen/hulks.js), one record each: its plan's `seed`, its `spheres`, and what a Reaver
  // strips (see stepStrips): `stripped`, `left` and `side`, the side whose capital it was (hulkSide: how it is
  // drawn, and its stolen turret's kind once stripped). A hulk's spheres are unbreakable rocks:
  // they never lose hp, so everything that meets a rock meets them the same way, stripped or not (scenery).
  const derelictHulks = terrain || bare ? [] : plan.wrecks.map((w) => ({
    seed: w.seed,
    spheres: hulkSpheres([w]).map((s) => ({ pos: new Vector3(...s.pos), radius: s.radius, hp: Infinity, hpMax: Infinity, alive: true })),
    side: hulkSide(w.seed), alive: true, stripped: false, left: 1,
  }));
  const hulks = derelictHulks.flatMap((d) => d.spheres);
  for (const d of derelictHulks) for (const s of d.spheres) s.whole = d; // one thing to a close call (see closecall.js)
  const obstacleGrid = createSpatialGrid(90);
  // A big prop's spheres, like a hulk's, are unbreakable rocks (see placeProps), and so are the landmark's and the ruins'.
  const propSpheres = [landmark, ...(ruins?.pieces ?? [])].filter(Boolean)
    .flatMap((whole) => whole.spheres.map((s) => ({ pos: new Vector3(...s.pos), radius: s.radius, hp: Infinity, hpMax: Infinity, alive: true, whole })));
  // The rogues' litter (see gen/roguespace.js), and the hulls aground on their shore: the great pieces' spheres stand as a prop's do, for good.
  const greatPieces = (shore ? shore.hulls.filter((h) => h.spheres.length) : countryWorks.length ? countryWorks : terrain || bare ? [] : plan.litter ? [...plan.litter.ships.flatMap((s) => s.pieces), plan.litter.work.crane] : plan.place?.lighthouse?.parts ?? []).map((piece) => ({
    pos: new Vector3(...piece.pos), radius: piece.reach, reach: piece.reach,
    spheres: piece.spheres.map(({ pos, radius }) => ({ pos: new Vector3(...pos), radius, hp: Infinity, hpMax: Infinity, alive: true, whole: piece })),
  }));
  for (const { spheres } of greatPieces) for (const s of spheres) obstacleGrid.fix(s, s.pos, s.radius);
  if (greatPieces.length) round = createGreatGuide(obstacleGrid, terrain && ((x, z) => terrain.surfaceAt(x, z)));
  // …and the huts, cranes, boats and heaps about the shore's hulls, which nothing hurts.
  for (const whole of shore?.things ?? []) for (const { pos, radius } of whole.spheres) { const s = { pos: new Vector3(...pos), radius, hp: Infinity, hpMax: Infinity, alive: true, whole }; obstacleGrid.fix(s, s.pos, radius); }
  for (const buoy of terrain || bare ? [] : plan.place?.buoys ?? []) { const s = { pos: new Vector3(...buoy.pos), radius: buoy.radius, hp: Infinity, hpMax: Infinity, alive: true, whole: buoy }; obstacleGrid.fix(s, s.pos, s.radius); }
  const towed = plan.litter && !terrain && greatPieces.length ? createRing(plan.litter.work.tow) : null; // …and the ring two of their tugs haul, under way
  if (towed) greatPieces.push(towed);
  // A structure's spheres carry it (`structure`) and its hp; only the player's weapons wear it (see hitObstacle).
  const siteSpheres = [];
  // A big wreck's hulks (see breakUp), oldest first: unbreakable rocks as a field hulk's spheres are, but drifting,
  // and gone after a while.
  const wreckHulks = [];
  const orphans = []; // an Organ's guards after its fall, each with when it bursts (see guardsEnd)
  const falling = []; // the warships falling apart, each with its fall (see fallApart): a Prism's three may go down close together
  const fittings = []; // the dead ship's guns and crates (see wreckinside.js), met as derelict satellites are
  const underWay = []; // rocks that fly: a comet's lump, while it crosses (see spaceevents.js)
  const guardRng = createRng(seed).fork('organ guards'); // an Organ's guards' draws, their flight's and their shots', the same way as
  const riotRng = createRng(seed).fork('riot line'); // a prison barge's waves' draws, the same way
  const maelstromRng = createRng(seed).fork('maelstrom'); // a maelstrom's volleys, the same way
  // Every host's debris (see debris.js): a held piece (orbiting or telling) is a breakable rock in the grid; a flung
  // one is not, striking what it reaches instead (see stepDebrisField).
  const debris = createDebris(MAX_DEBRIS);
  const debrisRng = createRng(seed).fork('debris'); // its pieces' sizes and orbits, so they shift no other draw
  const cranes = countryWorks.find((w) => w.moving)?.moving ?? null, craneSpheres = (cranes?.spheres ?? []).map(({ radius }) => ({ pos: new Vector3(), radius, hp: Infinity, hpMax: Infinity, alive: true, whole: cranes })); // what moves about the foundry, solid too
  const moveCranes = (time) => { cranes.move(time); for (let i = 0; i < craneSpheres.length; i++) craneSpheres[i].pos.fromArray(cranes.spheres[i].pos); };
  if (cranes) { moveCranes(0); obstacleGrid.follow(craneSpheres); }
  const rebuildObstacleGrid = () => {
    obstacleGrid.clear();
    for (const a of asteroids) if (a.alive) obstacleGrid.insert(a, a.pos, a.radius);
    for (const h of [...hulks, ...propSpheres, ...siteSpheres, ...wreckHulks, ...underWay, ...fittings, ...(towed?.spheres ?? [])]) if (h.alive) obstacleGrid.insert(h, h.pos, h.radius);
    for (const p of debris.pieces) if (p.alive && p.mode !== 'flung' && !inBall(p)) obstacleGrid.insert(p, p.pos, p.radius);
  };
  rebuildObstacleGrid();
  let gridMoved = false; // something in the grid moved this step: it is rebuilt once, before the shots move (see step)

  // Each body's `harm`: how far from its centre it hurts a ship, a planet at its surface, a star through its heat. The
  // pilots steer off it (see ai.js avoidance; `air`: how much farther off a planet an enemy keeps) and a capital keeps its hull clear of it (see capital.js).
  // `clear`: nothing is put nearer its centre than that. The rogues' world (`painted`) lies under the whole arena, so wide that a share of its width is no
  // measure: nothing is put in its air, and it draws nobody (gravity.js).
  const bodies = terrain || bare ? [] : [
    ...plan.planets.map((p) => ({ kind: 'planet', pos: new Vector3(...p.pos), radius: p.radius, harm: p.radius, clear: p.painted ? shellOf(p) : p.radius * STAR_HEAT_RANGE, draws: !p.painted, air: p.air ?? 0 })),
    { kind: 'star', pos: new Vector3(...plan.star.pos), radius: plan.star.radius, harm: plan.star.radius * STAR_HEAT_RANGE, clear: plan.star.radius * STAR_HEAT_RANGE, draws: true },
  ];
  /** What a great hull keeps clear of: the bodies, and in the rogues' space every great piece of its litter, and a nebula's lighthouse, by the ball round it. */
  const bulks = terrain || !greatPieces.length ? bodies : [...bodies, ...greatPieces.map((p) => ({ kind: 'wreck', pos: p.pos, radius: p.reach, harm: p.reach, clear: p.reach }))];
  const star = bodies.find((b) => b.kind === 'star') ?? null; // none on a surface or in a bare field

  /**
   * The tuning's numbers with the ship's multipliers on its flight keys, refreshed every step so the tuning panel
   * still reaches it; while `cloaked`, a Nightjar's Night run raises the boost's top speed; a Switchblade's `wings` have
   * its speed and its brake where they stand.
   */
  const playerParams = { ...tuning };
  const refreshPlayerParams = (cloaked, wings = null) => {
    scaledParams(tuning, ship, playerParams);
    if (cloaked && ship.cloak) playerParams.boostSpeed *= ship.cloak.boost;
    if (wings) {
      for (const key of WING_SPEEDS) playerParams[key] *= wingsMul(wings, 'speed');
      playerParams.brake = wingsMul(wings, 'brake');
    } else delete playerParams.brake; // a ship with none, taken up aboard a capital in its place
  };
  refreshPlayerParams(false);

  /**
   * `dmg` is the ship's damage state; the player's is null until armLoadout gives it a hull and the shield. Only an
   * enemy role has AI state: the player and a wingman (see wing.js) have none. Every ship is built on a side: `side`
   * (see sides.js), `class` (what it is under its shield, see matchups.js; null: untyped) and `fenced`.
   */
  function makeShip(role, shipPlan, palette, flightParams, dmg, position, quaternion, { side, class: under, fenced = false, draws = rng }) {
    const made = {
      id: nextId++, role, plan: shipPlan, palette, radius: shipPlan.radius,
      flight: createFlightState({ position, quaternion, params: flightParams }),
      params: flightParams, // its flight numbers (the player's, kept current; its view reads its flames against them)
      dmg,
      ai: ROLE_STATS[role] ? createAiState(role, draws) : null, // its AI's draws: the sim's stream, unless given its own
      fireCooldown: 0, gunIndex: 0, alive: true, outside: false,
      pivots: createPivots(shipPlan), // its gun mounts' turns and last shots (see pivots.js)
      stun: 0, // seconds an EMP leaves the ship drifting
      touched: -Infinity, // when its contact last hurt the player (see stepContact)
      jam: 0, // seconds a gear has left jammed (see jamGear)
      arrival: 0, // seconds left of its hyperspace arrival (see warpIn); 0 once it is here
      spoutAgain: 0, // the sim time before which a waterspout or a tornado can't throw the ship again
      climbOut: { until: -Infinity, found: -Infinity, dir: new Vector3() }, // its way out of the ground, held till then (see ai.js pullUp)
      wardedBy: null, // the id of the warder (a shield drone, an Aegis) sheltering this enemy, if one is…
      wardTakes: 1,   // …and the share of the damage it takes (see ward)
      hurtAt: -Infinity, // the sim time it was last hurt (a repair rig waits for that to be a while ago: see groundcrew.js)
      hull: hullOf(shipPlan), // its hit boxes, if it is not hit as one sphere (a boss, an Aegis, a Reaver)
      mount: null, // a host's part (a boss's, a small machine's): where it is pinned (see boss.js)
      idle: false, // a capital's part that neither thinks, flies nor fires (see capitalraid.js IDLE_PARTS): the step's ship loops pass it over
      salvo: null, // over a battle, it fires so many `shots` at a time and `rest`s (s), and its shot `lives` so long (s, see warair.js and groundwar.js POST_GUN)
      falls: false, // shot down it goes down whole and burning, as those over a battle do (see fallen.js)
      band: null, // over a battle, the heights it stays between, { from, to } (see warair.js)
      grounded: false, // a ground target, held where it stands on a surface, `up` along the ground's normal
      objective: false, // one the surface's objective counts (a required target, not an optional gun)
      required: false, // a surface's required target as its plan stands it: grown, hit past its look, a beacon on it (see spawnGround)
      caller: false, // a surface's guard that calls reinforcements (the radar) as its plan stands it: hit past its look, a beacon and a HUD marker on it (see spawnGround)
      breach: createBreach(), // a penetration missile's mark (see breach.js); the player's stays unbreached
      well: null, // a gravity well it carries (see wells.js), from its role's stats or set on it
      side, // the side it is on (see sides.js): yours (YOURS) for you, your wing and the freighter; null unaligned
      // On your side (see sides.js hostile): you, your wing, the freighter, and an NPC built on your side and not fenced
      // (a fleet battle's ships of your capital, the Bloom's free creatures for a Bloom pilot; never for an unaligned
      // pilot, who has no side, but on the ground of a battle they are hired for; a fenced one, a boss's, fights you whoever you fly for). You never target a friendly
      // NPC, your fire and your wing's pass it by, and it never comes for you (see foesOf, ai.js comesForYou).
      friendly: !fenced && !hostile(side, flies),
      class: under, // what it is under its shield (see matchups.js), damage to it typed by it; null: untyped
      // A boss, its parts and adds, a ground target, a hostile satellite or a caller's pack: fenced off from the other
      // sides. No quarry is one, no other side's fire hurts it and its own hurts only your side, untyped; its toughness
      // is its role's own, unleaned. So rivals never carry you through a boss or an objective.
      fenced,
      latch: null, // the host it rides and its spot there, while latched on (see latch.js)
      // While a rider holds it (see take): `{ rider, from, turned }`, the rider, the side it was on, and whether it now
      // fights for the Bloom; null when no rider holds it.
      taken: null,
      flying: null, // how whoever flies it flies: a rival's, a mate's or a bounty ace's (see wing.js createFlying)
      stolen: null, // a Reaver's stolen turret's kind of damage (see addEnemy and stepStrips); null: its side's (fireKind)
      // What only some ships are given, later: each named here, undefined till then, so that they are all laid out alike.
      // The step reads a few fields of a hundred ships of every kind many times over, and an engine reads them several
      // times faster off one layout than off many (tests/shipshape.test.js). A new field goes at the end of `made`'s below, unless only a
      // ship there is one of has it (you, a sector's boss, its freighter, a station): not in here, as from 128 fields in one literal V8 no
      // longer shares the layout, and it is all undone.
      // An enemy's, as it is spawned:
      wave: undefined, place: undefined, slot: undefined, parent: undefined, hidden: undefined, woken: undefined,
      scrambled: undefined, raid: undefined, finaleLead: undefined, erratic: undefined, haunt: undefined,
      up: undefined, relay: undefined, counts: undefined,
      // Its make:
      look: undefined, draws: undefined, elite: undefined, kit: undefined, fusion: undefined, sockets: undefined,
      spec: undefined, shipId: undefined, built: undefined, gun: undefined, bolted: undefined, trail: undefined,
      aegis: undefined, burn: undefined, pieces: undefined,
      // A host's:
      parts: undefined, phase: undefined, debris: undefined,
      // What stands and never moves (your base's houses, walls and tower): no part of it is as high as this, so whatever stays over it is not tested against it:
      roof: undefined,
      // A fleet's and a bay's:
      carrier: undefined, escort: undefined, onStrip: undefined, berth: undefined, dock: undefined, task: undefined, post: undefined, bomber: undefined, extra: undefined,
      bought: undefined, lift: undefined, order: undefined, stayOut: undefined,
      // A capital's part's:
      burnt: undefined, growing: undefined, mending: undefined, sound: undefined, healing: undefined, of: undefined,
      // A husk's:
      claim: undefined,
      // Whoever flies it:
      pilot: undefined, mate: undefined, mind: undefined, turn: undefined, job: undefined, called: undefined,
      callsign: undefined, temper: undefined, beacon: undefined, wing: undefined, brood: undefined, spore: undefined,
      leaving: undefined, escaped: undefined, ace: undefined, nature: undefined, terms: undefined,
      holdUntil: undefined, asked: undefined, arrivedAt: undefined, rally: undefined, rallyAt: undefined,
      attacker: undefined, attackedAt: undefined, keeps: undefined, raider: undefined, quarry: undefined, screenT: undefined, escorts: undefined, led: undefined, fits: undefined, // (what your old ship's crews have on it: see oldship.js)
    };
    // …and those past the 127: one by one and by name, which keeps the layout shared (Object.assign of so many would not).
    made.stats = ROLE_STATS[role]; // its role's: looked up by name once, not in every one of the step's rounds of all the ships there are
    // What stands at your base (basestands.js):
    made.stand = undefined; made.struck = undefined; made.ofPost = undefined; made.spottedAt = undefined;
    // One of the base's own ships (baseships.js, basespace.js):
    made.ofBase = undefined; made.beat = undefined; made.beats = undefined; made.taxi = undefined; made.home = undefined; made.guards = undefined;
    made.withYou = undefined; made.firstFor = undefined; made.pressShy = undefined;
    // Who comes for your base: its dropships and vehicles, and its raiders (dropships.js, basevehicles.js, baseraiders.js, baseroster.js):
    made.ofLanding = undefined; made.landing = undefined; made.lander = undefined; made.toldLeft = undefined; made.bound = undefined; made.nears = undefined;
    made.presses = undefined; made.spire = undefined; made.atTower = undefined; made.owed = undefined; made.raids = undefined; made.fromBelow = undefined; made.escorting = undefined; made.escortMade = undefined;
    // Whoever fights a battle on the ground (groundwar.js, warair.js, warsquads.js):
    made.byShare = undefined; made.struckHull = undefined; made.gunBox = undefined; made.crew = undefined; made.lasting = undefined; made.mouth = undefined; made.ofGarage = undefined;
    made.flank = undefined; made.lot = undefined; made.loose = undefined; made.stungBy = undefined; made.stungAt = undefined;
    made.gang = undefined; // the gang it was at work with (roguegangs.js), once you have stirred it
    made.plates = undefined; made.small = undefined; made.turns = undefined; made.attacks = undefined; made.helm = undefined; made.returns = undefined; made.about = undefined; made.way = undefined; made.bulk = undefined; // a navy's destroyer's (destroyer.js, destroyerflight.js)
    return made;
  }

  /** Your side, which you, your wing and the freighter are built on, with your class under the shield (see makeShip). */
  const YOURS = Object.freeze({ side: flies, class: classFor(ship.side) });

  const territory = sector?.territory ?? null;
  const incursionPay = bloomHeld(territory) ? INCURSION_PAY : 1; // what a Bloom incursion's clear and capital pay over again
  const mix = sector?.mix ?? null;
  // A sector your side's wing flies (a squadron's, or an escort's that brings one): it is with you as you arrive, and
  // its kills pay in full.
  const winged = wingOf(mix) > 0;
  // A capital raid's sector (see capitalraid.js): its capital ship's design, or null. Its fighters are its waves.
  const raidDesign = sector && !terrain && stage === null ? sector.capital ?? null : null;
  const pilotShips = new Map(); // a named pilot's ship's id: their `pilot` (see addRival), kept after they fall
  const mateShips = new Map(); // a squadron mate's ship's id: their wingman (see seatMate), kept after they fall
  const squads = []; // the rival flights of two or more, each with its one mind (see rivalsquad.js)
  const mateFlying = new Map(); // a squadron mate's id: their state this sector (`w.pilot` and `w.flying`, see seatMate)
  // A fleet battle's sector (see battle.js): the rival side whose capital and fleet fight yours, or null. It replaces
  // the sector's waves, boss, twist and distress call. You must fly for a side to have a capital in it.
  const battleRival = sector && !terrain && stage === null ? sector.battle?.rival ?? null : null;
  if (battleRival && !ship.side) throw new Error('a fleet battle needs a side to fly for: an unaligned pilot has no capital');
  const flying = flyingMates(sector?.squadron ?? [], mix), veterans = waveWorth(flying); // the veterans flying (see squadron.js waveWorth)
  // A squadron duel's sector (see duel.js): who flies it, from its own stream, or null. It opens on half a wave and
  // ends on a squadron against a squadron (see duelfight.js): no boss, twist, flight or distress call.
  const dueling = sector && !terrain && stage === null && mix?.duel && SIDE_IDS.includes(ship.side)
    ? duelists(createRng(seed).fork('duel'), {
      squadron: sector.squadron ?? [], cast: sector.pilots?.cast ?? [], places: wingOf(mix), theirs: mix.duel.theirs,
      sector: sector.number, side: ship.side, rank: ship.perks?.rank,
    })
    : null;
  // An escort sector (see escort.js), or the story's first beacon (beacon.js), an escort of one: its plan, from its own
  // stream, or null. Its attackers are its waves; it has no boss.
  const lighting = Boolean(sector) && !terrain && stage === null && mix?.kind === 'beacon';
  const escort = lighting || (sector && !terrain && stage === null && mix?.kind === 'escort')
    ? (lighting ? planBeacon : planEscort)(createRng(seed).fork('convoy'), curve, { territory, mix, veterans })
    : null;
  const route = escort ? clearRoute(escort.heading, lighting ? BEACON_ROUTE : undefined) : null; // the convoy's line across the arena
  const watchRoad = sector?.mix?.kind === 'lastwatch' && !sector.stage && !terrain ? clearRoute(createRng(seed).fork('last watch').range(0, 2 * Math.PI), BEACON_ROUTE) : null; // the way to the story's last beacon, which he stands before (lastwatch.js)
  const escorted = escort && (lighting ? beaconMission(route, escort.attacks) : {
    kind: 'escort', total: CONVOY_SIZE, saved: 0, lost: 0, done: false, won: null, route, progress: 0, underway: 0, attacks: escort.attacks,
  });
  // A defend sector (see defend.js): its plan, from its own stream, or null. Its attackers are its waves; it has no boss.
  const defend = defending ? (wounded ? planWound : planDefend)(createRng(seed).fork('station'), curve, { territory, mix, veterans }) : null;
  const stationAt = defend ? new Vector3() : null; // where the station stands: the arena's middle (see `kept`)
  // An intercept sector (see intercept.js): its plan, from its own stream, or null. Its attackers are its waves; it has
  // no boss. Its courier flies `courierRoute`, a line through the arena's middle clear of the bodies' heat.
  const interception = sector && !terrain && stage === null && mix?.kind === 'intercept'
    ? planIntercept(createRng(seed).fork('courier'), curve, { territory, mix, veterans })
    : null;
  const strikes = lay && planStrikes(createRng(seed).fork('standoff'), curve, { territory, mix, veterans }); // the standoff's
  const courierRoute = interception ? clearRoute(interception.heading, COURIER_ROUTE) : null;
  // A boss-less ordinary sector (`sector.boss` null; the boss odds design, §2) ends on a bigger final wave led by an
  // elite (see run.js planWaves `finale`), and clears on it. A boss-less planet sector (§4) ends on its surface
  // instead: its last ground target down clears it, with no climb back to orbit (see clearSurface).
  const ordinary = Boolean(sector) && !starDuel && !dueling && sector.planet !== true && !raidDesign && !battleRival && !escort && !defend && !lay && !watchRoad && !interception;
  const finale = ordinary && !sector.boss;
  const cruiserDue = finale ? leadsLast({ territory, number: sector.number, you: ship.side, twist }) : null; // which cruiser leads its last wave (see cruiserwave.js, crescent.js), its design
  const endsOnSurface = sector?.planet === true && !sector.boss;
  // A planet sector's space waves before its descent (its card's flow, see run.js planetFlow; one where none is
  // given, as before the flow was drawn): with none it opens in orbit, the descent open at once (see openStraightDown).
  const spaceWaves = sector?.planet === true ? sector.spaceWaves ?? 1 : null;
  const straightDown = (stage ?? 'space') === 'space' && !terrain && spaceWaves === 0;
  const broodShare = 1 + broodWave(sector?.brood?.map((m) => m.stage) ?? []); // the waves, and your own ground's fliers, larger with a brood beside you
  // Whether the rogues' cruiser may come with this sector's raid (see run.js planWaves): once a run, in no rogue space, and where no other cruiser is due.
  const roguesOwn = Boolean(plan.litter) || rogueHeld(territory);
  const itsMemory = sector?.sheath ?? FRESH; // what it remembers of you (see roguecruiserback.js)
  const maySheath = ordinary && !trapped && !roguesOwn && !cruiserDue && !sector.cruiserMet;
  // The sector's waves as mix `of` has them with `mates` flying: its own, and a wing grown by your orders (see bayorders.js).
  // With `own` false, none of its navy's destroyers (see destroyerwaves.js): your orders grow the plain ships.
  const planFor = (of, mates = flying, own = true) => planWaves(createRng(seed).fork('waves'), curve, plan.environment, {
    finale, cruiser: cruiserDue,
    spaceWaves, twist: trapped ? sector.twist : twist, eliteRng: createRng(seed).fork('elites'), kitRng: createRng(seed).fork('kits'),
    territory: plan.litter ? ROGUE_HELD : territory, // (the rogues' space is theirs, whoever's the sector is)
    mix: of, sideRng: createRng(seed).fork('wave sides'), raidRng: createRng(seed).fork('rogue raid'),
    reaverRng: createRng(seed).fork('reaver'), cruiserRng: maySheath ? createRng(seed).fork('rogue cruiser raid') : null, veterans: waveWorth(mates), you: ship.side,
    weight: broodShare, destroyers: own && finale && sector.destroyers ? { from: trapped || sector.snared ? 1 : 0 } : null, // (the first wave of a trap is flown there)
  });
  const planned = sector && !starDuel && stage !== 'orbit' && !raidDesign && !battleRival && !escort && !defend && !lay && !watchRoad && !interception && !attack ? planFor(mix) : [];
  // A flight of the rival roster, drawn in space on its own stream (see seating.js); none on a surface. `sim.flight`.
  // After a jump trap the sector opens at its second wave (`firstWave`), the first met in the trap: no flight joins that
  // one, in either, and the fighters you left alive join the second.
  const firstWave = sector?.snared ? 1 : 0;
  const flown = sector?.pilots && !starDuel && !terrain && !dueling && !trapped ? drawFlight(createRng(seed).fork('flight'), sector.number, planned.slice(firstWave), sector.pilots) : null;
  const flownWaves = flown && [...planned.slice(0, firstWave), ...flown.waves];
  const whole = dueling ? [halfWave(planned[0])] : flownWaves ?? planned;
  const waves = firstWave ? lighten(whole, firstWave) : [...whole];
  if (firstWave && sector.carry?.survivors?.length) waves[firstWave] = [...sector.carry.survivors, ...waves[firstWave]];
  // The enemies that fly at once: more in a squadron sector (more again with your squadron's mates flying) or a border,
  // and a place for each rival of a flight (the rival flights design, §6); in a fleet battle both fleets' (see fleetjobs.js FLEET_OUT_MOST).
  let fieldMax = battleRival ? 2 * FLEET_OUT_MOST + (sector.pilots ? SQUADRON_MOST : 0) : MAX_ENEMIES + fieldRoom(territory, mix, flying.length) + (flown?.flight?.pilots.length ?? 0) + (dueling?.theirs.length ?? 0) + (attack ? DROPS_MOST : 0) + (front ? AIR_MOST : 0); // (a base's fliers it counts itself, and so do two armies)
  const reserveRng = createRng(seed).fork('carrier reserve'); // a carrier's reserve's kits, so they shift no other draw
  const dropRng = createRng(seed).fork('drops'); // its own stream, so drops never shift the fight's
  const salvageRng = createRng(seed).fork('salvage');
  const supplyRng = createRng(seed).fork('supply drops'); // consumable drops, drawn after the drops they join, so they shift none
  const aceRng = createRng(seed).fork('ace');
  const reflectRng = createRng(seed).fork('reflect'); // a reflected shot's stray, so a mirror shifts no other draw
  const wingRng = createRng(seed).fork('wing'); // the wing's arrivals and its pilots' choices, so a wing shifts no other draw
  const sporeRng = createRng(seed).fork('spores'); // and what a spore call brings
  const wingKitRng = createRng(seed).fork('wing kits'); // elite wingmen's kits, so a kit shifts no plain wingman's draw
  const mateAimRng = createRng(seed).fork('squadron aim'); // a squadron mate's shots' spread, so their aim shifts no other draw
  const misfireRng = createRng(seed).fork('misfire'); // a rider jamming your shots, so it shifts no other draw
  const riderSpotRng = createRng(seed).fork('rider spot'); // where a rider takes hold (a leech's spot is the world rng's, as before)
  const fighterRng = createRng(seed).fork('side fighters'); // a called Needle's or Talon's look, so a call shifts no wing draw
  const allyRng = createRng(seed).fork('bloom abilities'); // what a Bloom ability brings: its looks, AI and a rider's spot, so it shifts no other draw
  const allies = new Set(); // the ids of the ships a Bloom ability brought to fight for you (see bring), and of a ship your rider holds
  const fallen = []; // with Raise fitted, the ships that died lately that it might raise: { ship, as, hulk, pos, quaternion, t } (see noteFallen)
  // A distress call comes only to a sector's space, never to a planet's legs: it never crosses one. A space sector's
  // (see distress.js) is planned whole from its own stream, so it shifts no other draw.
  // The field a wave's creatures come from: none for a pilot of the Bloom, whose creatures they are (see run.js planWaves).
  const fieldOf = (environment) => (ship.side === 'bloom' && !plan.litter ? null : environment);
  // Nor to a pilot of the Bloom, which flies no freighters: a distress call is a navy's (or an independent's) freighter.
  const freighted = !ship.side || SIDE_IDS.includes(ship.side);
  const callable = freighted && !plan.litter && Boolean(sector) && !starDuel && !dueling && !terrain && stage === null && !raidDesign && !battleRival && !escort && !defend && !lay && !watchRoad && !interception; // nor to a capital raid's, a fleet battle's or an objective sector's, nor among the rogues' wrecks
  const distress = callable
    ? planDistress(createRng(seed).fork('distress'), curve, plan.environment, { planet: sector.planet === true })
    : null;
  if (distress && distress.wave < firstWave) distress.wave = firstWave;
  // A space event (see spaceevents.js) comes only to a sector with nothing else going on in its middle waves, from its
  // own stream, and never to two sectors running.
  const eventful = ordinary && !plan.litter && !sector.afterEvent && !trapped && !deadShip && !firstWave && !TWISTS_APART.includes(twist) && !flown?.flight && !distress && !bloomHeld(territory);
  const spaceDrawn = eventful ? drawSpaceEvent(createRng(seed).fork('space event'), { number: sector.number, environment: plan.environment, waves: waves.length, side: ship.side }) : null;
  let salvageTimer = SALVAGE_EVERY;
  let rivalSat = null; // a navy's satellite over the planet you attack (see rivalsat.js)
  let ambushSide = 1; // the side of the ship an ambush's next group comes from
  let raided = false; // a rogue raid has jumped in (see direct)
  const fleets = []; // the capitals' fleets (see createFleet): a capital raid's one, a fleet battle's two
  let raid = null; // the capital raid's fleet (see openRaid)
  // The fleet battle (see openBattle): `{ ours, theirs }` (the capitals' fleets), `ships` (every fleet ship's id to it,
  // for the rules on who hurts what and who is paid), `over` ('won' or 'lost', once it is), `scatter` (the beaten
  // fleet's ships still to warp out, each `{ ship, at }`), or null.
  let battle = null;
  let orders = null; // what you send out from your capital's bay (see bayorders.js)
  let guards = null;  // what your capital puts out round itself, improved (see capitalguard.js)
  let smallCraft = null; // …and its drones, flares and tug (see capitalcrew.js)
  /** The enemy's capital, if it is one you improved and left: what works against you (see oldship.js), what it has out and its small craft; null: another. */
  let old = null;
  let repairs = null; // what its crews mend of it in a fleet battle (see battlerepairs.js)
  let roomGrown = 0; // what the ships you bought have added to the field (see answerWing)
  let answeredMates = flying; // the named mates the sector is sized for: your squadron's here, and a pilot hired (see answerWing)
  const destroyerRng = createRng(seed).fork('destroyers'); // the destroyers' looks and their attacks' draws: they shift no other
  const battleRng = createRng(seed).fork('battle fleets'); // the fleets' looks, so a battle shifts no other draw
  const squadronRng = createRng(seed).fork('battle squadron'); // who flies the rival's named squadron in a battle
  const raidFighterRng = createRng(seed).fork('capital fighters'); // a capital raid's fighters' looks, so they shift no other draw
  let nextPickupId = 0;
  let queue = []; // the current wave's groups still to spawn
  let waveSize = 0; // how many it had as it began
  let duel = null;      // a squadron duel's flying (see duelfight.js), else null
  let stageBoss = null; // the boss the director brought in for the boss stage (not one from the debug key)
  const broods = [];    // spores to hatch at the end of the step: { ship, role, count, sent, at } (see hatch)
  let fliers = [];      // on a surface in a run: the sector's mix that arrives by air (its mimics lie on the ground)
  let grazes = false; // whether grazers fly here in place of half its strafers (see planFliers)
  let sentried = false; // whether the gunboats' turns pass empty here, wardens standing for them (see placeWarden)
  let nextFlier = null; // the role of the surface director's next group, waiting for room
  // The arena's home, what strays turn back to: its middle (over it, on a surface). You start there, in an escort
  // beside the convoy's lead, facing along its route, in a defend beside the station, toward the first attack, or in an
  // intercept START_OFF off the middle of the courier's route on its left, facing where it warps in.
  const above = overhead && spaceStart(seed); // where you come out over your base
  const startPoint = onBase ? new Vector3(...FIGHT_START) : terrain ? new Vector3(0, terrain.surfaceAt(0, 0) + START_HEIGHT, 0) : new Vector3();
  const offCourier = courierRoute ? courierRoute.start.clone().add(courierRoute.end).multiplyScalar(0.5).addScaledVector(courierRoute.across, -START_OFF) : null;
  const satPlan = sector?.satellite && !terrain ? RIVAL_SAT_PLANS[sector.satellite] : null, satStand = satPlan && satelliteStand(satPlan, plan, seed); // their satellite over the planet you attack (see rivalsat.js)
  const drift = wounded ? woundStart(stationAt, defend.heading, plan.star.pos) : null;
  const facing = field ? new Vector3(Math.sin(field.facing), 0, -Math.cos(field.facing)) : route ?? watchRoad ? (route ?? watchRoad).dir : drift ? drift.facing : lay ? lay.facing : defend ? routeAt(defend.heading).dir : courierRoute ? courierRoute.start.clone().sub(offCourier).normalize() : satStand ? satStand.facing : null; // the first attack's bearing, as a route's heading
  const youStart = above ? above.pos : route ? laneStart(route, 0).addScaledVector(route.across, -BESIDE) : watchRoad ? watchRoad.end.clone().addScaledVector(watchRoad.dir, -ROAD) : drift ? drift.pos : lay ? lay.start.clone() : defend ? stationAt.clone().addScaledVector(facing, BY_STATION) : offCourier ?? startPoint;
  const startHeading = above ? above.quaternion : facing ? lookRotation(youStart, youStart.clone().add(facing), new Quaternion()) : new Quaternion();
  const armed = sector?.carry?.loadout ?? loadout; // a later leg of a planet sector goes on with the sector's (see takeCarry)
  const yourLook = playerLook(ship, armed); // the same ship in every sector, carrying what it is armed with
  const sim = {
    seed, plan, tuning, playerParams, rng, time: 0, kills: 0, invincible: false, terrain,
    ship, // the ship flown (see progress.js shipStats), changed aboard (see changeShip): what a warp mends of it is read from here (see run.js advanceRun)
    raiders, // the holder: the side the raider roles fly for but where a wave plans another (see createSim)
    territory, // who holds the sector (see territory.js), or null
    incursionPay, // see createSim
    mix, // the sector's kind, solo or a squadron's (see sectormix.js), or null
    fieldMax, // the enemies that may fly at once here (see createSim)
    defeated: {}, // { [role or structure kind]: count } the player destroyed in this sector (see encounters.js)
    elites: {},   // { [role]: count } of those, the kitted ships (elites and aces)
    sideDefeats: {}, // { [side]: { [role]: count } } of those, a shared raider role's by the side that built it
    stowed: {},   // { [id]: count } consumables collected with no room in the carry, for the stock when the run banks
    waves,        // the sector's waves as planned (see planWaves), with its rival flight on the group it joins; read only
    flight: flown?.flight ?? null, // the sector's rival flight (seating.js drawFlight: `{ pilots, forced }`), or null; read only
    asteroids, hulks, obstacleGrid, bodies, startPoint, zero: new Vector3(),
    bossDraws: createRng(seed).fork('boss quarry'), // whom a boss's attacks go for (see bossquarry.js): its own stream
    wreckHulks, // a big wreck's hulks while they last (see breakUp); read only
    wakes: 0, // the wrecks the Bloom has claimed this sector, at most WAKE_CAP (see noteClaim)
    countryWorks, // what is built on a country of its own (gen/places/foundry.js worksOf); read only
    countryTaken: taken, // the ground its targets, pads and roads have to themselves ({ x, z, r }); read only
    greatPieces, // the rogues' space's (gen/roguespace.js) and their shore's hulls (gen/shore.js): each its middle, how far it reaches from there and its spheres; read only
    derelictHulks, // the field's derelict hulks, one record each, their spheres `hulks` (see above); read only
    lastSeen: youStart.clone(), // where the enemies last saw the player (they fly here while the player is unseen)
    kitGap: 0,                // seconds until an elite may fire its next kit secondary (KIT_GAP)
    lockingPlayer: [],        // the enemies whose kit seeker or swarm is locking or painting the player now
    hazards: null, // see sim/hazards.js; planned with the ground (placeHazards)
    // the wingman, while its module runs; `target` the ship it can fire on this step (null when it can't), for the view
    drone: { active: false, pos: new Vector3(), prev: new Vector3(), vel: new Vector3(), fireCooldown: 0, target: null },
    pack: createPackState(), // the Shepherd's drones (see pack.js); never wingmen
    batteries: createBatteriesState(), // the Ironclad's turrets and broadsides (see batteries.js)
    rack: createRackState(sector?.rack ?? (ship.rack ? [] : null)), // the Grafter's stolen guns and its tendril (see rack.js), kept while another ship is flown
    wing: [],     // the wingmen out, on your side (see wing.js); never in `enemies`
    wingLost: 0,  // the wingmen lost in this leg, named or not (the radio's: see voices/facts.js)
    beacon: null, // while a beacon wing is out: { left (seconds), warned }
    lead: (isSquadron(mix) || sector?.brood?.length) && ship.side ? createLead(ship.side) : null, // in a squadron sector, how its wing waits for you (see pairs.js); null anywhere else
    // Your side's freighters out, from each one's arrival until it jumps or dies: a distress call's (see distress.js)
    // and an escort's convoy (see escort.js; each with its `convoy` lane). Never in `wing`.
    freighters: [], // and the rescue shuttle, while one flies (see rescue.js)
    pods: [], // the escape pods of your squadron's downed, while your capital could fetch them (see rescue.js)
    distress,     // the sector's distress call as planned (see planDistress), or null; read only
    space: spaceDrawn && spaceEvent(spaceDrawn), // the sector's space event, a solar flare or a comet, from before it shows till after it is over (see spaceevents.js), or null
    // An objective sector's objective (see objectives.js), or null: an escort's `{ kind, total, saved, lost, done,
    // won (null until done), route, progress (the convoy's lead's, 0 to 1), attacks (as planned; read only) }`; a
    // defend's `{ kind, total (the station's steps, see defend.js STATION_STEPS), saved (those it held, once done),
    // done, won, left (seconds on the timer), elapsed (seconds since the sector opened), warned (the lowest share of its
    // health it has warned at), attacks }`; an intercept's `{ kind, total (1: the courier), saved (1 once it is
    // destroyed), done, won, left (seconds until it jumps), elapsed, charging (it is at its warp point), route, attacks }`;
    // the story's first beacon's, see beacon.js beaconMission, and its living hull's, wound.js woundMission.
    mission: escorted ? escorted : wounded ? woundMission(defend.attacks) : defend ? {
      kind: 'defend', total: STATION_STEPS, saved: 0, done: false, won: null, left: DEFEND_TIME, elapsed: 0, warned: 1, attacks: defend.attacks,
    } : interception ? {
      kind: 'intercept', total: 1, saved: 0, done: false, won: null, left: INTERCEPT_TIME, elapsed: 0, charging: false, route: courierRoute, attacks: interception.attacks,
    } : lay ? standoffMission(strikes) : watchRoad ? watchMission(watchRoad) : starDuel ? starwakeMission() : null,
    courier: null, // an intercept's courier (see arriveCourier) from the sector's opening until it jumps or dies, else null
    station: null, // a defend's station (see standStation), your side's: never in `enemies`, `wing` or `capitals`
    killScore: 0, // the score this sector's kills have earned, yours and the wing's (what a lost objective cuts)
    projectiles: createProjectiles(MAX_PROJECTILES),
    falseShots: null, // what a Ghost's false ghosts have fired (ghostfalse.js), once any has: they are drawn, and nothing here ever meets them
    ordnance: createOrdnance(MAX_ORDNANCE),
    slugLanes: [], // the lanes of the Hegemony's destroyers' railguns, a ship's own, and one that burns on after its ship (see hegemonyattacks.js)
    snow: null, // the Compact's destroyer that jams your radar now, if one does (see `jams`)
    lines: [], // the line shots in the air (see lineshot.js)
    cloud: createCloud(), // an Ovarch's acid (see cloud.js)
    spores: createCloud(MAX_SPORES), // your spore pods' clouds (see stepSpores)
    trail: null, // the Starwake's wake (see trail.js); null behind any other ship
    smoke: terrain ? createSmoke() : null, // a surface's smoke guns' clouds (see smoke.js)
    wells: [], // the gravity wells pulling this step (see stepWells and wells.js)…
    wellOf: new Map(), // …and each well's carrier by its id and its parts' ids
    debris, // every host's orbiting and flung debris (see debris.js and stepDebrisField)
    flares: createFlares(MAX_FLARES), // the flares module's burning flares
    scan: 0, // seconds left of a running scanner pulse, while the HUD marks every enemy (hidden ones too)
    decoy: null, // a thrown decoy while it is out (see throwDecoy): shaped like a ship for the missiles' homing, never a foe
    loadout: armed,
    enemies: [],
    rings: [],          // the shockwaves' shells: { center, r, hits, side, source, scale, ...its wave } (see emitWave)
    player: makeShip('player', yourLook.plan, yourLook.palette, playerParams, null, youStart, startHeading, YOURS),
    sector: sector ? sector.number : null, // the route's number: shown, and what the sector pays by
    curve: sector ? curve : null, // its place on the difficulty curve: what the sector is built and scaled by
    stage, // the leg of a planet sector (space, surface, orbit), or null
    twist, // the sector's twist in play (see twists.js), or null
    finale, // a boss-less ordinary sector: its last wave is its finale, and clears it (see createSim); read only
    endsOnSurface, // a boss-less planet sector, every leg of it: its surface ends it (see clearSurface); read only
    // free (no run), surface, arrive, wave, breather, descend, boss, gate, warped; leaving once a leg has ended
    phase: terrain ? 'surface' : stage === 'orbit' ? 'boss' : straightDown ? 'descend' : overhead ? 'wave' : sector ? 'arrive' : 'free',
    phaseTimer: stage === 'orbit' ? BOSS_DELAY : ARRIVE_TIME,
    waveIndex: 0,
    waveTotal: escort ? escort.attacks.length : defend ? defend.attacks.length : lay ? strikes.length : interception ? interception.attacks.length : waves.length,
    duel: null,         // a squadron duel's state (see duelfight.js createDuelFight), else null
    tame: sector?.tame === true, // the repair drones at the wrecks know you (voyage.js dronesTame): drawn (render/drones.js) and spoken of, and nothing in the fight
    lit: sector?.lit === true, // the story's first beacon is lit (voyage.js roadLit): so is every gate of the road, which mends you as you pass (litgate.js)
    kept: sector?.kept === true, // you kept two warships from firing on each other, in the story (voyage.js peaceKept): spoken of on the radio, and nothing else
    // Where the broken Gate hangs in the sky, once the story is won: in space where the Bloom is (voyage.js storyWon; render/skygate.js).
    skyGate: sector?.gateBroken && !sector.mix?.story && !terrain && alienWorld(sector.territory ?? null, ship.side) ? placeSkyGate(createRng(seed).fork('sky gate'), plan) : null,
    said: [...(sector?.said ?? [])], // what the comms have told of the story's gifts this run: 'gate', 'crew' (voyage.js voyageAfter)
    guardHelp: null, helper: null, // the old guard's lamp fitted (see guardhelp.js), and he while he is here to help you; null without
    twoGuns: null,   // the pair of guns at your side (see twoguns.js); null without that relic
    gangs: null, // the rogues at work in their space (see roguegangs.js); null anywhere else
    wreckCrews: null, // the wrecks' drones as they come to mend you (see wreckcrews.js); null without that relic, or with no wreck here
    gate: null,         // { pos, normal, radius, hole } once the boss is down; a warp hole (`hole`) once a fleet battle is lost (see directBattle)
    objective: null,    // on a surface in a run: its ground targets, { total, left, done }
    // On a surface: where props and the mimics' spots keep out, [{ x, z, r }]: the start's, the landmark's and the
    // ruins' pads here.
    rails: city?.rails ?? null, // a city's elevated lines (see gen/city.js planRails)
    clearings: terrain ? [
      { x: 0, z: 0, r: PROP_START_CLEAR },
      ...(landmark ? [{ x: landmark.x, z: landmark.z, r: landmark.reach }] : []),
      ...(ruins?.pads.map((p) => ({ x: p.x, z: p.z, r: p.radius + p.rim })) ?? []),
      ...(field ? fieldClearings(field, curve >= CRAWLER.from) : []),
      ...countryWorks.map((w) => w.clear),
    ] : [],
    landmark,           // on a surface: its landmark (see gen/landmarks.js), solid in the obstacle grid; null where none fits
    ruins,              // on a surface with a ruins overlay: its cluster (see gen/ruins.js), solid in the obstacle grid; null where none
    traffic: null,      // over a city: its flying craft, nobody's (see citytraffic.js)
    props: [],          // on a surface: its big props (see gen/props.js), solid in the obstacle grid
    sites,              // on a surface in a run: where its required targets stand (see gen/sites.js)
    front: sector?.front ?? null, // the battle on this planet's ground, over it too (see fronts.js), or null
    groundFight: null,  // whoever runs a fight on the ground, for what any of them is asked (its end, who comes, what is solid, what a kill is worth): over your base, `baseFight`
    baseFight: null,    // over your own base, the attack on it (see basefight.js), for what is the base's own: its tower, its ships
    landing: null,      // on a Bloom pilot's own ground, the landing force come down on it (see landingforce.js)
    works: null,        // over a gas giant, its floating works, solid hulls (see gasgiant.js createWorks)
    worksGuard: null,   // …their guards, in a run (see worksguard.js)
    afloat: [],         // …and what else floats there, solid too (see gasfloats.js)
    dive: cloud === null ? null : createDive(), // …and how deep you are in its cloud, and how long (see stepDive)
    walker: null,       // on a surface, its great walker if it has one (see walkerfight.js)
    airfield: null,     // on a surface in a run, its airfield if it has one (see airfield.js)
    yards: null,        // on the Breaking Shore, its yards (see yards.js)…
    shoreWaves: null,   // …and how the rogues come to them (see shorewaves.js)
    diver: null,        // …or on an ocean its diving warship (see diverfight.js)
    fort: null,         // …or over a city, lava or a gas giant its sky fortress (see fortfight.js)
    convoy: null,       // on a surface in a run, its convoy if it has one: `{ plan, ships, gun, drive, said }` (see placeConvoy)
    stands: [],         // a city's districts' stands (see gen/districts.js), each with its `y` and its spheres, solid in the obstacle grid
    walls: [],          // the walls of light shield vehicles hold up (see walls.js), one a vehicle, up or folded away
    domes: [],          // one-way shield domes (see domes.js createDome): a city's districts' and a shield network's, each over its centre on the ground, powered by its sources
    structures: [],     // the sites' pieces: { id, site (its index in sites), kind, x, y, z, yaw, hp, hpMax, points, alive, spheres }
    low: terrain ? { on: false, time: 0 } : null, // on a surface: flying low and fast, and how far into its second
    boss: null,         // the live boss, while one flies
    swarmWay: null,     // for tests, films and the debug keys: which of its ways the next Swarm's fight goes (droneswarm.js WAYS); null, as the sector's seed has it
    swarm: null,        // a Swarm's drones, its command drones its boss's bodies (see droneswarm.js); they outlive it a moment
    // Your side's capital as your wing's berth, in a squadron sector (see standYourCapital) and in a fleet battle (see
    // berthAt): `{ cap, fleet (a battle's, else null), cover (its turrets, each `{ pos, up, wait }` in its frame), stowed
    // (your wing aboard: `{ spec, ship, bay, repair }`), reserve (a General's extra squad still aboard), count (the allies
    // it keeps out), allies, hurried }`, or null.
    home: null,
    capitals: [],       // the capital ships in the sector (see capital.js): not enemies; only a fleet battle's fight hurts one (see capitalfight.js)
    cruisers: [],       // a fleet battle's, one a side (see cruiser.js), each till the battle is over, a wreck once it has come apart
    rogueCruiserMet: false, // it is in this sector, standing or lying: the run has met it
    rogueCruiserEnd: null, // how its meeting here ended, or stands while it is off and far from you: { fled, by: the kind of weapon that hurt it most }, or null (see roguecruiserback.js)
    rogueCruiserDue: planned.flat().find((g) => g.sheath)?.sheath ?? null, // how the rogues' cruiser comes to this sector, 'raid' (with their raid) or 'edge' (dark, from the start), or null; read only
    darkCruiser: null,  // …and the ship itself while it lies dark on the edge: one of `cruisers` that nothing points at, `waveCruiser` once it wakes
    destroyersDue: battleRival && sector.battle.destroyers !== false ? [ship.side, battleRival].filter((side) => destroyersOf(side, 1, false) > 0) : overhead && (overhead.both ? overhead.both.destroyer : bringsDestroyer(overhead, curve)) ? [overhead.by] : [...new Set(planned.flat().filter((g) => isDestroyer(g.role)).map((g) => g.side))], // whose destroyers its fleet battle, its waves or the attack over your base bring, to be made ready; read only
    cruiserDue,         // the cruiser that leads this sector's last wave, its design, or null; read only
    bossDue: sector?.boss ?? null, // the role of the boss this sector ends on, or null; read only
    satBelow: null,     // …and that satellite as the ground under it has it (see satbelow.js), there or its wreck coming down
    rivalSat: null,     // a navy's satellite over the planet below (see rivalsat.js), a wreck once it has come apart; one of `cruisers`, and `waveCruiser`, too
    waveCruiser: null,  // …itself from its jump in, a wreck once it has come apart: the Crescent, a navy's (see cruiserwave.js) or the rogues' (roguecruiser.js), one of `cruisers` too
    crescent: null,     // the Bloom's cruiser (see crescent.js), from its jump in, a wreck once it has come apart
    capitalWrecks: [],  // the sections of a capital broken up (see capitalbreak.js), solid as its hull while they last
    finisher: null,     // a capital's finisher once open, a raid's or a fleet battle's (see finisher.js)
    snare: null,        // a jump trap's Snare (see snare.js), with its joints `parts` and its claws `broken`, or null
    gateWreck: null,    // what is left of the Gate, broken open (gatebody.js breakOpen): its flight, its hull, and its body (`ai`); 'greatgate' `open` says when it stands so
    deadShip,           // a dead ship adrift in the sector (see deadship.js), or null
    firstWave,          // the wave the sector opens at: 1 after a jump trap, else 0
    standing: [],       // over your own base, what of it can be hurt and still stands, the tower first (see basestands.js)
    solidHulls: [],     // what ships are pushed out of, shots stop on and NPCs steer round as hulls: the capitals arrived, the solid sections, the Snare, the dead ship
    landings: 0,        // the times the player has landed on one in this sector (see landing.js), which its price climbs by
    leftAboard: {},     // `{ [ship id]: hull }`: the ships left aboard a capital in this sector, as they were left (see changeShip)
    difficulty: sector ? difficulty(curve) : NO_SCALING,
    score: sector?.score ?? 0, // the run's score, carried in from the last sector
    combo: 1,
    comboTimer: 0,      // seconds left for the next kill to raise the combo
    cleared: false,     // every wave of this sector was cleared (a fleet battle: won)
    battleOver: null,   // a fleet battle's end, 'won' or 'lost' (see endBattle): what the run books it by (see run.js)
    battleLeft: null,   // what it left broken of your capital, read as a bar fell (see capitalstate.js brokenBy), or null
    foes: sector?.battle || sector?.capital ? sector.foes ?? null : null, // what is known of the navies' ships, with one of them to fight here (see capitalstate.js foesOf)
    yours: sector?.yours ?? WHOLE_PERKS, // the numbers of your side's capital as the run has it (see capitalstate.js capitalPerks)
    foeShip: null,      // the enemy's capital in a battle or a raid, kept once it is gone (see capitalstate.js scarsAfter)
    opening: null,      // a fleet battle's opening while it runs, `{ phase: 'warp' | 'bay', t, held }` (see stepOpening), else null
    flawless: true,     // the hull has taken no damage in this sector
    seeds: [],          // the kinds of the seed pods collected in this sector
    chips: 0,           // credits from chips collected in this sector, and from wrecks your capital's tug brought home (see salvagetug.js)
    bounty: 0,          // credits paid for bounties in this leg: an ace's (see twists.js) and every rogue's (see sides.js)
    acePaid: 0,         // of those, the ace's
    pilotLog: {},       // { [id]: { downed: null | { how, by, who?, sector?, kind? }, killedYou, felled?, kills, flight? } }: each named pilot met here (see addRival, seatMate), `kills` of your wing
    hurtYou: { by: -1, at: -Infinity }, // the ship that last shot you and when (a guardian mate's charge, see wing.js), shield or not
    hurtSide: {},       // { [side]: { by, of, at } }: the ship that last hurt one of a side's (`of`), and when (a guardian rival's, see ai.js)
    radio: createRadio(createRng(seed).fork('radio'), air), // your squadron's voices (see callout): its own stream, read by nothing in the fight
    roll: [],            // your wing here, a place each as they first flew, its latest ship (see yourcapital.js homeRows)
    parley: NO_PARLEY(), // a rival's call to fight one on one (see parley.js)
    aid: NO_AID(),      // a mate's call for help, the one who has come for you and the one on your tail (see aid.js)
    rescue: 0,          // credits paid for a freighter saved in this leg (see distress.js)
    /** A jump trap's fighters left alive, as wave groups for its sector (see snare.js survivorsOf). */
    survivors() {
      return survivorsOf(sim.enemies, queue);
    },
    /** A bounty's ace is yet to come in this leg: its group still queued, or in a wave yet to start. */
    get aceDue() {
      const started = sim.phase === 'arrive' ? -1 : sim.waveIndex;
      return queue.some((g) => g.ace) || waves.some((w, i) => i > started && w.some((g) => g.ace));
    },
    pickups: Array.from({ length: MAX_PICKUPS }, () => ({ id: -1, kind: 'hull', item: null, pos: new Vector3(), vel: new Vector3(), life: 0, alive: false, salvage: false })),
    spawnTimer: 0,
    /** The role standing that calls reinforcements (a relay, a radar dish): the first alive, or null. Several never stack. */
    get calls() {
      return sim.enemies.find((e) => e.alive && ROLE_STATS[e.role].calls === true)?.role ?? null;
    },
    callTimer: RELAY_PACK_EVERY, // in the boss stage, until a standing caller's next dart pack
    firstContact: true, // the sector's first group comes from ahead, crossing
    drainEvents() {
      const out = events;
      events = [];
      return out;
    },
    /** Whether a whole needlefin shoal would spawn now (see roomForShoal). */
    roomForShoal() {
      return roomForShoal();
    },
    /** Make enemy `e` an elite as the director makes one (its kit is armed apart, by armKit). */
    makeElite(e) {
      makeElite(e);
    },
    /** Make enemy `e` a bounty's ace as the director makes one (its kit is armed apart, by armKit). */
    makeAce(e) {
      makeAce(e);
    },
    /** Arm enemy `e` with a planned kit (planKit's), as an elite or ace spawning with one is. */
    armKit(e, kit) {
      armKit(e, kit);
    },
    /**
     * Spawn one enemy at `position` (or a free point around the player), facing `quaternion` (or the player),
     * unless the field is full (fieldMax: MAX_ENEMIES, and more in a squadron sector or a border). `look` seeds its design and livery: one number from the sim's stream unless
     * given, so a design never shifts the sim's later draws. A needlefin flies only in a shoal: one alone is a shoal
     * of one, under the shoals' rule (see spawnShoal), else null. `fenced` fences it off from the other sides (see makeShip);
     * `side` and `rings` are addEnemy's.
     */
    spawnEnemy(role, position, quaternion, look = rng.int(0, 0xffffffff), { fenced = false, side, rings, host, radius } = {}) {
      if (freeEnemies() >= fieldMax) return null;
      if (role === 'needlefin') return spawnShoal(position, quaternion, look, { size: 1, fenced })[0] ?? null;
      const pos = position ?? findSpawnPoint();
      if (!pos) return null;
      return addEnemy(role, pos, quaternion, look, { fenced, side, rings, host, radius });
    },
    /**
     * Rival `pilot` (campaign.js castFor's) arrives at `position`, facing the player (or as `quaternion`), as a sector's
     * flight brings them (see addRival), of no wave. For the harness and tests.
     */
    spawnRival(pilot, position, quaternion) {
      const aim = player.alive ? player.flight.position : startPoint;
      return spawnFlight([pilot], position, quaternion ?? lookRotation(position, aim, new Quaternion()), null).ships[0];
    },
    /** A rival flight of `pilots`, the leader first, arrives as a sector brings one (see spawnFlight), at `position` (else ahead of you) as spawnRival's. */
    spawnFlight(pilots, position = forwardOf(player.flight.quaternion, new Vector3()).multiplyScalar(FLIGHT_AHEAD_OF_YOU).add(player.flight.position), quaternion) {
      const aim = player.alive ? player.flight.position : startPoint;
      return spawnFlight(pilots, position, quaternion ?? lookRotation(position, aim, new Quaternion()), null).ships;
    },
    /**
     * A boss of `role` (the carrier by default) arrives at `position` (or about BOSS_AHEAD from the player, off the nose but in view, inside the
     * arena and clear of the big bodies) with its parts pinned on, in its livery, jumping in from hyperspace (see
     * warpIn). Null if a boss already flies, if the sim is on a surface, or if there is no room. `look` builds it,
     * hull and parts; without one, spawnEnemy draws it from the sim's stream. One that `stood` there before you came does not jump in.
     */
    spawnBoss(position, role = 'carrier', look, stood = false) {
      if (sim.boss || terrain) return null; // bosses stay in space
      if (role === 'greatgate') sim.gateWreck = null; // (the debug key's second one takes the first's place)
      const pay = bossPay(role, sim.sector ?? 1); // a boss without a weight is refused here
      const { arrives, course } = ROLE_STATS[role];
      const pos = position ?? (greatPieces.length > 0 && course?.among ? findBerth(arrives, course.among) : findBossSpot(arrives));
      // One that keeps upright (its course comes about) arrives heading your way, on no steeper a slope than it climbs.
      let slope;
      if (pos && ROLE_STATS[role].course?.about) {
        _v.copy(player.alive ? player.flight.position : startPoint).sub(pos);
        const most = Math.hypot(_v.x, _v.z) * Math.tan(CLIMB_MOST);
        _v.y = Math.max(-most, Math.min(most, _v.y));
        slope = lookRotation(pos, _v.add(pos), new Quaternion());
      }
      const host = sim.spawnEnemy(role, pos, slope, look, { fenced: true }); // a boss fights you and your wing alone (see makeShip)
      if (!host) return null;
      host.phase = 1;
      if (role === 'ghost') host.flying = createFlying(...GHOST_PILOT);
      host.fighters = 0;
      host.fighterLook = rng.int(0, 0xffffffff); // its fighters share a design and livery
      host.split = null; // in several bodies: `{ bodies }`, and a shattered one's `timer` and `fusing` (see stepSplit); null while one ship
      host.pools = null; // the hull each of a shattered one's ships had left as they last joined, by role (see shatterBoss)
      host.whole = 0; // seconds whole before it may shatter again
      const way = ROLE_STATS[role].swarm ? sim.swarmWay ?? wayOf(createRng(seed).fork('swarm way').next()) : null; // which of its fights a Swarm's is (droneswarm.js)
      const { bodies } = ROLE_STATS[role];
      if (bodies) embody(host, { ...bodies, ...WAYS[way]?.bodies });
      const { knee, free } = host.form ?? ROLE_STATS[role];
      host.dmg.staying = createStaying(host.dmg.hullMax, knee, BOSS_PHASES[role].slice(1).map((p) => p.at), free); // its hull hardens and seals
      // its kill, its parts' (mounted as it spawned, see mountParts; its bodies) and (as a fight goes through them) one
      // shattering's ships' share its pay less the clear's, by their POINTS (a part that never dies has none)
      const shatter = ROLE_STATS[role].shatter, ships = shatter ? shatter.into.reduce((n, r) => n + POINTS[r], 0) : bodies?.last && way !== 'four' ? POINTS[bodies.last] : 0; // (with no fourth to come, the third's fall pays that one's too: see pointsOf)
      host.payScale = (10 * pay * (1 - BOSS_CLEAR_SHARE)) / host.parts.reduce((n, p) => n + (POINTS[p.role] ?? 0), POINTS[role] + ships);
      host.owes = way === 'three' ? POINTS[bodies.last] : 0;
      sim.boss = host;
      if (ROLE_STATS[role].swarm) sim.swarm = createDroneSwarm(sim, host, { sector: sim.curve || sim.sector || 1, rng: swarmRng, io: swarmIo, way });
      sim.cloud.clear(); // a new boss's wake, if it leaves one, starts from it
      emit({ type: 'bossArrive', role: host.role, pos: host.flight.position.clone() });
      callout('boss', voices(), { enemy: host });
      if (!stood) warpIn(host);
      if (host.plan.strip && !host.split) { // (in several bodies it has no deck)
        host.deck = createDeck(host.plan.strip);
        parkCraft(host, () => deckCraft(host));
      }
      return host;
    },
    /**
     * A capital raid opens now (see openRaid): capital ship `design` flown by `side` (its plan's unless given) jumps in
     * ahead with its patrol, its scramble aboard. Null with a raid already open or no room.
     */
    openCapitalRaid(design = 'meridian', side = CAPITAL_PLANS[design].side) {
      return openRaid(design, side);
    },
    /**
     * The raid's capital for the HUD: the capital (`cap`), its `design`, `side` and whether it is `crippled`; its
     * fighters `aboard` (yet to launch), in `repair`, `out` (flying) and `lost` (with a bay that went down); the `job` it
     * asks now (see capitalraid.js raidJob), null once crippled, and that section's `steps`; its `finisher` once open
     * (see finisher.js openFinisher), else null. Null with no raid open.
     */
    raidStatus() {
      return raid ? fleetStatus(raid) : null;
    },
    /** Ship `ship` jumps in from hyperspace now, as a boss, a kitted elite or an ally does (see warpIn). */
    warpIn(ship) {
      warpIn(ship);
    },
    /**
     * A capital ship of `design` jumps in at `position`, its nose along `quaternion`'s (see capital.js), and crawls on
     * from there, flown by `side` (its plan's own unless given). With `hull` (a share of a full bar) it carries a hull
     * bar and can fight another (see capitalfight.js); without, nothing hurts it. With `parts` it carries its parts
     * (see armParts: a fleet battle's with 'battle'); its hull still has no health. `arrived`: it is there already,
     * with no jump (your side's capital as a squadron sector opens). Null on a surface or while MAX_CAPITALS already fly.
     */
    /**
     * Where a capital ship of `design` lies broadside `distance` ahead of you, clear of the bodies (see capital.js
     * clearBroadside): `{ position, quaternion }`, for warpCapital.
     */
    capitalSpot(distance, design = 'meridian') {
      return clearBroadside(player.flight, [{ distance, hull: capitalHull(CAPITAL_PLANS[design]) }], bulks)[0];
    },
    warpCapital(position, quaternion, design = 'meridian', { side, hull, parts = false, arrived = false } = {}) {
      if (terrain || sim.capitals.length >= MAX_CAPITALS) return null;
      const cap = createCapital(nextId++, CAPITAL_PLANS[design], position, quaternion, side);
      if (hull !== undefined) armHull(cap, hull);
      sim.capitals.push(cap);
      if (arrived) cap.arrival = 0;
      else emit({ type: 'capitalIn', id: cap.id, design, pos: cap.flight.position.clone() });
      if (parts) armParts(cap, parts === 'battle');
      return cap;
    },
    /**
     * The fleet battle for the HUD, or null with none: each side's (`ours`, `theirs`) capital (its `design`, `side`,
     * hull bar `hp` and `max`, `core` (its exposed core's seconds left, or null), `breaking` up (from its foe's last shells landing), `crippled`), its
     * fleet (`aboard`, `out`, `bombers` out), and the battle's end, `over` ('won', 'lost' or null).
     */
    battleStatus() {
      return battle ? battleStatus() : null;
    },
    /** Call wingman `id` home (see callHome): whether it is coming. */
    callHome(id) {
      return callHome(id);
    },
    /** Take wingman `id`'s way home back (see stayOut): whether it was. */
    stayOut(id) {
      return stayOut(id);
    },
    /** Call every wingman under CALL_HOME of its hull home: how many are coming for it. */
    callHurt() {
      return sim.wing.filter((w) => w.alive && hurtPast(w) && canCall(w) && callHome(w.id)).length;
    },
    /** What may be sent out from the bay (see bayorders.js): null with no capital of yours to take ships in. */
    orderStatus() {
      return orders?.status() ?? null;
    },
    /** Send order `id` flying `way`, `price` paid, `who` the pilot hired (see bayorders.js): whether it was. */
    send(id, way, price, who) {
      return orders?.send(id, way, price, who) ?? false;
    },
    /** What was paid for orders still inside your capital and repairs not done, owed back if the run ends now (see bayorders.js and battlerepairs.js). */
    ordersOwed() {
      return (orders?.owed() ?? 0) + (repairs?.owed() ?? 0);
    },
    /** What of your capital may be repaired from the bay (see battlerepairs.js), or null. */
    repairStatus() {
      return repairs?.status() ?? null;
    },
    /** Your capital's crews start on repair `id`, `price` paid (see battlerepairs.js): whether they did. */
    mend(id, price) {
      return repairs?.begin(id, price) ?? false;
    },
    /** Send the rescue shuttle for the pod of ship `id`, `price` paid (see rescue.js): whether it was. */
    fetchPod(id, price) {
      const pod = rescue.canFetch(id), sent = Boolean(pod) && orders.sendShuttle(pod, price);
      if (sent) pod.state = 'called';
      return sent;
    },
    /** What your fleet's commander counts out (see outFor), or null with no fleet of yours. */
    commanderOut() {
      return sim.home?.fleet ? outFor(sim.home.fleet) : null;
    },
    /** The crews hurry for the rest of this landing (see hurryCrews): false unless aboard, or once they are. */
    hurryCrews() {
      return hurryCrews();
    },
    /** Your wing and fleet as the bay shows them (see homeStatus), or null with no capital of yours to take them in. */
    homeStatus() {
      return homeStatus();
    },
    /** Launch from the bay the player is aboard (see launch): false unless aboard. */
    launch() {
      return launch();
    },
    /** Refit aboard with `loadout` (armed), carrying `consumables` (see refitAboard): false unless aboard. */
    refit(loadout, consumables) {
      return refitAboard(loadout, consumables);
    },
    /**
     * Change to ship `next` (shipStats') aboard, armed with `loadout` and carrying `consumables` (see changeShip): false
     * unless aboard, or once the ship has changed on this landing. Its price is the run's (see landing.js swapAboard).
     */
    changeShip(next, loadout, consumables) {
      return changeShip(next, loadout, consumables);
    },
    /** The ship the story has just given you (the 'starwakeAboard' event) as you own it: `next` armed with `loadout` and carrying `consumables`, whole (voyageend.js boards). */
    armGiven(next, loadout, consumables) {
      armAboard(next, loadout, consumables, null);
    },
    /**
     * Rearm the player aboard: every secondary full of charges, every module, the side ability and a Nightjar's dark ready (one still
     * running ended, its cooldown over), the boost full, and the carry restocked to `consumables` (a copy kept; the selection moved on if its kind
     * has none, see consumables.js cleanPick). Its price and the restock are the run's (see landing.js rearmAboard). False unless aboard.
     */
    rearm(consumables) {
      if (player.landing?.phase !== 'aboard') return false;
      player.consumables = copyCarry(consumables);
      player.pick = cleanPick(player.consumables, player.pick);
      for (const s of player.secondaries) {
        s.charges = s.stats.charges;
        s.rechargeT = 0;
      }
      for (const m of player.modules) {
        if (endModule(m)) announce(m, false); // a module still running ends, ready again rather than cooling down after
        m.cooldown = 0;
      }
      if (player.ability) {
        if (player.ability.active > 0) endAbility(); // as a module: ready again, a clamp letting go
        player.ability.cooldown = 0;
      }
      player.dark = ship.cloak && createDark(ship.cloak);
      player.cloaked = false;
      player.flight.boost = playerParams.boostMax;
      return true;
    },
    /**
     * Spawn a role's usual group (see run.js packOf), of one design and livery: darts fly in packs of three, skimmers in
     * shoals of up to five, a needlefin shoal as one, grazers always in a pair (see spawnGrazers; none where no ground
     * near you has room for two), others alone. `limit` caps the group size (the director passes what is left of the group); `quaternion` is the lead's heading, which the wingmen share; `look` the group's
     * design and livery, else one drawn from the sim's stream; `fenced` fences it off from the other sides (see
     * makeShip); `side` the side it flies for and `host` a fusion's host side (see addEnemy), `radius` their size in place of one drawn, `rings` its lead's bounty
     * rings and `mates` its mates' (a rogue's, see addEnemy). A Reaver comes with its escorts, whatever the limit (see
     * spawnEscorts), and with no `position` arrives beside something to strip (see arriveBeside). Returns what spawned.
     */
    spawnGroup(role, position, limit = Infinity, quaternion, look, { fenced = false, side, rings, mates = rings, host, radius } = {}) {
      if (limit < 1) return [];
      look ??= rng.int(0, 0xffffffff);
      const at = position ?? (ROLE_STATS[role].disguised ? findLurk() : undefined); // a disguised creature lurks ahead
      if (role === 'needlefin') return spawnShoal(at, quaternion, look, { fenced });
      if (role === 'barbshell' && !position) return spawnBarbshell(look);
      if (role === 'grazer') return spawnGrazers(at, quaternion, look, { fenced, side, rings, host });
      const lead = sim.spawnEnemy(role, at, quaternion, look, { fenced, side, rings, host, radius });
      if (!lead) return [];
      const group = [lead];
      if (role === 'reaver') {
        if (!position) arriveBeside(lead);
        return [...group, ...spawnEscorts(lead, fenced)];
      }
      for (let i = 0; i < packOf(role) - 1 && group.length < limit; i++) { // a dart pack's or a skimmer shoal's mates, either side behind the lead
        const wing = lead.flight.position.clone().add(_v.set((i % 2 === 0 ? 12 : -12) * (1 + (i >> 1)), rng.range(-4, 4), 10 * (1 + (i >> 1))).applyQuaternion(lead.flight.quaternion));
        const mate = sim.spawnEnemy(role, wing, lead.flight.quaternion, look, { fenced, side, rings: mates, host, radius });
        if (!mate) break;
        group.push(mate);
      }
      return group;
    },
    /**
     * A ground target of `role` standing on the surface at (x, z), its up along the ground's normal and its heading
     * from its look, held there; with `objective` (the default) the surface's objective counts it. `required`, as a
     * surface's plan stands its required targets, it stands TARGET_GROW its role's size (a city's share in a city) and
     * is hit out to TARGET_HIT of what is drawn (its radius, which every hit test reads, past its plan's). `guard`, as
     * a surface's plan stands its guards, it stands GUARD_GROW its size, a little under; one that calls reinforcements
     * (the radar) is a `caller`, hit out to TARGET_HIT as a target is (and marked: a beacon and a HUD marker of its
     * own). On a `floor` (a district's stand's top) it stands upright at that height. `paint`, its palette in place of
     * its look's (a convoy's, see placeConvoy). `yaw`, the way it faces in place of its look's. `side`, whose it is, not
     * fenced off from the other sides: one of the Bloom's on its own pilot's ground, your base's guns. `body`, its plan in place of its look's. Ground targets do not count toward MAX_ENEMIES. Null off a surface.
     */
    spawnGround(role, x, z, look = rng.int(0, 0xffffffff), { objective = true, required = false, guard = false, floor = null, paint = null, yaw = null, side = null, body = null } = {}) {
      if (!terrain) return null;
      const up = floor === null ? terrain.normalAt(x, z, new Vector3()) : UP.clone(); // upright on a stand's flat top
      const heading = new Quaternion().setFromAxisAngle(up, yaw ?? (look / 0x100000000) * Math.PI * 2)
        .multiply(new Quaternion().setFromUnitVectors(UP, up));
      const where = terrain.plan.biome === 'city' ? 'city' : 'ground';
      const grow = required ? TARGET_GROW[where] : guard ? GUARD_GROW[where] : 1;
      const caller = guard && ROLE_STATS[role].calls === true;
      const at = new Vector3(x, floor ?? terrain.surfaceAt(x, z), z);
      const colours = paint ?? (role === 'truck' || role === 'railcar' ? convoyPaint(raiders, terrain.plan.biome) : role === 'burner' ? { ...(VEHICLE_PAINTS[raiders] ?? DEFENCE_PAINTS[raiders]) } : Object.hasOwn(GROUND, role) ? { ...DEFENCE_PAINTS[raiders] } : null); // a defence and a convoy's vehicle wear their holder's
      const e = addEnemy(role, at, heading, look, { fenced: side === null, side: side ?? undefined, grow, body, paint: colours }); // a ground site fights only you, but one of a side whoever is against it
      if (required || caller) e.radius = (e.plan.radius * TARGET_HIT) / HIT_SCALE; // what every hit test reads: TARGET_HIT of its look
      e.flight.position.addScaledVector(up, e.plan.foot - GROUND_SINK);
      e.flight.velocity.set(0, 0, 0);
      e.flight.throttle = 0;
      e.grounded = true;
      e.objective = objective;
      e.required = required;
      e.caller = caller;
      e.up = up;
      return e;
    },
    /** A float of `kind` (gen/gasfloats.js) over a gas giant's cloud at (x, z), by itself: for the encounters show. */
    placeFloat(kind, x, z) {
      floats.add({ kind, x, y: 60, z, yaw: 0.6, phase: 0 });
      floats.step(sim.time, 0);
    },
    /**
     * Structure `kind` standing on the ground at (x, z), turned `yaw`, on the site whose pad it stands on, else on a
     * site of its own (a camp, a nest for a pod or a spire, its pad round it at the ground's height there): placed as
     * a site's pieces are, so the view draws it the same way. Null off a surface.
     */
    placeStructure(kind, x, z, yaw) {
      if (!terrain) return null;
      let i = sites.findIndex((site) => site.pads.some((p) => Math.hypot(x - p.x, z - p.z) <= p.radius));
      if (i < 0) {
        const pad = { x, z, radius: PAD_RADIUS, rim: PAD_RIM, level: terrain.surfaceAt(x, z) };
        i = sites.push({
          kind: 'camp', nest: kind === 'pod' || kind === 'spire', x, z, approach: 0, pads: [pad], clear: [{ x, z, r: PAD_RADIUS + PAD_RIM }],
          targets: [], pieces: [], guards: [], links: [], dome: null,
        }) - 1;
      }
      const piece = { kind, x, z, yaw };
      sites[i].pieces.push(piece);
      const s = standStructure(i, piece);
      rebuildObstacleGrid();
      return s;
    },
    /**
     * A part of plan `partPlan` rides `host` (any ship: a boss, a small machine) on `mount` (see createMount; the parts
     * it names given as ships), pinned on now, as its plan's own parts are as it spawns (see mountParts).
     */
    addPart(host, partPlan, mount) {
      return addPart(host, partPlan, mount);
    },
    /** `host` launches the oldest part riding a mount that can detach (see launchPart); null with none. */
    launchPart(host) {
      return launchPart(host);
    },
    /** Ship `ship` fires a rail shot of `spec`'s numbers from `from` along `dir` now (see fireRail). */
    fireRail(ship, from, dir, spec) {
      fireRail(ship, from, dir, spec);
    },
    /** Ship `ship` spits a fan of `count` shrapnel bolts of `spec`'s numbers from `from` along `dir` now (see spew). */
    spew(ship, from, dir, spec, count) {
      spew(ship, from, dir, spec, count);
    },
    /** Ship `ship`'s crusher jaws of `spec`'s numbers close on `from`, facing `dir`, now (see slam). */
    slam(ship, from, dir, spec) {
      slam(ship, from, dir, spec);
    },
    /** Blade launcher `ship` throws a blade from its mouth now (see throwBlade). */
    throwBlade(ship) {
      throwBlade(ship);
    },
    /** Ship `ship` does its one-off act `act` now, as its controls would ask for it (see ACTS). */
    act(ship, act) {
      ACTS[act](ship, 0);
    },
    /** A drop of `kind` at `pos` moving at `vel` now, if the pool has room: the pickup, else null (see addPickup). */
    addPickup(kind, pos, vel, salvage = false, item = null) {
      return addPickup(kind, pos, vel, salvage, item);
    },
    /**
     * A wreck hulk of `radius` at `pos`, at rest, left by a ship of `side`, lasting a big wreck's HULK_LIFE (see
     * breakUp): solid in the obstacle grid at once. For tests, the encounters show and the Reaver debug key. Returns it.
     */
    addWreck(pos, radius, side = null) {
      const h = createHulk({ pos: pos.clone(), vel: new Vector3(), radius, life: HULK_LIFE.big, side });
      wreckHulks.push(h);
      rebuildObstacleGrid();
      return h;
    },
    /** Ship `ship` sends a shockwave of `wave`'s numbers now (see emitWave). */
    emitWave(ship, wave) {
      emitWave(ship, wave);
    },
    /** The boss's phase follows its hull where a show or a test has set it: a new phase is announced and sheds what it sheds, with no seal. */
    updateBossPhase() {
      if (sim.boss) updatePhase(sim.boss, true);
    },
    /** A show opens its boss in `phase`: its hull at that phase's mark, or as many of its bodies down as that stage has lost. */
    stageBoss(phase) {
      if (sim.boss.role === 'greatgate') return void sim.wearGate(phase, true); // its body goes through each change on the way
      const boss = sim.boss, { at, fallen } = BOSS_PHASES[boss.role][phase - 1];
      if (fallen === undefined) boss.dmg.hull = at * boss.dmg.hullMax;
      else {
        for (const body of boss.split.bodies.slice(0, fallen)) destroy(body, null);
        sim.swarm?.dismiss();
      }
      updatePhase(boss, true);
    },
    /** Debug: the Crescent jumps in from the way of `from` (a direction from the sector's middle), or null (see callCrescent). */
    callCrescent: (from) => callCrescent(from),
    /** Show only: a navy's satellite of `design` (rivalsat.js) as it stands over a planet, in the middle's way of `stand`. */
    showSatellite(design, stand) { rivalSat = standRivalSat(RIVAL_SAT_PLANS[design], stand); },
    /** Debug: navy's cruiser `design` jumps in likewise (see callCruiser). */
    callCruiser: (design, from) => callCruiser(design, from),
    /** Debug: the rogues' cruiser comes to you from out of your sight (see roguecruiser.js), or null. */
    callRogueCruiser,
    /** Debug: `ship` is destroyed (unscored) and the Bloom claims its wreck, anywhere in space and whenever, past WAKE_CAP. */
    wakeWreck(ship) {
      forced = true;
      destroy(ship, null);
      forced = false;
    },
    /** Debug: in a fleet battle not yet over, your capital's bar drops to its last broadside, so it falls in moments. */
    loseBattle() {
      if (sim.phase !== 'battle' || battle.over) return;
      const bar = battle.ours.cap.hullBar;
      bar.hp = Math.min(bar.hp, BROADSIDE_DAMAGE);
    },
    /** The Gate here worn to the mark of each stage up to `stage` (debug, shots, films and tests); `through`: with each change gone through at once. */
    wearGate(stage, through = false) {
      const { boss } = sim, phases = BOSS_PHASES.greatgate;
      if (boss?.role !== 'greatgate') return;
      for (let s = boss.phase + 1; s <= Math.min(stage, phases.length); s++) {
        boss.dmg.hull = Math.min(boss.dmg.hull, phases[s - 1].at * boss.dmg.hullMax);
        updatePhase(boss);
        if (through) stepGateBody(boss, sim, changeOf(boss.ai.at), phases, gateIo);
      }
      if (through) layGate(boss);
    },
    /** The Gate's fire `kind` (gateshapes.js FIRE) lit, `t` seconds on (shots, films): it is only seen, as no attack is behind it. */
    lightGate(kind, t = 0) {
      if (sim.boss?.role === 'greatgate') lightFire(sim.boss, kind, t, SHOWN[kind]);
    },
    killAllEnemies() {
      raze((e) => !e.friendly);
      compactEnemies();
    },
    /**
     * Debug: this wave's ships blow up (no score) and the rest of it never comes; in the boss stage, the boss does (or
     * arrives now); in a capital raid its capital is crippled, or its finisher done; in a fleet battle the rival's bar drops to one broadside, or its finisher is done,
     * or once yours has fallen the rival capital is crippled; in an escort, the convoy's live freighters warp through
     * and its attackers blow up; in an intercept, the courier and its attackers blow up (won).
     */
    skipWave() {
      if (sim.phase === 'battle' && battle.over === 'lost') {
        crippleNow(battle.theirs.cap);
        return;
      }
      if (sim.phase === 'battle') { // the rival capital's bar down to its last broadside, so it falls in moments
        const { fall, hullBar: bar } = battle.theirs.cap;
        if (fall) fall.finish();
        else bar.hp = Math.min(bar.hp, BROADSIDE_DAMAGE);
        return;
      }
      if (beacon && !sim.mission.done) { // the tender in its berth, then the beacon lit
        for (const f of sim.freighters) if (isConvoy(f)) f.flight.position.copy(sim.mission.place.dock.pos);
        sim.mission.progress = 1;
        if (sim.mission.docked > 0) sim.mission.lit = LIGHT_TIME;
        return;
      }
      if (sim.mission?.kind === 'escort' || beacon) {
        if (!beacon) for (const f of sim.freighters) if (f.alive && isConvoy(f)) convoySafe(f);
        compactWing();
        raze((e) => e.attacker === true);
        compactEnemies();
        return;
      }
      if (sim.mission?.kind === 'intercept') { // the courier destroyed (unscored), and its escort and rearguard
        if (sim.courier?.alive) destroy(forget(sim.courier), null);
        raze((e) => e.attacker === true);
        compactEnemies();
        return;
      }
      if (sim.mission?.kind === 'defend' || wounded) { // the time run out now, the station standing, and its attackers gone
        if (!sim.mission.done) holdStation();
        raze((e) => e.attacker === true);
        compactEnemies();
        return;
      }
      if (lastWatch) return void lastWatch.beaten(); // now, and all that comes of it follows
      if (starFight && !starFight.waits) return void starFight.beaten();
      if (standoff) { // won now, and the rogues gone
        standoff.finish();
        raze((e) => e.attacker === true);
        compactEnemies();
        return;
      }
      if (sim.phase === 'raid') {
        if (raid.finisher) raid.finisher.finish();
        else crippleNow(raid.cap);
        return;
      }
      if (sim.phase === 'formup' || sim.phase === 'duel') {
        duel.skip();
        return;
      }
      if (sim.phase === 'boss') {
        if (sim.boss) destroy(forget(sim.boss), null);
        else sim.phaseTimer = 0;
        compactEnemies();
        return;
      }
      if (sim.phase !== 'wave') return;
      if (sim.snare) for (const part of sim.snare.parts) part.alive = false; // a jump trap ends with its claws
      queue.length = 0;
      raze((e) => e.wave === sim.waveIndex);
      compactEnemies();
    },
    /** Drop every lock, paint and charge in progress (the game pauses); the trigger must be let go before it counts again. */
    cancelHolds,
    /**
     * A beacon's wing, as the beacon brings it but spending none and refused by nothing (tests): `elite` (true or false)
     * in place of its roll, or a `kit` for an elite arrival to carry; `ship` flies every wingman in that ship in place of
     * its draw (the draws unchanged). Returns the wingmen that came.
     */
    callWing: ({ elite = null, kit = null, ship = null } = {}) => beaconWing(statsFor('beacon').duration, kit ? true : elite, kit, ship),
    /**
     * Your squadron comes into `count` places (see squadronArrival), anonymous wingmen filling those left unless
     * `anonymous` is false: the one call that brings it in, for a squadron sector and a fleet battle alike. Returns the
     * wingmen that came.
     */
    launchSquadron: (count, { anonymous = true } = {}) => squadronArrival(count, anonymous),
    /**
     * A beacon used now, as F uses one but spending none (debug): refused as a carried one would be (its wing still out,
     * or no fight left), else its wing comes, `elite` (true or false) in place of its roll; the use or the refusal is
     * emitted as F's is. Returns the wingmen that came.
     */
    callBeacon({ elite = null } = {}) {
      if (!player.alive) return [];
      const reason = CONSUMABLES.beacon.refused();
      if (reason) {
        emit({ type: 'consumableRefused', id: 'beacon', reason });
        return [];
      }
      const { duration } = statsFor('beacon');
      const came = beaconWing(duration, elite);
      emit({ type: 'consumable', id: 'beacon', amount: duration });
      return came;
    },
    /** The ships `owner`'s shots can hurt, as a list of its own (tests; see foesOf). */
    foesOf: (owner, side = null) => foesOf(owner, side),
    /**
     * A distress call now, its freighter and raid drawn from a stream of their own (debug): in a sector's space, with
     * no freighter out (see arriveDistress). Returns the freighter, or null.
     */
    callDistress() {
      if (!callable || !player.alive) return null;
      const call = planCall(createRng(seed).fork('distress debug'), curve, plan.environment);
      return arriveDistress(call, sim.phase === 'wave' ? sim.waveIndex : null);
    },
    /** A space event now, laid beside you (debug), in a sector's space: of the kind it drew, else a corona's flare or a comet anywhere else. Returns whether one comes. */
    callSpaceEvent: () => Boolean(star && sector) && player.alive && spaceEvents.call(),
    step,
  };
  onAir = createOnAir({ sim, air, rng: createRng(seed).fork('radio rivals'), emit, voices });
  if (sector?.voyage) voyage = sim.voyage = createVoyage(sim, { story: sector.voyage, satellites: asteroids.filter((a) => a.satellite), rng: createRng(seed).fork('recording'), emit });
  const player = sim.player;
  const aid = createAid(sim, { emit, callout, voices });
  orders = createOrders(sim, {
    mix, rng: createRng(seed).fork('orders'), hires: sector?.hires,
    hooks: {
      emit, wingHeld, taken: takenByWing, launchWing, launchBomber, launchShuttle, launchBrood, answer: answerWing, shuttleBack: (pod) => rescue.back(pod),
      sells, fallen: () => brood?.fallen() ?? null, dock: () => docksOf(sim.home.cap.plan).indexOf(player.landing.bay), bayStanding: (bay) => bayOpen(sim.home.cap, bay), holdDoor,
    },
  });
  if (battleRival) repairs = createRepairs(sim, { terms: sector.battle.repairs, hooks: { open: berthOpen, emit } });
  const rescue = createRescue(sim, {
    emit, bringIn, open: fetches, arena: plan.arena, gone(f) {
      f.alive = false;
      emit({ type: 'despawn', id: f.id });
    },
    fetched(mate) {
      const log = sim.pilotLog[mate.id];
      log.downed = { ...log.downed, fetched: true };
      aid.fetched(mate);
    },
  });
  const parley = createParley(sim, { rng: createRng(seed).fork('story'), emit, gone: jumpOut, air: tuning.boltLife, duel: Boolean(dueling) || Boolean(battleRival) }); // no quarter or one on one in a duel or a battle
  const pack = createPack(sim, {
    rng: createRng(seed).fork('pack'), hidden: (pos) => stormy(pos), params: () => playerParams, floor: terrain ? (x, z) => terrain.surfaceAt(x, z) : null,
    bolt: { speed: tuning.boltSpeed, life: tuning.boltLife, radius: BOLT_RADIUS }, emit,
  });
  const lamp = sector?.mix?.kind === 'lastwatch' ? null : (sector ?? bare)?.lamp;
  if (lamp) sim.guardHelp = createGuardHelp(sim, lamp, {
    rng: createRng(seed).fork(`old guard ${sector?.stage ?? ''}`), emit, send: warpOut,
    mayCome: () => player.alive && !dueled() && !player.landing && !sim.opening && !sim.cleared && !duel && !aid.guard && !wreckInside?.slow && !sim.enemies.some((e) => e.alive && e.terms === 'single'),
    bring: () => {
      const { position } = player.flight, at = new Vector3(), [across, high, ahead] = GUARD_HELP.off, quaternion = player.flight.quaternion.clone();
      if (terrain) { // level, however you dive: he has the ground under him before he can steer
        const way = forwardOf(quaternion, new Vector3()).addScaledVector(upOf(quaternion, _v), -forwardOf(quaternion, _w).y).setY(0);
        if (way.lengthSq() > 1e-4) lookRotation(at.set(0, 0, 0), way, quaternion);
      }
      const hulls = bulk(sim), room = () => isClearSpawn(at) && hulls.every((h) => h.pos.distanceTo(at) > h.radius + GUARD_ROOM) && sim.solidHulls.every((h) => hullGap(h, at) > GUARD_ROOM);
      for (let i = 0; i < 12; i++) { // on your right, else your left, and higher each time neither has room for him
        at.set(i % 2 ? -across : across, high, -ahead).applyQuaternion(quaternion).add(position);
        at.y += WING_DROP * (i >> 1);
        if (terrain) for (let far = 0; far <= GUARD_RUN; far += 30) { // over all the ground he flies on over as he comes out of his jump
          forwardOf(quaternion, _w).multiplyScalar(far).add(at);
          at.y = Math.max(at.y, position.y, terrain.surfaceAt(_w.x, _w.z) + SPAWN_HEIGHT + 1);
        }
        if (room()) break;
      }
      const w = addGuard(at, WATCH_LEVEL);
      w.flight.quaternion.copy(quaternion);
      forwardOf(quaternion, w.flight.velocity).multiplyScalar(player.flight.velocity.length());
      return w;
    },
  });
  if (sector?.twoGuns) sim.twoGuns = createTwoGuns(sim, berthOf(player.plan), {
    apart: CONVERGE_RANGE, floor: terrain ? (x, z) => terrain.surfaceAt(x, z) : null,
    lead: (from, ship, speed, out) => leadTarget(from, ship.flight.position, _rel.copy(ship.flight.velocity).sub(player.flight.velocity), speed, out),
    fair: (ship) => !yoursToAnswer(sim, ship), foe: (e) => targetable(e) && !arriving(e) && !e.friendly && !yoursToAnswer(sim, e),
    fire(i, from, dir, damage) {
      const shot = player.primary.shot;
      _w.copy(dir).multiplyScalar(shot.speed).add(player.flight.velocity);
      if (!sim.projectiles.spawn({ pos: from, vel: _w, damage, owner: 'player', life: Math.min(shot.life, TWO_GUNS.reach / shot.speed), radius: BOLT_RADIUS, kind: TWIN_KINDS[i], damageKind: shot.damageKind, twin: i })) return false;
      emit({ type: 'shot', owner: 'player', id: -1, twin: i, pos: from.clone(), dir: dir.clone() });
      return true;
    },
    blast(at, wide, damage) {
      const pos = at.clone();
      emit({ type: 'twinBlast', pos, radius: wide });
      blast(pos, wide, damage, 'player', player.primary.shot.damageKind);
    },
  });
  const batteries = createBatteries(sim, {
    rng: createRng(seed).fork('batteries'), spread: spreadDirection, hidden: (pos) => stormy(pos), reaches: (from, e) => targeting.reaches(from, e), boltRadius: BOLT_RADIUS, emit,
  });
  const rack = createRack(sim, {
    rng: createRng(seed).fork('rack'), spread: spreadDirection, hidden: (pos) => stormy(pos), reaches: (from, e) => targeting.reaches(from, e), boltRadius: BOLT_RADIUS, emit,
    strike: (e, damage, at, dir) => hurt(e, damage, at, dir.clone().negate(), 'player', 'acid', RACK_SOURCE), disarm, refill: refillBoost,
    /** Where the beam of `damage` from `from` toward `to` ends, if a dome or a wall stops it: it is spent on that; or null. */
    stopped(from, to, damage) {
      const stop = fireStop('player', null, from, to), at = new Vector3();
      return stop && (stopAt(stop.by, from, to, stop.t, at, damage, 'player'), at);
    },
  });
  /**
   * The ships a bolt, missile, mine or blast of `owner`'s can hurt: the other side's. The player's hurt the enemies
   * but your side's own (see makeShip `friendly`); the wing's those but the ground targets, which stay yours (but one you have just hit in a battle on the ground, groundwar.js `forWing`); both also
   * hurt a wingman a rider has turned to the Bloom (see turnedWing). Your capital's turrets' (`cover`, fired for
   * `side`) the wing's but a fenced ship (a boss, its parts and adds), a bounty's ace (yours to take) and one of a side
   * not hostile to `side`. An enemy's, fired for `side` (see firesFor), the player and a distress call's freighter
   * and a defend's station while your side is hostile to it, each wingman whose side is (yours, or the Bloom's once turned), and every enemy of
   * a side hostile to it that is not fenced (see makeShip), nor a gun of an outpost's (baseguns.js createPostGuns), nor, unless it fires for your side, a bounty's ace (see
   * ai.js leftToYou); a fenced shooter's (`side` null) only your side. A ship still jumping in is none of them: what
   * is fired passes through it. The wing's, the cover's and the enemies' are a list of their own each call, so one
   * held while ships are hurt never changes under its holder; the player's is the enemies' own list, or a list of its
   * own while one of them is still jumping in or is your side's, a wingman is turned, or a cruiser leads the wave, whose
   * hull your side's fire wears down too. Any but the enemies' own goes onto `out`, if given.
   */
  function foesOf(owner, side = null, out = []) {
    if (owner === 'player' && !struckCruiser()?.alive && !sim.enemies.some(passedBy) && !sim.wing.some(turnedWing)) return sim.enemies;
    let n = foesBefore(owner, side, out, 0);
    for (const e of sim.enemies) if (enemyFoe(owner, side, e)) out[n++] = e;
    out.length = foesAfter(owner, out, n); // cut to what is in it, never emptied first: an emptied list gives up its room, and the next push makes it anew
    return out;
  }

  const one = [null];
  /** The cruiser whose hull your side's fire wears down: the one that leads the wave, or the rogues' while it lies dark. */
  const struckCruiser = () => sim.waveCruiser ?? sim.darkCruiser;
  /** A shot, a beam or a blast met `hull`: the rogues' cruiser dark on the edge wakes to it at its next step, as found if it was `ours`. */
  const rouse = (hull, ours) => { if (hull && hull === sim.darkCruiser) hull.roused ||= ours; };
  /** That one as a list of its own, or none. */
  const cruiserAlone = () => ((one[0] = struckCruiser()) ? one : NONE);

  /** Whether enemy `e` is among the foes of `owner`'s fire for `side` (see foesOf). */
  const enemyFoe = (owner, side, e) => (owner === 'player' ? !passedBy(e)
    : owner === 'wing' ? (!e.grounded || e.forWing) && !passedBy(e)
      : owner === 'cover' ? !e.fenced && !e.ace && !e.grounded && !passedBy(e) && hostile(side, e.side) // see stepCover
        : side !== null && e.alive && !e.fenced && !e.ofPost && !arriving(e) && hostile(side, e.side) && !(leftToYou(e) && hostile(side, player.side)));

  /** `owner` fires for your side: you, the wing or your capital's turrets. */
  const ourFire = (owner) => owner === 'player' || owner === 'wing' || owner === 'cover';

  /**
   * The foes of `owner`'s fire for `side` listed before the enemies (see foesOf), into `out` from place `n` on; gives the place after the last: for an enemy's, the
   * player, a distress call's freighters and a defend's station while your side is hostile to `side`, and each
   * wingman whose side is (yours for a fenced shooter's); none for your side's.
   */
  function foesBefore(owner, side, out, n) {
    if (ourFire(owner)) return n;
    const ours = against(side);
    if (ours && player.alive) out[n++] = player;
    for (const w of sim.wing) if (w.alive && !arriving(w) && (side ? hostile(side, w.side) : w.side === player.side)) out[n++] = w;
    if (ours) for (const f of sim.freighters) if (f.alive && !arriving(f)) out[n++] = f;
    if (ours && sim.station?.alive) out[n++] = sim.station;
    return n;
  }

  /** The foes of `owner`'s fire listed after the enemies (see foesOf), into `out` from place `n` on, as foesBefore's: for your side's, each wingman a rider has turned and a wave's cruiser's hull; none for an enemy's. */
  function foesAfter(owner, out, n) {
    if (!ourFire(owner)) return n;
    for (const w of sim.wing) if (turnedWing(w)) out[n++] = w;
    const cruiser = struckCruiser();
    if (cruiser?.alive && !arriving(cruiser)) out[n++] = cruiser;
    return n;
  }

  /** A ship your side may take as its target (see ai.js targetable), never one of your side's own (see makeShip `friendly`). */
  const yourTarget = (e) => targetable(e) && !e.friendly;

  /** What your side's fire passes through: a ship still jumping in, or one of your side's own (see makeShip `friendly`). */
  const passedBy = (e) => arriving(e) || e.friendly;

  /** Wingman `w` fights against your side: a rider has turned it to the Bloom (see turn), for now or for good (a fusion). */
  const turnedWing = (w) => w.alive && !arriving(w) && w.side !== player.side;

  /** Shot `o` is one you fired yourself: not your wing's, nor a gun's that aims by itself. */
  const yourOwn = (o) => o.owner === 'player' && !BY_ITSELF.has(o.source);

  /** Fire of an enemy's for `side` (see firesFor) is against you: not a gun of your base's, nor a ship of your fleet's. */
  const against = (side) => side === null || hostile(side, player.side);

  /** Fire of `owner`'s for `side` is a gun's of your side in a ground fight, your base's. */
  const ofYourGuns = (owner, side) => sim.groundFight !== null && owner === 'enemy' && !against(side);

  /** The side `ship`'s fire is for, whose rivals it hurts (see foesOf): its own, or null for a fenced ship, which fights only your side. */
  const firesFor = (ship) => (ship.fenced ? null : ship.side);

  /**
   * The kind of damage enemy `ship`'s own fire deals (see sides.js fireKind): a stolen turret's its own (a Reaver's,
   * see stepStrips), else its side's, a fusion's its host's (the Bloom wakes a ship's old guns: see fusion.js) and a
   * taken ship's the side a rider took it from (see take); none for a fenced ship but a capital ship's part, which
   * fights only your side but with its side's guns.
   */
  const fireOf = (ship) => (ship.fenced && !ship.mount?.host.capital ? null : ship.stolen ?? fireKind(ship.fusion ?? ship.taken?.from ?? ship.side, ship.role));
  /** The kind `ship`'s shot is heard as: its fire's, and a boss's (whose damage is untyped) its side's. */
  const voiceOf = (ship) => fireOf(ship) ?? fireKind(ship.side, ship.role);
  /** Whose `role` is: the Bloom's a creature, a side-unique role its own side's, any other `given`'s (the holder's unless given). */
  const sideOfRole = (role, given) => (isCreature(role) ? 'bloom' : ownSide(role) ?? given ?? raiders);

  /** Who is credited with what a shot of `owner`'s destroys (see destroy): its side, or null for the enemies' and your capital's turrets'. */
  const credit = (owner) => (owner === 'enemy' || owner === 'cover' ? null : owner);
  player.target = null;         // the enemy the HUD brackets and the guns converge on
  const targeting = createTargeting(sim, {
    capitalEntry, groundHit: terrain ? groundHit : null, obstaclesAt: (at, radius, out) => obstacleGrid.query(at, radius, out),
    boltRadius: BOLT_RADIUS, hitScale: HIT_SCALE,
  });
  const wantedTarget = (e) => !e.friendly && !stormy(e.flight.position);
  player.lead = new Vector3();  // where to aim so a bolt meets the target (valid while hasLead)
  player.hasLead = false;
  player.leadAngle = Infinity;  // nose to lead point, radians
  player.onTarget = false;      // a shot fired now would be helped onto (or already meet) the target
  player.primary = null;        // the equipped primary and this step's shot (see guns.js)
  player.scatterTurn = 0;       // the scatter pattern's rotation, turned every shot so pellets don't repeat
  player.secondaries = [];      // one runtime state per filled, open secondary slot (see weapons.js)
  player.selected = 0;          // the one the right mouse fires
  player.modules = [];          // one runtime state per filled, open module slot (see modules.js)
  player.ability = null;        // the side ability in its slot (see abilities.js), or none
  player.aegis = 0;             // what is left of an aegis bubble over the ship (see abilities.js soakBubble)
  player.shield = null;         // the equipped shield's numbers on this ship (see modules.js shieldFor)
  player.novaArmed = false;     // a nova shield's shockwave is ready; it re-arms once the shield is full again
  player.cloaked = false;       // a cloak is running: the module's or a Nightjar's own
  player.dark = null;           // a Nightjar's own cloak (see dark.js); null on any other ship
  player.wings = null;          // a Switchblade's wings (see swing.js); null on any other ship…
  player.hitRadius = null;      // …and what a shot or a blast meets of it as they stand (see boss.js shotRadius)
  player.acid = 0; // seconds a boss's acid clings on for (see stepCloud)
  player.perkUses = { secondWind: false, spare: false, ...sector?.carry?.perkUses }; // the once-a-sector perks used (Second wind, Spare parts)
  player.stormed = false;       // the player was in a sandstorm at this step's start
  player.smoked = false;        // …or in a smoke gun's cloud
  player.consumables = copyCarry(sector?.consumables ?? NONE); // what the player carries (see consumables.js)
  player.pick = cleanPick(player.consumables, sector?.pick); // the one F uses
  player.overcharge = 0;        // seconds left of a running overcharge cell
  player.plates = null;         // the Bastion's plates on you, how much of each is left (see boltarmour.js), or null
  // Landing on a capital (see landing.js): `{ cap, bay, phase ('glide', then 'aboard'), t (seconds since the mouth),
  // from, turn (the pose at the mouth, in the capital's frame), ease (the glide's, see glideAlong) }`, or null while
  // flying.
  player.landing = null;
  player.guard = 0;             // seconds left of a launch's protection
  const closeCalls = createCloseCalls({ sim, player, obstacleGrid, params: playerParams, ride: COLLIDE_SCALE, emit });
  const spaceEvents = createSpaceEvents({
    sim, star, bodies, say: saySpace,
    burn(ship, share) {
      const d = ship.dmg;
      hurt(ship, (d.shieldMax + d.fleshMax + d.hullMax) * share, null, null, null);
    },
    hulks: [...hulks, ...greatPieces],
    rocks: underWay,
    plough(rock) {
      gridMoved = true;
      _near.length = 0;
      obstacleGrid.query(rock.pos, rock.radius, _near);
      for (const a of _near) {
        if (!a.alive || a.pos.distanceTo(rock.pos) >= a.radius + rock.radius) continue;
        if (wreckHulks.includes(a)) crushHulk(a);
        else if (a.hp !== Infinity) crumble(a);
      }
    },
    solids(each) {
      for (const cap of sim.solidHulls) for (const { center, extent } of cap.hull.solids) each(_v.copy(center).applyQuaternion(cap.flight.quaternion).add(cap.flight.position), extent, cap.flight.velocity);
    },
  });
  Object.defineProperty(player, 'unseen', UNSEEN);
  /** The planet's mini-boss, a great walker, a diving warship or a sky fortress, or null: made, stepped, hit and paid for alike. */
  const mini = () => sim.walker ?? sim.diver ?? sim.fort;
  /** The player is sheltered by a capital: from a bay's mouth until the launch, and for a launch's protection after it. */
  const sheltered = () => player.landing !== null || player.guard > 0 || starFight?.pulled === true;
  /** Nothing hurts the player: debug, or sheltered. */
  const untouchable = () => sim.invincible || sheltered() || sim.baseFight?.over === 'fell'; // (your tower down, the run is over)
  /** No hit lands on the player: untouchable, or out of phase after a blink (see abilities.js phased). */
  const unhit = () => untouchable() || phased(player.ability);
  const capitalOwn = createOwn(sim, sim.yours.own, seed, { emit, leap, board: comeIn, deliver });
  armLoadout(sector?.hull ?? null, sector?.slot ?? 0);
  if (sector?.plates) wear(player, setFor(ship.id, sector.plates)); // the Bastion's, as you last had them
  if (terrain) {
    const f = player.flight;
    f.throttle = START_THROTTLE;
    forwardOf(f.quaternion, f.velocity).multiplyScalar(playerParams.minSpeed + (playerParams.maxSpeed - playerParams.minSpeed) * START_THROTTLE);
  }
  const gasWorks = cloud === null || bare ? null : createWorks(seed, cloud, () => nextId++);
  if (gasWorks) sim.works = gasWorks.all;
  const floats = cloud === null ? null : createFloats(seed, gasWorks?.all.map((w) => w.works) ?? [], cloud, { id: () => nextId++, stand: (kind) => addStructure(kind, { site: null }), only: bare ? [] : null });
  if (floats) sim.afloat = floats.all;
  if (gasWorks && ground && !bare && !attack) {
    sim.worksGuard = createWorksGuard(gasWorks.all, {
      get you() { return player.flight; },
      /** One of them: in its own paint, of the side it flies for, and paid as a raider. */
      guard(role, w, pos) {
        const look = guardRng.int(0, 0xffffffff), at = hullPoint(w, _v.fromArray(pos), new Vector3());
        return addEnemy(role, at, w.flight.quaternion.clone(), look, { side: sim.raiders, paint: { ...pickPalette(createRng(look), 'raider', role), side: sim.raiders }, draws: guardRng });
      },
      emit(what, pos, more, who = player) {
        if (what === 'called') saySpace("They're calling the guards off their racks.");
        emit({ type: 'worksGuard', what, pos, ...more, ...(who === player ? null : meantFor(who)) });
      },
    });
    for (const w of gasWorks.all) w.struck = (shot) => { if (shot.owner === 'player' || shot.owner === 'wing') hurtOn(w, shot.source, sim.time); }; // its own hull hit, or its rack
  }
  if (home) placeHomeGround(groundRng);
  else if (ground) placeGround(groundRng);
  else if (shown) placeAirfield(shown, 0);
  const holdsMini = terrain && (!bare || surface.walker) && !attack && !front && !shore; // (the encounters show asks for one on a bare ground)
  if (holdsMini) placeDiver();
  if (terrain && !bare && !attack && !front) placeHazards();
  if (holdsMini) placeWalker();
  yield;
  if (terrain && !bare && !attack && !gasWorks && !shore && !terrain.plan.country) yield* placeProps(); // (a lava country is drawn with nothing strewn on it)
  if (holdsMini) placeFort();
  if (ground && !home) placeWarden(); // (among what stands there)
  if (attack) sim.groundFight = sim.baseFight = onBase ? placeBaseFight() : placeBaseSpace();
  if (front) {
    sim.groundFight = placeGroundWar();
    defeat(FRONT_PAGE); // its page is open once you have flown over one
  }
  const wreckInside = deadShip && createWreckInside(sim, deadShip, {
    id: () => nextId++, rng: createRng(seed).fork('dead ship guns'), radius: BOLT_RADIUS, spread: spreadDirection, emit,
    targets: () => foesOf('enemy', 'wreck').filter((s) => !s.unseen && !s.hidden && !s.mount), // whom its bolts can hurt
    give(pos) { // the pool full, it is not lost
      const item = supplyKind();
      if (!addPickup('consumable', pos, sim.zero, false, item)) deliver(item, 'crate');
    },
    say: () => saySpace('Dead warship near. Its guns still work, and your shield recharges at half speed inside.'),
  });
  if (deadShip) {
    deadShip.id = nextId++;
    sim.solidHulls.push(deadShip);
    fittings.push(...wreckInside.things);
    rebuildObstacleGrid();
  }
  if (!trapped) placeHostile();
  const lanes = greatPieces.length > 0 && !terrain && ROLE_STATS[sector?.boss]?.course?.among;
  if (lanes) berthsOf(sim, lanes); // laid out while it loads, not as she comes
  if (stage === 'orbit') enterOrbit();
  else if (straightDown) openStraightDown();
  else if (twist === 'ambush' && sim.phase === 'arrive') startWave(0); // no quiet arrival: they are already here
  if (sector?.carry) takeCarry(sector.carry);
  // A Bloom pilot's wrecks can leave a seed pod (see brood.js createSeedDrops).
  const seeds = ship.side === 'bloom' && !sector?.seeded ? createSeedDrops(seed, ship.perks.rank) : null;
  // A Bloom pilot's brood (see broodwing.js) flies in every sector and leg, here from the first step.
  const brood = sector?.brood?.length
    ? createBroodWing({ sim, members: sector.brood, seed, tuning, emit, make: makeShip, arrive: (w) => { emit({ type: 'spawn', ship: w }); warpIn(w); }, yours: YOURS })
    : null;
  if (brood) {
    sim.brood = brood.log;
    brood.arrive();
  }
  const homeDesign = stage === null && !terrain ? capitalOf(mix) : null; // your side's capital: never a planet's leg
  if (homeDesign) sim.home = standYourCapital(homeDesign);
  if (sim.home?.cap.plan.maw) sim.home.hive = standHive(sim.home); // the Hive-ark's skimmers, and your brood in its maw
  if (defend) sim.station = standStation(); // a defend's station, there before its wing arrives to guard it
  rivalSat = satPlan ? standRivalSat(satPlan, satStand) : null; // …there as you arrive
  if (terrain && sector?.below) sim.satBelow = standSatBelow(sector.below); // …and as the ground under it has it
  if (dueling) duel = createDuelFight(sim, duelWorld(), dueling); // before the wing arrives: it flies the duel's mates
  if (winged && (stage ?? 'space') === 'space') { // the sector's first leg: your side's wing (your squadron first) is here as you arrive, or launches from your capital
    const came = squadronArrival(wingOf(mix), true, sim.home ? { carrier: sim.home.cap.id } : {});
    if (sim.home) sim.home.count = came.length;
  }
  const beacon = lighting ? createBeacon(sim, { emit, flee }) : null, wound = wounded ? createWound(sim, { emit, flee }) : null;
  const standoff = lay ? standStandoff() : null, lastWatch = watchRoad ? standWatch() : null, starFight = starDuel ? standStarwake() : null;
  const lastSector = sector?.mix?.story ? standLastSector() : null;
  if (sector?.mends && derelictHulks.length > 0) sim.wreckCrews = createWreckCrews(sim, { emit, before: sector.carry?.crews });
  if (towed) sim.gangs = standGangs();
  if (escort) arriveConvoy(); // and an escort's convoy beside you
  if (interception) arriveCourier(); // and an intercept's courier at its route's start

  /** What a squadron duel does in the world (see duelfight.js createDuelFight). */
  function duelWorld() {
    return {
      arena: plan.arena, emit, warpOut, gateRoom, findGateSpot, openGate,
      spawnFlight: (pilots, at, quaternion) => spawnFlight(pilots, at, quaternion, 1).squad,
      facing: (from, to) => lookRotation(from, to, new Quaternion()),
      closeWayOut() { sim.gate = null; },
      openBreakOff(pos) { // the way out: a warp hole you may leave by, the duel going on
        const normal = player.flight.position.clone().sub(pos).normalize();
        sim.gate = { pos, normal, radius: GATE_RADIUS, hole: true, breakOff: true };
        emit({ type: 'gateOpen', pos: pos.clone(), hole: true, breakOff: true });
      },
      routed: () => callout('rout', voices()), // your side breaking, said once
      pulls(w) { // one of yours turns away hurt
        emit({ type: 'pilotPulls', id: w.id, callsign: w.callsign, mine: true });
        callout('break', [w]);
      },
      pay() {
        payClear(0, null, null, { duel: true });
        deliver(supplyKind(), 'boss');
      },
    };
  }

  /** How far `p` is from the nearest rock, hulk or prop surface, or big hull's, up to CLEAR_RADIUS. */
  function roomAt(p) {
    _near.length = 0;
    obstacleGrid.query(p, CLEAR_RADIUS, _near);
    return Math.min(CLEAR_RADIUS, ..._near.filter((o) => o.alive).map((o) => o.pos.distanceTo(p) - o.radius), ...sim.solidHulls.map((h) => hullGap(h, p)));
  }

  /**
   * A jump trap opens (see snare.js): the Snare ahead of you, a joint on each claw, and its sector's first wave on you at
   * once from both sides. Its joints pay and drop nothing: the fighters are the pay, as the wave they are.
   */
  function standSnare() {
    const snare = createSnare(nextId++, raiders);
    sim.snare = snare;
    for (const p of bossParts({ partMounts: SNARE_MOUNTS, radius: snare.radius }, capitalLookRng.int(0, 0xffffffff))) {
      const part = addPart(snare, p.plan, mountOn(p.mount, snare.parts), { paid: true });
      partHull(part, CLAW_HULL * sim.difficulty.hull);
    }
    sim.solidHulls.push(snare);
    startWave(0);
  }

  /**
   * The trap a step on: a claw whose joint is down lets go, and with the last the tear springs round as the warp gate,
   * where it was, facing you. Whether it opened.
   */
  function holdSnare() {
    const snare = sim.snare;
    for (let i = 0; i < snare.parts.length; i++) if (!snare.parts[i].alive && !snare.broken[i]) snapClaw(snare, i);
    if (snare.whole > 0) return false;
    const pos = tearPoint(snare), normal = new Vector3(0, 0, -1).applyQuaternion(snare.flight.quaternion); // facing as the claws open
    sim.gate = { pos, normal, radius: GATE_RADIUS, hole: false };
    sim.phase = 'gate';
    emit({ type: 'gateOpen', pos: pos.clone(), hole: false, snare: true });
    return true;
  }

  /**
   * The orbit leg: the player just outside the planet's atmosphere on the arena's side (see orbitSpot), climbing away;
   * the boss warned. Under the rogues' space they level off with a place ahead where theirs will have room to come (see towardBerth).
   */
  function enterOrbit() {
    const { p, dir } = orbitSpot(), stats = ROLE_STATS[sector.boss];
    setFlying(p, greatPieces.length > 0 && stats.course?.among ? towardBerth(p, stats) : dir);
    emit({ type: 'bossWarning', role: sector.boss, side: sideOfRole(sector.boss) });
  }

  /**
   * A planet sector straight down from orbit (no space waves, the boss odds design §4): the player at the orbit leg's
   * spot (see orbitSpot), facing along the planet's limb (level, and toward the arena's middle rather than away), so
   * the planet fills one side and a turn takes you down; the descent is open from the start (`descend`). Facing it
   * outright would dive in before the arrival is read; facing away, as the orbit leg does after a climb, would put it
   * behind you (the builder's ruling).
   */
  function openStraightDown() {
    const { p, dir } = orbitSpot();
    const along = new Vector3().crossVectors(dir, UP);
    if (along.lengthSq() < 1e-6) along.set(1, 0, 0).addScaledVector(dir, -dir.x); // straight over or under the planet
    along.normalize();
    if (along.dot(p) > 0) along.negate(); // toward the arena's middle
    setFlying(p, along);
  }

  /** The player at `p`, heading along `dir` at the speed its throttle holds. */
  function setFlying(p, dir) {
    const f = player.flight;
    f.position.copy(p);
    lookRotation(f.position, _v.copy(f.position).add(dir), f.quaternion);
    f.velocity.copy(dir).multiplyScalar(playerParams.minSpeed + (playerParams.maxSpeed - playerParams.minSpeed) * f.throttle);
  }

  /**
   * Where a planet sector's orbit begins (the orbit leg, and a straight-down opening): just outside the descent
   * planet's atmosphere on the arena's side, `{ p, dir }` with `dir` out from the planet. The spot is the first of
   * ORBIT_TILTS clear of rocks and hulks by CLEAR_RADIUS and inside the arena (straight out always is), else the
   * clearest of them.
   */
  function orbitSpot() {
    const planet = plan.planets[plan.descent], center = new Vector3(...planet.pos);
    const out = center.clone().negate().normalize();
    const side = new Vector3().crossVectors(out, Math.abs(out.y) < 0.9 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0)).normalize();
    const reach = shellOf(planet) + ORBIT_GAP;
    let best = null, bestRoom = -Infinity;
    search: for (const tilt of ORBIT_TILTS) {
      for (let k = 0; k < (tilt === 0 ? 1 : 8); k++) {
        const dir = out.clone().applyAxisAngle(side.clone().applyAxisAngle(out, (k / 8) * Math.PI * 2), tilt);
        const p = center.clone().addScaledVector(dir, reach);
        if (p.length() > plan.arena - 100) continue;
        const room = roomAt(p);
        if (room > bestRoom) [best, bestRoom] = [{ p, dir }, room];
        if (room >= CLEAR_RADIUS) break search;
      }
    }
    return best;
  }

  /**
   * What the last leg of a planet sector left (see foldLeg): the shield, boost, combo, whether the hull is untouched,
   * the nova, each secondary's charges and recharge and each module's run or cooldown, by slot, the ability's, a Nightjar's dark, a running
   * overcharge and scan, and the wing that came with you (arriving beside you as a called one does) with the beacon's timer.
   */
  function takeCarry({ shield, boost, combo, comboTimer, flawless, novaArmed, secondaries, modules, ability = null, dark = null, overcharge, scan, wing = [], beacon = null }) {
    player.dmg.shield = Math.min(shield, player.dmg.shieldMax);
    player.flight.boost = Math.min(boost, playerParams.boostMax);
    sim.combo = combo;
    sim.comboTimer = comboTimer;
    sim.flawless = flawless;
    player.novaArmed = novaArmed;
    player.overcharge = overcharge;
    sim.scan = scan;
    for (const { slot, charges, rechargeT } of secondaries) Object.assign(player.secondaries.find((s) => s.slot === slot), { charges, rechargeT });
    for (const { slot, active, cooldown } of modules) Object.assign(player.modules.find((m) => m.slot === slot), { active, cooldown });
    if (ability && player.ability?.id === ability.id) Object.assign(player.ability, { active: ability.active, cooldown: ability.cooldown });
    if (dark && player.dark) Object.assign(player.dark, dark);
    if (filling(player)) endAbility(); // what hung is not carried: the run ends at the leg
    if (beacon?.spore) sporeCall(beacon.left); // a creature is not carried: two come again, for the time left
    else sim.beacon = beacon && { ...beacon };
    arrive(wing);
  }

  /**
   * The ground of a surface in a run, from `r`: the roles of its required targets, clamp(3 + ⌈sector / 3⌉, 4,
   * MAX_TARGETS) of them (targetKinds in turn), and how many mimics lie dormant on it (one or two where the mix has
   * mimics). The mix is the surface's (see surfaceMix); an alien world counts as one with creatures.
   */
  function groundRoles(r) {
    const mix = surfaceMix(curve, plan.environment, surface.biome, sector.territory ?? null).map(([role]) => role);
    const kinds = targetKinds(curve, livingGround(surface.biome) || mix.some(isCreature)); // living ground has creatures whatever its field
    const count = Math.min(MAX_TARGETS, Math.max(4, 3 + Math.ceil(curve / 3)));
    const roles = shuffle(r, Array.from({ length: count }, (_, i) => kinds[i % kinds.length]));
    return { roles, mimics: mix.includes('mimic') ? r.int(1, 2) : 0 };
  }

  /**
   * A surface in a run: its required targets where its sites stand them, the sites' optional flak and structures,
   * and its dormant mimics, each on its own spot away from the sites (see groundSpots). The required targets are the
   * objective; with no site for any, there is none.
   */
  function placeGround(r) {
    for (const site of sites) sim.clearings.push(...site.clear);
    const targets = [];
    for (const site of sites) {
      const own = site.at ? [placeAirfield(site, r.int(0, 0xffffffff))] : site.targets.map((t) => sim.spawnGround(t.role, t.x, t.z, r.int(0, 0xffffffff), { required: true }));
      targets.push(...own);
      if (site.dome) placeNetwork(site, own, r);
    }
    for (const site of sites) for (const g of site.guards) sim.spawnGround(g.role, g.x, g.z, r.int(0, 0xffffffff), { objective: false, guard: true });
    targets.push(...placeDistricts(r));
    if (gasWorks) targets.push(...placeOnWorks(r));
    if (shore) targets.push(...placeYards());
    placeStructures();
    if (convoyPlan) targets.push(...placeConvoy(convoyPlan));
    const spots = groundSpots(r, ground.mimics);
    for (const [x, z] of spots) sim.clearings.push({ x, z, r: SPOT_CLEAR });
    for (const [x, z] of spots) {
      const heading = new Quaternion().setFromAxisAngle(UP, r.range(0, Math.PI * 2));
      const m = addEnemy('mimic', new Vector3(x, terrain.surfaceAt(x, z), z), heading, r.int(0, 0xffffffff));
      m.flight.position.y += m.radius * MIMIC_BURIED;
      m.flight.velocity.set(0, 0, 0);
    }
    sim.objective = targets.length ? { total: targets.length, left: targets.length, done: false, escaped: 0, bonus: 0, deduction: 0 } : null;
    planFliers();
  }

  /** Over a gas giant: the targets (returned) and their guards on the decks of its works, which carry them from now on. */
  function placeOnWorks(r) {
    return dealSeats(seed, gasWorks.all.length, ground.roles, curve).flatMap(({ i, seat, role, guard }) => {
      const at = gasWorks.seatAt(i, seat, _v), e = sim.spawnGround(role, at.x, at.z, r.int(0, 0xffffffff), { required: !guard, objective: !guard, guard, floor: at.y });
      gasWorks.stand(e, i, seat, r.range(0, Math.PI * 2), e.plan.foot - GROUND_SINK);
      return guard ? [] : [e];
    });
  }

  /** On the Breaking Shore: its yards' reactors (returned) and the guns they feed (see yards.js), and the ways its waves come in by (see shorewaves.js). */
  function placeYards() {
    const draws = createRng(seed).fork('yards'), look = () => draws.int(0, 0xffffffff);
    sim.yards = createYards({
      sim, solids: obstacleGrid, emit, rng: draws, drop: (g) => destroy(g, null),
      reactor({ at: [x, , z] }, hull) {
        const e = sim.spawnGround('reactor', x, z, look(), { required: true, yaw: Math.PI / 2 });
        e.dmg.hull = e.dmg.hullMax = hull * sim.difficulty.hull;
        return e;
      },
      gun: (role, { pos: [x, y, z] }, navy) => sim.spawnGround(role, x, z, look(), { objective: false, guard: true, floor: y + MOUNT + GROUND_SINK, paint: { ...DEFENCE_PAINTS[navy] } }),
    }, shore.yards, curve);
    sim.shoreWaves = createShoreWaves({
      sim, edge: shore.edge, hidden: (from, to) => hidden(obstacleGrid, from, to), room: () => fieldMax - freeEnemies(), packOf, say: saySpace, rng: draws,
      ship: (role, at, facing, seen) => addEnemy(role, at, facing, seen, { side: 'rogue', draws }),
    }, shore.comes, curve);
    return sim.yards.list.map((yard) => yard.e);
  }

  /** The airfield of `site`, and what sends its fighters up; its target (see airfield.js). */
  function placeAirfield(site, look) {
    const { level, yaw } = site.at, mid = spotAt(site.at, ...MIDDLE);
    const e = sim.spawnGround('airfield', mid.x, mid.z, look, { required: true, floor: level, yaw, body: planAirfieldFor(raiders), paint: { ...DEFENCE_PAINTS[raiders] } });
    Object.assign(e, { hull: fieldHull(curve), radius: AIRFIELD_MARK });
    const looks = createRng(seed).fork('airfield guns'), guns = gunsAt(curve).map((g) => {
      const at = spotAt(site.at, g.x, DECK, g.z);
      return sim.spawnGround(g.role, at.x, at.z, looks.int(0, 0xffffffff), { objective: false, guard: true, floor: at.y + GROUND_SINK, yaw: yaw - Math.PI / 2 });
    });
    const fieldRng = createRng(seed).fork('airfield launches');
    sim.airfield = createAirfield({
      sim, emit, rng: fieldRng, packOf, pair: pairUp, say: saySpace, drop: (ship) => destroy(ship, null),
      room: () => fieldMax - freeEnemies() - sim.airfield.coming,
      ship: (role, at, facing, look) => addEnemy(role, at, facing, look, { draws: fieldRng }),
      draw() {
        const mine = fliers.filter(([role]) => FIELD_ROLES.includes(role)), sum = mine.reduce((n, [, p]) => n + p, 0);
        return mine.length ? asGrazers(pickRole(fieldRng, mine.map(([role, p]) => [role, p / sum])), fieldRng) : ground ? null : 'dart'; // (the encounters show's has no mix)
      },
    }, site, e, curve, guns);
    return e;
  }

  /** A strafer's turn that a pair of grazers flies in its place, as often as they do here; any other as it is. */
  const asGrazers = (role, r) => (role === 'strafer' && grazes && r.chance(GRAZER_TURNS) ? 'grazer' : role);


  /** The guards of a gas giant's works: their rails, and their call, as soon as anything that stands on a works, or the works itself, is hit by your side. */
  function stepWorksGuard(dt) {
    sim.worksGuard.step(dt);
    if (!sim.objective || sim.objective.done) return; // (the rest stay on their racks)
    const w = sim.worksGuard.called ? null : sim.works.find((o) => o.hurt.at > -Infinity);
    if (w) sim.worksGuard.call(w);
    const n = sim.worksGuard.answer(fieldMax - freeEnemies());
    if (n > 0) sim.spawnTimer = Math.max(0, sim.spawnTimer) + (n / WORKS_RACK) * rng.range(...SURFACE_GAP); // a rack in place of the group that would have come
  }

  /** What is told of warden `e` as it begins: that it comes up, and that its lamps are lit for a burst. */
  function tellOfWarden(e) {
    const { mode, up, told } = e.ai, now = up ? mode : 'wait';
    if (now === told) return;
    e.ai.told = now;
    if (told === 'wait') emit({ type: 'wardenRises', id: e.id, pos: e.flight.position.clone() });
    if (now === 'lamps') emit({ type: 'wardenLamps', id: e.id, pos: e.flight.position.clone(), delay: WARDEN.lamps });
  }

  /** A gunner lights its lamps: told once, as it does. */
  function tellOfGunner(e) {
    const lit = e.ai.mode === 'lamps';
    if (lit && !e.ai.told) emit({ type: 'gunnerLamps', id: e.id, friendly: e.friendly, pos: e.flight.position.clone(), delay: GUNNER.lamps, ...atWhom(e) });
    e.ai.told = lit;
  }

  /** Whether a warden keeps a site here (see warden.js), and it, low beside one with its plough toward where you come from; either way no gunboat comes, but where a great walker goes, or a diving warship, they come as they did. */
  function placeWarden() {
    const guarded = [...sites, ...districts.map((d) => ({ x: d.x, z: d.z, clear: districtClear(d) }))].filter((s) => Math.hypot(s.x, s.z) < plan.arena - WARDEN.leash / 2); // (a city's outer districts lie past the edge)
    if (!sim.objective || curve < WARDENS_FROM || !guarded.length || overCloud || mini() || bloomHeld(sector.territory)) return;
    sentried = true;
    if (!wardenRng.chance(WARDEN_ODDS)) return;
    const open = (p) => isClearSpawn(p, 0, WARDEN.low - 2) && !sim.clearings.some((c) => Math.hypot(p.x - c.x, p.z - c.z) < c.r + WARDEN.room);
    let site = null, at = null;
    while (!at && guarded.length) [site] = guarded.splice(wardenRng.int(0, guarded.length - 1), 1), at = postBy(site, startPoint, terrain, open, wardenRng); // the first where a place by it fits
    if (!at) return;
    const e = addEnemy('warden', new Vector3(at.x, at.y, at.z), lookRotation(at, _v.copy(startPoint).setY(at.y), new Quaternion()), wardenRng.int(0, 0xffffffff), { draws: wardenRng });
    stationWarden(e, site, at, startPoint);
    e.flight.velocity.set(0, 0, 0);
  }

  /** The surface's fliers and when the first come (see directSurface). */
  function planFliers() {
    const air = surfaceMix(curve, plan.environment, surface.biome, sector.territory ?? null, ship.side).filter(([role]) => role !== 'mimic' && role !== 'barbshell'); // a barbshell has nothing to clamp to
    const sum = air.reduce((n, [, p]) => n + p, 0);
    fliers = air.map(([role, p]) => [role, p / sum]);
    grazes = curve >= GRAZERS_FROM && surface.biome !== 'city' && !overCloud && !overShore && !home && !bloomHeld(sector.territory);
    sim.spawnTimer = ARRIVE_TIME;
  }

  /**
   * Something that stands at your base (see basestands.js) as the fight has it: solid (its hull), yours, and hurt by an
   * enemy's shot that stops on it (what bursts hurts it as a blast does, see blast), but for the houses.
   */
  function standThing(stand, hull) {
    const plan = { radius: 45, foot: stand.kind === 'building' ? 0 : -50, solids: stand.solids, guns: [], mounts: [] }; // (a rig works on the wall from its foot: see groundcrew.js onGround)
    const s = makeShip(stand.kind, plan, null, STATION_FLIGHT, createDamageable({ hull: hull || 1, shield: 0 }), new Vector3(stand.x, stand.y ?? LEVEL, stand.z), new Quaternion(), { side: ship.side ?? UNALIGNED, class: 'structure' });
    Object.assign(s, { stand, grounded: true, friendly: true, roof: (stand.y ?? LEVEL) + s.hull.max.y + 1 }); // (1: over any rounding)
    if (hull) s.struck = (shot) => { if (shot.owner === 'enemy' && against(shot.side ?? null) && (shot.hits ? !shot.hits.includes(s.id) : !BURSTS.has(shot.kind))) hurt(s, shot.damage, null, null, null, shot.damageKind, shot.source); };
    return s;
  }

  const attackers = new Map(); // whoever has come for your base, by id, the dead too: a shot outlives who fired it
  const _open = new Vector3(); // where the line between two on the ground ends
  /** How the attackers' vehicles fire (see vehicles.js), each by its numbers `st`; `draws`, their own stream; `battle`: two armies' (groundwar.js): each shot is known by its weapon (`arm`) and its navy, and is drawn so (render/warshots.js), and no siege gun's shell shows where it comes down, for it falls on nobody who flies. */
  function vehicleArms(draws, battle = false) {
    const way = new Vector3();
    const bolt = (ship, from, dir, { damage, shot, reach, arm = 'tracer' }, radius, kind = voiceOf(ship), look = null) => {
      if (!sim.projectiles.spawn({ pos: from, vel: _w.copy(dir).multiplyScalar(shot), damage: damage * damageScale(ship), owner: 'enemy', life: (reach * 1.2) / shot, radius, damageKind: fireOf(ship), source: ship.id, side: firesFor(ship), ...(battle ? { kind: `${arm} ${ship.side}` } : look && { kind: look }) })) return;
      emit({ type: 'shot', owner: 'enemy', friendly: ship.friendly, id: ship.id, kind, pos: from.clone(), dir: dir.clone(), ...(look && { weapon: look }), ...(battle && { arm, side: ship.side }) }); // (a tank's is heard as a shell, whoever's)
    };
    const spread = (dir, st) => spreadDirection(dir, st.spread, draws, way); // `st.spread` degrees off at most
    return {
      /** The way from `from` to where `mark` will be, into `out`. */
      lead(from, mark, { shot }, out) {
        if (!leadTarget(from, mark.flight.position, mark.flight.velocity, shot, out)) out.copy(mark.flight.position);
        return out.sub(from).normalize();
      },
      shell: (ship, from, dir, st) => bolt(ship, from, dir, st, st.thick ?? 1.2, 'explosive', st.look), // (heard as a shell; `st.thick`: how thick it is; `st.look`: as for `light`)
      /** …`look`: how it is drawn (render/effects.js LOOKS), if not as any enemy's bolt. */
      light: (ship, from, dir, st, look) => bolt(ship, from, spread(dir, st), st, BOLT_RADIUS, voiceOf(ship), look),
      flak(ship, from, dir, st) {
        sendFlak(ship, from, spread(dir, st), { damage: st.damage * damageScale(ship), blast: st.blast, fuse: st.fuse, speed: st.shot, sap: st.sap }, (st.reach * 1.1) / st.shot, fireOf(ship));
      },
      /** A siege gun's shell, over everything, down at `at` in `flies` seconds; the ring it bursts in is drawn as it comes. A shot brings it down. `st.falls`: a bomb let go of, not fired. */
      lob(ship, from, at, flies, st) {
        const high = st.lob * flies, vel = at.clone().sub(from).divideScalar(flies);
        vel.y += (4 * high) / flies;
        const shell = sim.ordnance.spawn({ kind: 'shell', pos: from, vel, fall: (8 * high) / flies ** 2, life: flies, damage: st.damage * damageScale(ship), blast: st.blast, owner: 'enemy', source: ship.id, damageKind: fireOf(ship), side: firesFor(ship), size: 1.5, soft: true, bomb: st.falls, great: battle && !st.falls });
        if (!shell) return;
        if (!st.falls) emit({ type: 'mortarFire', pos: from.clone(), owner: 'enemy' });
        if (!battle && !ship.friendly) emit({ type: 'flakMark', id: ship.id, pos: at.clone(), radius: st.blast, life: flies });
      },
      /** The wall of light of shield vehicle `ship`, `size` times Cairn's: folded away as yet (see walls.js). */
      wall(ship, size, holds = 1) {
        const wall = createWall(ship.id, !against(ship.side), size, sim.difficulty.hull * holds, ATTACKERS[ship.plan.design].ahead);
        sim.walls.push(wall);
        return wall;
      },
      /** Whether there is room for `n` rockets more. */
      room: (n) => sim.ordnance.max - sim.ordnance.activeCount >= n,
      /** The `n`th rocket of a rack's salvo, from `from` straight along `dir`, or with `at` (a place on the ground), up as steep as the slab stands and down there, where it bursts: those are small (render/warshots.js RIPPLE); what comes at whoever flies looks like any missile. */
      rocket(ship, n, from, dir, at, st) {
        let life = (st.air * 1.2) / st.shot, fall = 0;
        _w.copy(dir).multiplyScalar(st.shot);
        if (at) {
          const far = Math.hypot(at.x - from.x, at.z - from.z), high = (far * Math.tan(st.loft)) / 4;
          life = far / (st.shot * Math.cos(st.loft));
          fall = (8 * high) / life ** 2;
          _w.copy(at).sub(from).divideScalar(life);
          _w.y += (4 * high) / life;
          life += 1; // (it goes on till it meets the ground)
        }
        if (!sim.ordnance.spawn({ kind: 'missile', pos: from, vel: _w, fall, life, turnRate: 0, speed: st.shot, target: null, damage: st.damage * damageScale(ship), blast: at ? st.blast : 0, rack: Boolean(at), size: at ? 0.75 : 1.2, owner: 'enemy', source: ship.id, damageKind: fireOf(ship), side: firesFor(ship) })) return;
        const pos = from.clone();
        emit({ type: 'missile', pos, mouths: [pos], count: 1, homing: false, owner: 'enemy', friendly: ship.friendly, quiet: n % 3 !== 1 });
      },
      /** A great rocket, from `from` the way `dir`: at `foe`, who flies, up off its rail and then after them, slow to turn; or up and over to `at` on the ground, as steep as the rails stand, so that it comes down over a wall of light. */
      great(ship, from, dir, at, foe, st) {
        const scale = damageScale(ship), spec = { kind: 'missile', pos: from, vel: _w.copy(dir).multiplyScalar(st.shot), life: GREAT_LIFE, speed: st.shot, damage: st.damage * scale, air: st.flier * scale, blast: st.blast, skin: st.skin * sim.difficulty.hull, rack: true, size: GREAT_SIZE, owner: 'enemy', source: ship.id, damageKind: fireOf(ship), side: firesFor(ship) };
        if (foe) Object.assign(spec, { target: foe, targetId: foe.id, turnRate: st.turn, via: from.clone().addScaledVector(dir, GREAT_CLEARS) });
        else {
          const far = Math.hypot(at.x - from.x, at.z - from.z), high = (far * Math.tan(st.loft)) / 4, flies = far / (st.shot * Math.cos(st.loft));
          _w.copy(at).sub(from).divideScalar(flies);
          _w.y += (4 * high) / flies;
          Object.assign(spec, { fall: (8 * high) / flies ** 2, life: flies + 1 }); // (it goes on till it meets the ground)
        }
        if (sim.ordnance.spawn(spec)) emit({ type: 'greatRocket', id: ship.id, side: ship.side, pos: from.clone(), dir: dir.clone(), yours: foe === player });
      },
      /** The `left` great rockets of `ship`, lost, go up on their rails at `at`, and take whoever stands round them, of either side; `down`: who did it. */
      rails(ship, at, left, st, { by, source }) {
        const center = at.clone(), scale = damageScale(ship) * left, kind = fireOf(ship), near = [player, ...sim.wing, ...sim.enemies].filter((e) => e.alive && e !== ship && !arriving(e) && !e.fenced);
        emit({ type: 'rails', what: 'blow', id: ship.id, side: ship.side, pos: center.clone(), radius: st.rails.blast });
        for (const own of [true, false]) { // (whoever did it is told of theirs alone: what falls of yours is nobody's kill)
          const ships = near.filter((e) => (e === player || e.wing || !hostile(e.side, player.side)) === own);
          greatBlast(ships, center, st.rails.blast, st.damage * scale, st.flier * damageScale(ship), own ? null : by, kind, own ? -1 : source);
        }
      },
      /** An arc gun's stroke, from its horns at `mark` at once: a dome or a wall between stops it, and takes the strain; else it jumps from there to more of theirs near by, each for a share. */
      arc(ship, from, mark, st) {
        const side = firesFor(ship), kind = fireOf(ship), damage = st.damage * damageScale(ship), to = mark.flight.position, stop = fireStop('enemy', side, from, to), links = [];
        const strikes = (e, a, amount) => {
          links.push({ from: a.clone(), to: e.flight.position.clone(), id: e.id });
          _v.copy(e.flight.position).sub(a);
          const way = _v.clone();
          hurt(e, amount, e.flight.position.clone(), way.clone().negate().normalize(), null, kind, ship.id, 1, false, way);
        };
        if (stop) {
          const at = stopAt(stop.by, from, to, stop.t, new Vector3(), damage, 'enemy');
          links.push({ from: from.clone(), to: at, id: -1 });
        } else {
          const on = jumpsTo(mark, foesOf('enemy', side), st.jumps, st.leap, (e) => !fireStop('enemy', side, to, e.flight.position), []);
          strikes(mark, from, damage);
          for (const e of on) strikes(e, to, damage * st.share);
        }
        emit({ type: 'warArc', what: 'strikes', id: ship.id, side: ship.side, pos: from.clone(), links, stopped: Boolean(stop) });
      },
    };
  }

  /** What an attack on your base asks of the world, on the ground or over it: the attacker's ships made, by `looks`, and the base's own. */
  function bothSides(looks) {
    const { by } = attack, { host } = raidersOf(by, curve, ship.side), theirs = (e) => { attackers.set(e.id, e); return e; };
    const grown = (e, hull, shield) => { e.dmg = createDamageable({ hull, shield }); };
    return {
      theirs, grown,
      /** A shell pod of the Bloom's (basepods.js, spacepods.js), its foot the way it goes, `reach` its size if not the usual; and one of theirs that is no more here, nobody's kill. */
      pod: (at, turn, reach = null) => theirs(Object.assign(addEnemy('shellpod', at.clone(), turn.clone(), looks.int(0, 0xffffffff), { side: by, radius: reach }), { ofLanding: true })),
      gone: (e) => { e.alive = false; emit({ type: 'despawn', id: e.id }); },
      dropship(at, facing, tough = 1) {
        const look = looks.int(0, 0xffffffff), e = addEnemy('dropship', at, facing, look, { side: by, body: planLander(createRng(look), by), paint: { ...DROPSHIP_PAINTS[by] } });
        grown(e, e.dmg.hullMax * DROPSHIP_HULL * tough, e.dmg.shieldMax * DROPSHIP_SHIELD * tough);
        e.dmg.regenRate = 0;
        e.ai.power = DROPSHIP_FIRE * sim.difficulty.damage;
        return theirs(Object.assign(e, { ofLanding: true }));
      },
      ship(spec, at, to, stands = false) { // one of the base's own: in its paint, the same whoever you fly for; warping in, or standing there
        const w = addWingman({ ...spec, paint: BASE_SHIP_PAINT }, at, stands ? { out: to.clone().sub(at), cap: STANDING } : null), f = w.flight;
        lookRotation(at, to, f.quaternion);
        forwardOf(f.quaternion, f.velocity).multiplyScalar(stands ? 0 : w.params.maxSpeed);
        return Object.assign(w, { ofBase: true, class: 'light' });
      },
      fly: (role, count, far) => sim.spawnGroup(role, far?.from, count, far ? lookRotation(far.from, far.to, new Quaternion()) : undefined, undefined, { side: by, host: host(role) }).map(theirs),
    };
  }

  /** The attack on your base (see basefight.js): its defences stood as they were bought, yours whoever you fly for, and the attacker's ships made. */
  function placeBaseFight() {
    const { by } = attack, looks = createRng(seed).fork('base looks'), side = ship.side ?? UNALIGNED, made = bothSides(looks), { theirs, grown } = made, both = bothOf();
    return createBaseFight({
      sim, emit, leave, unhand, ...made, thing: standThing, down: (e) => destroy(e, null), spent: (e, by) => hurt(e, e.dmg.hullMax, null, null, by), clear: (at) => Math.hypot(at.x, at.z) > wallAt(Math.atan2(at.z, at.x)) + LANDER_RADIUS && isClearSpawn(at), growth: { hull: wingGrowth(sim.difficulty.hull), damage: wingGrowth(sim.difficulty.damage) },
      stand: (role, x, y, z, yaw) => sim.spawnGround(role, x, z, BASE_LOOK, { objective: false, side, floor: y + GROUND_SINK, yaw, paint: { ...DEFENCE_PAINTS.base }, body: role === 'flak' ? planBaseFlak(createRng(BASE_LOOK)) : null }),
      hull: (e, times) => grown(e, ROLE_STATS[e.role].hull * times, ROLE_STATS[e.role].shield * times), // the same whoever you fly for
      dome: (e, times) => sim.domes.push({ ...createDome(new Vector3(e.flight.position.x, LEVEL, e.flight.position.z), DOME_REACH, [{ id: e.id, from: e.flight.position.clone() }], times), yours: true }),
      drawn: (kind) => ({ plan: planVehicle(looks, by, kind), paint: { ...VEHICLE_PAINTS[by] } }),
      vehicle(hull, x, z, yaw, body, paint) {
        const e = sim.spawnGround('vehicle', x, z, looks.int(0, 0xffffffff), { objective: false, side: by, yaw, body, paint });
        grown(e, hull * sim.difficulty.hull, 0);
        return theirs(Object.assign(e, { ofLanding: true }));
      },
      arms: vehicleArms(createRng(seed).fork('base arms')),
      /** The small missiles of bulwark `ship` (bulwark.js): one does `on`, which it was for, `harm`, come `way`; and whether a dome or a wall of light stops one from `from` to `to`, which then is where. */
      darts: {
        hits: (ship, on, harm, way) => hurt(on, harm * damageScale(ship), null, way.clone().negate().normalize(), null, fireOf(ship), ship.id),
        bars(ship, from, to, harm) {
          const stop = fireStop('enemy', firesFor(ship), from, to);
          if (stop) stopAt(stop.by, from, to, stop.t, to, harm * damageScale(ship), 'enemy', ship.id);
          return stop !== null;
        },
      },
      /** One out of the Bloom's pods: a soldier (packs.js), a bulwark, a digger or a sky guard. */
      soldier: (x, y, z, yaw, role = 'bell') => theirs(Object.assign(addEnemy(role, new Vector3(x, y, z), new Quaternion().setFromAxisAngle(UP, yaw), looks.int(0, 0xffffffff), { side: by }), { ofLanding: true, grounded: true, objective: false })),
      /** One of your Garage's: a `kind` of `make`'s, in that navy's paint as it stands there in peace (render/base/garaged.js), yours whoever you fly for. */
      own(make, kind, hull, x, z, yaw) {
        const e = sim.spawnGround('vehicle', x, z, BASE_LOOK, { objective: false, side, yaw, body: planVehicle(createRng(3), make, kind), paint: { ...VEHICLE_PAINTS[make] } });
        grown(e, hull, 0);
        Object.assign(e.ai, { hitBy: -1, out: 0, charge: 0, shots: 0 });
        return Object.assign(e, { ofGarage: true });
      },
      /** What comes down at `at` takes `harm` of whoever of yours is within `reach` of it, the base's own things on the ground aside. */
      under(at, reach, harm) {
        for (const e of [player, ...sim.wing]) if (e.alive && !e.grounded && shipGap(e, at, HIT_SCALE) <= reach) hurt(e, harm * sim.difficulty.damage, e.flight.position.clone(), e.flight.position.clone().sub(at).normalize(), null, 'explosive');
      },
      open: (from, to, except) => { const met = hitsTerrain(from, to, _open); return met === null || met === except; },
      marker: (at) => theirs(addEnemy('marker', at, new Quaternion(), looks.int(0, 0xffffffff), { side: by })),
      /** Their cruiser's shot goes through the rock: the tower loses `share` of its hull, whoever fights them. */
      quake(share) {
        const [tower] = sim.standing, { dmg } = tower;
        dmg.hull -= dmg.hullMax * share;
        if (dmg.hull > dmg.hullMax * 1e-9) return;
        dmg.hull = 0;
        destroy(tower, null);
      },
      /** …and hurts whoever is within `reach` of where it lands, yours and theirs alike, but none of the base's guns: no vehicle stands it. */
      ring(at, reach, harm) {
        for (const e of [player, ...sim.wing, ...sim.enemies]) {
          if (!e.alive || (e.grounded && e.friendly) || shipGap(e, at, HIT_SCALE) > reach) continue;
          if (e.role === 'vehicle') hurt(e, e.dmg.hullMax * 10, null, null, null);
          else hurt(e, harm * sim.difficulty.damage, e.flight.position.clone(), e.flight.position.clone().sub(at).normalize(), null, 'explosive');
        }
      },
      burst(dome, at, damage = dome.breakAt) {
        stopSays(dome, 'hit', offSkin(dome, at.clone().setY(at.y + dome.radius)), 'enemy');
        if (strainStop(dome, damage)) stopSays(dome, 'breaks', at, 'enemy');
      },
    }, { seed, sector: curve, by, base: attack.base, size: attack.size, from: attack.from, posts: attack.posts, quiet: attack.quiet, both });
  }

  /** The record of an attack fought on its ground and over it (see baseboth.js), as you left it or as it begins; null of any other. Its own copy: the fight changes it. */
  function bothOf() {
    if (attack.kind !== 'both') return null;
    return attack.both ? structuredClone(attack.both) : beginBoth(attack, { seed, sector: curve });
  }

  /** …fought in space, over it (see basespace.js). */
  function placeBaseSpace() {
    const { by, base, size, quiet } = attack, both = bothOf(), made = bothSides(createRng(seed).fork('base looks'));
    return createBaseSpace({
      sim, emit, leave, unhand, ...made,
      /** Their destroyer jumps in at `far`, its nose your way, or stands as it was `kept` (baseboth.js destroyerKept), or about there; null with the field full. */
      destroyer(far, kept = null) {
        const spot = kept ? new Vector3(...kept.place) : far, at = clearAbout(spot) ?? spot, turn = kept ? new Quaternion(...kept.turn) : lookRotation(at, player.flight.position, new Quaternion());
        const e = sim.spawnEnemy(`destroyer${by}`, at, turn, destroyerRng.int(0, 0xffffffff), { side: by });
        if (e && !kept) warpIn(e);
        return e && made.theirs(e);
      },
      cruiser: (design, errand, hull) => callCruiser(design, null, null, { errand, hull }), cruiserLeaves: () => waveCruisers.leave(),
      crescent: (from, laden) => callCrescent(from, null, 0, laden), crescentKept: (c) => crescents.kept(c), crescentLeaves: () => crescents.leave(),
      satellite: { // your satellite over it (see satellite.js): its body, solid and yours, and what it fires, your side's
        cripple: (share, least, spoils) => (sim.crescent ? crescents : waveCruisers).cripple(share, least, spoils),
        body: (plan, at, turn, struck) => Object.assign(makeShip('satellite', plan, null, STATION_FLIGHT, createDamageable({ hull: 1, shield: 0 }), at.clone(), turn.clone(), { side: ship.side ?? UNALIGNED, class: 'structure' }), { friendly: true, struck }),
        bolt(from, vel, damage, life, body) {
          if (sim.projectiles.spawn({ pos: from, vel, damage, owner: 'wing', side: body.side, life, radius: BOLT_RADIUS, source: body.id, clearOf: body })) emit({ type: 'shot', owner: 'wing', id: body.id, kind: 'kinetic', pos: from.clone(), dir: vel.clone().normalize() });
        },
        missile(from, dir, target, { damage, speed, turn, life }, body) {
          sim.ordnance.spawn({ kind: 'missile', pos: from, vel: _w.copy(dir).multiplyScalar(speed), damage, life, turnRate: turn, speed, target, targetId: target.id, owner: 'wing', source: body.id, side: body.side, clearOf: body });
          emit({ type: 'missile', owner: 'wing', id: body.id, pos: from.clone(), mouths: [from.clone()], count: 1, homing: true, friendly: true });
        },
      },
    }, { seed, sector: curve, by, base, size, quiet, both, destroyer: bringsDestroyer(attack, curve) });
  }

  /** `e` is gone from the fight: nobody broke it, and it pays nobody. */
  function leave(e) {
    e.alive = false;
    letsGo(e);
    emit({ type: 'despawn', id: e.id });
  }

  /** `e` breaks off for good (see lastfliers.js): whoever it holds or hangs on is free. */
  function unhand(e) {
    if (e.ai?.held) tractorLetGo(e, 'down');
    if (e.latch) shed(e);
  }

  /** The two armies on this ground (see groundwar.js), each in its navy's paint. */
  function placeGroundWar() {
    const looks = createRng(seed).fork('war looks'), arms = vehicleArms(createRng(seed).fork('war arms'), true);
    return createGroundWar({
      sim, emit, spent: (e, by) => hurt(e, e.dmg.hullMax, null, null, by),
      drawn: (side, kind) => ({ plan: planVehicle(looks, side, onField(side, kind), kind === 'bunker' ? 1 : LARGER), paint: fieldPaint(side, kind) }),
      vehicle(side, hull, x, z, yaw, body, paint) {
        const e = sim.spawnGround('vehicle', x, z, looks.int(0, 0xffffffff), { objective: false, side, yaw, body, paint });
        e.dmg = createDamageable({ hull: hull * sim.difficulty.hull, shield: 0 });
        return Object.assign(e, { ofLanding: !e.friendly });
      },
      gun(side, x, z, yaw) { // (its shield never mends, or one tank firing now and then could not break it, and a battle could wait on it for good)
        const e = sim.spawnGround('flak', x, z, looks.int(0, 0xffffffff), { objective: false, side, yaw, paint: { ...DEFENCE_PAINTS[side] } });
        e.dmg.regenRate = 0;
        return Object.assign(e, { ofLanding: !e.friendly });
      },
      dropship(side, at, facing) { // one of either army's (see bothSides), as much larger as their vehicles are
        const mine = side === flies, look = looks.int(0, 0xffffffff), e = addEnemy('dropship', at, facing, look, { side, body: planLander(createRng(look), side, LARGER), paint: { ...DROPSHIP_PAINTS[side] }, draws: looks });
        e.dmg = createDamageable({ hull: e.dmg.hullMax * DROPSHIP_HULL, shield: e.dmg.shieldMax * DROPSHIP_SHIELD });
        e.dmg.regenRate = 0;
        e.ai.power = DROPSHIP_FIRE * (mine ? OURS_FIRE * wingGrowth(sim.difficulty.damage) : sim.difficulty.damage);
        return e;
      },
      arms, lob: arms.lob, open: isClearSpawn, leave, unhand, flee, newId: () => nextId++, say: (text) => saySpace(text, true),
      addPart(host, role, { at, normal, hull, radius }) {
        const part = addPart(host, planShip(looks, role), { kind: role, pos: at, normal }, { paid: true });
        part.dmg = createDamageable({ hull: 1 });
        partHull(part, hull * sim.difficulty.hull);
        part.radius = radius;
        return part;
      },
      fly(side, role, count, at, to) {
        const ships = sim.spawnGroup(role, at, count, lookRotation(at, to, new Quaternion()), looks.int(0, 0xffffffff), { side, radius: ROLE_RADIUS[role][1] * WIDER });
        for (const e of ships) {
          e.salvo = SALVOS[e.role] ?? null;
          e.ai.power = (side === flies ? OURS_FIRE * wingGrowth(sim.difficulty.damage) : sim.difficulty.damage);
          e.falls = true;
          if (side === flies) e.dmg = createDamageable({ hull: e.dmg.hullMax * OURS_HULL, shield: e.dmg.shieldMax * OURS_HULL });
        }
        return ships;
      },
      clear: (from, to, except) => { const met = hitsTerrain(from, to, _open); return met === null || met === except; },
      walker(road, least, army) {
        const { theirs, walker: shape } = front, beat = planMarch(terrain, shape === true ? shapesFor(seed, theirs, surface.biome) : [shape], road, least);
        if (!beat) return null;
        for (const p of beat.places) sim.clearings.push({ x: p.x, z: p.z, r: WALKER_CLEAR, tall: true });
        return (sim.walker = createWalker(miniIo('walker', theirs, null, front.hired && theirs), beat, theirs, army)); // (hired: its parts wear their navy's mark, never your employer's, which may hold the space)
      },
      strikes: walkerStrikes(),
    }, { seed, sector: curve, yours: flies, theirs: front.theirs, role: front.role, field, forces: front.forces, first: front.first });
  }

  /** What a great walker at the head of an army does to yours (see warwalker.js), its `core` the ship each comes from: `damage` on the ground within `blast`, `air` to whoever flies there. */
  function walkerStrikes() {
    const shot = (core, { damage, air, blast }) => ({ damage, air, blast, owner: 'enemy', source: core.id, side: sim.walker.side });
    return {
      /** A shell, straight there. */
      shell(core, from, at, speed, st) {
        const far = from.distanceTo(at);
        sim.ordnance.spawn({ ...shot(core, st), kind: 'shell', great: true, clearOf: sim.walker.body, pos: from, vel: _w.copy(at).sub(from).multiplyScalar(speed / far), life: far / speed });
      },
      /** A missile up out of its crown, `high` over the straight way, and down there `takes` s on; `quake`: its burst is drawn as the whole salvo's blow. */
      missile(core, from, at, { takes, high, quake }, st) {
        _w.copy(at).sub(from).divideScalar(takes);
        _w.y += (4 * high) / takes;
        sim.ordnance.spawn({ ...shot(core, st), kind: 'missile', rack: true, quake, clearOf: sim.walker.body, size: 1.8, pos: from, vel: _w, fall: (8 * high) / takes ** 2, turnRate: 0, target: null, life: takes + 1 }); // (it goes on till it meets the ground)
      },
      /** Its beam, on the ground at `to` now: whoever stands within `wide` of that, or flies into it, is burnt once (`met`). Where it ends: a wall or a dome of yours stops it. */
      beam(core, from, to, wide, met, { damage, air }) {
        const stop = fireStop('enemy', sim.walker.side, from, to), end = stop ? stopAt(stop.by, from, to, stop.t, new Vector3(), damage / 90, 'enemy') : to;
        for (const e of foesOf('enemy', sim.walker.side)) {
          if (!e.alive || met.includes(e.id) || (e.grounded ? stop || shipGap(e, end, HIT_SCALE) > wide : segmentSphereHit(from, end, e.flight.position, e.radius + 4) === null)) continue;
          met.push(e.id);
          hurt(e, e.grounded ? damage : air, e.flight.position.clone(), _w.copy(from).sub(e.flight.position).normalize().clone(), null, null, core.id);
        }
        return end;
      },
    };
  }

  /**
   * A Bloom pilot's own ground (see landingforce.js): its nests and spitters where its sites stand them, and the spots
   * the landing force is to come down on, kept clear.
   */
  function placeHomeGround(r) {
    for (const site of sites) sim.clearings.push(...site.clear);
    const stand = (role, p, as) => sim.spawnGround(role, p.x, p.z, r.int(0, 0xffffffff), { objective: false, side: 'bloom', ...as });
    const nests = sites.map((s) => s.targets.map((t) => Object.assign(stand(t.role, t, { required: true }), { nest: true })));
    const inTurn = nests.flatMap((_, k) => nests.flatMap((site) => site.slice(k, k + 1))); // a nest of each site in turn
    const spitters = sites.flatMap((s) => s.guards.slice(0, SPITTERS).map((g) => stand('spitter', g, { guard: true })));
    placeStructures();
    const plan = planLanding(curve), up = new Vector3();
    const level = (x, z) => terrain.normalAt(x, z, up).y >= TARGET_LEVEL;
    const round = (x, z) => { // where its gun and its burner may stand, whichever way it faces
      for (let a = 0; a < 8; a++) if (!level(x + APART * Math.cos((a * Math.PI) / 4), z + APART * Math.sin((a * Math.PI) / 4))) return false;
      return true;
    };
    const spots = planSpots(createRng(seed).fork('landing spots'), plan.total / 2, inTurn.map((e) => e.flight.position), (x, z, room) => Math.hypot(x, z) <= TARGET_FIELD
      && level(x, z) && round(x, z) && levelFootprint(x, z) && sim.clearings.every((c) => Math.hypot(x - c.x, z - c.z) >= c.r + room));
    for (const s of spots) sim.clearings.push({ x: s.x, z: s.z, r: SPOT_CLEAR });
    sim.objective = { total: 2 * spots.length, left: 2 * spots.length, done: false, escaped: 0, bonus: 0, deduction: 0, nests: { total: inTurn.length, left: inTurn.length }, lost: false };
    const looks = createRng(seed).fork('landing looks');
    looks.next(); // (its guns' paint was picked here: skipped, so a seed's landing stands as it always has)
    sim.landing = createLandingForce({
      sim, emit, clear: isClearSpawn, burn: (nest, amount) => hurt(nest, amount, null, null, null),
      dropship: (at, facing) => Object.assign(addEnemy('dropship', at, facing, looks.int(0, 0xffffffff), { paint: pickSidePalette(looks, raiders, 'dropship'), draws: looks }), { objective: true }),
      stand: (role, x, z) => sim.spawnGround(role, x, z, looks.int(0, 0xffffffff), { required: true, paint: { ...DEFENCE_PAINTS[raiders] } }),
      hatch: (role, at, facing) => addEnemy(role, at, facing, looks.int(0, 0xffffffff), { draws: looks }),
      lost() {
        Object.assign(sim.objective, { done: true, lost: true });
        emit({ type: 'groundLost' });
      },
    }, { seed, plan, spots, nests: inTurn, spitters });
    planFliers();
  }

  /**
   * A shield network's relays (generators, optional: not its objective's, but marked while they power its dome) and
   * the dome over its courtyard they power, covering `targets` (see gen/sites.js networkFrame).
   */
  function placeNetwork(site, targets, r) {
    const { dome } = site;
    const relays = dome.relays.map((p) => relayAt(p.x, p.z, null, r));
    sim.domes.push({
      ...createDome(new Vector3(dome.x, dome.level, dome.z), dome.radius, relays.map((e) => ({ id: e.id, from: e.flight.position.clone() })), sim.difficulty.hull),
      targets: targets.map((e) => e.id),
    });
  }

  /** A relay: a shield generator at (x, z), on a roof at `floor` (null on the ground), optional but marked (`relay`). */
  function relayAt(x, z, floor, r) {
    const e = sim.spawnGround('generator', x, z, r.int(0, 0xffffffff), { objective: false, floor });
    e.relay = true;
    return e;
  }

  /**
   * A city's districts: each district's target on its stand (`sim.stands`, solid as a building) and its generator,
   * both required (returned), the optional guards under the dome and by the generator, a shield network's relays on
   * their roofs (optional), and the dome itself (`sim.domes`, see domes.js), standing while any of its sources does.
   * The buildings keep out of each dome and each generator's plaza, and so off the line between them.
   */
  function placeDistricts(r) {
    const required = [];
    const standUp = (plan) => {
      const stand = { ...plan, y: terrain.surfaceAt(plan.x, plan.z) - STAND_SINK };
      stand.spheres = spheresOf(stand);
      sim.stands.push(stand);
      for (const sp of stand.spheres) propSpheres.push({ pos: new Vector3(...sp.pos), radius: sp.radius, hp: Infinity, hpMax: Infinity, alive: true, whole: stand });
      return stand;
    };
    for (const d of districts) {
      sim.clearings.push(...districtClear(d));
      const stand = standUp(d.stand);
      const target = sim.spawnGround(d.target.role, d.target.x, d.target.z, r.int(0, 0xffffffff), { required: true, floor: stand.y + stand.top });
      required.push(target);
      for (const g of d.guards) sim.spawnGround(g.role, g.x, g.z, r.int(0, 0xffffffff), { objective: false, guard: true });
      const generator = sim.spawnGround('generator', d.generator.x, d.generator.z, r.int(0, 0xffffffff), { required: true });
      required.push(generator);
      const g = d.generator.guard;
      if (g) sim.spawnGround(g.role, g.x, g.z, r.int(0, 0xffffffff), { objective: false, guard: true });
      // A network's relays on their roofs, each line running over its roof from the relay to its edge, then down.
      const relays = d.relays.map((p) => {
        const roof = standUp(p.stand), top = roof.y + roof.top;
        return { id: relayAt(p.x, p.z, top, r).id, roof: { top, edge: { ...p.edge } } };
      });
      const sources = [{ id: generator.id, from: generator.flight.position.clone() }, ...relays.map(({ id, roof }) => ({ id, from: sim.enemies.find((e) => e.id === id).flight.position.clone(), roof }))];
      sim.domes.push({ ...createDome(new Vector3(d.x, d.pad.level, d.z), d.dome, sources, sim.difficulty.hull), targets: [target.id] });
    }
    return required;
  }

  /**
   * A surface's convoy (see gen/convoys.js; the ground sites design, §3): its vehicles, required targets, lined up on
   * its road from its start (the last at it), and a flak gun (its biome's) riding the last, optional; its shelter solid
   * where it stands, and its road and shelter kept clear of the props and mimics. Its own stream draws their looks, so
   * nothing else is drawn differently for it. Returns the vehicles.
   */
  function placeConvoy(plan) {
    sim.clearings.push(...plan.clear);
    const spec = CONVOYS[plan.kind], looks = createRng(seed).fork('convoy looks'), [at] = plan.points;
    // The holder's paint for the column and its gun (see palettes.js convoyPaint); a brood's crawlers are flesh
    // (broodPaint), and the spitter riding them is painted as any spitter is.
    const brood = plan.kind === 'brood', paint = () => (brood ? broodPaint(raiders) : convoyPaint(raiders, surface.biome));
    const ships = Array.from({ length: plan.count }, () => sim.spawnGround(spec.role, at.x, at.z, looks.int(0, 0xffffffff), { required: true, paint: paint() }));
    const gun = sim.spawnGround(groundRole(surface.biome, 'flak'), at.x, at.z, looks.int(0, 0xffffffff), { objective: false, paint: brood ? null : paint() });
    sim.convoy = { plan, ships, gun, drive: createConvoy(plan, spec, terrain, ships.map((e) => e.plan.radius)), said: false };
    for (const sp of shelterSpheres(plan.shelter)) propSpheres.push({ pos: new Vector3(...sp.pos), radius: sp.radius, hp: Infinity, hpMax: Infinity, alive: true, whole: plan.shelter });
    poseConvoy();
    return ships;
  }

  /**
   * The convoy driven a step (see sim/convoys.js): a vehicle down is off its road, one reaching its shelter escapes
   * (see escape); the gun falls with its vehicle, or goes into the shelter with it; then each is posed on the road.
   */
  function driveConvoy(dt) {
    const { drive, ships, gun } = sim.convoy;
    for (let k = 0; k < ships.length; k++) if (!ships[k].alive) drive.vehicles[k].out = true;
    stepConvoy(drive, dt);
    for (let k = 0; k < ships.length; k++) if (drive.vehicles[k].escaped && ships[k].alive) escape(ships[k]);
    const carrier = ships[ships.length - 1];
    if (gun.alive && !carrier.alive) {
      if (carrier.escaped) {
        gun.alive = false;
        emit({ type: 'despawn', id: gun.id });
      } else destroy(gun, null); // it falls with its vehicle, unscored
    }
    poseConvoy();
  }

  /**
   * Each vehicle of the convoy still on its road where its drive has it: on the road there, upright on its slope (the
   * mean of the ground's normals under its front and back, straight up on a bridge's deck; see sim/convoys.js poseAt);
   * nose along the road, moving at its speed; the gun on its carrier's deck, turned and moving with it.
   */
  function poseConvoy() {
    const { drive, ships, gun } = sim.convoy;
    for (let k = 0; k < ships.length; k++) {
      const e = ships[k], v = drive.vehicles[k];
      if (!e.alive) continue;
      const reach = e.plan.radius * 0.6;
      poseAt(drive, Math.min(drive.length, v.s + reach), _pose);
      e.up.set(_pose.nx, _pose.ny, _pose.nz);
      poseAt(drive, Math.max(0, v.s - reach), _pose);
      e.up.x += _pose.nx; e.up.y += _pose.ny; e.up.z += _pose.nz;
      e.up.normalize();
      poseAt(drive, v.s, _pose);
      _poseFwd.set(_pose.dx, 0, _pose.dz);
      _poseFwd.addScaledVector(e.up, -_poseFwd.dot(e.up)).normalize();
      _poseRight.crossVectors(_poseFwd, e.up);
      _poseBack.copy(_poseFwd).negate();
      e.flight.quaternion.setFromRotationMatrix(_poseBasis.makeBasis(_poseRight, e.up, _poseBack));
      e.flight.position.set(_pose.x, _pose.y, _pose.z).addScaledVector(e.up, e.plan.foot - GROUND_SINK);
      e.flight.velocity.copy(_poseFwd).multiplyScalar(v.v);
    }
    const carrier = ships[ships.length - 1];
    if (!gun.alive || !carrier.alive) return;
    gun.up.copy(carrier.up);
    gun.flight.quaternion.copy(carrier.flight.quaternion);
    gun.flight.position.copy(carrier.flight.position).addScaledVector(carrier.up, carrier.plan.deck + gun.plan.foot - GROUND_SINK);
    gun.flight.velocity.copy(carrier.flight.velocity);
  }

  /**
   * A convoy's vehicle reaches its shelter: it is safe, gone from the field, and paying nothing, the objective one
   * target fewer (finished only by the targets left, see objectiveDone), its share of the surface bonus forfeit (`cost`)
   * and the sector no longer flawless (the owner, 2026-12-08: "Escape cost more"). The first is said as the convoy's.
   */
  function escape(ship) {
    ship.alive = false;
    ship.escaped = true;
    emit({ type: 'despawn', id: ship.id });
    const o = sim.objective;
    o.left--;
    o.escaped++;
    sim.flawless = false;
    const cost = escapedShare(o.escaped) - escapedShare(o.escaped - 1); // so the costs said add up to what is taken
    emit({ type: 'vehicleEscaped', role: ship.role, kind: sim.convoy.plan.kind, first: !sim.convoy.said, left: o.left, total: o.total, cost, pos: ship.flight.position.clone() });
    sim.convoy.said = true;
    if (o.left === 0) objectiveDone();
  }

  /** The sites' pieces as structures, each on its pad, its spheres solid in the obstacle grid (built by placeProps). */
  function placeStructures() {
    for (const [i, site] of sites.entries()) for (const piece of site.pieces) standStructure(i, piece);
  }

  /** Site `i`'s `piece` as a structure standing on the ground, its spheres among the sites' (the obstacle grid's to add). */
  function standStructure(i, piece) {
    const k = STRUCTURES[piece.kind], y = terrain.surfaceAt(piece.x, piece.z), s = addStructure(piece.kind, { site: i, x: piece.x, y, z: piece.z, yaw: piece.yaw });
    for (const sphere of structureSpheres(piece, y)) {
      s.spheres.push({ pos: new Vector3(...sphere.pos), radius: sphere.radius, hp: k.hp, hpMax: k.hp, alive: true, structure: s });
    }
    siteSpheres.push(...s.spheres);
    return s;
  }

  /** A structure of `kind`, whole, its spheres to be filled by whoever stands it: `site` the site it is of, null for what floats. */
  function addStructure(kind, { site, x = 0, y = 0, z = 0, yaw = 0 }) {
    const k = STRUCTURES[kind], s = { id: sim.structures.length, site, kind, x, y, z, yaw, hp: k.hp, hpMax: k.hp, floor: 0, points: k.points, alive: true, spheres: [], breach: createBreach() };
    sim.structures.push(s);
    return s;
  }

  /**
   * A surface's hazard, its vents clear of everything placed so far (the start, the landmark, the sites and ground
   * spots: the clearings), each a clearing of its own the props keep out of.
   */
  function placeHazards() {
    sim.hazards = planHazards(terrain, seed, surface.biome, { start: { x: 0, z: 0 }, clear: sim.works ? [...sim.works, ...sim.afloat.filter((o) => !o.f.way && !o.structure)].map((w) => ({ x: w.flight.position.x, z: w.flight.position.z, r: w.radius })) : sim.clearings });
    for (const v of sim.hazards?.vents ?? []) sim.clearings.push({ x: v.x, z: v.z, r: VENT_CLEAR });
  }

  /**
   * A surface's great walker (see gen/walkerpath.js): on a planet in a run that has no convoy, is nobody's home, and is not held by the
   * Bloom, or the shape `surface.walker` asks for anywhere. Placed after all else but the props, which keep off its beat; nothing is drawn for it but its own.
   */
  function placeWalker() {
    const asked = surface.walker ?? null;
    if (asked === 'diver' || asked === 'fort' || overCloud || !asked && (!ground || home || convoyPlan || bloomHeld(territory) || !hasWalker(seed, curve, surface.biome))) return;
    const targets = sim.enemies.filter((e) => e.required).map((e) => e.flight.position);
    const side = miniSide();
    const beat = planBeat(terrain, seed, asked ? [asked] : shapesFor(seed, side, surface.biome), { start: { x: 0, z: 0 }, targets, clear: sim.clearings });
    if (!beat) return;
    for (const p of beat.places) sim.clearings.push({ x: p.x, z: p.z, r: WALKER_CLEAR, tall: true });
    sim.walker = createWalker(miniIo('walker', side, WALKER_HERE[beat.id]), beat, side);
  }

  /** An ocean's diving warship (see gen/diverloop.js), by the walkers' rules, or as `surface.walker` asks for one on any ocean. Placed before the hazard, whose waterspouts keep off its loop. */
  function placeDiver() {
    if (surface.walker !== 'diver' && (surface.walker || !ground || home || convoyPlan || bloomHeld(territory) || !hasDiver(seed, curve, surface.biome))) return;
    const loop = planLoop(terrain, seed, { start: { x: 0, z: 0 }, targets: sim.enemies.filter((e) => e.required).map((e) => e.flight.position), clear: sim.clearings });
    if (!loop) return;
    for (const p of loop.places) sim.clearings.push({ x: p.x, z: p.z, r: WALKER_CLEAR, tall: true });
    const side = miniSide();
    sim.diver = createDiver(miniIo('diver', side, DIVER_HERE), loop, side);
  }
  /** A sky fortress over a city, a lava world or a gas giant (see gen/fortloop.js), by the walkers' rules, or as `surface.walker` asks for one over any of them. Placed after all that stands there, for it hangs over it; its warden's turn is its own. */
  function placeFort() {
    if (surface.walker !== 'fort' && (surface.walker || !ground || home || convoyPlan || bloomHeld(territory) || !hasFort(seed, curve, surface.biome))) return;
    const solid = [...propSpheres, ...siteSpheres, ...greatPieces.flatMap((piece) => piece.spheres)].map((s) => ({ x: s.pos.x, z: s.pos.z, r: s.radius, top: s.pos.y + s.radius }));
    for (const o of [...(sim.works ?? []), ...sim.afloat]) solid.push({ ...o.flight.position, r: o.radius, top: o.flight.position.y + o.hull.max.y });
    for (const d of sim.domes) solid.push({ x: d.center.x, z: d.center.z, r: d.radius, top: d.center.y + d.radius });
    const loop = planFortLoop(terrain, seed, { start: { x: 0, z: 0 }, targets: sim.enemies.filter((e) => e.required).map((e) => e.flight.position), solid });
    if (!loop) return;
    const side = miniSide();
    sim.fort = createFortFight(miniIo('fort', side, FORT_HERE), loop, side, builderOf(seed, side));
  }
  /** Whose the planet's mini-boss is. */
  function miniSide() { return raiders === 'compact' || raiders === 'hegemony' ? raiders : 'rogue'; }

  /** What mini-boss `kind` (`sim[kind]`, its events' type too) of `side` needs of the world: its parts, how it hurts, tells and pays; `here` is said once you have arrived. */
  function miniIo(kind, side, here, partSide = null) {
    const still = new Vector3();
    const id = nextId++, walkerRng = createRng(seed).fork(`${kind} fight`), core = () => sim[kind].core;
    const shot = (st) => ({ owner: 'enemy', source: core().id, damage: st.damage * damageScale(core()) });
    return {
      sim, terrain, id, rng: walkerRng,
      part(role, radius) {
        const e = addEnemy(role, still, new Quaternion(), 0, { fenced: true, ...(partSide && { side: partSide }), body: { radius, foot: 0, parts: [], guns: [], engines: [], thrusters: [], mounts: [] }, paint: { ...DEFENCE_PAINTS[side] } });
        e.flight.velocity.set(0, 0, 0);
        partHull(e, e.dmg.hullMax);
        return Object.assign(e, { grounded: true, up: UP.clone() });
      },
      seen: () => visible(sim, core()),
      ground: terrain.surfaceAt,
      wet: (x, z) => terrain.liquidAt(x, z) !== null,
      each: (fn) => stormIo.each(fn),
      radius: (ship) => stormIo.radius(ship),
      hurt: (ship, amount, at, from) => stormIo.damage(ship, amount, at, from, core()),
      strain(part, amount, by) {
        part.dmg.hull = Math.max(0, part.dmg.hull - amount);
        if (part.dmg.hull < 1e-6 * amount) destroy(part, by);
      },
      spread: (way, degrees, out) => spreadDirection(way, degrees, walkerRng, out),
      bolt: (from, way, st) => sim.projectiles.spawn({ ...shot(st), pos: from, vel: _w.copy(way).multiplyScalar(st.speed), life: (st.to * 1.2) / st.speed, radius: st.size ?? BOLT_RADIUS, kind: st.kind ?? 'bolt', clearOf: sim[kind].body }),
      shell: (from, way, st, life, through = false) => sim.ordnance.spawn({ ...shot(st), clearOf: through ? sim[kind].body : null, kind: 'flak', pos: from, vel: _w.copy(way).multiplyScalar(st.speed), life, blast: st.blast, fuse: SHELL_FUSE, size: st.size ?? SHELL_SIZE }),
      missile: (from, way, damage, who, speed, turn = ENEMY_MISSILE.turnRate) => sim.ordnance.spawn({ ...shot({ damage }), kind: 'missile', pos: from, vel: _w.copy(way).multiplyScalar(Math.max(speed, ENEMY_MISSILE.speed)), life: ENEMY_MISSILE.life, turnRate: turn, speed: Math.max(speed, ENEMY_MISSILE.speed), target: who, targetId: who.id }),
      ring: (at, radius, life) => emit({ type: 'flakMark', id: core().id, pos: at.clone(), radius, life }),
      say: () => saySpace(here),
      tell: (what, pos, who, more) => emit({ type: kind, id, what, pos: pos.clone(), ...more, ...(who && who !== player ? meantFor(who) : null) }),
      pay(points, ship, by) {
        sim.score += points;
        sim.killScore += points;
        if (by === 'player' && ship === core()) {
          sim.kills++;
          defeat(ship.role);
        }
        if (points > 0) emit({ type: 'kill', role: ship.role, points, combo: 1, by: by ?? 'wing', pos: ship.flight.position.clone() });
      },
      patch: (at) => addPickup('hull', at, sim.zero, false),
      fork: (label) => createRng(seed).fork(`${kind} ${label}`),
      /** How many more enemies may fly. */
      room: () => fieldMax - freeEnemies(),
      /** A ship of its own, `role`, made at `at` along `way`, that pays and drops something only if it `pays`; none while the sky is as full as it may be. */
      launch(role, at, way, pays) {
        if (fieldMax - freeEnemies() < 1) return null;
        const e = addEnemy(role, at.clone(), new Quaternion().setFromUnitVectors(_w.set(0, 0, -1), way), walkerRng.int(0, 0xffffffff), { side, rings: pays ? ROGUE_RINGS.plain : 0, draws: walkerRng });
        if (!pays) e.place = { paid: true };
        return e;
      },
      drop(ship) {
        ship.alive = false;
        emit({ type: 'despawn', id: ship.id });
      },
    };
  }

  /**
   * A surface's big props, from the seed and kept out of its clearings (so placed after the ground spots), each
   * sphere an unbreakable rock in the obstacle grid: bolts, beams, ships and fliers meet them as they meet a hulk.
   */
  function* placeProps() {
    const scatter = createProps(terrain, seed, sim.clearings, city?.rails);
    for (const [i, j] of fieldChunks(SURFACE.half)) {
      sim.props.push(...scatter.big(i, j));
      yield;
    }
    for (const p of sim.props) {
      for (const s of p.spheres) propSpheres.push({ pos: new Vector3(...s.pos), radius: s.radius, hp: Infinity, hpMax: Infinity, alive: true, whole: p });
    }
    rebuildObstacleGrid();
  }

  /**
   * Up to `n` spots [x, z] for things on the ground: dry and level (TARGET_LEVEL and a level footprint), within
   * TARGET_FIELD of the centre, TARGET_CLEAR from the start and TARGET_SPREAD from each other and from every site,
   * and SPOT_CLEAR out of every clearing (the landmark's among them).
   */
  function groundSpots(r, n) {
    const cells = [];
    for (let x = -TARGET_FIELD; x <= TARGET_FIELD; x += SPOT_GRID) {
      for (let z = -TARGET_FIELD; z <= TARGET_FIELD; z += SPOT_GRID) cells.push([x + r.range(-0.5, 0.5) * SPOT_GRID, z + r.range(-0.5, 0.5) * SPOT_GRID]);
    }
    const spots = [], normal = new Vector3();
    for (const [x, z] of shuffle(r, cells)) {
      if (spots.length >= n) break;
      if (Math.hypot(x, z) > TARGET_FIELD || Math.hypot(x - startPoint.x, z - startPoint.z) < TARGET_CLEAR) continue;
      if (terrain.liquidAt(x, z) || terrain.normalAt(x, z, normal).y < TARGET_LEVEL) continue;
      if (spots.some(([sx, sz]) => Math.hypot(x - sx, z - sz) < TARGET_SPREAD)) continue;
      if (sites.some((s) => s.clear.some((c) => Math.hypot(x - c.x, z - c.z) < c.r + SITE_SPREAD)) || !levelFootprint(x, z) || terrain.plan.country && !ventLevel(terrain, x, z)) continue; // (a country's cliffs stand in columns, which would hide it)
      if (sim.clearings.some((c) => Math.hypot(x - c.x, z - c.z) < c.r + SPOT_CLEAR)) continue;
      spots.push([x, z]);
    }
    return spots;
  }

  /** `list`, shuffled in place by `r`; returns it. */
  function shuffle(r, list) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = r.int(0, i);
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }

  /** Whether the ground round (x, z) out to TARGET_FOOTPRINT is dry and within FOOT_RISE of its height there. */
  function levelFootprint(x, z) {
    const h = terrain.surfaceAt(x, z);
    for (let ring = 1; ring <= FOOT_RINGS; ring++) {
      const r = (ring / FOOT_RINGS) * TARGET_FOOTPRINT;
      for (let k = 0; k < FOOT_POINTS; k++) {
        const a = (k / FOOT_POINTS) * Math.PI * 2, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
        if (terrain.liquidAt(px, pz) || Math.abs(terrain.surfaceAt(px, pz) - h) > FOOT_RISE) return false;
      }
    }
    return true;
  }

  /**
   * Arm `sim.loadout` on `ship` (at the sector start, and aboard: see refitAboard): the primary; the hull (full, or
   * `hull` when given) and a full shield; the secondaries with full charges, selecting secondary slot `slot` if it is
   * filled (else the first weapon); and the modules and the side ability, ready. The hull's hit cap, the shield's wait,
   * the secondaries' and the modules' numbers are the ship's.
   */
  function armLoadout(hull, slot) {
    const { primary, secondarySlots, secondaries, shield } = sim.loadout;
    player.primary = createPrimary(primary.id, primary.level, { player: true });
    const s = shieldFor(shield, tuning);
    s.capacity *= ship.shield;
    player.shield = s;
    const hullMax = tuning.playerHull * ship.hull, flesh = hullMax * ship.flesh; // the Bloom's refit grows flesh over it (see sides.js)
    player.dmg = createDamageable({
      hull: hullMax, shield: s.capacity, regenDelay: s.regenDelay + ship.shieldDelay,
      regenRate: s.regenRate * (twist === 'ion' ? ION_REGEN : 1), hitCap: ship.hitCap, flesh, fleshRate: flesh * BLOOM_HEAL, mend: ship.mend,
    });
    player.regenRate = player.dmg.regenRate; // with no module running (see stepModules: Steady supply)
    if (hull !== null) player.dmg.hull = Math.min(hull, player.dmg.hullMax);
    player.novaArmed = true;
    // Empty slots arm nothing, but each weapon keeps its slot: the number keys follow the loadout screen.
    player.secondaries = secondaries.slice(0, secondarySlots).flatMap((s, slot) => (s ? [createSecondary(s.id, s.level, slot, secondaryStats(s.id, s.level, ship))] : []));
    player.selected = Math.max(0, player.secondaries.findIndex((w) => w.slot === slot));
    const { moduleSlots, modules } = sim.loadout;
    player.modules = modules.slice(0, moduleSlots).flatMap((m, slot) => (m ? [createModule(m.id, m.level, slot, moduleStats(m.id, m.level, ship))] : []));
    const ability = sim.loadout.abilities?.[seatOf(ship.side)] ?? null; // only the flown side's (see progress.js armedLoadout)
    player.ability = ability ? createAbility(ability.id, ability.level) : null;
    player.cloaked = false;
    player.dark = ship.cloak && createDark(ship.cloak);
    player.wings = ship.wings && createWings(ship.wings);
    sim.trail = ship.trail ? sim.trail ?? newTrail() : null;
    player.radius = ship.hit ?? player.plan.radius; // what shots, rocks and pickups meet of it: a broad ship says its own
    player.hitRadius = ship.wings && player.radius * wingsMul(player.wings, 'size');
  }

  /** Drop holds and make every trigger and module key be let go before it counts again (a pause, death). */
  function cancelHolds() {
    for (const s of player.secondaries) resetSecondary(s);
    for (const m of player.modules) m.wasHeld = true;
    if (player.ability) player.ability.wasHeld = true;
  }

  /**
   * Module `m`'s run is over, by its time or the shot that broke it (not by death: see endModules): a Tender's Relay
   * cuts the others' cooldowns. Its cooldown may be spared.
   */
  function ranOut(m) {
    spare(m);
    if (ship.modules.relay > 0) relayCooldowns(player.modules, m, ship.modules.relay);
  }

  /** Module `m`'s cooldown just started: the sector's first to, on a ship with Spare parts, is skipped. */
  function spare(m) {
    if (!ship.modules.spare || player.perkUses.spare) return;
    player.perkUses.spare = true;
    m.cooldown = 0;
  }

  /** A Nightjar with Vanish goes dark: every enemy missile homing on the player loses it and flies on straight. */
  function vanish() {
    shakeMissiles(player);
  }

  /** Every enemy missile homing on `ship` loses it. */
  function shakeMissiles(ship) {
    sim.ordnance.forEachActive((o) => {
      if (o.kind === 'missile' && o.owner === 'enemy' && o.target === ship) [o.target, o.targetId] = [null, -1];
    });
  }

  /** The smoke `dt` on, and who is in it: the missiles after them lose them. */
  function stepClouds(dt) {
    stepSmoke(sim, dt);
    player.smoked = player.alive && inSmoke(sim.smoke, player.flight.position);
    if (player.smoked) shakeMissiles(player);
    for (const w of sim.wing) if (w.alive && inSmoke(sim.smoke, w.flight.position)) shakeMissiles(w);
  }

  /**
   * The Starwake's wake `dt` on: your wing, your side's fighters and a freighter you guard mend in it (never you, a capital
   * nor a station), and a missile after you that crosses it loses you and flies on straight.
   */
  function stepWake(dt) {
    const { trail, time } = sim;
    stepTrail(trail, player.alive && !player.landing ? player.flight : null, time, dt);
    const mend = (s) => {
      if (!s.alive || !inTrail(trail, s.flight.position, shotRadius(s), time) || !mendIn(trail, s, time, dt)) return;
      emit({ type: 'trailMend', id: s.id, pos: s.flight.position.clone() });
    };
    for (const w of sim.wing) mend(w);
    for (const f of sim.freighters) mend(f);
    for (const e of sim.enemies) if (e.friendly && !e.mount && !e.grounded && !e.hull) mend(e);
    sim.ordnance.forEachActive((o) => {
      if (o.kind !== 'missile' || o.owner !== 'enemy' || o.target !== player || !inTrail(trail, o.pos, SHOOT_REACH.missile, time)) return;
      [o.target, o.targetId] = [null, -1];
      emit({ type: 'trailShake', pos: o.pos.clone() });
    });
  }

  /** A module started or stopped; the cloak also says so on its own, for the cues that only care about it. */
  function announce(m, on) {
    emit({ type: 'module', id: m.id, slot: m.slot, on });
    if (m.id === 'cloak' && player.alive) emit({ type: 'cloak', on }); // the ship hides or shows itself; a wreck does neither
  }

  /**
   * Step every module (key Q is slot 0, E slot 1, C slot 2), announce starts and ends, and apply their effects: repair
   * heals, and the cloak hides the player while it runs, as a Nightjar's own does (see dark.js). While any module runs the
   * shield regenerates at the ship's steady rate.
   */
  function stepModules(controls, dt) {
    for (const m of player.modules) {
      const held = player.alive && !(starFight && sim.mission.done) && controls.modules?.[m.slot] === true; // (the last duel won, nothing leaves your ship)
      const r = stepModule(m, held, dt);
      if (r) announce(m, r === 'start');
      if (r === 'end') ranOut(m);
      if (r === 'start' && m.id === 'flares') {
        throwFlares(player, m.stats);
        spare(m); // its cooldown starts at the press
      }
      if (m.id === 'repair' && m.active > 0 && player.alive) {
        const d = player.dmg;
        d.hull = Math.min(d.hullMax, d.hull + (m.stats.amount / m.stats.duration) * dt);
      }
    }
    const dark = player.alive && player.dark ? stepDark(player.dark, heldLit(sim) !== null, dt) : null;
    if (dark) emit({ type: 'cloak', on: dark === 'start' });
    if (dark === 'start' && ship.cloak.vanish) vanish();
    player.cloaked = player.alive && (player.dark?.active > 0 || player.modules.some((m) => m.id === 'cloak' && m.active > 0));
    player.dmg.regenRate = player.regenRate * Math.max(capitalOwn.recharge(), player.modules.some((m) => m.active > 0) ? ship.modules.steady : 1) * (wreckInside?.slow ? INSIDE_REGEN : 1);
  }

  const flareStreams = []; // presses still releasing their flares: { shooter, st, owner, left, sent, next }

  /** How many flares queued presses have still to release: room in the pool they have taken. */
  function queuedFlares() {
    let n = 0;
    for (const s of flareStreams) n += s.left;
    return n;
  }

  /**
   * A flares module's press: `count` flares queued to leave `shooter`'s tail one after another (see releaseFlares).
   * The player's queues as many as the pool has room for, counting those still queued; an elite's (an enemy's or a
   * wingman's) queues all or none, and only while FLARE_RESERVE slots stay free for the player's. Throwing flares is no
   * weapon fire: a running cloak holds. Returns how many were queued.
   */
  function throwFlares(shooter, st, count = st.count) {
    const owner = ownerOf(shooter);
    const room = sim.flares.max - sim.flares.activeCount - queuedFlares();
    const n = owner !== 'player' ? (room - count < FLARE_RESERVE ? 0 : count) : Math.min(count, room);
    if (n <= 0) return 0;
    flareStreams.push({ shooter, st, owner, left: n, sent: 0, next: 0 });
    const f = shooter.flight;
    emit({ type: 'flares', id: shooter.id, owner, pos: forwardOf(f.quaternion, new Vector3()).multiplyScalar(-shooter.radius).add(f.position), count: n });
    return n;
  }

  /**
   * Each queued press releases a flare at once and then one every FLARE_STAGGER, until its count is out. A flare leaves
   * the tail at FLARE_THROW, straight back but FLARE_SPLAY to the left and the right in turn and FLARE_TILT up, to fly
   * at up to FLARE_SPEED. A press whose shooter is gone releases no more.
   */
  function releaseFlares(dt) {
    let keep = 0;
    for (const s of flareStreams) {
      if (!s.shooter.alive || s.shooter.stun > 0) continue; // gone, or stunned (an EMP ends a press)
      for (; s.left > 0 && s.next <= 1e-9; s.next += FLARE_STAGGER) {
        if (releaseFlare(s)) {
          s.left--;
          s.sent++;
        } else s.left = 0; // no room after all: the press is spent
      }
      s.next -= dt;
      if (s.left > 0) flareStreams[keep++] = s;
    }
    flareStreams.length = keep;
  }

  /** One flare of press `s` out of its shooter's tail; null when the pool is full. */
  function releaseFlare(s) {
    const shooter = s.shooter, f = shooter.flight;
    forwardOf(f.quaternion, _fwd);
    rightOf(f.quaternion, _right);
    upOf(f.quaternion, _up);
    _from.copy(_fwd).multiplyScalar(-shooter.radius).add(f.position);
    const a = (s.sent % 2 === 0 ? 1 : -1) * FLARE_SPLAY * DEG, tilt = FLARE_TILT * DEG;
    _dir.copy(_fwd).multiplyScalar(-Math.cos(a)).addScaledVector(_right, Math.sin(a)).multiplyScalar(Math.cos(tilt))
      .addScaledVector(_up, Math.sin(tilt)).multiplyScalar(FLARE_THROW);
    return sim.flares.spawn({
      pos: _from, vel: _dir, life: s.st.burn, owner: s.owner, from: shooter, seek: s.st.seek,
      speed: FLARE_SPEED, accel: FLARE_ACCEL, turnRate: FLARE_TURN,
    });
  }

  /** Whether `at` is over a carrier's flight deck. */
  function overDeck(ship, at) {
    const local = _v.copy(at).sub(ship.flight.position).applyQuaternion(_q.copy(ship.flight.quaternion).invert());
    return local.y > OVER_DECK.high && Math.abs(local.x) < OVER_DECK.wide;
  }

  /**
   * The flank of carrier `ship` its nearest threat is on (1 its right, -1 its left), 0 with none: a missile or a mine of the other
   * side's homing on it or a part of it, or an enemy of its, within SIDE_FLARES.leash of its hull.
   */
  function threatSide(ship) {
    const owner = ownerOf(ship);
    let near = SIDE_FLARES.leash, side = 0;
    const weigh = (at) => {
      if (ship.plan.strip && overDeck(ship, at)) return; // never over its deck
      const gap = shipGap(ship, at, 1);
      if (gap >= near) return;
      near = gap;
      side = rightOf(ship.flight.quaternion, _right).dot(_v.copy(at).sub(ship.flight.position)) >= 0 ? 1 : -1;
    };
    sim.ordnance.forEachActive((o) => { if (homes(o) && rivals(o.owner, owner) && homesOn(o, ship)) weigh(o.pos); });
    for (const t of foesOf(owner)) if (fairMark(t)) weigh(t.flight.position);
    return side;
  }

  /**
   * A carrier's side flares: all SIDE_FLARES.count at once, out of the launchers along the flank its threat is on (see
   * threatSide), leaving it at FLARE_THROW on top of its own way. With no threat, or too little room in the pool to
   * leave the player's (FLARE_RESERVE), it holds them, and looks again SIDE_FLARES.look later.
   */
  function throwSideFlares(ship) {
    ship.ai.flares = SIDE_FLARES.look;
    if (sim.flares.max - sim.flares.activeCount - queuedFlares() - SIDE_FLARES.count < FLARE_RESERVE) return;
    const side = threatSide(ship);
    if (side === 0) return;
    if (!ship.parts.some((p) => p.alive && p.role === 'hangar' && p.mount.offset.x * side > 0)) return; // only off a side with a bay standing
    ship.ai.flares = phaseOf(ship).flares;
    const f = ship.flight, owner = ownerOf(ship);
    _w.copy(rightOf(f.quaternion, _right)).multiplyScalar(side * FLARE_THROW).add(f.velocity);
    for (const p of ship.plan.launchers) {
      if (Math.sign(p[0]) !== side) continue;
      sim.flares.spawn({
        pos: hullPoint(ship, _from.fromArray(p), _from), vel: _w, life: SIDE_FLARES.life, owner, from: ship, seek: SIDE_FLARES.leash,
        speed: SIDE_FLARES.speed, accel: FLARE_ACCEL, turnRate: FLARE_TURN, damage: SIDE_FLARES.damage, leash: SIDE_FLARES.leash,
      });
    }
    emit({ type: 'flares', id: ship.id, owner, pos: f.position.clone().addScaledVector(_right, side * ship.radius * 0.4), count: SIDE_FLARES.count });
  }

  /** A flare is gone: `soaked` when it met something (or a shot went off on it), else it burnt out. */
  function flareOut(fl, soaked) {
    emit({ type: 'flareOut', pos: fl.flight.position.clone(), soaked });
    sim.flares.kill(fl);
  }

  /**
   * The first burning flare of the other side's from a shot of `owner`'s (see rivals) whose path this step passes
   * within `reach` of the shot's path p0→p1 over the same step (both taken as straight lines), or null: a head-on
   * meeting between steps still counts. `leashed`: only one on a leash.
   */
  function flareOn(p0, p1, reach, owner, leashed = false) {
    let hit = null;
    sim.flares.forEachAlive((fl) => {
      if (hit || !rivals(fl.owner, owner) || (leashed && fl.leash === 0)) return;
      _rel0.copy(p0).sub(fl.prev);
      _rel1.copy(p1).sub(fl.flight.position);
      if (segmentSphereHit(_rel0, _rel1, ORIGIN, reach) !== null) hit = fl;
    });
    return hit;
  }

  /**
   * A creature that threatens your side (you, your wing or the freighter: what it is on, see ai.js preyShip), for your
   * side's flares (yours and the wing's) to meet: a leech or a rider (latched or coming), a spore, a running needlefin
   * not yet past.
   */
  const threatens = (e) => yourTarget(e) && (e.role === 'leech' || e.role === 'rider' || e.role === 'spore'
    || (e.role === 'needlefin' && e.ai.shoal?.mode === 'run' && !e.ai.past)) && yours(preyShip(e, sim));
  /** `s` is a ship of your side: you, a wingman, the freighter, a defend's station. */
  const yours = (s) => s !== null && (s === player || sim.wing.includes(s) || sim.freighters.includes(s) || s === sim.station);
  /** Is missile `o` homing on `ship` or a part of it. */
  const homesOn = (o, ship) => o.target !== null && o.targetId === o.target.id && (o.target === ship || o.target.mount?.host === ship);
  /** Is `o` after a ship: a missile that homes on one, or a mine that hunts one (see minehunt.js). */
  const homes = (o) => (o.kind === 'missile' || o.kind === 'mine') && o.target !== null;
  /** Is `o` a missile (or a hunting mine) of the other side's (see rivals) homing on flare `fl`'s thrower (or, for one on a leash, on a part of it; or, for the old guard's, on you). */
  const missileThreat = (o, fl) => o.active && homes(o) && rivals(o.owner, fl.owner) && fl.from !== null
    && (fl.leash > 0 ? homesOn(o, fl.from) : (o.target === fl.from && o.targetId === fl.fromId) || (fl.from.guard === true && o.target === player));
  /** Is `t`, of your side, one an enemy's flare may strike: the player while seen, or a live wingman. */
  const fairMark = (t) => (t === player ? player.alive && !player.unseen : t.alive);
  /**
   * Is `t` fair game for flare `fl`'s strike: for your side's (yours or a wingman's), a targetable enemy off the ground
   * and out of a storm; for an enemy's, one of yours (see fairMark), within its leash of its thrower's hull if it has one; the
   * Starwake's are for missiles alone.
   */
  const strikeable = (fl, t) => (fl.owner !== 'enemy'
    ? yourTarget(t) && !t.grounded && !stormy(t.flight.position) && !(fl.owner === 'wing' ? t.terms : yoursToAnswer(sim, t))
    : fairMark(t) && !fl.from?.star && (fl.leash === 0 || shipGap(fl.from, t.flight.position, 1) <= fl.leash));
  /** Does `fl` still hold its target: a missile threat still live and on its thrower, a creature still a threat, a strike target still fair game. */
  function holds(fl) {
    const t = fl.target;
    if (!t) return false;
    if (!t.flight) return t.serial === fl.targetId && missileThreat(t, fl);
    if (t.id !== fl.targetId) return false;
    return fl.threat ? fl.owner !== 'enemy' && threatens(t) : strikeable(fl, t);
  }
  /**
   * How many live flares hold each threat, counted once a step as the flares pick (see aimFlares) and kept as they
   * take and drop threats: one pass over the flares, not one for every threat each flare weighs.
   */
  const held = new Map();
  const takers = (t) => held.get(t) ?? 0;
  function countHeld(fl) {
    if (fl.threat) held.set(fl.target, takers(fl.target) + 1);
  }
  /** Flare `fl` flies at `t` (a missile, known by its serial, or a ship, by its id), as a threat or a strike. */
  function aimAt(fl, t, threat) {
    if (fl.threat) held.set(fl.target, takers(fl.target) - 1);
    fl.target = t;
    fl.targetId = t.flight ? t.id : t.serial;
    fl.threat = threat;
    countHeld(fl);
  }

  const _missiles = []; // this step's live homing missiles and hunting mines, for the flares
  /**
   * The flares pick what to fly at, before they move. A flare keeps a threat it holds. Else it takes the threat in its
   * seek range (a missile of the other side's on its thrower; for the player's, a creature that threatens it) that the
   * fewest flares hold, the nearest of those: so flares spread over the threats and double up only once each is held.
   * With none, it strikes: it keeps a target it holds, or takes the nearest fair one in its seek range. Each homes on
   * its target's lead point; one with nothing slows.
   */
  function aimFlares() {
    held.clear(); // last step's count goes, so it keeps no gone missile or ship
    if (sim.flares.activeCount === 0) return;
    _missiles.length = 0;
    sim.ordnance.forEachActive(gatherMissile);
    sim.flares.forEachAlive(dropLost);
    sim.flares.forEachAlive(aimFlare);
  }
  function gatherMissile(o) {
    if (homes(o)) _missiles.push(o);
  }
  /** A flare that no longer holds its target lets it go; one that holds a threat is counted. */
  function dropLost(fl) {
    if (holds(fl)) {
      countHeld(fl);
      return;
    }
    fl.target = null;
    fl.targetId = -1;
    fl.threat = false;
  }
  /** One flare's pick (see aimFlares), and its goal: its target's lead point. */
  function aimFlare(fl) {
    if (!fl.threat) pickThreat(fl);
    else {
      const others = takers(fl.target) - 1;
      if (others > 0) pickThreat(fl, others); // sharing it: move to one fewer others hold
    }
    if (!fl.target) pickStrike(fl);
    const t = fl.target;
    fl.homing = t !== null;
    if (!t) return;
    const at = t.flight ? t.flight.position : t.pos, vel = t.flight ? t.flight.velocity : t.vel;
    if (!leadTarget(fl.flight.position, at, vel, fl.speed, fl.goal)) fl.goal.copy(at);
  }

  /** The threat `fl` should take, if any in its seek range: the fewest-held, then the nearest. */
  function pickThreat(fl, below = Infinity) {
    pick.best = null;
    pick.n = Infinity;
    pick.d = Infinity;
    for (const o of _missiles) if (missileThreat(o, fl)) consider(fl, o, o.pos);
    if (fl.owner !== 'enemy') for (const e of sim.enemies) if (threatens(e)) consider(fl, e, e.flight.position);
    if (pick.best && pick.n < below) aimAt(fl, pick.best, true);
  }
  const pick = { best: null, n: Infinity, d: Infinity }; // pickThreat's best so far
  function consider(fl, t, at) {
    const d = at.distanceTo(fl.flight.position);
    if (d > fl.seek) return;
    const n = takers(t);
    if (n < pick.n || (n === pick.n && d < pick.d)) {
      pick.best = t;
      pick.n = n;
      pick.d = d;
    }
  }

  /** The nearest fair strike target in `fl`'s seek range, if any. */
  function pickStrike(fl) {
    let best = null, bestD = Infinity;
    for (const t of foesOf(fl.owner)) {
      if (!strikeable(fl, t)) continue;
      const d = t.flight.position.distanceTo(fl.flight.position);
      if (d <= fl.seek && d < bestD) { best = t; bestD = d; } // the first of equally near ones, as pickThreat
    }
    if (best) aimAt(fl, best, false);
  }

  /**
   * A flare whose path this step passes within a ship target's radius plus FLARE_TOUCH meets it (a missile it meets in
   * soakOrdnance): a latched leech or rider is shed first, then the ship takes its damage (any but
   * yours times the damage scale: see kitDamage), credited to the flare's side, and the flare goes.
   */
  function meetFlares() {
    sim.flares.forEachAlive((fl) => {
      const t = fl.target, stop = fl.owner === 'enemy' && fl.from ? fireStop('enemy', firesFor(fl.from), fl.prev, fl.flight.position) : null;
      if (stop) { // it dies on a dome of your base's
        stopAt(stop.by, fl.prev, fl.flight.position, stop.t, _v, fl.damage, 'enemy', fl.from.id);
        flareOut(fl, true);
        return;
      }
      if (!t?.flight || !t.alive) return;
      if (segmentSphereHit(fl.prev, fl.flight.position, t.flight.position, t.radius + FLARE_TOUCH) === null) return;
      if (fl.threat && t.latch) shed(t); // a leech or a rider
      const at = fl.flight.position.clone();
      hurt(t, fl.damage * (fl.owner === 'player' ? 1 : kitDamage(fl.from)), at, _w.copy(fl.prev).sub(t.flight.position).normalize(), credit(fl.owner), null, fl.fromId, 1, false, fl.flight.velocity);
      flareOut(fl, true);
    });
  }

  /**
   * A missile that touches a flare of the other side's goes off on it harmlessly, as does a mine (with its blast as
   * usual), and the flare goes.
   */
  function soakOrdnance() {
    if (sim.flares.activeCount === 0) return;
    sim.ordnance.forEachActive((o) => {
      if (o.kind !== 'missile' && o.kind !== 'mine') return;
      const fl = flareOn(o.prev, o.pos, FLARE_TOUCH, o.owner);
      if (!fl) return;
      if (o.kind === 'mine') burst(o, fl.flight.position, 'mine');
      else {
        emit({ type: 'ordnanceHit', targetId: null, pos: fl.flight.position.clone() });
        sim.ordnance.shootDown(o);
      }
      flareOut(fl, true);
    });
  }

  /**
   * An enemy bolt that touches one of your side's flares (yours or a wingman's) stops on it, and the flare goes; so does
   * a bolt of your side's on a carrier's side flare (one on a leash: it can be shot down).
   */
  function soakBolts() {
    if (sim.flares.activeCount === 0) return;
    sim.projectiles.forEachActive((b) => {
      const fl = flareOn(b.prev, b.pos, FLARE_TOUCH + b.radius, b.owner, b.owner !== 'enemy');
      if (!fl) return;
      sim.projectiles.kill(b, fl.flight.position);
      flareOut(fl, true);
    });
  }

  /**
   * The flares: queued ones come out, each picks its target, they fly and burn (over a surface none sinks below
   * FLARE_LIFT above the ground), and those that reach a ship meet it.
   */
  function stepFlares(dt) {
    releaseFlares(dt);
    aimFlares();
    sim.flares.step(dt, (fl) => flareOut(fl, false));
    if (terrain && cloud === null) { // (through a gas giant's cloud they fly, as you do)
      sim.flares.forEachAlive((fl) => {
        const p = fl.flight.position, floor = terrain.surfaceAt(p.x, p.z) + FLARE_LIFT;
        if (p.y >= floor) return;
        p.y = floor;
        if (fl.flight.velocity.y < 0) fl.flight.velocity.y = 0;
      });
    }
    meetFlares();
  }

  /** The player attacked: the wing follows it into a fight (see pairs.js), and a running cloak breaks. */
  function attacked() {
    if (sim.lead) noteShot(sim);
    breakCloak();
  }

  /** A running cloak breaks (its cooldown starts), and its run is over (see ranOut). */
  function breakCloak() {
    if (player.dark && breakDark(player.dark)) emit({ type: 'cloak', on: false }); // a Nightjar's, whose wait starts over at every shot
    if (!player.cloaked) return;
    player.cloaked = false;
    for (const m of player.modules) {
      if (m.id !== 'cloak' || !endModule(m)) continue;
      announce(m, false);
      ranOut(m);
    }
  }

  const _boost = { rateMul: 1, damageMul: 1 };
  /**
   * The primary's multipliers this step: a running overdrive's times a running siege lock's, its damage times a
   * running overcharge's, a Nightjar's strike's and a Switchblade's wings' too.
   */
  function primaryBoost() {
    const m = player.modules.find((x) => x.id === 'overdrive' && x.active > 0);
    const siege = siegeBoost(player.ability); // a siege lock's, on top of overdrive
    _boost.rateMul = (m ? m.stats.rateMul : 1) * (siege ? siege.rateMul : 1);
    _boost.damageMul = (m ? m.stats.damageMul : 1) * (siege ? siege.damageMul : 1) * (player.overcharge > 0 ? OVERCHARGE.damageMul : 1) * strikeMul(player.dark) * wingsMul(player.wings, 'damage');
    return _boost;
  }

  /** The phases with no fight left for a wing: the gate is open, or you are leaving a leg (on the way down to the surface, or climbing out of it). */
  const CALM = new Set(['gate', 'descend', 'leaving']);
  const BRINGS = new Set(['launchrider', 'wakewreck', 'callshoal']); // the Bloom's abilities that bring something to fight for you
  const foe = (e) => e.alive && !e.friendly;
  /** Whether the fight is over: a calm phase, unless a jump trap's gate is open with its fighters still on you. */
  const calm = () => CALM.has(sim.phase) && !(sim.snare && sim.enemies.some(foe));

  /**
   * Each consumable: why a use now would change nothing (`refused`, a reason, or null when it would work), and its
   * effect (`use`, given its numbers), which returns how much it gave: the hull or shield restored, or the seconds it
   * runs.
   */
  const CONSUMABLES = {
    repairkit: {
      refused: () => (player.dmg.hull >= player.dmg.hullMax ? 'hull' : null),
      use({ heal }) {
        const d = player.dmg, before = d.hull;
        d.hull = Math.min(d.hullMax, d.hull + heal * d.hullMax);
        return d.hull - before;
      },
    },
    shieldcell: {
      refused: () => (player.dmg.shield >= player.dmg.shieldMax ? 'shield' : null),
      use() {
        const d = player.dmg, before = d.shield;
        d.shield = d.shieldMax; // a cell, not regen: an ion storm does not slow it
        d.regenTimer = 0;
        return d.shieldMax - before;
      },
    },
    overcharge: {
      refused: () => (player.overcharge > 0 ? 'overcharge' : null),
      use: ({ duration }) => (player.overcharge = duration),
    },
    decoy: {
      refused: () => (sim.decoy ? 'decoy' : null),
      use(stats) {
        throwDecoy(stats);
        return stats.duration;
      },
    },
    scanner: {
      refused: () => (sim.scan > 0 ? 'scan' : null),
      use: ({ duration }) => (sim.scan = duration),
    },
    beacon: {
      refused: () => (sim.wing.some((w) => w.alive && w.beacon) ? 'wing' : calm() ? 'phase' : wingRoom() === 0 ? 'full' : null),
      use({ duration }) {
        if (ship.side === 'bloom') sporeCall(duration); // a Bloom pilot's beacon is a spore call
        else beaconWing(duration);
        return duration;
      },
    },
  };

  /**
   * The consumables' timers run down; then, alive, R's press selects the next kind with one left and F's uses the
   * selected one: its effect at once and one spent, or, when it would change nothing (or nothing is carried, or the
   * selected kind is out), a refusal that spends nothing. Each press comes once (see input.js), so holding F uses one.
   */
  function stepConsumables(controls, dt) {
    player.overcharge = Math.max(0, player.overcharge - dt);
    sim.scan = Math.max(0, sim.scan - dt);
    if (!player.alive || (starFight && sim.mission.done)) return;
    if (controls.nextConsumable) player.pick = nextPick(player.consumables, player.pick);
    if (!controls.useConsumable) return;
    const c = player.consumables[player.pick];
    const reason = !c ? 'none' : c.count === 0 ? 'out' : CONSUMABLES[c.id].refused();
    if (reason) {
      emit({ type: 'consumableRefused', id: c?.id ?? null, reason });
      return;
    }
    const amount = CONSUMABLES[c.id].use(statsFor(c.id));
    player.pick = spendOne(player.consumables, player.pick);
    emit({ type: 'consumable', id: c.id, amount });
  }

  /**
   * A decoy out of your tail (`{ duration, reach, pull }`, the item's numbers), at your velocity plus DECOY_THROW back:
   * for its `duration`, the enemies that take a quarry within `reach` of it go for it (see ai.js sideQuarry) and the
   * enemy missiles within `pull` turn for it (pullMissiles). Its id is a ship's, so no missile mistakes it for one.
   * A Shed's `husk` (your old skin) is thrown so too, taking the place of a decoy already out (one lure at a time).
   */
  function throwDecoy({ duration, reach, pull }, husk = false) {
    const f = player.flight, back = forwardOf(f.quaternion, _fwd).negate();
    const flight = { position: back.clone().multiplyScalar(player.radius * LAUNCH_AHEAD).add(f.position), velocity: back.clone().multiplyScalar(DECOY_THROW).add(f.velocity) };
    if (sim.decoy) sim.decoy.alive = false; // so the missiles homing on it lose it (see ordnance.js home)
    sim.decoy = { id: nextId++, alive: true, left: duration, reach, pull, radius: DECOY_RADIUS, flight, husk };
  }

  /** The decoy drifts and slows (over a surface, held DECOY_LIFT above the ground) and, its time out, is gone. */
  function stepDecoy(dt) {
    const d = sim.decoy;
    if (!d) return;
    d.left -= dt;
    if (d.left <= 0) {
      d.alive = false; // so the missiles homing on it lose it (see ordnance.js home)
      sim.decoy = null;
      return;
    }
    const p = d.flight.position, v = d.flight.velocity;
    v.multiplyScalar(DECOY_DRAG ** dt);
    p.addScaledVector(v, dt);
    if (!terrain || cloud !== null) return;
    const floor = terrain.surfaceAt(p.x, p.z) + DECOY_LIFT;
    if (p.y >= floor) return;
    p.y = floor;
    if (v.y < 0) v.y = 0;
  }

  /** Every enemy homing missile, or mine after a ship, within the decoy's pull turns for it, whatever it was after. */
  function pullMissiles() {
    const d = sim.decoy;
    if (!d) return;
    sim.ordnance.forEachActive((o) => {
      if (!homes(o) || o.owner !== 'enemy' || o.target === d) return;
      if (o.pos.distanceTo(d.flight.position) < d.pull) [o.target, o.targetId] = [d, d.id];
    });
  }

  /** The ship died: every running module stops, with no Relay, and so do the ability and a Nightjar's dark. */
  function endModules() {
    for (const m of player.modules) if (endModule(m)) announce(m, false);
    player.cloaked = false;
    player.dark = ship.cloak && createDark(ship.cloak);
    if (player.ability?.active > 0) endAbility();
  }

  /** The running ability stops now (the ship died, a clamped ship is gone, a siege lock's ship moved). */
  function endAbility() {
    endModule(player.ability);
    letGo(player.ability);
  }

  /**
   * A running ability's effect is over (its time is up, or it was ended): a clamp lets go, an aegis bubble's ships lose
   * what is left of it, a call's fighters warp out, a siege lock lets the ship move, shots a Starfall still holds are
   * lost, and what a Bloom ability brought goes (see dismiss).
   */
  function letGo(a) {
    a.held = null;
    if (a.shell) emptyShell(a.shell);
    for (const s of a.warded ?? []) s.aegis = 0;
    a.warded = null;
    a.struck = null;
    a.anchor = null;
    for (const w of sim.wing) if (w.alive && w.called === a.id) warpOut(w);
    for (const s of a.brought ?? []) if (s.alive) dismiss(s);
    a.brought = null;
    emit({ type: 'ability', id: a.id, on: false });
  }

  /**
   * Why the side ability can't start now (null when it can): a tractor clamp with nothing it can take (see
   * clampRefusal); a call with no fight left for a wing (`'phase'`) or no room in it (`'wing'`, see MAX_WING); a Rider
   * with nothing a rider could take (see riderRefusal); a Raise with no fresh wreck in reach (`'none'`, see wreckFor);
   * a Shoal with no fight left (`'phase'`); any that brings something, in the story's last duel (`'alone'`); Regrow with nothing to knit (`'whole'`, see regrowRefusal).
   */
  function abilityRefusal(a, t) {
    const far = t ? t.flight.position.distanceTo(player.flight.position) : Infinity;
    if (dueled() && (CALLS[a.id] || BRINGS.has(a.id))) return 'alone'; // nothing is brought to the duel, nor is it ridden
    if (a.id === 'tractorclamp') return clampRefusal(a, t, far, t !== null && (anchored(t) || tetherOf(t) !== null)); // a ship a Tether holds is held fast
    if (a.id === 'launchrider') return riderRefusal(a, t, far, t !== null && !rideable(t, sim, null));
    if (a.id === 'wakewreck') return wreckNear(a) ? null : 'none';
    if (a.id === 'callshoal') return calm() ? 'phase' : null;
    if (a.id === 'regrow') return regrowRefusal(player.dmg);
    if (!CALLS[a.id]) return null;
    return calm() ? 'phase' : wingRoom() === 0 ? 'wing' : null;
  }

  /** Whether the story's last duel is on, which is flown alone (voyageend.js). */
  function dueled() {
    return sector?.mix?.story === true && sim.starwake?.waits === false;
  }

  /** How many more wingmen the wing has room for (see MAX_WING), none in the last duel: a beacon's or a call's, as many as come. */
  function wingRoom() {
    return dueled() ? 0 : MAX_WING - wingHeld();
  }

  /** The wing's places taken: its live wingmen, and your capital's allies aboard it (see stowAlly), who keep theirs. */
  function wingHeld() {
    // Your live wingmen (a brood takes no place a beacon's wing needs, nor do your base's own ships), your capital's allies aboard, and ships still to lift off.
    return sim.wing.filter((w) => w.alive && !w.brood && !w.ofBase && !w.guard).length + (sim.home?.stowed.filter((s) => !s.ship.brood).length ?? 0) + (orders?.waiting().length ?? 0);
  }

  /**
   * The side ability this step (key X; see abilities.js): a press starts it, as a module's does, but one with nothing
   * to act on refuses (`abilityRefused`, with why; see abilityRefusal) and spends nothing. Its start does what it does
   * at once (an arc burst's ring, a blink's jump, a clamp's grip, a strike's mark, a bubble, a call, a lock), and an
   * attack's (abilities.js ATTACKS) breaks a cloak; a strike's shells fall on their time, whatever the ability does
   * meanwhile.
   */
  function stepAbility(controls, dt) {
    const a = player.ability;
    if (!a) return;
    const t = player.target && targetable(player.target) ? player.target : null;
    const refusal = abilityRefusal(a, t);
    const was = a.active > 0;
    const press = player.alive && !(starFight && sim.mission.done) && controls.ability === true;
    if (was && a.shell) stepStarfall(a, press && !a.wasHeld, dt);
    const r = stepModule(a, press, dt, refusal === null);
    if (r === 'refused') emit({ type: 'abilityRefused', id: a.id, reason: refusal });
    if (r === 'start') {
      emit({ type: 'ability', id: a.id, on: true });
      if (ATTACKS.has(a.id)) attacked();
      if (a.id === 'arcburst') arcBurst(a.stats);
      else if (a.id === 'phaseblink') blink(a.stats);
      else if (a.id === 'tractorclamp') grip(a, t);
      else if (a.id === 'mortarstrike') markStrike(a, t);
      else if (a.id === 'aegisbubble') raiseBubble(a);
      else if (CALLS[a.id]) callFighters(a);
      else if (a.id === 'siegelock') lockDown(a, controls);
      else if (a.id === 'launchrider') seatRider(a, t);
      else if (a.id === 'wakewreck') raiseWreck(a, wreckNear(a));
      else if (a.id === 'callshoal') callShoal(a);
      else if (a.id === 'regrow') regrow(a.stats);
      else if (a.id === 'acidspit') spitAcid(a.stats);
      else if (a.id === 'shed') shedSkin(a.stats);
    }
    if (r === 'end') {
      if (a.shell) starfall(a.shell);
      letGo(a);
    }
    else if (was && a.active > 0 && a.id === 'tractorclamp' && !a.held?.alive) endAbility(); // its ship is gone
    else if (was && a.active > 0 && a.brought && !a.brought.some((s) => s.alive)) endAbility(); // all it brought is down (a rider shot off, its ship freed)
    if (a.strike) stepStrike(a, dt);
  }

  /**
   * A running Starfall this step (see starfall.js): its shots hang about you, their points turned to your target, or
   * down your nose with none. Another press (`again`) lets them fall now: the run ends with this step.
   */
  function stepStarfall(a, again, dt) {
    if (!player.alive) return;
    stepShell(a.shell, player, dt);
    const t = fallTarget(a.shell);
    if (t) a.shell.at.copy(t.flight.position);
    else forwardOf(player.flight.quaternion, a.shell.at).multiplyScalar(CONVERGE_RANGE).add(player.flight.position);
    if (again) a.active = Math.min(a.active, dt / 2);
  }

  /** What a Starfall's shots go for first: your target, or with none in their reach the nearest foe before you that is; null for none at all. */
  function fallTarget(shell) {
    const t = player.target && targetable(player.target) ? player.target : null, first = shell.shots[0];
    if (t && t.flight.position.distanceTo(player.flight.position) - t.radius < first.speed * first.life) return t;
    markFoes(shell);
    let best = null;
    for (let i = 0; i < _marksN; i++) if (!best || _marks[i].d < best.d) best = _marks[i];
    return best?.e ?? t;
  }

  // The foes a Starfall's shots may go for, and what each still needs: the harm that ends it, less what is on its way.
  const _marks = []; // { e, d, need, tough }, kept from fall to fall; _marksN of them now
  let _marksN = 0;
  /** `e`, `d` off, is one of them; `kind`: the damage kind of the shots. */
  function markFoe(e, d, kind) {
    const m = _marks[_marksN++] ?? (_marks[_marksN - 1] = { e: null, d: 0, need: 0, tough: 0 });
    m.e = e;
    m.d = d;
    m.need = m.tough = harmToEnd(e, kind);
  }
  /**
   * Whether a Starfall's shot may go for `e` with no word from you: what a gun that fires by itself may fire at (never one
   * that asked for quarter), but not the hull your target passes all it takes to: they are one body, and yours the better place.
   */
  const spillsOn = (e) => !(player.target?.mount && oneBody(player.target) === e) && mayFire(sim, e, player.flight.position, stormy);
  /** Your target and the foes before you, those that the shots of `shell` reach. */
  function markFoes(shell) {
    _marksN = 0;
    if (shell.count === 0 || stormy(player.flight.position)) return; // nothing is seen out of a storm
    const f = player.flight, first = shell.shots[0], reach = first.speed * first.life, ahead = Math.cos(player.ability.stats.wide * DEG);
    forwardOf(f.quaternion, _n);
    for (const e of sim.enemies) {
      if (!(e === player.target ? targetable(e) : spillsOn(e))) continue;
      const d = _v.copy(e.flight.position).sub(f.position).length();
      if (d - e.radius < reach && (e === player.target || _v.dot(_n) > d * ahead)) markFoe(e, d, first.damageKind);
    }
  }
  /** What a shot of `kind` must do, all told, to end `e` (see hurt). */
  function harmToEnd(e, kind) {
    const { relay, weak = 1 } = ROLE_STATS[e.role] ?? {};
    if (relay !== undefined) return harmToEnd(e.mount.host, kind) / (relay * weak); // a part that never dies: its host's hull
    const { shield, flesh, hull } = e.dmg, of = e.mount?.host;
    const takes = e.wardTakes * (shut(e) ? SHELL_TAKES : 1) * plated(e) * (e === sim.boss && isGuarded(e) ? BOSS_ARMOR : 1) * (of?.battle && !of.flagship && !isFinisherPart(e) ? YOUR_FIRE : 1);
    return (shield / multiplier(kind, 'shield') + flesh / multiplier(kind, 'creature') + hull / multiplier(kind, e.class)) / takes;
  }

  let starsDown = 0; // seconds a Starfall's shots may still be on their way
  /**
   * Its shots on their way: one let go at a target now gone (another took the last of it, or it slipped past) goes for the
   * next foe before it, the nearest that needs more than is on its way to it.
   */
  function stepFalling(dt) {
    if (starsDown <= 0) return;
    starsDown -= dt;
    _goOn = 0;
    sim.projectiles.forEachActive(countGoOn);
    if (_goOn === 0) return;
    _marksN = 0;
    for (const e of sim.enemies) if (spillsOn(e)) markFoe(e, 0, _goOnKind);
    sim.projectiles.forEachActive(countOnWay);
    sim.projectiles.forEachActive(fallAgain);
  }
  let _goOn = 0, _goOnKind = null;
  const goesOn = (b) => b.star && !b.target && b.targetId !== -1 && b.turn > 0; // (let go along the nose it flies on, and a pellet keeps its cone)
  function countGoOn(b) {
    if (!goesOn(b)) return;
    _goOn++;
    _goOnKind = b.damageKind;
  }
  function countOnWay(b) {
    if (!b.star || !b.target) return;
    for (let i = 0; i < _marksN; i++) if (_marks[i].e === b.target) _marks[i].need -= b.damage;
  }
  function fallAgain(b) {
    if (!goesOn(b)) return;
    const speed = b.vel.length(), reach = speed * b.life;
    let best = null, bestD = 0;
    for (let i = 0; i < _marksN; i++) {
      const m = _marks[i], { e } = m;
      if (e.id === b.targetId || b.hits.includes(e.id)) continue;
      const d = _v.copy(e.flight.position).sub(b.pos).length();
      if (d - e.radius >= reach || _v.dot(b.vel) <= d * speed * AGAIN_WIDE) continue;
      if (best && (m.need > 0) === (best.need > 0) ? d >= bestD : best && m.need <= 0) continue;
      best = m;
      bestD = d;
    }
    if (!best) return;
    best.need -= b.damage;
    b.target = best.e;
    b.targetId = best.e.id;
    b.turn = Math.max(b.turn, AGAIN_TURN);
    b.seek = Math.PI / 2;
  }

  /**
   * The shots in `shell` all fall at once. Each foe before you is given what ends it, your target first, then the nearest,
   * and what is left goes to the toughest of them: with one foe there, all of it. Each shot flies at where its foe will
   * be as it gets there, bending a little after it, or with none along your nose.
   */
  function starfall(shell) {
    if (!player.alive || shell.count === 0) return;
    const f = player.flight, first = fallTarget(shell);
    markFoes(shell);
    let at = null, tough = null;
    for (let i = 0; i < _marksN; i++) {
      const m = _marks[i];
      if (m.e === first) at = m;
      if (!tough || m.tough > tough.tough) tough = m;
    }
    rightOf(f.quaternion, _right);
    upOf(f.quaternion, _up);
    for (let k = 0; k < shell.count; k++) {
      const s = shell.shots[k];
      if (at && at.need <= 0) {
        at = tough;
        let near = Infinity;
        for (let i = 0; i < _marksN; i++) if (_marks[i].need > 0 && _marks[i].d < near) [at, near] = [_marks[i], _marks[i].d];
      }
      const t = at?.e ?? first; // (a target of yours past their reach is not among them)
      if (at) at.need -= s.damage * (s.taper ? taperAt(s.taper, at.d) : 1);
      _v.copy(f.position).add(s.off);
      if (!(t && leadPlayer(_v, t.flight, s, _n))) _n.copy(shell.at);
      _w.copy(_n).sub(_v).normalize().addScaledVector(_right, Math.tan(s.x)).addScaledVector(_up, Math.tan(s.y)).normalize().multiplyScalar(s.speed).add(f.velocity);
      sim.projectiles.spawn({
        pos: _v, vel: _w, damage: s.damage, owner: 'player', life: s.life, radius: BOLT_RADIUS, kind: s.kind, pierce: s.pierce, damageKind: s.damageKind,
        target: t, turn: s.turn || (s.wide ? 0 : FALL_TURN), seek: s.turn > 0 ? s.seek : Math.PI / 2, falls: s.turn === 0, star: true, // (a pellet keeps its cone)
        leaps: s.leaps, leap: s.leap, falloff: s.falloff, bounces: s.bounces, bounce: s.bounce, taper: s.taper, muzzle: s.speed,
      });
    }
    starsDown = 3; // longer than any gun's shot lives
    emit({ type: 'starfall', count: shell.count, pos: f.position.clone() });
    attacked();
  }

  // The Bloom's abilities (the creature expansion, §5; PR 4b). Each brings ships of the Bloom's into the enemies,
  // friendly to you (see makeShip): they take the nearest hostile ship as their quarry (with none, they keep about you:
  // ai.js goesFor), your fire passes them, they take no room in the field (see freeEnemies) and hold no wave open, and
  // their kills are the wing's (see hurt). Each is marked `called` with the ability's id, and goes when it ends.

  /** Ship `s`, brought by ability `a`: marked `called`, an ally (see hurt), among what `a` brought. */
  function bring(a, s) {
    s.called = a.id;
    allies.add(s.id);
    (a.brought ??= []).push(s);
    return s;
  }

  /**
   * What a Bloom ability brought goes: a rider lets go of its ship (freed, its own side's again) and is gone, a woken
   * wreck falls apart (it dies again, unscored: see destroy), a skimmer scatters.
   */
  function dismiss(s) {
    allies.delete(s.id);
    if (s.called === 'wakewreck') {
      destroy(s, null);
      return;
    }
    if (s.latch) {
      release(s);
      s.latch = null;
    }
    s.alive = false;
    emit({ type: 'calledGone', id: s.id, pos: s.flight.position.clone() });
    emit({ type: 'despawn', id: s.id });
  }

  /**
   * A Rider: a rider of the Bloom's leaps from you onto `host` and takes it at once (no limp: yours is turned as it
   * lands, see turn), holding it while the ability runs; it never fuses it (see ride). Shot off, its ship is freed.
   */
  function seatRider(a, host) {
    const from = player.flight.position.clone();
    const r = bring(a, addEnemy('rider', host.flight.position.clone(), host.flight.quaternion.clone(), allyRng.int(0, 0xffffffff), { draws: allyRng }));
    attach(r, host, allyRng);
    pinLatched(r);
    r.ai.riding = 0;
    host.taken = { rider: r, from: host.side, turned: false };
    allies.add(host.id);
    turn(host);
    emit({ type: 'riderLaunch', id: r.id, host: host.id, from, to: host.flight.position.clone() });
  }

  /** The wreck a Raise would raise now (see abilities.js wreckFor), or null; the stale ones are forgotten. */
  function wreckNear(a) {
    const { recent } = a.stats;
    for (let i = fallen.length - 1; i >= 0; i--) if (sim.time - fallen[i].t > recent + 1e-9) fallen.splice(i, 1);
    return wreckFor(fallen, player.flight.position, sim.time, a.stats);
  }

  /**
   * Dead `ship` (its wreck `wreck`) is kept for a Raise to raise, while one is fitted: what it would rise as (wake.js
   * wakeAs: never a creature, a boss or part, a fenced or ground ship, or one that woke already), where it died, its
   * largest hulk and when.
   */
  function noteFallen(ship, wreck) {
    if (player.ability?.id !== 'wakewreck') return;
    const as = wakeAs(ship);
    if (!as) return;
    const hulks = (wreck?.cells ?? []).map((c) => c.hulk).filter(Boolean);
    const hulk = hulks.length ? hulks.reduce((x, y) => (y.radius > x.radius ? y : x)) : null;
    fallen.push({ ship, as, hulk, pos: ship.flight.position.clone(), quaternion: ship.flight.quaternion.clone(), t: sim.time });
  }

  /**
   * A Raise raises fallen `f`: it rises at once where it died, a fusion of its host on your side, its own hull
   * captured (fusion.js capture; a wingman's its own design overgrown, in its own paint), at the ability's `hull` share of its fused toughness, `woken` (it
   * never rises again), its hulk gone with it. No pilot, kit or elite comes back.
   */
  function raiseWreck(a, f) {
    fallen.splice(fallen.indexOf(f), 1);
    if (f.hulk?.alive) removeHulk(f.hulk);
    const dead = f.ship;
    const e = bring(a, addEnemy(f.as.role, f.pos.clone(), f.quaternion.clone(), dead.look ?? dead.id, {
      host: f.as.host, body: withoutBounty(dead.plan), paint: dead.wing ? null : dead.palette, draws: allyRng,
    }));
    for (const k of ['hull', 'hullMax', 'flesh', 'fleshMax', 'fleshRate']) e.dmg[k] *= a.stats.hull;
    Object.assign(e, { woken: true, elite: false });
    emit({ type: 'wreckRaised', id: e.id, of: dead.id, pos: f.pos.clone() });
  }

  /** A Shoal: its `count` skimmers burst from your tail (see abilities.js shoalSpots), moving as you are. */
  function callShoal(a) {
    const f = player.flight, fwd = forwardOf(f.quaternion, new Vector3()), right = rightOf(f.quaternion, new Vector3()), up = upOf(f.quaternion, new Vector3());
    for (const [x, y, back] of shoalSpots(a.stats.count)) {
      const pos = f.position.clone().addScaledVector(fwd, -(player.radius + back)).addScaledVector(right, x).addScaledVector(up, y);
      const e = bring(a, addEnemy('skimmer', pos, f.quaternion.clone(), allyRng.int(0, 0xffffffff), { draws: allyRng }));
      e.flight.velocity.copy(f.velocity);
    }
    emit({ type: 'shoalCall', pos: f.position.clone().addScaledVector(fwd, -player.radius), ids: a.brought.map((s) => s.id) });
  }

  // The Bloom's last three (PR 4c): its own body. None draws.

  /** Regrow: its `heal` share of your hull's maximum knit back at once, the hull first, then the flesh (abilities.js regrowInto). */
  function regrow({ heal }) {
    const amount = regrowInto(player.dmg, heal * player.dmg.hullMax);
    emit({ type: 'regrow', pos: player.flight.position.clone(), amount });
  }

  /**
   * An acid spit: a gout from your nose strikes every foe it reaches (see abilities.js inGout; not one behind a dome)
   * for its `damage` of acid (its item's kind) at once, as your hit, and sets each ship it hurt burning (see sear).
   */
  function spitAcid({ reach, damage, burn, burnTime }) {
    const f = player.flight, fwd = forwardOf(f.quaternion, new Vector3());
    emit({ type: 'acidGout', pos: f.position.clone().addScaledVector(fwd, player.radius), dir: fwd.clone(), reach });
    const hits = [];
    for (const e of foesOf('player')) {
      if (!e.alive || !inGout(e, f.position, fwd, reach) || fireStop('player', null, f.position, e.flight.position)) continue;
      const from = f.position.clone().sub(e.flight.position).normalize();
      hits.push({ ship: e, amount: damage, at: e.flight.position.clone().addScaledVector(from, e.radius), from });
    }
    for (const h of hits) h.ship = shutInto(h.ship);
    const before = new Map(hits.map(({ ship: e }) => [e, layersOf(e)]));
    const kind = kindOf('acidspit');
    strike(hits, 'player', kind, player.id);
    const burnt = new Set();
    for (const { ship: e } of hits) {
      if (!e.alive || burnt.has(oneBody(e)) || layersOf(e) >= before.get(e)) continue; // only what the gout hurt burns (not a jammed gear, a shielded part, a ring)
      burnt.add(oneBody(e));
      sear(e, burn, burnTime, kind);
    }
  }

  /** All `e` has left to lose: its shield, flesh and hull. */
  const layersOf = (e) => e.dmg.shield + e.dmg.flesh + e.dmg.hull;

  /**
   * An acid sprayer's droplet hurt `e`: it burns at the shot's `burn` (the sprayer's, through your gun: see guns.js
   * primaryShot) for the sprayer's `burnTime`, of SPRAY_BURN_KIND (see sear).
   */
  function sprayBurn(e) {
    const { shot, stats } = player.primary;
    if (shot.burn > 0) sear(e, shot.burn, stats.burnTime, SPRAY_BURN_KIND);
  }

  /**
   * Set `e` burning at `dps` of `kind` for `time`, as your hit (see stepBurns): one burn a ship, so a new one takes the
   * place of one already on it only when it has more left to deal (an acid spit's over a sprayer's, or a fresh one).
   */
  function sear(e, dps, time, kind) {
    if (e.burn && e.burn.dps * e.burn.left >= dps * time) return;
    e.burn = { left: time, dps, kind, puff: e.burn?.puff ?? 0 };
  }

  /** Whether a burn on `e` still eats at it: it lives and is still your foe (a ship turned to your side is passed). */
  const burnsOn = (e) => e.alive && (e.wing ? turnedWing(e) : !passedBy(e));

  /**
   * Each ship your acid set burning (an acid spit, the acid sprayer: see sear) takes its `dps` of its kind a step on, as
   * your hit, until its time is up, smoking (`burning`) every BURN_PUFF.
   */
  function stepBurns(dt) {
    for (const ships of [sim.enemies, sim.wing, cruiserAlone()]) {
      for (const e of ships) {
        if (!e.burn) continue;
        if (!burnsOn(e)) {
          e.burn = null;
          continue;
        }
        const { dps, kind } = e.burn, t = Math.min(dt, e.burn.left);
        if ((e.burn.puff -= dt) <= 0) {
          e.burn.puff += BURN_PUFF;
          emit({ type: 'burning', id: e.id, pos: e.flight.position.clone(), radius: e.radius });
        }
        e.burn.left -= t;
        if (e.burn.left <= 1e-9) e.burn = null;
        hurt(e, dps * t, null, null, 'player', kind, player.id);
      }
    }
  }

  /**
   * A Shed: you throw off your skin: every leech and rider on you is shed (see shed), and your old skin is left behind
   * as a husk, thrown as a decoy is (see throwDecoy), for its `duration`. While it runs nothing eating at your skin (a
   * leech, an acid cloud) lands (see drain).
   */
  function shedSkin(stats) {
    const off = sim.enemies.filter((e) => e.alive && e.latch?.host === player);
    for (const e of off) shed(e);
    throwDecoy(stats, true);
    emit({ type: 'shedSkin', pos: player.flight.position.clone(), shed: off.map((e) => e.id), husk: sim.decoy.id });
  }

  /**
   * An aegis bubble goes up: its `own` over the ship, and its `capacity` over every wingman within its `radius`, each
   * taking hits before the shield does (see abilities.js soakBubble) until the bubble is spent or its time is up.
   */
  function raiseBubble(a) {
    const { own, capacity, radius } = a.stats, at = player.flight.position;
    player.aegis = own;
    a.warded = [player];
    for (const w of sim.wing) {
      if (!w.alive || w.flight.position.distanceTo(at) > radius) continue;
      w.aegis = capacity;
      a.warded.push(w);
    }
    emit({ type: 'aegis', pos: at.clone(), radius, ids: a.warded.map((s) => s.id) });
  }

  /**
   * A call (Needles or Talons, see abilities.js CALLS): FIGHTERS of its side's fighters, as many as the wing has room
   * for, warp in beside you as a beacon's wingmen do, on its job, with its guns, each leaving when the call ends.
   */
  function callFighters(a) {
    const call = CALLS[a.id], room = wingRoom();
    const spots = ['left', 'right'];
    const gun = a.id === 'talons' ? { rate: a.stats.rate, damage: a.stats.damage, kind: ITEMS.talons.damageKind } : null;
    arrive(Array.from({ length: Math.min(FIGHTERS, room) }, (_, k) => ({
      ship: call.ship, look: fighterRng.int(0, 0xffffffff), callsign: `${call.callsign} ${k + 1}`,
      temper: { roam: Infinity, repick: 0, linger: Infinity, spot: spots[k] }, kit: null,
      job: call.job, called: a.id, built: { role: call.role, side: ITEMS[a.id].side }, gun,
    })));
  }

  /** A siege lock: the ship stops dead where it is, held there (see siegeHolds) until it moves afresh or its time is up. */
  function lockDown(a, controls) {
    a.anchor = player.flight.position.clone();
    a.moving = movingOf(controls);
    player.flight.velocity.set(0, 0, 0);
    emit({ type: 'siegeLock', pos: a.anchor.clone() });
  }

  /**
   * Whether a running siege lock holds the ship this step, decided before it flies: a thrust or boost pressed since the
   * lock (see abilities.js freshMove) ends it instead, and the ship flies. A held ship flies with neither throttle nor
   * boost (no gauge burns, it is not boosting; a spent boost press stays spent) and is put back where it
   * stopped after (see pinAnchor).
   */
  function siegeHolds(controls) {
    const a = player.ability;
    if (!running(a, 'siegelock')) return false;
    if (!a.anchor) lockDown(a, controls); // carried into a planet sector's next leg running: locked where it begins
    else if (freshMove(a.moving, controls)) {
      endAbility();
      return false;
    }
    a.moving = movingOf(controls);
    return true;
  }

  /** A held ship (see siegeHolds) back where it stopped, after it has flown: no knock or pull moves it. */
  function pinAnchor() {
    player.flight.position.copy(player.ability.anchor);
    player.flight.velocity.set(0, 0, 0);
  }

  /**
   * A running ram prow, while the ship boosts: each enemy it touches (as a contact does, see stepContact) and has not
   * struck this run is struck for its `damage` (kinetic, as a player's hit), and held, jammed, for its `hold` if a
   * clamp could take it (see abilities.js holdRefusal). The ship takes nothing from it; a strike breaks a cloak.
   */
  function stepRam() {
    const a = player.ability, p = player.flight;
    if (!running(a, 'ramprow') || !player.alive || !p.boosting) return;
    a.struck ??= new Set(); // this run's (letGo clears it), and so a run carried into a planet sector's next leg's
    const reach = player.radius * COLLIDE_SCALE + CONTACT_GAP;
    for (const met of foesOf('player')) {
      const e = shutInto(met); // one strike for a boss's hull and what is shut into it
      if (!met.alive || a.struck.has(e.id) || shipGap(met, p.position, 1) > reach) continue;
      a.struck.add(e.id);
      closeCalls.touched(e);
      const at = hullEntry(e, p.position) ?? p.position.clone().lerp(e.flight.position, 0.5), dir = awayFrom(e, p.position, new Vector3());
      if (holdRefusal(e, anchored(e)) === null) e.stun = Math.max(e.stun, a.stats.hold);
      emit({ type: 'ram', id: e.id, pos: at.clone() });
      attacked();
      hurt(e, a.stats.damage, at, dir, 'player', ITEMS.ramprow.damageKind, player.id);
    }
  }

  /**
   * A running barrier stops each enemy shot in `pool` (the bolts, or the ordnance) that crossed its wall this step
   * from ahead (see abilities.js wallCrossing): the wall stands its `ahead` before the nose, `width` its radius, and
   * moves with the ship. A blade is steel and goes through, as it does a shot.
   */
  function stepBarrier(pool) {
    const a = player.ability;
    if (!running(a, 'barrier') || !player.alive) return;
    const { ahead, width } = a.stats, f = player.flight;
    forwardOf(f.quaternion, _fwd);
    _v.copy(_prevPos).addScaledVector(_fwd, ahead);
    _w.copy(f.position).addScaledVector(_fwd, ahead);
    pool.forEachActive((o) => {
      if (o.owner !== 'enemy' || o.kind === 'blade') return;
      _from.copy(o.prev).sub(_v);
      _to.copy(o.pos).sub(_w);
      const t = wallCrossing(_from, _to, _fwd, width);
      if (t === null) return;
      const at = _from.lerp(_to, t).add(_w).clone();
      emit({ type: 'barrierStop', pos: at });
      pool.kill(o, at);
    });
  }

  /**
   * Each called Needle on its screen (see abilities.js CALLS): once its `gap` since its last is up, it shoots down the
   * nearest enemy missile or mine within its call's `screen` of you or of it.
   */
  function stepScreens(dt) {
    const a = player.ability;
    for (const w of sim.wing) {
      if (!w.alive || w.job !== 'screen' || arriving(w)) continue;
      w.screenT = Math.max(0, (w.screenT ?? 0) - dt);
      if (w.screenT > 0 || a?.id !== 'needles') continue;
      const { screen, gap } = a.stats;
      let best = null, bestD = Infinity;
      sim.ordnance.forEachActive((o) => {
        if (o.owner !== 'enemy' || (o.kind !== 'missile' && o.kind !== 'mine')) return;
        const d = o.pos.distanceTo(w.flight.position);
        if (d < bestD && (d <= screen || o.pos.distanceTo(player.flight.position) <= screen)) [best, bestD] = [o, d];
      });
      if (!best) continue;
      emit({ type: 'screenShot', id: w.id, from: w.flight.position.clone(), to: best.pos.clone() });
      sim.ordnance.shootDown(best);
      w.screenT = gap;
    }
  }

  /** Whether a ship of `radius` jumping from `from` lands clear at `p`: out of rock, hulk and prop by BLINK_CLEAR of its radius, above the ground, inside the arena. */
  const landsClear = (from, p, radius) => roomAt(p) >= radius * BLINK_CLEAR && !outsideArena(p) && !(terrain && groundHit(from, p) !== null);
  /** `ship` is at `to` at once, by a phase jump: yours, or a Ghost's. */
  function leap(ship, to) {
    const from = ship.flight.position.clone();
    ship.flight.position.copy(to);
    for (const part of ship.parts ?? []) pin(part);
    emit({ type: 'blink', id: ship.id, from, to: to.clone() });
  }
  /** A phase blink: the ship jumps `distance` along its nose at once, as far as it can land clear, keeping its speed and heading. */
  function blink({ distance }) {
    const f = player.flight, to = new Vector3();
    forwardOf(f.quaternion, _fwd);
    for (let d = distance; ; d -= BLINK_STEP) {
      to.copy(f.position).addScaledVector(_fwd, Math.max(0, d));
      if (d <= 0 || landsClear(f.position, to, player.radius)) break;
    }
    leap(player, to);
  }
  /** Who of you and your wing, but `but`, is within `d` of `p`: null, nobody. */
  const oursNear = (p, d, but = null) => [player, ...sim.wing].find((s) => s !== but && s.alive && s.flight.position.distanceTo(p) < d) ?? null;

  /** A tractor clamp takes `target`: held for the clamp's run, jammed (stunned) as long. */
  function grip(a, target) {
    a.held = target;
    target.stun = Math.max(target.stun, a.stats.duration);
    emit({ type: 'clamp', id: target.id, pos: target.flight.position.clone() });
  }

  /**
   * A clamped ship is reeled toward its hold point before the nose (see abilities.js reelIn) over the clamp's `reel`,
   * and carried along with the ship's velocity.
   */
  function holdClamped(dt) {
    const a = player.ability, e = a?.held;
    if (!e?.alive || !player.alive) return;
    const f = player.flight;
    reelIn(e, player, forwardOf(f.quaternion, _fwd), dt, a.stats.reel);
    e.flight.velocity.copy(f.velocity);
  }

  /** The Tether that holds `s` in its tractor (see stepTethers), or null. */
  const tetherOf = (s) => sim.enemies.find((e) => e.ai?.held === s) ?? null;
  /** Whether `s` is held: in your tractor clamp, in a Tether's tractor, or in a prison barge's beam. */
  const heldNow = (s) => (running(player.ability, 'tractorclamp') && player.ability.held === s) || tetherOf(s) !== null || beamOn(sim.boss, s)?.held === true;

  /**
   * Why `q` can't be held by a Tether now (null when it can): `'fast'` for you while cloaked, out of phase,
   * siege-locked or landing, and for an enemy that is hidden; else an enemy a clamp could not take (see abilities.js
   * holdRefusal). A wingman always can be. Both the grab and the hold read it.
   */
  function holdBar(q) {
    if (q === player) return player.unseen || phased(player.ability) || running(player.ability, 'siegelock') || player.landing ? 'fast' : null;
    if (sim.wing.includes(q)) return null;
    return q.hidden ? 'fast' : holdRefusal(q, anchored(q));
  }

  /**
   * Why a Tether's tractor can't take `q` now (null when it can): `'none'` when it is gone, `'far'` beyond its reach,
   * `'arm'` with an arm down, `'held'` when something holds it already, else what bars it (see holdBar).
   */
  function tractorRefusal(ship, q) {
    if (!q?.alive) return 'none';
    if (q.flight.position.distanceTo(ship.flight.position) > ROLE_STATS[ship.role].tractor.reach) return 'far';
    if (!armsStand(ship)) return 'arm';
    if (!hostile(ship.side, q.side)) return 'lost'; // turned to its side since it aimed (a rider of yours took it): no foe of it now
    return heldNow(q) ? 'held' : holdBar(q);
  }

  /** A Tether's tractor fires at the ship it aimed at (`ai.mark`): it holds it for its `hold`, or misses. */
  function grabTractor(ship) {
    const q = ship.ai.mark, why = tractorRefusal(ship, q);
    ship.ai.mark = null;
    if (why) {
      emit({ type: 'tractorMiss', id: ship.id, why, pos: ship.flight.position.clone() });
      return;
    }
    Object.assign(ship.ai, { mode: 'hold', held: q, hold: ROLE_STATS[ship.role].tractor.hold, strain: 0 });
    emit({ type: 'tractor', id: ship.id, target: q.id, you: q === player, pos: q.flight.position.clone() });
  }

  /** Tether `e` lets go of what it holds (`why`, see stepTethers) and rests its tractor's `rest`. */
  function tractorLetGo(e, why) {
    const q = e.ai.held;
    Object.assign(e.ai, { mode: 'move', held: null, hold: 0, strain: 0, timer: ROLE_STATS[e.role].tractor.rest });
    emit({ type: 'tractorBreak', id: e.id, target: q.id, why, you: q === player, pos: q.flight.position.clone() });
  }

  /**
   * Each Tether's hold this step: the ship it holds strains against it while boosting (its `strain` seconds of boost
   * break it free, as a leech is shaken off). The hold ends (`why`) when the Tether is stunned (`'stun'`), an arm
   * falls (`'arm'`), the ship it holds is gone (`'gone'`), breaks free (`'strain'`), is out of reach (`'far'`) or can
   * no longer be held (`'lost'`, see holdBar), or its `hold` runs out (`'time'`); else that ship is reeled toward its
   * hold point before the Tether's nose (see abilities.js reelIn). A Tether that leaves the field lets go as it does (`'down'`, see
   * letsGo).
   */
  function stepTethers(dt) {
    for (const e of sim.enemies) {
      const q = e.ai?.held;
      if (!q) continue;
      const { tractor } = ROLE_STATS[e.role], ai = e.ai;
      if (q.flight.boosting) ai.strain += dt;
      ai.hold -= dt;
      const why = e.stun > 0 ? 'stun' : !armsStand(e) ? 'arm' : !q.alive ? 'gone' : ai.strain >= tractor.strain ? 'strain'
        : q.flight.position.distanceTo(e.flight.position) > tractor.reach ? 'far' : holdBar(q) || !hostile(e.side, q.side) ? 'lost' : ai.hold <= 0 ? 'time' : null; // turned to its side (your rider took it): it lets go
      if (why) tractorLetGo(e, why);
      else reelIn(q, e, forwardOf(e.flight.quaternion, _fwd), dt, tractor.reel);
    }
  }

  /**
   * An arc burst: a blast of its `damage` (energy) about the ship out to its `radius`, falling off as a blast does,
   * on every enemy in it (not under a dome) and the structures, satellites and debris it reaches, as a player's burst.
   */
  function arcBurst({ radius, damage }) {
    const center = player.flight.position.clone(), kind = ITEMS.arcburst.damageKind;
    emit({ type: 'arcBurst', pos: center.clone(), radius });
    blast(center, radius, damage, 'player', kind, player.id);
    blastStructures(center, radius, damage, kind);
    blastDerelicts(center, radius, damage, kind);
    blastDebris(center, radius, damage, kind);
  }

  /**
   * A mortar strike's mark: where its target will be once the delay is up, if it has one within `reach`, else the spot
   * `ahead` along the nose.
   */
  function markStrike(a, target) {
    const { delay, reach, ahead, radius, shells } = a.stats, f = player.flight;
    const at = target && target.flight.position.distanceTo(f.position) <= reach
      ? target.flight.position.clone().addScaledVector(target.flight.velocity, delay)
      : f.position.clone().addScaledVector(forwardOf(f.quaternion, _fwd), ahead);
    a.strike = { at, t: 0, sent: 0, spots: strikePattern(shells, radius) };
    emit({ type: 'strikeMark', pos: at.clone(), radius, delay });
  }

  /**
   * A marked strike's clock: each shell, on its time (see abilities.js shellLeaves), drops from STRIKE_HEIGHT above its
   * spot and falls for STRIKE_FALL, flying over every ship, to burst on it (or on the ground or a dome it meets first).
   */
  function stepStrike(a, dt) {
    const s = a.strike, { delay, damage, blast } = a.stats;
    s.t += dt;
    while (s.sent < s.spots.length && s.t >= shellLeaves(delay, s.sent)) {
      const [x, z] = s.spots[s.sent++];
      _to.set(s.at.x + x, s.at.y + STRIKE_HEIGHT, s.at.z + z);
      _w.set(0, -STRIKE_HEIGHT / STRIKE_FALL, 0);
      sim.ordnance.spawn({ kind: 'shell', pos: _to, vel: _w, damage, blast, life: STRIKE_FALL, owner: 'player', damageKind: ITEMS.mortarstrike.damageKind, source: player.id });
    }
    if (s.sent === s.spots.length) a.strike = null;
  }

  /**
   * The wingman drone, while its module runs: it keeps station beside the player (moving with them and easing
   * onto the station point) and fires player bolts at the player's target, led, when it is in range: from its nose,
   * DRONE_RADIUS ahead of it along the shot (it faces its target). It holds fire while the player is cloaked. Nothing
   * hits it and it hits nothing but with its bolts.
   */
  function stepDrone(dt) {
    const d = sim.drone;
    const m = player.alive && !sim.ship.pack ? player.modules.find((x) => x.id === 'drone' && x.active > 0) : null; // on a ship with a pack it joins the pack
    if (!m) {
      d.active = false;
      d.target = null;
      return;
    }
    const f = player.flight;
    _v.set(DRONE_STATION[0], DRONE_STATION[1], DRONE_STATION[2]).applyQuaternion(f.quaternion).add(f.position);
    if (!d.active) {
      d.active = true;
      d.pos.copy(_v);
      d.prev.copy(_v);
      d.fireCooldown = 0;
    } else {
      d.prev.copy(d.pos);
      d.pos.addScaledVector(f.velocity, dt).lerp(_v, 1 - Math.exp(-DRONE_FOLLOW * dt));
    }
    d.vel.copy(d.pos).sub(d.prev).divideScalar(dt);
    const st = m.stats, t = player.target;
    const canFire = t?.alive === true && !yoursToAnswer(sim, t) && !player.cloaked && d.pos.distanceTo(t.flight.position) <= st.range;
    d.target = canFire ? t : null;
    if (!trigger(d, canFire, 1 / st.fireRate, dt)) return;
    _rel.copy(t.flight.velocity).sub(d.vel);
    if (leadTarget(d.pos, t.flight.position, _rel, tuning.boltSpeed, _gunLead)) _n.copy(_gunLead).sub(d.pos).normalize();
    else _n.copy(t.flight.position).sub(d.pos).normalize();
    _w.copy(_n).multiplyScalar(tuning.boltSpeed).add(d.vel);
    _v.copy(d.pos).addScaledVector(_n, DRONE_RADIUS);
    if (sim.projectiles.spawn({ pos: _v, vel: _w, damage: st.damage, owner: 'player', life: tuning.boltLife, radius: BOLT_RADIUS, damageKind: kindOf('drone') })) {
      emit({ type: 'shot', owner: 'player', id: -1, drone: true, pos: _v.clone(), dir: _n.clone() });
    }
  }

  /** The spore call (see broodwing.js sporeWing): wild creatures on the beacon's timer, bursting in behind you. */
  function sporeCall(duration) {
    sim.beacon = { left: duration, warned: false, spore: true };
    const came = sporeWing({ sim, tuning, make: makeShip, yours: YOURS }, { rng: sporeRng, room: wingRoom(), arrive: (w) => { emit({ type: 'spawn', ship: w }); warpIn(w); } });
    if (came.length) emit({ type: 'sporeBurst', pos: came[0].flight.position.clone() });
  }

  /**
   * The beacon's wing: BEACON_WING wingmen, or sometimes one elite in their place (see wingArrival; `elite` and `kit`
   * stand in for its roll and its kit, `ship` for each one's ship draw), and its timer starts (see stepBeacon). Returns the wingmen that came.
   */
  function beaconWing(duration, elite = null, kit = null, ship = null) {
    sim.beacon = { left: duration, warned: false };
    return wingArrival(BEACON_WING, { beacon: true, ...(ship ? { ship } : {}) }, elite, kit);
  }

  /**
   * An arrival of `count` wingmen, whoever calls it (a beacon or a squadron sector), as many as MAX_WING leaves room
   * for, or sometimes elites in their place (see planWing: half as many, each with a kit; `elite` and `kit` stand in
   * for its roll and its kit; your rank lifts its odds, see ranks.js, and an elite arrival of the rank's lift keeps the whole count): planned from the wing's streams and warping in
   * beside you, each marked with `marks`.
   * Returns the wingmen that came.
   */
  function wingArrival(count, marks = {}, elite = null, kit = null) {
    const room = wingRoom(), regulars = marks.carrier !== undefined && sim.ship.perks.squadTier === 'regular'; // a Colonel's capital launches regulars
    const specs = planWing(wingRng, wingKitRng, Math.min(count, room), sim.curve ?? 1, takenByWing(), elite, sim.ship.perks.allyElites, regulars, gunsAtRank(sim.ship.perks.rank));
    return arrive(specs.map((s) => ({ ...s, kit: kit ?? s.kit, ...marks })));
  }

  /**
   * Your squadron arrives in `count` places (the war design, §3): your mates first (the sector's `squadron`, those not
   * downed this run, see run.js sectorOptions), each filling one place whatever their tier, as many as MAX_WING leaves
   * room for and none already flying or aboard your capital; anonymous wingmen (wingArrival) the places left, unless
   * `anonymous` is false; each marked with `marks` (your capital's `carrier`: they launch from its bays, and dock and
   * relaunch as its other allies do, still themselves). The one call that brings your squadron in: a winged sector's (a
   * squadron's, an escort's that brings a wing, a defend's) first leg calls it with its wing, and a fleet battle as it opens with every place and no anonymous wingmen (its
   * fleet is the rest of your side: see openBattle). Returns the wingmen that came.
   */
  function squadronArrival(count, anonymous = true, marks = {}) {
    const held = [...sim.wing.filter((w) => w.alive).map((w) => w.mate?.id), ...(sim.home?.stowed.map((s) => s.spec.pilot?.id) ?? [])];
    const flying = new Set(held), room = Math.min(count, wingRoom());
    const mates = (duel?.mates ?? sector?.squadron ?? []).filter((m) => !flying.has(m.id) && !sim.pilotLog[m.id]?.downed); // a duel's: your reserves too
    const named = arrive(mates.slice(0, room).map((m) => ({ ...mateSpec(m), ...marks })));
    const came = anonymous && count > named.length ? [...named, ...wingArrival(count - named.length, marks)] : named;
    callout('arrive', named, { who: air.fallen }); // a squadmate lost may be named
    return came;
  }

  /** The callsigns and favourite spots the live wing holds, so an arrival takes others (see planArrival). */
  function takenByWing() {
    const held = [...sim.wing.filter((w) => w.alive && !w.ofBase && !w.guard), ...(sim.home?.stowed.map((s) => s.spec) ?? []), ...(orders?.waiting() ?? [])];
    return { callsigns: held.map((w) => w.callsign), spots: held.map((w) => w.temper.spot) };
  }

  /**
   * Wingmen warp in from `specs` (see planArrival; a carried one also has its `hull` and `shield`), WING_BEHIND behind
   * you and spread WING_SPREAD apart across your wake, on a surface dropping in WING_DROP above that, flying with you;
   * one marked with your capital (`carrier`) launches from its bays instead, the nearest you first (see launchAlly).
   */
  function arrive(specs) {
    const f = player.flight;
    const back = forwardOf(f.quaternion, new Vector3()).multiplyScalar(-WING_BEHIND), right = rightOf(f.quaternion, new Vector3());
    const bays = sim.home ? baysNearest(f.position) : null;
    return specs.map((spec, i) => {
      if (spec.carrier !== undefined) return launchAlly(spec, bays[i % bays.length]); // your capital's ally launches from its bay
      const at = f.position.clone().add(back).addScaledVector(right, (i - (specs.length - 1) / 2) * WING_SPREAD);
      if (terrain) at.y += WING_DROP;
      return addWingman(spec, at);
    });
  }

  /**
   * The hull and shield (see createDamageable) of a ship of your wing's here: a plain wingman's, `times` as tough a hull,
   * the `shield` module it wears if any, and `armour` on both. With your side's refit (none on the Bloom's: fused after).
   */
  function wingHull(times = 1, shield = null, armour = 1, refit = wingRefit(sim.ship.side)) {
    return {
      hull: WING_HULL * wingGrowth(sim.difficulty.hull) * times * refit.hull * armour,
      shield: (shield ? shield.capacity * ELITE_WING_SHIELD : WING_SHIELD) * refit.shield * armour, regenDelay: shield ? shield.regenDelay : WING_REGEN_DELAY,
      regenRate: (shield ? shield.regenRate * ELITE_WING_SHIELD : WING_REGEN) * (twist === 'ion' ? ION_REGEN : 1),
    };
  }

  /**
   * A wingman from `spec` at `at`, facing and flying as you are: its ship's design and the ally livery from its look,
   * its hull grown at half the enemies' rate, its hull and shield in your side's refit (see sides.js wingRefit), its flight its ship's stock numbers (fixed as it arrives). An elite (a
   * spec with a `kit`) has ELITE_WING_HULL times the hull, its kit shield's numbers times ELITE_WING_SHIELD, its kit's
   * hardware on its ship, and its kit armed. A squadron mate (a spec with a `pilot`, squadron.js squadronFor's) is
   * an elite flown by their named pilot: MATE_HULL of their tier in place of ELITE_WING_HULL (and their hull and shield
   * times their armour, squadron.js mateArmour), their player ship built as a rival's is (see pilotShip), and the
   * pilot seated (see seatMate).
   * With `launch` (`{ cap, out }`) it leaves a bay of capital `cap` along `out` at LAUNCH_SPEED and full throttle,
   * with no jump.
   */
  function addWingman(spec, at, launch = null) {
    const kit = spec.kit ?? null, mate = spec.pilot ?? null;
    const look = createRng(spec.look).fork('ship'); // the plan's draws, then the livery's, as playerLook's
    const own = mate ? pilotShip(spec.look, spec.ship, kit, sim.ship.side, true) : spec.guard ? guardShip(false) : null; // a mate's, as a rival's is built; the old guard's
    const built = own?.plan ?? (spec.built ? planSideShip(look, spec.built.role, spec.built.side) : planShip(look, spec.ship, null, spec.loadout ?? (kit && kitLoadout(kit))));
    const fused = sim.ship.side === 'bloom' && !spec.ofBase && !spec.guard; // the Bloom's wing is your ships, fused (the creature expansion, §5)
    const plan = fused ? overgrow(built, createRng(spec.look).fork('overgrowth')) : built;
    const palette = spec.paint ? { ...spec.paint } : own?.palette ?? wornPalette(look, sim.ship.side, true); // your side's paint, the ally colour's lights and rim
    const shield = kit ? statsFor(kit.shield, kit.level) : null;
    const armour = mate ? mateArmour(mate.armour ?? 1) : spec.guard ? GUARD_TOUGH : 1; // what you have put into a mate's (see squadron.js)
    const dmg = createDamageable(wingHull(mate ? MATE_HULL[mate.tier] : kit ? ELITE_WING_HULL : spec.tough ?? 1, shield, armour, spec.ofBase ? wingRefit(null) : undefined));
    if (fused) fuse(dmg); // flesh over its hull, no shield, its toughness kept (see fusion.js); then what it carried
    if (spec.hull !== undefined) {
      dmg.hull = Math.min(spec.hull, dmg.hullMax);
      dmg.shield = Math.min(spec.shield, dmg.shieldMax);
      if (spec.flesh !== undefined) dmg.flesh = Math.min(spec.flesh, dmg.fleshMax);
    }
    const params = scaledParams(tuning, wingShip(spec.ship));
    const facing = launch ? lookRotation(at, at.clone().add(launch.out), new Quaternion()) : player.flight.quaternion;
    const w = makeShip('wingman', plan, palette, params, dmg, at, facing, YOURS);
    if (launch) w.flight.velocity.copy(launch.out).multiplyScalar(LAUNCH_SPEED).add(launch.cap.flight.velocity);
    else w.flight.velocity.copy(player.flight.velocity);
    w.flight.throttle = launch ? 1 : player.flight.throttle;
    Object.assign(w, {
      spec, // what it came from, so your capital can launch it again repaired (see stowAlly)
      carrier: spec.carrier ?? null, dock: null, // the capital that launched it (see wing.js spares), and its way back to a bay (see dockAlly)
      wing: true, shipId: spec.ship, look: spec.look, callsign: spec.callsign, temper: spec.temper, beacon: spec.beacon === true,
      attacker: -1, attackedAt: -Infinity, // the enemy that last hurt it (its id), and when (see hurt)
      mind: createMind(), turn: createTurn(), // its mind, and its place in the squadron's turns (see pairs.js)
      // A called side fighter's (see abilities.js CALLS): its job (see wing.js), the ability that called it, how its
      // side built it, and its guns (`{ rate, damage, kind }`; null: a wingman's).
      job: spec.job ?? null, called: spec.called ?? null, built: spec.built ?? null, gun: spec.gun ?? null, aegis: 0,
      bought: spec.bought === true, lift: null, // bought aboard (see bayorders.js), and its way out of the bay as it lifts off
    });
    const place = sim.roll.findIndex((o) => o.spec === spec); // out of a bay again, it keeps its place
    if (spec.guard) { // the old guard: nobody's to order, and on no roll; whatever you fly he keeps up with it
      w.guard = true;
      w.guarding = createPost();
      w.params = { ...params, maxSpeed: Math.max(params.maxSpeed, GUARD_PACE * playerParams.maxSpeed) };
    }
    else if (spec.ofBase) w.ofBase = true; // none of your roll
    else if (place < 0) sim.roll.push(w);
    else sim.roll[place] = w;
    if (mate) seatMate(w, mate);
    if (kit) {
      armKit(w, kit);
      if (spec.kitState) restoreKit(w.kit, spec.kitState);
    }
    sim.wing.push(w);
    emit({ type: 'spawn', ship: w });
    if (!launch) warpIn(w);
    return w;
  }

  /**
   * A named pilot's player ship (the rival flights design, §4), for either team: player ship `shipId`'s design from
   * `look` (the plan's draws, then the livery's, as playerLook's) carrying `kit`'s hardware (kits.js kitLoadout), a
   * personal marking on its hull (as a Colonel's, see playerlook.js), in `side`'s worn paint and marking paint, with the
   * ally colour's lights and rim when `ally` (your squadron's mates). `{ plan, palette }`.
   */
  function pilotShip(look, shipId, kit, side, ally) {
    const rng = createRng(look).fork('ship');
    const plan = planShip(rng, shipId, null, kit && kitLoadout(kit));
    const palette = { ...wornPalette(rng, side, ally), mark: markPaint(side) };
    markHull(plan, createRng(look).fork('marking'));
    return { plan, palette };
  }

  /**
   * Rival `pilot` (campaign.js castFor's) arrives at `at` facing as `quaternion`, an enemy of the role `rival` of wave
   * `wave` (the rival flights design, §4): in their player ship from their seed (squadron.js mateShip) built as a mate's
   * is (see pilotShip) in their side's paint, tougher than a player in that ship at their tier's level by their tier
   * (squadron.js rivalToughness: never the enemy hull curve), dodging your aim (wing.js dodgeControls), flying that ship's stock numbers (wing.js wingShip) on the hunting mind
   * of a turned wingman (wing.js rivalThink) by their traits on the rival's map (pilots.js rivalFlying) and habit, their
   * kit armed. Logged as met (`sim.pilotLog`, its `flight` the others of `flight`, the pilots it flew in with, leader
   * first), and it warps in, by name. `broke`: they have broken off hurt, `breakT`
   * how long they still fly away. `sworn`: whom they have a score to settle with here (see spawnFlight), or null.
   */
  function addRival(pilot, at, quaternion, wave, flight = [pilot], sworn = null) {
    const shipId = mateShip(pilot), look = createRng(pilot.seed).fork('look').int(0, 0xffffffff);
    const others = flight.filter((p) => p.id !== pilot.id).map((p) => p.id);
    const e = seatRival(pilot, { shipId, look, ...pilotShip(look, shipId, pilot.kit, pilot.side, false) }, duel ? DUEL.tough[pilot.tier] : 1, at, quaternion, { wave, sworn, others });
    warpIn(e);
    emit({
      type: 'pilotArrive', id: e.id, ship: shipId, tier: pilot.tier, name: fullName(pilot), callsign: pilot.callsign, rival: pilot.rival, side: pilot.side,
      flight: flight.length, lead: flight[0] === pilot, // of a flight, who names it (see messages.js, voices/onair.js)
      ...(pilot.nemesis ? { title: pilot.nemesis.title } : {}), ...(sworn ? { sworn: sworn.name } : {}),
    });
    parley.meet(e);
    return e;
  }

  /** `pilot` in the ship `made` (`{ shipId, look, plan, palette }`), `tough` times as tough as their tier's, at `at` and armed with their kit (in the sector at once, or when it `entersFight`, if it `waits`), said by nobody: any named pilot's against you (see addRival, standWatch). */
  function seatRival(pilot, { shipId, look, plan, palette }, tough, at, quaternion, { wave = 0, sworn = null, others = [], waits = false } = {}) {
    const t = rivalToughness(shipId, pilot.kit, pilot.tier, tuning);
    const dmg = createDamageable({ hull: t.hull * tough, shield: t.shield * tough, regenDelay: t.regenDelay, regenRate: t.regenRate * (twist === 'ion' ? ION_REGEN : 1) });
    const params = scaledParams(tuning, wingShip(shipId));
    const e = makeShip('rival', plan, palette, params, dmg, at, quaternion, { side: pilot.side, class: classFor(pilot.side) });
    Object.assign(e, {
      shipId, look, wave, mind: createMind(), elite: true, fusion: null, erratic: null, draws: null, hidden: false,
      terms: null, holdUntil: -Infinity, // what it has agreed with you, and till when it holds its fire on you (see parley.js)
      pilot: { ...pilot, broke: false, breakT: 0, sworn }, flying: createFlying(pilot, rivalFlying, 1, duel && pilot.tier === 'rookie' ? DODGE_GREEN : DODGE),
    });
    if (duel) e.pilot.broke = true; // a duel's nerve rules alone pull them out (see squad.js)
    sim.pilotLog[pilot.id] = { downed: null, killedYou: false, kills: 0, ...(pilot.reserve ? { reserve: true } : {}), ...(others.length > 0 ? { flight: others } : {}) };
    pilotShips.set(e.id, e.pilot);
    if (!waits) entersFight(e);
    armKit(e, pilot.kit);
    return e;
  }
  /** `e` is in the sector from now on. */
  function entersFight(e) {
    sim.enemies.push(e);
    emit({ type: 'spawn', ship: e });
  }

  /**
   * A rival flight of `pilots`, the leader first, of wave `wave`: the leader at `at` facing as `quaternion`, the rest in
   * formation off them (squad.js offsetOf; a place not clear is taken further back in it, else just above the leader's).
   * Two or more fly by one mind. A score to settle is sworn as they come (story.js oaths), one a side a sector: kept on
   * the pilots flying (`pilot.sworn`, `{ to, name }`: the pilot's id, 'you' for you, and what they are called) till
   * whoever it is to is gone (see settled), and said (`oath`).
   */
  function spawnFlight(pilots, at, quaternion, wave) {
    const here = voices(), { theirs, yours } = oaths(pilots, here.map((w) => w.mate));
    const callsignOf = (id) => (id === 'you' ? 'YOU' : (pilots.find((p) => p.id === id) ?? here.find((w) => w.mate.id === id)).callsign);
    const oath = swore.theirs ? null : theirs, back = swore.yours ? null : yours;
    const place = (i) => new Vector3(...offsetOf(i)).applyQuaternion(quaternion).add(at);
    const ships = pilots.map((p, i) => {
      const spot = [i, i + pilots.length, i + 2 * pilots.length].map(place).find((v) => isClearSpawn(v))
        ?? at.clone().addScaledVector(upOf(quaternion, new Vector3()), i * FLIGHT_STACK);
      return addRival(p, spot, quaternion.clone(), wave, pilots, oath?.by === p.id ? { to: oath.to, name: callsignOf(oath.to) } : null);
    });
    if (oath) {
      const e = ships.find((x) => x.pilot.sworn);
      swore.theirs = true;
      emit({ type: 'oath', id: e.id, callsign: e.pilot.callsign, to: e.pilot.sworn.name, foe: true });
    }
    if (back) {
      const w = here.find((x) => x.mate.id === back.by);
      swore.yours = true;
      w.pilot.sworn = { to: back.to, name: callsignOf(back.to) };
      emit({ type: 'oath', id: w.id, callsign: w.callsign, to: w.pilot.sworn.name, foe: false });
    }
    const squad = ships.length > 1 && !battle ? createRivalSquad(ships) : null; // in a battle no nerve rules them: hurt, they go home
    if (squad) squads.push(squad);
    return { ships, squad };
  }

  const swore = { theirs: false, yours: false }; // who has sworn an oath in this sector: one a side

  /** Pilot `id` is gone from the fight: whoever was sworn to them is no longer. */
  function settled(id) {
    // Your squadron by their own state, which a mate in your capital's bay keeps (see seatMate).
    for (const { pilot } of [...sim.enemies, ...mateFlying.values()]) if (pilot?.sworn?.to === id) pilot.sworn = null;
  }

  /** Each rival flight's mind a step on: who pulls out, whether it breaks, and who jumps away, unscored. */
  function stepSquads(dt) {
    for (const squad of squads) {
      const { pulled, broke, gone } = stepRivalSquad(squad, sim, dt);
      if (broke) emit({ type: 'flightBreaks', side: squad.ships[0].pilot.side });
      else for (const e of pulled) emit({ type: 'pilotPulls', id: e.id, callsign: e.pilot.callsign });
      for (const e of gone) jumpOut(e);
    }
  }

  /** Rival ship `e` jumps out of the fight, unscored. */
  function jumpOut(e) {
    e.alive = false;
    letsGo(e);
    settled(e.pilot.id);
    emit({ type: 'pilotOut', id: e.id, pos: e.flight.position.clone() });
    emit({ type: 'despawn', id: e.id });
  }

  /**
   * Ship `ship` jumps in from hyperspace: for HYPERSPACE_TIME it holds its course and takes no part in the fight (see
   * hyperspace.js), a boss's parts on its clock. Its `warpIn` says so as it starts and its `arrived` as it ends.
   */
  function warpIn(ship) {
    ship.arrival = HYPERSPACE_TIME;
    for (const p of ship.parts ?? []) p.arrival = HYPERSPACE_TIME;
    emit({ type: 'warpIn', id: ship.id, pos: ship.flight.position.clone(), radius: ship.radius });
  }

  let newRival = null; // here, and remembered by one of the wing, your nemesis or sworn to you, not yet said (a mate sworn to them says so instead: voices/onair.js): `{ ship, until }`

  /** Every arrival runs down; a ship (not a part) that has arrived says so. */
  function stepArrivals(dt) {
    const tick = (ship) => {
      if (!arriving(ship)) return;
      ship.arrival -= dt;
      if (ship.arrival > 1e-9) return;
      ship.arrival = 0; // on the step its time is up, not one later for the float's error
      if (!ship.alive || ship.mount || ship.onStrip) return;
      emit({ type: 'arrived', id: ship.id, pos: ship.flight.position.clone(), radius: ship.radius });
      if (ship.role !== 'rival' || sim.wing.some((w) => w.pilot?.sworn?.to === ship.pilot.id)) return;
      if (ship.pilot.nemesis || ship.pilot.sworn?.to === 'you' || voices().some((w) => remembers(w.mate, ship.pilot.id))) newRival = { ship, until: sim.time + RADIO_GAP };
    };
    sim.enemies.forEach(tick);
    if (sim.boss?.split) tick(sim.boss); // its own ship is out of the fight, and arrives with its bodies
    sim.wing.forEach(tick);
    sim.freighters.forEach(tick);
    // Asked until the air is clear: the arrival or the wave has often just been called.
    if (newRival && (!newRival.ship.alive || sim.time > newRival.until || callout('rivalIn', voices(), aboutRival(newRival.ship.pilot)))) newRival = null;
  }

  /** What a finisher flies with (see finisher.js openFinisher). */
  const finisherWorld = {
    sim, player, emit, rng: capitalBreakRng, newId: () => nextId++,
    addPart: (host, plan, mount) => addPart(host, plan, mount),
    destroy: (part) => destroy(part, null),
    despawn: (part) => { part.alive = false; emit({ type: 'despawn', id: part.id }); },
    hurt: (amount, fromDir, kind) => hurt(player, amount, null, fromDir, null, kind),
  };

  /** The battle's cruisers (see cruiser.js), and what they need of the world. */
  const cruisers = createCruisers({
    sim, seed, emit, bodies, grind, addPart, partHull, newId: () => nextId++, withdraw: withdrawPart,
    blast: (pos, { damage, radius }) => blastShips([player, ...sim.wing, ...sim.enemies.filter((e) => !e.mount)], pos, radius, damage, null),
    defeat: (design) => defeat(design), answer: (cap) => broke(fleetOf(cap).commander, sim.time), lost: () => battle?.over === 'lost',
  });

  /** That satellite over this ground, as you left it (see satbelow.js): what its shots and its wreck do down here. */
  function standSatBelow(left) {
    const looks = createRng(seed).fork('satellite below looks'), top = new Vector3(), low = new Vector3();
    const under = (e) => sim.domes.some((d) => d.up && d.center.distanceTo(e.flight.position) < d.radius), stands = (e) => e.alive && e.grounded && !e.mount && !e.friendly && !under(e);
    return createSatBelow({
      sim, emit, land: !overCloud,
      marker: (at, side) => addEnemy('marker', at, new Quaternion(), looks.int(0, 0xffffffff), { side }),
      gone: (e) => { e.alive = false; emit({ type: 'despawn', id: e.id }); },
      spent: (e) => hurt(e, e.dmg.hullMax + e.dmg.shieldMax, null, null, null),
      /** What comes down at `at` takes `harm` of every ship within `reach` of the line up from there to `high`, whoever's, and `breaks` of what stands there; what a roof or a dome is over it spares. `marked`, a vehicle, does not stand it. */
      falls(at, reach, high, harm, breaks, marked) {
        for (const e of [player, ...sim.wing, ...sim.enemies]) {
          if (!e.alive || e.mount || e.role === 'marker' || under(e)) continue;
          const p = e.flight.position, off = Math.hypot(p.x - at.x, p.z - at.z);
          if (off - (e.radius ?? 0) > reach || p.y > high + 10) continue;
          top.set(p.x, high, p.z);
          low.copy(p).setY(p.y + (e.radius ?? 0) + 2);
          if (low.y < high && hitsTerrain(top, low, _open) !== null) continue;
          if (e === marked) hurt(e, e.dmg.hullMax * 10, null, null, null);
          else if (e.grounded) { if (breaks) hurt(e, breaks * sim.difficulty.hull, null, null, null); }
          else hurt(e, harm * (e === player || e.friendly ? sim.difficulty.damage : sim.difficulty.hull), p.clone(), p.clone().sub(at).normalize(), null, 'explosive');
        }
      },
      lies(at, radius) {
        propSpheres.push({ pos: at.clone(), radius, hp: Infinity, hpMax: Infinity, alive: true, whole: { spheres: [] } });
        gridMoved = true;
      },
      guns: () => sim.enemies.filter((e) => stands(e) && !e.objective && (e.role === 'spitter' || Object.hasOwn(GROUND, e.role))),
      needs: () => sim.enemies.filter((e) => e.alive && e.objective),
      room: (at, radius) => (_near.length = 0, obstacleGrid.query(at, radius + 8, _near), !_near.some((o) => o.alive && o.pos.distanceTo(at) < o.radius + radius + 8)) && !sim.clearings.some((c) => Math.hypot(c.x - at.x, c.z - at.z) < c.r + radius),
      army: () => (front ? sim.enemies.filter((e) => e.role === 'vehicle' && e.friendly) : null),
      done: () => !player.alive || Boolean(front ? sim.groundFight.ended : sim.objective?.done),
    }, left, createRng(seed).fork('satellite below'));
  }

  /** Their satellite over the planet you attack takes its place (see rivalsat.js), in their capital's paint. */
  function standRivalSat(satPlan, stand) {
    return createRivalSat({
      sim, seed, emit, grind, addPart, partHull, newId: () => nextId++, withdraw: withdrawPart, destroy: (ship, by) => destroy(ship, by), defeat: (id) => defeat(id),
      palette: { ...CAPITAL_PLANS[battleDesign(satPlan.side)].partColors, ...RAIDER_FINISH },
      blast: (pos, { damage, radius }) => blastShips([player, ...sim.wing, ...sim.enemies.filter((e) => !e.mount)], pos, radius, damage, null),
      pay(points, pos, by) {
        sim.score += points;
        sim.killScore += points;
        emit({ type: 'kill', role: 'rivalsat', points, combo: 1, by: by ?? 'wing', pos: pos.clone() });
      },
    }, satPlan, stand);
  }

  /** What breaks the rocks within `wide` of the line `from` to `to`. */
  function cutRocks(from, to, wide) {
    _near.length = 0;
    obstacleGrid.queryBox(_lo.copy(from).min(to).addScalar(-wide), _hi.copy(from).max(to).addScalar(wide), _near);
    for (const a of _near) if (a.alive && a.hp !== Infinity && !a.structure && fromLine(a.pos, from, to) < a.radius + wide) crumble(a);
  }

  /** What the cruisers that lead a wave keep clear of and go round (see ring.js): every body, and a dead ship. */
  const inTheirWay = deadShip ? [...bulks, ...ballsOf(deadShip)] : bulks;

  /** A navy's cruiser at the head of a wave (see cruiserwave.js), and what it needs of the world. */
  const waveCruisers = createWaveCruiser({
    sim, seed, emit, bodies, clearOf: inTheirWay, grind, addPart, partHull, newId: () => nextId++, withdraw: withdrawPart, destroy: (ship, by) => destroy(ship, by), cut: cutRocks, defeat: (design) => defeat(design),
    blast: (pos, { damage, radius }) => blastShips([player, ...sim.wing, ...sim.enemies.filter((e) => !e.mount)], pos, radius, damage, null),
    sees: (c) => visible(sim, c), wards: (e) => ROLE_STATS[e.role].ward !== undefined,
    shell: (e, harm, met, source) => { if (e !== player || !unhit()) shellOn(e, harm, met, source); },
  });
  /** Navy's cruiser `design` jumps in from the way of `from`, of wave `wave`: null with a cruiser or a battle here, or on a surface. */
  const callCruiser = (design, from, wave = null, more = {}) => (terrain ? null : waveCruisers.stand(design, from, { ...more, wave, palette: { ...CAPITAL_PLANS[battleDesign(CRUISER_PLANS[design].side)].partColors, ...RAIDER_FINISH } })); // its capital's paint, as in a battle

  /** The rogues' cruiser (see roguecruiser.js), and what it needs of the world. */
  const rogueCruisers = createRogueCruisers({
    sim, seed, emit, bodies: inTheirWay, wreck: deadShip, grind, addPart, partHull, newId: () => nextId++, withdraw: withdrawPart, defeat: (design) => defeat(design), sees: (c) => visible(sim, c),
    destroy: (part, by) => destroy(part, by), bounty: (c, by) => rogueBounty(c, by),
    blast: (pos, { damage, radius }) => blastShips([player, ...sim.wing, ...sim.enemies.filter((e) => !e.mount)], pos, radius, damage, null),
    foes: (each) => forRogue(each), shock: (who, harm, c) => hurt(who, harm * damageScale(c), null, null, null, null, c.id),
  });

  /** The rogues' cruiser comes, with what it has in sector `number`; `more`: how (`from`, where its raid jumps in), and what it remembers (`back`) if not what this sector was handed (roguecruiser.js stand). */
  function callRogueCruiser(number, more = {}) {
    return terrain || !player.alive ? null : rogueCruisers.stand({ sector: number, back: itsMemory, palette: pickSidePalette(createRng(seed).fork('rogue cruiser paint'), 'rogue', 'gunboat'), ...more });
  }

  /** Where the rogues' cruiser lies dark: far out, clear of everything, behind a great thing as you start if there is one with room behind it. Null with no such place. */
  function edgeSpot() {
    const draws = createRng(seed).fork('rogue cruiser edge'), size = CRUISER_REACH, most = plan.arena - 100 - size;
    const clear = (p) => p.distanceTo(startPoint) >= EDGE_LEAST && p.length() <= most && isClearSpawn(p, size) && sim.solidHulls.every((h) => hullGap(h, p) > size + 60);
    const covers = [...bulks.map((b) => ({ pos: b.pos, r: b.radius, off: b.clear + 60 })), ...sim.asteroids.filter((a) => a.alive && a.radius >= EDGE_COVER).map((a) => ({ pos: a.pos, r: a.radius, off: a.radius + 30 }))]
      .map((c) => ({ ...c, far: c.pos.distanceTo(startPoint) })).sort((a, b) => b.r / b.far - a.r / a.far); // what hides most of it first
    let spot = null;
    for (const { pos, off, far } of covers) {
      const p = pos.clone().sub(startPoint).setLength(Math.max(far + off + size, EDGE_LEAST)).add(startPoint);
      if (clear(p)) { spot = p; break; }
    }
    for (let i = 0; !spot && i < 80; i++) {
      const p = new Vector3(draws.range(-1, 1), draws.range(-0.5, 0.5), draws.range(-1, 1)).setLength(most * draws.range(0.8, 1));
      if (clear(p)) spot = p;
    }
    if (!spot) return null;
    const side = new Vector3().subVectors(startPoint, spot).applyAxisAngle(_up.set(0, 1, 0), draws.range(-1, 1)).add(spot); // it lies about nose on, a little to one side
    return { position: spot, quaternion: lookRotation(spot, side, new Quaternion()) };
  }

  /** `e`, borne or woken by the Crescent: over your base it is one of the attack's raiders, and fires as they do (baseraiders.js). */
  function ofLaden(e) {
    if (sim.crescent.laden) e.ai.power = RAIDER_FIRE * sim.difficulty.damage;
    return e;
  }

  /** The Bloom's cruiser (see crescent.js), and what it needs of the world. */
  const crescents = createCrescents({
    sim, seed, emit, clearOf: inTheirWay, grind, addPart, partHull, newId: () => nextId++, withdraw: withdrawPart, destroy: (ship, by) => destroy(ship, by),
    blast: (pos, { damage, radius }) => blastShips([player, ...sim.wing, ...sim.enemies.filter((e) => !e.mount)], pos, radius, damage, null),
    claim(w) {
      const h = growOn({ ...w, hulk: null, pos: w.pos.clone(), quaternion: w.quaternion.clone() });
      h.claim.hauled = true;
      return h;
    },
    /** Whether a flyer `role` may be born here now (see bloomflyers.js). */
    mayBear: (role) => (sector?.number ?? 1) >= FLYERS_FROM[role] && mayCome(role),
    /** A creature of its own, born in its gate: worth a woken wreck's share, or, where it no longer `pays`, nothing at all, as a place already paid. */
    bear(role, pos, quaternion, velocity, wave, pays) {
      const e = addEnemy(role, pos, quaternion, rng.int(0, 0xffffffff));
      e.flight.velocity.copy(velocity);
      Object.assign(e, { woken: true, elite: false, wave, borne: true });
      if (!pays) e.place = { paid: true };
      return ofLaden(e);
    },
    room: (n) => queue.length === 0 && fieldMax - freeEnemies() >= n,
    strike: (hits, source, kind) => strike(hits, null, kind, source),
    cut: cutRocks,
    defeat: (design) => defeat(design),
    sees: (c) => visible(sim, c),
    drop(h) {
      h.alive = false;
      emit({ type: 'despawn', id: h.id });
    },
    hatch: (w, pos, quaternion, velocity) => ofLaden(wokenShip({ role: w.as.role, host: w.as.host, plan: withoutBounty(w.plan), palette: w.palette, look: w.look }, pos.clone(), quaternion.clone(), velocity, w.wave)),
  });
  /** The Crescent jumps in from the way of `from`, of wave `wave` with `wakeable` ships in it that could wake, a few wrecks already on its lines (bringsFor), or `laden` with pods for your base and with none (crescent.js): null with one here, or on a surface. */
  function callCrescent(from, wave = null, wakeable = IN_ALL, laden = null) {
    if (terrain || sim.crescent) return null;
    const draws = createRng(seed).fork('crescent brings'), host = SIDE_IDS.find((id) => id !== sim.ship.side);
    const brings = laden ? [] : bringsFor(wakeable).map((role) => {
      const look = draws.int(0, 0xffffffff), looks = createRng(look), body = planSideShip(looks, role, host, { bounty: 0 });
      return { as: { role, host }, plan: body, palette: pickSidePalette(looks, host, role), look, radius: body.radius };
    });
    return crescents.stand(from, { wave, brings, laden, palette: pickPalette(createRng(seed).fork('crescent paint'), 'creature', 'husk') });
  }

  const fight = { capitals: sim.capitals, wrecks: sim.capitalWrecks, rng: capitalBreakRng, emit, newId: () => nextId++, bodies };

  /**
   * The capital ships fight (see capitalfight.js), one whose core is exposed ending by its finisher (yours to fly on a
   * rival's: see finisher.js), jump in (saying so as each arrives) and crawl on, turning to bring
   * their guns to bear and slowing as they hold the range; once here each breaks the rocks it meets, as a boss does, every CAPITAL_GRIND.
   */
  function stepCapitals(dt) {
    for (const cap of sim.capitals) cap.fall?.step(dt);
    stepCapitalFight(fight, dt);
    for (const cap of sim.capitals) {
      if (!cap.core || cap.fall) continue;
      if (cap.parts) settle(cap); // its shields fail
      cap.fall = sim.finisher = openFinisher(cap, finisherWorld, { flown: Boolean(cap.parts) && hostile(cap.side, player.side) });
    }
    for (const cap of sim.capitals) {
      if (arriving(cap)) {
        cap.arrival -= dt;
        if (cap.arrival <= 1e-9) {
          cap.arrival = 0;
          emit({ type: 'capitalArrived', id: cap.id, pos: cap.flight.position.clone() });
        }
      }
      const course = standoff?.course(cap) ?? null; // the standoff's, going home: over the edge if that is its way
      if (course) stepCapital(cap, dt, Infinity, course.way, course.pace, bulks);
      else stepCapital(cap, dt, plan.arena, fightHeading(cap, sim.capitals, _heading), fightPace(cap, sim.capitals), bulks);
      stepDoors(cap, dt);
      if (arriving(cap) || (cap.grind -= dt) > 1e-9) continue;
      cap.grind = CAPITAL_GRIND;
      grind(cap);
      for (const g of cap.guards) if (g.solid) grind(g);
    }
    sim.solidHulls.length = 0;
    for (const cap of sim.capitals) if (!arriving(cap)) sim.solidHulls.push(cap, ...cap.guards.filter((g) => g.solid));
    for (const c of sim.cruisers) if (!arriving(c) && !c.apart) sim.solidHulls.push(c);
    if (sim.crescent && !arriving(sim.crescent) && !sim.crescent.apart) sim.solidHulls.push(sim.crescent);
    for (const s of sim.capitalWrecks) if (s.solid) sim.solidHulls.push(s);
    if (sim.snare) sim.solidHulls.push(sim.snare);
    if (mini()?.body.alive) sim.solidHulls.push(mini().body);
    if (sim.airfield) sim.solidHulls.push(sim.airfield.body);
    if (sim.works) for (const w of sim.works) sim.solidHulls.push(w);
    for (const o of sim.afloat) if (o.alive) sim.solidHulls.push(o);
    if (deadShip) sim.solidHulls.push(deadShip);
    const gate = sim.gateWreck ?? (sim.boss?.role === 'greatgate' ? sim.boss : null);
    if (gate) { // a Gate's ring, once it is dead, the warships it has thrown, and what stands when it is broken
      if (gate === sim.gateWreck) sim.solidHulls.push(gate);
      if (gate.ai.husk) sim.solidHulls.push(gate.ai.husk);
      for (const o of gate.ai.thrown) if (o.alive && o.solid !== false) sim.solidHulls.push(o);
    }
    if (sim.groundFight) for (const s of sim.groundFight.solid) sim.solidHulls.push(s);
    if (sim.swarm?.launch?.solid && !arriving(sim.swarm.boss)) { // what brought the Swarm, while it is there (see launchship.js): it breaks the rocks it touches, as a boss does
      sim.solidHulls.push(sim.swarm.launch);
      grind(sim.swarm.launch);
    }
  }

  /** A broadside's shell passing you (see broadside.js) hurts you and throws you off its lane. */
  function stepShellfire() {
    const p = player.flight, met = player.alive && !unhit() && !arriving(player) ? shellStrike(sim.capitals, p.position) ?? (sim.waveCruiser ? null : shellStrike(sim.cruisers, p.position)) : null; // a wave's cruiser hits for itself (cruiserwave.js)
    if (met) shellOn(player, SHELL_DAMAGE, met);
  }

  /** A shell that passed ship `e` (`met`: see broadside.js shellMeets) throws it off its lane and does it `harm`, `source`'s. */
  function shellOn(e, harm, met, source = -1) {
    e.flight.velocity.addScaledVector(met.off, SHELL_THROW);
    if (e === player) emit({ type: 'shellStrike', pos: e.flight.position.clone() });
    hurt(e, harm, e.flight.position, met.way.negate(), null, null, source);
  }

  /**
   * Where the segment p0 → p1 first comes within `pad` of a capital ship's hull (one that has arrived) or a solid
   * section of one broken up, or null: `t` (0–1) along it and the capital or section, `cap`, in a holder reused by
   * every call (read it before the next). `own`: the shot of a gun of your base's, which passes over its walls and houses, but not through the tower.
   */
  function capitalEntry(p0, p1, pad, clearOf = null, own = false) {
    const low = Math.min(p0.y, p1.y) - pad * SQRT3; // as shipHit grows a solid's corner
    let first = null;
    for (const cap of sim.solidHulls) {
      if (low > cap.roof || cap === clearOf || (own && cap.stand && cap.stand.kind !== 'tower')) continue;
      const t = shipHit(cap, p0, p1, pad, 1);
      if (t === null || (first !== null && t >= first.t)) continue;
      _entry.t = t;
      _entry.cap = cap;
      first = _entry;
    }
    return first;
  }

  /** Wingman `w` warps out, its job done: gone with a flash, unhurt. */
  function warpOut(w) {
    w.alive = false;
    if (w.mate) settled(w.mate.id);
    emit({ type: 'wingOut', id: w.id, callsign: w.callsign, pos: w.flight.position.clone() });
    emit({ type: 'despawn', id: w.id });
  }

  /**
   * The beacon wing's timer runs down: WING_WARN before the end it says it is breaking off; at the end its survivors
   * warp out. With none of them left it is over.
   */
  function stepBeacon(dt) {
    const b = sim.beacon;
    if (!b) return;
    b.left = Math.max(0, b.left - dt);
    if (!b.warned && b.left <= WING_WARN) {
      b.warned = true;
      emit({ type: 'wingLeaving', spore: b.spore });
    }
    if (b.left === 0) for (const w of sim.wing) if (w.alive && w.beacon) warpOut(w);
    if (!sim.wing.some((w) => w.alive && w.beacon)) sim.beacon = null;
  }

  /**
   * Wingman `w`'s shot along `aim`, from its next gun: an elite's kit primary `shot` (see fireKit), else a bolt of its
   * guns' damage and kind (a called Talon's, see callFighters; else WING_GUN's, energy) grown at the wing's rate;
   * owner `'wing'`, or the enemies' for the Bloom while a rider has turned it (see ownerOf). A squadron mate's shot
   * strays by their accuracy: up to enemySpread times their pilot's spread over a perfect shot's (pilots.js pilotFlying).
   */
  function fireWing(w, aim, shot) {
    nextMuzzle(w, _v);
    if (w.flying) aim = spreadDirection(aim, tuning.enemySpread * (w.flying.fly.spread - 1), mateAimRng, _mateAim);
    if (shot) {
      fireKit(w, _v, aim, shot);
      return;
    }
    _w.copy(aim).multiplyScalar(tuning.boltSpeed).add(w.flight.velocity);
    const damage = (w.gun?.damage ?? WING_GUN.damage) * wingGrowth(sim.difficulty.damage), owner = ownerOf(w);
    if (sim.projectiles.spawn({ pos: _v, vel: _w, damage, owner, side: firesFor(w), life: tuning.boltLife, radius: BOLT_RADIUS, damageKind: w.gun?.kind ?? kindOf('pulse'), source: w.id })) {
      emit({ type: 'shot', owner, id: w.id, kind: voiceOf(w), pos: _v.clone(), dir: aim.clone() });
    }
  }

  /** The old guard's gun a step on: its rails alight before each slug, as an enemy's are, and not while he holds his fire (see guardhelp.js). */
  function fireGuard(w, c, gun, dt) {
    const { kit } = w, may = w.alive && !w.quiet && !w.leaving && !(w.stun > 0);
    if (kit.glint > 0 && !may) kit.glint = 0;
    if (kit.glint > 0 && (kit.glint -= dt) <= 0) fireWing(w, c.aim ?? forwardOf(w.flight.quaternion, new Vector3()), gun);
    if (!trigger(w, may && c.fire && !(kit.glint > 0), gun.period, dt)) return;
    kit.glint = kit.plan.glint;
    emit({ type: 'glint', id: w.id, pos: w.flight.position.clone() });
  }

  /** The dead and the departed leave the wing; a freighter gone leaves the sim. */
  function compactWing() {
    let j = 0;
    for (const w of sim.wing) if (w.alive) sim.wing[j++] = w;
    sim.wing.length = j;
    j = 0;
    for (const f of sim.freighters) if (f.alive) sim.freighters[j++] = f;
    sim.freighters.length = j;
  }

  /**
   * Where a distress call's freighter drops out of warp: FREIGHTER_OFF off your `side` (1 right, -1 left), turned
   * toward your nose or tail by FREIGHTER_TURNS in turn until the spot is clear and its course out from you (the line
   * it flies for JUMP_TIME) ends inside the arena and out of the bodies' heat; else the first clear spot, else straight
   * off your side. Draws nothing. `{ position, course }`.
   */
  function freighterSpot(side) {
    const f = player.flight, up = upOf(f.quaternion, new Vector3()), across = rightOf(f.quaternion, new Vector3());
    const reach = FREIGHTER_FLIGHT.maxSpeed * JUMP_TIME;
    let clear = null;
    for (const s of [side, -side]) {
      for (const deg of FREIGHTER_TURNS) {
        const course = across.clone().multiplyScalar(s).applyAxisAngle(up, s * deg * DEG);
        const position = f.position.clone().addScaledVector(course, FREIGHTER_OFF);
        if (!isClearSpawn(position, ROLE_RADIUS.freighter[1])) continue;
        clear ??= { position, course };
        if (isClearSpawn(position.clone().addScaledVector(course, reach))) return { position, course };
      }
    }
    return clear ?? { position: f.position.clone().addScaledVector(across, side * FREIGHTER_OFF), course: across.clone().multiplyScalar(side) };
  }

  /**
   * A distress call (`call`, see distress.js planCall) comes: the freighter drops out of warp off your side, flying
   * away from the fight, and its raid RAID_BEHIND on its tail facing it, its groups spread RAID_SPREAD apart across its
   * wake (each stepped back along it until its spot is clear: see raidSpot), each held on it as its quarry. The raid
   * belongs to wave `wave` (null for none: debug). There is one freighter at a time: with one out, the call is lost.
   * Returns the freighter, or null.
   */
  function arriveDistress(call, wave) {
    if (sim.freighters.some((f) => f.alive && isCall(f))) return null;
    const { position, course } = freighterSpot(call.side);
    const f = addFreighter(call.look, position, course, { left: JUMP_TIME, supply: call.supply });
    emit({ type: 'distress', id: f.id, pos: position.clone() });
    const heading = f.flight.quaternion;
    const across = rightOf(heading, new Vector3());
    call.raid.forEach((g, i) => {
      const at = raidSpot(position, course, across, (i - (call.raid.length - 1) / 2) * RAID_SPREAD);
      if (!at) return; // nowhere clear behind it: this group never comes, as one refused at fieldMax does not
      for (const e of sim.spawnGroup(g.role, at, g.count, lookRotation(at, position, new Quaternion()), g.look)) {
        e.wave = wave;
        e.elite = false;
        e.ai.quarry = f;
        e.ai.quarryT = Infinity; // held on it until it jumps or dies (see ai.js stepQuarry)
      }
    });
    return f;
  }

  /**
   * Where a raid group comes in behind a freighter at `position` on `course`: RAID_BEHIND on its tail, `side` across its
   * wake (along `across`), stepped RAID_STEP farther back in turn until the spot is clear (isClearSpawn); null when none
   * of RAID_TRIES is. Draws nothing.
   */
  function raidSpot(position, course, across, side) {
    for (let k = 0; k < RAID_TRIES; k++) {
      const at = position.clone().addScaledVector(course, -(RAID_BEHIND + k * RAID_STEP)).addScaledVector(across, side);
      if (isClearSpawn(at)) return at;
    }
    return null;
  }

  /**
   * A defend's station takes its place as the sector opens (see defend.js), already there at `stationAt`: a structure of
   * your side's, built from its plan's look (your side's design, gen/shipplan.js planStation) in your side's paint,
   * turned to face the first attack. Its hull and shield are grown with the sector as a wingman's are (see wing.js
   * wingGrowth), its shield recharging (a defend has no twist, so no ion storm slows it). It never moves and is never landed on; ships are
   * pushed out of its hull (see collideTerrain). Its light turrets are its plan's turret mounts, their first shots
   * spread over TURRET_EVERY (see stepCover). In its place the story's living hull: no guns, and its wound to you.
   */
  function standStation() {
    const look = createRng(defend.look), g = wingGrowth(sim.difficulty.hull) * (wounded ? HULL_TOUGH : 1);
    const dmg = createDamageable({
      hull: STATION_HULL * g, shield: STATION_SHIELD * g, regenDelay: STATION_REGEN_DELAY, regenRate: STATION_REGEN,
    });
    const quaternion = lookRotation(stationAt, drift?.pos ?? stationAt.clone().add(facing), new Quaternion());
    const st = makeShip(wounded ? 'livinghull' : 'station', wounded ? planShip(look, 'livinghull') : planStation(look, sim.ship.side), wounded ? hullPalette() : wornPalette(look, sim.ship.side, true), STATION_FLIGHT, dmg, stationAt.clone(), quaternion, YOURS);
    const guns = st.plan.mounts.filter((m) => m.kind === 'turret');
    st.station = true;
    st.turrets = guns.map((m, i) => ({ pos: new Vector3(...m.pos), up: new Vector3(...m.up), wait: (i / guns.length) * TURRET_EVERY }));
    emit({ type: 'spawn', ship: st });
    return st;
  }

  /** A convoy's freighter (see escort.js), not a distress call's. */
  const isConvoy = (f) => f.convoy !== undefined;
  /** A distress call's: neither a convoy's nor the rescue shuttle. */
  const isCall = (f) => !isConvoy(f) && !f.shuttle;

  /**
   * One of your side's freighters drops out of warp at `position` flying `course`, built from `seed` (its design and
   * livery: the ally paint of your side), with `job`'s fields (a distress call's `left` and `supply`, a convoy's
   * `convoy` lane): the distress freighter's hull, grown with the sector at the wing's half rate, its shield and its
   * recharge (slowed in an ion storm), its slow flight at full throttle. `role`: another ship on that chassis, `tough`
   * times as hard to kill (the story's beacon tender); `kind`: how it is drawn, else as its seed has it. On your side, never in the wing (see
   * sim.freighters). Returns it.
   */
  function addFreighter(seed, position, course, { role = 'freighter', tough = 1, kind, ...job }) {
    const look = createRng(seed);
    const dmg = createDamageable({
      hull: tough * FREIGHTER_HULL * wingGrowth(sim.difficulty.hull), shield: tough * FREIGHTER_SHIELD, regenDelay: FREIGHTER_REGEN_DELAY,
      regenRate: FREIGHTER_REGEN * (twist === 'ion' ? ION_REGEN : 1),
    });
    const heading = lookRotation(position, position.clone().add(course), new Quaternion());
    const f = makeShip(role, planShip(look, role, null, null, 1, kind), role === 'beacontender' ? tenderPalette() : wornPalette(look, sim.ship.side, true), FREIGHTER_FLIGHT, dmg, position, heading, YOURS);
    f.flight.throttle = 1;
    f.flight.velocity.copy(course).multiplyScalar(FREIGHTER_FLIGHT.maxSpeed);
    Object.assign(f, { wing: true, freighter: true, course: course.clone(), ...job });
    sim.freighters.push(f);
    emit({ type: 'spawn', ship: f });
    warpIn(f);
    return f;
  }

  /**
   * The freighters fly: a distress call's its course (its time up, it jumps clear), a convoy's along its lane (at its
   * warp point, it goes through). A clock starts once its freighter has arrived and stops once you are destroyed: none
   * jumps for a dead pilot.
   */
  function stepFreighters(dt) {
    for (const f of sim.freighters) {
      if (!f.alive) continue;
      if (beacon?.holds(f, dt)) continue;
      if (isConvoy(f) && !arriving(f)) laneCourse(route, f, f.course);
      stepFlight(f.flight, arriving(f) ? holdCourse(f) : f.shuttle ? rescue.controls(f) : freighterControls(f, sim), f.params, dt);
      pull(f, dt);
      keepInside(f, dt);
      if (!player.alive || arriving(f) || f.shuttle) continue; // its clock starts once it is here
      if (beacon) continue; // its tender stays, once it is there
      if (isConvoy(f)) {
        if (progressOf(route, f.convoy, f.flight.position) >= 1) convoySafe(f);
        continue;
      }
      f.left = Math.max(0, f.left - dt);
      if (f.left === 0) freighterSafe(f);
    }
    if (sim.mission) sim.mission.progress = convoyProgress();
  }

  /** How far the convoy has come: its foremost live freighter's progress (0 to 1), or where it stood when the last went. */
  function convoyProgress() {
    const along = sim.freighters.filter((f) => f.alive && isConvoy(f)).map((f) => progressOf(route, f.convoy, f.flight.position));
    return along.length ? Math.min(1, Math.max(0, ...along)) : sim.mission.progress;
  }

  /**
   * The convoy warps in beside you as the sector opens (an escort's: see escort.js), each freighter at the head of its
   * lane, facing along the route.
   */
  function arriveConvoy() {
    escort.looks.forEach((seed, lane) => addFreighter(seed, laneStart(route, lane), route.dir, { convoy: lane, kind: escort.kinds?.[lane], ...(lighting && { role: 'beacontender', tough: TENDER_TOUGH }) }));
    emit(lighting ? { type: 'tenderArrive' } : { type: 'convoyArrive', total: CONVOY_SIZE });
  }

  const goesDead = (drone) => { drone.dark = true; destroy(drone, null); }; // (with its ship)
  /** What `ship` was at ends as it leaves the field, dead or away, before it is cleared from it: its attack and its side's turn (another destroyer may attack), what its tether holds, and what it rides. */
  function letsGo(ship) {
    if (ship.plates) dropAttacks(ship);
    else if (ship.turns) { dropSalvo(ship); dropDrones(ship, goesDead); sim.ordnance.blind(ship.id, SALVO.blind); if (sim.snow === ship) jams(ship); }
    ship.turns?.end(ship.id, sim.time);
    if (ship.ai?.held) tractorLetGo(ship, 'down');
    if (ship.role === 'rider' && ship.latch) release(ship);
  }

  /** Enemy `e` jumps away for good, what is mounted on it too, unpaid for. */
  function flee(e) {
    for (const part of e.parts ?? []) {
      if (!part.alive) continue;
      part.alive = false;
      emit({ type: 'despawn', id: part.id });
    }
    e.alive = false;
    letsGo(e);
    emit({ type: 'fleetOut', id: e.id, pos: e.flight.position.clone() });
    emit({ type: 'despawn', id: e.id });
  }

  /** Convoy freighter `f` reaches its warp point and goes through: gone with a flash, unhurt. */
  function convoySafe(f) {
    f.alive = false;
    sim.mission.saved++;
    emit({ type: 'convoySafe', id: f.id, pos: f.flight.position.clone(), saved: sim.mission.saved, total: sim.mission.total });
    emit({ type: 'despawn', id: f.id });
    convoyGone();
  }

  /**
   * Once the last of the convoy is through or down, its escort is decided: won with any through (`convoyThrough`), lost
   * with none (`convoyLost`). No more attacks come; the attackers still out stay until destroyed (see directEscort).
   */
  function convoyGone() {
    const m = sim.mission;
    if (m.done || sim.freighters.some((f) => f.alive && isConvoy(f))) return;
    m.done = true;
    m.won = m.saved > 0;
    queue.length = 0;
    if (!lighting) emit(m.won ? { type: 'convoyThrough', saved: m.saved, total: m.total } : { type: 'convoyLost', total: m.total });
  }

  /**
   * A route `length` long (a convoy's unless given, see escort.js routeAt) at `heading`, turned by ROUTE_TURN in turn
   * until its line keeps ROUTE_CLEAR of every body's heat, else the clearest of ROUTE_TRIES. Draws nothing.
   */
  function clearRoute(heading, length) {
    let best = null, bestGap = -Infinity;
    for (let k = 0; k < ROUTE_TRIES; k++) {
      const r = routeAt(heading + k * ROUTE_TURN, length);
      let gap = Infinity;
      for (const b of bodies) {
        const t = clamp(_v.copy(b.pos).sub(r.start).dot(r.dir), 0, r.length);
        gap = Math.min(gap, _w.copy(r.start).addScaledVector(r.dir, t).distanceTo(b.pos) - b.clear);
      }
      if (gap >= ROUTE_CLEAR) return r;
      if (gap > bestGap) [best, bestGap] = [r, gap];
    }
    return best;
  }

  /**
   * The freighter `f` is safe, by its jump or your warp: it pays rescueFor(the sector) in credits (kept as a bounty is,
   * never in the score), drops a hull patch where it was, and gives its consumable straight to you (see deliver).
   */
  function freighterSafe(f) {
    f.alive = false;
    const credits = rescueFor(sim.sector);
    sim.rescue += credits;
    emit({ type: 'freighterSafe', id: f.id, credits, pos: f.flight.position.clone() });
    emit({ type: 'despawn', id: f.id });
    addPickup('hull', f.flight.position, f.flight.velocity.clone().multiplyScalar(DROP_CARRY), false);
    deliver(f.supply, 'freighter');
  }

  /** `part`'s whole hull is `hull` points, and it hardens as one of its role and that hull does (see parthold.js). Every part's hull is set here. */
  function partHull(part, hull) {
    part.dmg.hull = part.dmg.hullMax = hull;
    part.dmg.staying = partHold(part.role, hull, sim.sector ?? 1);
  }

  /**
   * A part of `host` from its plan, pinned on at `mount` (see createMount), in its host's livery, in `place` (whether
   * its share of its boss's pay is paid, see pointsOf): a new one, or its socket's last part's when it is rebuilt.
   */
  function addPart(host, partPlan, mount, place = { paid: false }) {
    const stats = ROLE_STATS[partPlan.role], tough = sim.difficulty.hull, staged = host.form?.parts[partPlan.role]; // how a boss fought in stages carries it (see boss.js BOSS_FORMS)
    const dmg = createDamageable({ hull: (staged?.hull ?? stats.hull) * tough, shield: stats.shield * tough });
    // its host's side, and fenced with it
    const part = makeShip(partPlan.role, partPlan, host.palette, stats.flight, dmg, new Vector3(), new Quaternion(), { side: host.side, class: stats.class, fenced: host.fenced });
    partHull(part, dmg.hullMax);
    part.wave = null;
    part.place = place;
    part.mount = createMount(host, mount);
    part.mount.stage = staged?.stage ?? null;
    part.hidden = covered(part); // a gland under its plate is never targeted or marked until the plate breaks
    pin(part);
    (host.parts ??= []).push(part); // any ship may host one (see mountParts)
    sim.enemies.push(part);
    emit({ type: 'spawn', ship: part });
    return part;
  }

  /**
   * Capital ship `cap`'s parts (its plan's partMounts: turrets, bays, engines and its rings' emitters) pinned on as it
   * jumps in, on its clock, in their own paint (its plan's partColors), of its side; all but its small guns, which pay
   * their points alone, sharing by their POINTS its pay less the clear's (see capitalraid.js paidParts and bosspay.js
   * capitalPay). Its hull keeps no health: only its parts break (see capitalraid.js). A raid's are fenced
   * as a boss's are (they fight only you). A fleet battle's (`battle`) are not: its turrets fire on the other side's
   * ships, and the other side's bombers can break them (see hurt); no ship takes one as its quarry but a bomber.
   */
  function armParts(cap, battle = false) {
    cap.palette = { ...cap.plan.partColors, ...(cap.plan.living ? { finish: 'flesh', glare: 0.4 } : RAIDER_FINISH) };
    cap.fenced = !battle;
    cap.battle = battle;
    cap.look = capitalLookRng.int(0, 0xffffffff);
    cap.parts = [];
    for (const p of bossParts(cap.plan, cap.look)) {
      const part = addPart(cap, p.plan, mountOn(p.mount, cap.parts));
      part.arrival = cap.arrival;
      part.idle = IDLE_PARTS.has(part.role);
      part.mending = false;
      if (battle) part.dmg.regenDelay = PART_REGEN_DELAY; // its shield slower back under a battle's fire (see battle.js)
    }
    const pay = (battle ? battlePay : capitalPay)(sim.sector ?? 1) * incursionPay; // a battle's capital its share of the battle's pay
    cap.payScale = (10 * pay * (1 - BOSS_CLEAR_SHARE)) / paidParts(cap).reduce((n, p) => n + POINTS[p.role], 0);
    cap.partsPaid = 0; // what its parts have paid, to you or your side's fleet (see payPlace)
    if (cap.plan.living) cap.hive = createHive(cap, { emit, addPart: pinGrown, withdraw: withdrawPart, regrown: regrownPart });
    settle(cap);
  }

  /** `e` with its hoard (see stepIntakes) forgotten, as it is despawned rather than killed: none of it comes back. */
  function forget(e) {
    if (e.ai?.hoard) e.ai.hoard.length = 0;
    return e;
  }

  /**
   * Debug: blow up (unscored) every enemy that `match`es, the broods they burst into as well. It is a despawn, as a
   * skipped wave is: what an intake's carrier took comes back to no one (see spillHoard).
   */
  function raze(match) {
    razing = true; // a debug clearance leaves nothing for the Bloom to claim, not even a claim noted the step before
    sim.wakes -= claims.length;
    claims.length = 0;
    do {
      for (const e of sim.enemies) if (e.alive && match(e)) destroy(forget(e), null);
      hatch();
    } while (sim.enemies.some((e) => e.alive && match(e)));
    razing = false;
  }

  /**
   * An enemy of `role` at `pos`, facing `quaternion` (or the player), in its look (see spawnEnemy). A creature wears
   * a creature palette; a disguised one (a mimic) also carries the field's rock kind, starts at rest and is hidden; a
   * veiled one (a veilwing) starts hidden and flies. A creature is the Bloom's, a side-unique role its own side's (see
   * sides.js ownSide), any other role `side`'s (the holder's, `raiders`, unless given), its toughness leaned as that
   * side builds it (see sides.js leanRole); a `fenced` one (see makeShip) or an `unleaned` role keeps its role's own. A rogue wears `rings`
   * bounty rings (ROGUE_RINGS: a plain rogue's unless given; a side-unique rogue its own, a Reaver's three), but a
   * fenced one none: it carries no bounty (see destroy). A Reaver's stolen turret starts on one of the playable sides'
   * kinds, drawn from its look. With a `host` side it is a fusion (see fusion.js), the Bloom's: its host's build
   * captured (gen/fusion.js), flesh over its hull, flying erratically from its own stream. A woken wreck (see rise) gives its own hull
   * (`body`, captured again) and paint (`paint`, worn by one that is overgrown; null: its host's build's, from its look). One `aside` is in no list yet: it is seen, and is nobody's enemy (roguegangs.js).
   */
  function addEnemy(role, pos, quaternion, look, { fenced = false, side: given, rings: rank = ROGUE_RINGS.plain, host = null, body = null, paint = null, draws = rng, grow = 1, radius = null, aside = false } = {}) {
    const side = host ? 'bloom' : sideOfRole(role, given);
    const rings = ownSide(role) ? ROGUE_RINGS[role] ?? rank : rank;
    const form = bossForm(role, sim.curve ?? 1), own = bossStats(role, sim.curve ?? 1);
    const stats = { ...own, ...(host ? fusionStats(role, host) : fenced || own.unleaned ? {} : leanRole(side, own)) };
    const aim = player.alive ? player.flight.position : startPoint;
    const heading = quaternion ?? lookRotation(pos, aim, new Quaternion());
    const tough = sim.difficulty.hull;
    const looks = createRng(look);
    // A raider role (shared or side-unique) has no look but its side's; a fusion wears its host's build.
    const built = SIDE_ROLES.has(role) || ownSide(role) !== null;
    const build = host ?? side;
    const sidePlan = body ?? (built ? planSideShip(looks, role, build, { bounty: fenced || host ? 0 : rings, radius }) : planShip(looks, role, radius, null, grow, role === 'relay' || role === 'burner' ? side : form?.fit));
    const paints = paint ?? (built || role === 'relay' ? pickSidePalette(looks, build, role) : pickPalette(looks, isCreature(role) ? 'creature' : 'raider', role));
    const { plan: shipPlan, palette } = host ? capture(sidePlan, paints, look) : { plan: sidePlan, palette: paints };
    if (stats.disguised) palette.rock = plan.material;
    const dmg = createDamageable({
      hull: stats.hull * tough, shield: stats.shield * tough, regenRate: stats.regenRate, flesh: (stats.flesh ?? 0) * tough, fleshRate: (stats.fleshRate ?? 0) * tough,
    });
    const enemy = makeShip(role, shipPlan, palette, stats.flight, dmg, pos, heading, { side, class: stats.class, fenced, draws });
    enemy.fusion = host; // its host side, a fusion's; null for any other ship
    enemy.erratic = host ? createErratic(createRng(look).fork(`erratic ${enemy.id}`)) : null; // each ship its own, a pack's mates too
    enemy.pieces = createPieces(enemy); // what can be shot off it; null: nothing
    if (role === 'destroyerhegemony') Object.assign(enemy, { plates: createPlates(tough), small: createSmallGuns(), turns: (destroyerTurns[side] ??= createTurns()), attacks: createAttacks(enemy) }) && sim.slugLanes.push(enemy.attacks.lane);
    if (role === 'destroyercompact') Object.assign(enemy, { small: createSmallGuns(), turns: (destroyerTurns[side] ??= createTurns()), attacks: createSalvos() });
    enemy.wave = null; // the wave that sent it; null for a debug spawn, which never holds a wave open
    enemy.look = look;
    enemy.draws = draws === rng ? null : draws; // its own stream for its flight's and its shots' draws (see ai.js drawsOf), or the sim's
    enemy.hidden = stats.disguised === true || stats.veiled === true; // a hidden enemy is never targeted or marked until it shows itself
    if (stats.well) enemy.well = createWell(stats.well, shipPlan); // a gravity well it carries (see wells.js)
    if (stats.disguised) enemy.flight.throttle = 0;
    if (stats.strip) enemy.stolen = createRng(look).fork('stolen').pick(SIDE_IDS.map((s) => fireKind(s, role)));
    if (stats.plating) enemy.bolted = 0; // the plates it has bolted on (see plate)
    if (!aside) sim.enemies.push(enemy);
    emit({ type: 'spawn', ship: enemy });
    if (form) enemy.form = form; // the numbers and the parts' stages of a boss fought in stages (see boss.js BOSS_FORMS)
    if (hostsParts(shipPlan) && !stats.bodies) mountParts(enemy); // nothing is mounted on what is only its bodies (see embody)
    return enemy;
  }

  /**
   * A host's parts (see bossParts) pinned on as it spawns, whatever the
   * host (a boss, a small machine): `host.parts`, and `host.sockets`, its mounts that can detach, each with the part
   * it last had (see rebuildSockets).
   */
  function mountParts(host) {
    const parts = bossParts(host.plan, host.look);
    host.parts = [];
    host.sockets = [];
    for (const p of parts) {
      const ship = addPart(host, p.plan, mountOn(p.mount, host.parts));
      if (p.mount.detach) host.sockets.push({ part: p, ship, down: null });
    }
  }

  /** The rogues at work in their space, from the layout's plan (see roguegangs.js). */
  function standGangs() {
    const draws = createRng(seed).fork('rogue gangs'), near = [];
    return createGangs(sim, plan.litter.work, {
      rng: draws, plates: heldPlates, ring: towed, emit, hurt: (ship, amount, at, from, source = player.id) => hurt(ship, amount, at, from, source === player.id ? 'player' : null, 'energy', source),
      make(role, pos, facing, look, { freighter = false, ...more }) {
        const e = addEnemy(role, pos.clone(), facing, look, { side: 'rogue', draws, aside: true, ...more, ...(freighter && { body: { ...planShip(createRng(look), 'freighter', more.radius, null, 1, 'tanker'), solids: tankerSolids(more.radius / DRAWN_RADIUS) } }) });
        e.elite = false;
        return e;
      },
      join: (ship) => sim.enemies.push(ship),
      harms: damageScale, say: saySpace,
      hidden(a, b) {
        near.length = 0;
        obstacleGrid.query(_mid.copy(a).add(b).multiplyScalar(0.5), a.distanceTo(b) / 2, near);
        return near.some((o) => o.alive && obstacleHit(a, b, o, 0) !== null) || sim.solidHulls.some((h) => shipHit(h, a, b, 0, 1) !== null);
      },
      foes: () => foesOf('enemy', 'rogue'),
      blocked: (at, reach) => sim.solidHulls.some((h) => hullGap(h, at) < reach),
      drop(p) { p.alive = true; p.hp = p.hpMax; gridMoved = true; },
      moved() { gridMoved = true; },
      leave(ship, jumps = true) {
        if (jumps) emit({ type: 'gangAway', id: ship.id, pos: ship.flight.position.clone() });
        emit({ type: 'despawn', id: ship.id });
      },
    });
  }

  /** Where a mimic lurks: a clear point LURK_NEAR to LURK_FAR ahead of the player, within LURK_CONE of their heading. */
  function findLurk() {
    if (!player.alive) return null;
    const f = player.flight;
    const fwd = forwardOf(f.quaternion, new Vector3());
    for (let attempt = 0; attempt < 12; attempt++) {
      const off = randomUnit(rng, _v).projectOnPlane(fwd);
      if (off.lengthSq() < 1e-9) continue;
      const dir = fwd.clone().applyAxisAngle(off.cross(fwd).normalize(), rng.range(0, LURK_CONE));
      const p = dir.multiplyScalar(rng.range(LURK_NEAR, LURK_FAR)).add(f.position);
      if (isClearSpawn(p)) return p;
    }
    return null;
  }

  /**
   * Room at `p` for something of radius `size` (0 for a flier, which the margins cover): clear of rocks, hulks and
   * props; then on a surface, inside the square, under the ceiling and `height` over the ground; in space, inside
   * the arena and away from the planets and the star's heat.
   */
  function isClearSpawn(p, size = 0, height = SPAWN_HEIGHT) {
    _near.length = 0;
    obstacleGrid.query(p, size + 20, _near);
    if (_near.some((a) => a.alive && a.pos.distanceTo(p) < a.radius + size + 20)) return false;
    if (sim.domes.some((d) => d.up && d.center.distanceTo(p) < d.radius + size + 20)) return false; // nor under a dome
    if (sim.snare && hullGap(sim.snare, p) < size + 20) return false; // nor inside the Snare
    if (sim.darkCruiser && hullGap(sim.darkCruiser, p, size + 40) < size + 40) return false; // nor in the rogues' cruiser on the edge
    if (sim.gangs?.bulk.alive && hullGap(sim.gangs.bulk, p) < size + 20) return false; // nor in the rogues' hauler
    if (deadShip && hullGap(deadShip, p) < size + FIELD_ROOM) return false; // nor in the dead ship
    if (mini()?.body.alive && hullGap(mini().body, p) < size + 40) return false; // nor in the great walker's legs, the warship or the fortress
    if (sim.works?.some((w) => hullGap(w, p) < size + 40) || sim.afloat.some((o) => o.alive && hullGap(o, p) < size + 40)) return false; // nor in a floating works, or what floats round them
    if (terrain) return !outsideArena(p, 100 + size) && p.y > terrain.surfaceAt(p.x, p.z) + height + size;
    if (p.length() > plan.arena - 100 - size) return false;
    return !bodies.some((b) => b.pos.distanceTo(p) < b.clear + 50 + size);
  }

  /** Whether a grazer has room at `p` to come in on the level way `way`: clear of rocks, and the ground level round it, and on its way falling away or rising no faster than it gets its nose up. */
  function opensUp(p, way) {
    if (!isClearSpawn(p, 0, ROLE_RADIUS.grazer[1])) return false;
    for (let d = 0; terrain && d <= 200; d += 8) for (let s = -2; s <= 2; s++) {
      const y = terrain.surfaceAt(p.x + way.x * d - way.z * s * 10, p.z + way.z * d + way.x * s * 10);
      if (Math.abs(y - (p.y - GRAZER.low - ROLE_RADIUS.grazer[1])) > 6 + d * 0.3 && (d < 40 || y > p.y)) return false;
    }
    return true;
  }

  /**
   * A pair of grazers of one look, in low over the ground (see grazer.js): side by side at `at`, or SPAWN_MIN to SPAWN_MAX
   * from you, behind a rise where one of the first places looked at has one, facing you. All on their own stream.
   */
  function spawnGrazers(at, quaternion, look, more) {
    const r = ROLE_RADIUS.grazer[1], low = (p) => p.setY(terrain ? terrain.surfaceAt(p.x, p.z) + r + GRAZER.low : p.y), eye = player.alive ? player.flight.position : startPoint;
    const beside = (p, way, s) => low(new Vector3(p.x - way.z * s * GRAZERS_APART, p.y, p.z + way.x * s * GRAZERS_APART));
    let spot = at ? low(at.clone()) : null, facing = null;
    for (let attempt = 0; !at && attempt < (spot ? 12 : 40); attempt++) {
      const a = grazerRng.range(0, Math.PI * 2), out = grazerRng.range(SPAWN_MIN, SPAWN_MAX);
      const p = low(new Vector3(eye.x + Math.cos(a) * out, eye.y, eye.z + Math.sin(a) * out));
      if (!isClearSpawn(p, 0, r)) continue;
      const hides = !terrain || groundHit(p, eye) !== null;
      if (!hides && spot) continue;
      const way = [0, 1, -1, 2, -2].map((t) => new Vector3(eye.x - p.x, 0, eye.z - p.z).normalize().applyAxisAngle(UP, t)) // facing you, or as near it as the ground lets both of them
        .find((w) => [-1, 1].every((s) => opensUp(beside(p, w, s), w)));
      if (!way) continue;
      spot = p;
      facing = lookRotation(p, way.add(p), new Quaternion());
      if (hides) break;
    }
    if (!spot) return [];
    quaternion ??= facing ?? lookRotation(spot, _v.copy(eye).setY(spot.y), new Quaternion());
    const group = [], way = forwardOf(quaternion, new Vector3()).setY(0).normalize();
    for (const s of [-1, 1]) {
      const e = sim.spawnEnemy('grazer', beside(spot, way, s), quaternion, look, more);
      if (e) group.push(e);
    }
    if (group.length === 2) pairUp(...group);
    return group;
  }

  /**
   * The sector's hostile satellite, if it holds one (see hostiles.js; none on a surface or in a planet sector): placed
   * with room for its largest size, HOSTILE_RANGE from the start, all from the hostile satellites' stream.
   */
  function placeHostile() {
    const role = sector && !terrain && !starDuel ? planHostile(hostileRng, curve, plan.environment, sector.planet === true) : null;
    if (!role) return;
    for (let attempt = 0; attempt < 24; attempt++) {
      const p = randomUnit(hostileRng, new Vector3()).multiplyScalar(hostileRng.range(...HOSTILE_RANGE[role])).add(startPoint);
      if (!isClearSpawn(p, ROLE_RADIUS[role][1])) continue;
      addEnemy(role, p, undefined, hostileRng.int(0, 0xffffffff), { fenced: true }); // a hostile satellite fights only you
      return;
    }
  }

  function findSpawnPoint() {
    const center = player.alive ? player.flight.position : startPoint;
    for (let attempt = 0; attempt < 12; attempt++) {
      const p = randomUnit(rng, new Vector3()).multiplyScalar(rng.range(SPAWN_MIN, SPAWN_MAX)).add(center);
      if (isClearSpawn(p)) return p;
    }
    return null;
  }

  /**
   * Where a group comes from in the rogues' space: out of sight behind a great piece near you, or on the far side of a ring
   * and headed through it. One of the nearest there is room behind, so that they come from every side; null with none.
   */
  function findBehind() {
    const you = player.alive ? player.flight.position : startPoint, found = [];
    for (const { pieces } of plan.litter.ships) for (const p of pieces) {
      const mid = new Vector3(...p.pos), open = /slice|cage/.test(p.name), way = open ? new Vector3(0, 0, 1).applyQuaternion(_q.fromArray(p.turn)) : mid.clone().sub(you).normalize();
      if (open && way.dot(_v.copy(mid).sub(you)) < 0) way.negate();
      const position = mid.clone().addScaledVector(way, p.name === 'half' ? 190 : p.reach + 25), far = position.distanceTo(you);
      if (far < BEHIND_LEAST || far > BEHIND_MOST || !isClearSpawn(position) || sim.enemies.some((e) => e.alive && e.flight.position.distanceTo(position) < BEHIND_APART)) continue;
      found.push({ position, far, quaternion: lookRotation(position, open ? mid : you, new Quaternion()) });
    }
    return found.length ? rng.pick(found.sort((a, b) => a.far - b.far).slice(0, BEHIND_OF)) : null;
  }

  /** First contact: a clear point ahead of the player and off to one side, heading across their path. */
  function findSpawnAhead() {
    const f = player.flight;
    const fwd = forwardOf(f.quaternion, new Vector3()), right = rightOf(f.quaternion, new Vector3());
    const side = rng.next() < 0.5 ? -1 : 1;
    for (let attempt = 0; attempt < 12; attempt++) {
      const s = attempt % 2 ? -side : side;
      const position = f.position.clone().addScaledVector(fwd, FIRST_CONTACT_RANGE + attempt * 20).addScaledVector(right, FIRST_CONTACT_SIDE * s);
      if (!isClearSpawn(position)) continue;
      return { position, quaternion: lookRotation(position, _v.copy(position).addScaledVector(right, -s), new Quaternion()) };
    }
    return null;
  }

  /** An ambush group's spot: a clear point FIRST_CONTACT_SIDE off the ship's `side` (1 right, -1 left), facing it. */
  function findFlank(side) {
    const f = player.flight;
    const fwd = forwardOf(f.quaternion, new Vector3()), right = rightOf(f.quaternion, new Vector3());
    for (let attempt = 0; attempt < 12; attempt++) {
      const position = f.position.clone().addScaledVector(right, side * (FIRST_CONTACT_SIDE + attempt * 15)).addScaledVector(fwd, rng.range(-30, 60));
      if (isClearSpawn(position)) return { position, quaternion: lookRotation(position, f.position, new Quaternion()) };
    }
    return null;
  }

  /** Where group `g` comes in at your back (storystrikes.js `behind`), the same for all of it however you turn: a clear point BEHIND_YOU off, straight behind you or as near to it as there is one (BEHIND_ROUND), facing you. Null with none, and it comes as the rest do. */
  function behindYou(g) {
    if (g.at) return g.at;
    const f = player.flight, back = forwardOf(f.quaternion, new Vector3()).negate(), up = upOf(f.quaternion, new Vector3());
    for (const round of BEHIND_ROUND) {
      const position = f.position.clone().addScaledVector(_v.copy(back).applyAxisAngle(up, round), BEHIND_YOU);
      if (isClearSpawn(position)) return (g.at = { position, quaternion: lookRotation(position, f.position, new Quaternion()) });
    }
    return null;
  }

  /** Group `g` comes in at your back, `came` of it now: said once. */
  function saidBehind(g, came) {
    if (g.said || came.length === 0) return;
    g.said = true;
    emit({ type: 'huntersBehind' });
  }

  /**
   * A barbshell clamped to a perch (see findPerch), sat PERCH_LIFT of its radius off the perch's surface, its mouth out
   * from it; with no perch in reach, loose at a spawn point. Unless the field is full (fieldMax).
   */
  function spawnBarbshell(look) {
    const perch = findPerch();
    if (!perch) {
      const e = sim.spawnEnemy('barbshell', undefined, undefined, look);
      return e ? [e] : [];
    }
    const { on, normal } = perch;
    const e = sim.spawnEnemy('barbshell', on.pos.clone().addScaledVector(normal, on.radius), new Quaternion(), look);
    if (!e) return [];
    const f = e.flight;
    f.position.copy(on.pos).addScaledVector(normal, on.radius + PERCH_LIFT * e.radius);
    lookRotation(on.pos, f.position, f.quaternion);
    f.velocity.set(0, 0, 0);
    f.throttle = 0;
    e.ai.perch = on;
    e.ai.seat.subVectors(f.position, on.pos);
    return [e];
  }

  /**
   * A barbshell's perch: a hulk's sphere, or a rock (not a derelict) of PERCH_ROCK or more, PERCH_RANGE from the
   * player, and the way out from it its mouth faces: toward the player, leant off at random by up to PERCH_LEAN. The
   * spot is inside the arena, out of the bodies' heat and clear of every other obstacle
   * and barbshell by its largest radius. Null if none in reach has room in PERCH_TRIES.
   */
  function findPerch() {
    const center = player.alive ? player.flight.position : startPoint;
    const reach = (o) => o.pos.distanceTo(center) - o.radius;
    const perches = [...hulks, ...asteroids.filter((a) => a.alive && !a.satellite && a.radius >= PERCH_ROCK)]
      .filter((o) => reach(o) >= PERCH_RANGE[0] && reach(o) <= PERCH_RANGE[1]);
    const r = ROLE_RADIUS.barbshell[1];
    for (let i = 0; i < PERCH_TRIES && perches.length > 0; i++) {
      const on = perches[rng.int(0, perches.length - 1)];
      const toward = center.clone().sub(on.pos).normalize();
      const normal = randomUnit(rng, new Vector3()).multiplyScalar(PERCH_LEAN).add(toward).normalize();
      const at = on.pos.clone().addScaledVector(normal, on.radius + PERCH_LIFT * r);
      if (at.length() > plan.arena - 100 || bodies.some((b) => b.pos.distanceTo(at) < b.clear + 50)) continue;
      _near.length = 0;
      obstacleGrid.query(at, r, _near);
      if (_near.some((o) => o !== on && o.alive && o.pos.distanceTo(at) < o.radius + r)) continue;
      if (sim.enemies.some((e) => e.alive && e.role === 'barbshell' && e.flight.position.distanceTo(at) < e.radius + r)) continue;
      return { on, normal };
    }
    return null;
  }

  /** The room under fieldMax a group of `count` `role` takes: a needlefin group is a whole shoal, a Reaver its escorts too. */
  const roomFor = (role, count) => (role === 'needlefin' ? SHOAL_SIZE / FINS_PER_SLOT : role === 'reaver' ? count * (1 + REAVER_ESCORTS) : count);

  /**
   * A Reaver spawned where any raider would (see spawnEnemy) moves beside the nearest thing it can strip (see ai.js
   * strippable: a wreck hulk, or one of a derelict hulk's spheres): to ARRIVE_GAP off that sphere's surface on
   * your side of it, facing it, a point from ARRIVE_NEAR (out of its group's reach of you) to its strip's range of you
   * (of the start, with you down) and clear (see isClearSpawn); on it, as the wreck it strips. With none, it stays
   * where it spawned. Draws nothing.
   */
  function arriveBeside(reaver) {
    const from = player.alive ? player.flight.position : startPoint, { range } = ROLE_STATS[reaver.role].strip;
    const spots = [...wreckHulks, ...derelictHulks].filter(strippable).flatMap((w) => (w.spheres ?? [w]).map((at) => {
      const p = at.pos.clone().addScaledVector(_v.copy(from).sub(at.pos).normalize(), at.radius + ARRIVE_GAP);
      return { w, at, p, d: p.distanceTo(from) };
    })).filter((s) => s.d >= ARRIVE_NEAR && s.d <= range).sort((a, b) => a.d - b.d);
    for (const { w, at, p } of spots) {
      if (!isClearSpawn(p)) continue;
      reaver.flight.position.copy(p);
      lookRotation(p, at.pos, reaver.flight.quaternion);
      reaver.ai.wreck = w;
      return;
    }
  }

  /**
   * A Reaver's escorts (REAVER_ESCORTS plain rogue darts of one look, drawn from its own): one on each of its flanks,
   * facing as it does, each guarding it (see ai.js escort) until it breaks off (see breakOff). Fenced with it. What
   * spawned, under fieldMax.
   */
  function spawnEscorts(reaver, fenced) {
    const look = createRng(reaver.look).fork('escorts').int(0, 0xffffffff), f = reaver.flight;
    reaver.escorts = [];
    for (let i = 0; i < REAVER_ESCORTS; i++) {
      const flank = i % 2 ? -1 : 1;
      const at = f.position.clone().add(_v.set(flank * ESCORT_SPAWN, 0, ESCORT_SPAWN / 2).applyQuaternion(f.quaternion));
      const e = sim.spawnEnemy('dart', at, f.quaternion, look, { fenced, side: reaver.side, rings: ROGUE_RINGS.plain });
      if (!e) break;
      Object.assign(e.ai, { guard: reaver, flank });
      reaver.escorts.push(e);
    }
    return reaver.escorts;
  }

  /** Every ship in the sector: you, the wing, the freighters, a defend's station, the enemies. */
  const shipsHere = () => [player, ...sim.wing, ...sim.freighters, ...(sim.station ? [sim.station] : NONE), ...sim.enemies];

  /**
   * `reaver` (a Reaver, or an intercept's courier: a ship with `escorts`) is hurt by `by` (see destroy) with a shot from
   * ship `source` (its id; -1: none): its escorts still guarding it break off after whoever that was (the player, a wingman, the freighter, the station or another side's ship), held on them as
   * their quarry while they live (see ai.js stepQuarry). Nothing of its own side.
   */
  function breakOff(reaver, by, source) {
    const who = by === 'player' ? player : shipsHere().find((s) => s?.id === source);
    if (!who?.alive || !hostile(who.side, reaver.side)) return;
    for (const e of reaver.escorts) {
      if (!e.alive || e.ai.guard !== reaver) continue;
      Object.assign(e.ai, { guard: null, quarry: who, quarryT: Infinity });
    }
  }

  /**
   * `boss` is its `bodies` from here, ships already in the fight: each a part of it flying free (`mount: { host, free }`),
   * and its own ship leaves. `rule`: what a split that may join again carries besides (see stepSplit).
   */
  function splitInto(boss, bodies, rule = null) {
    for (const b of bodies) {
      b.wave = null;
      b.mount = { host: boss, free: true };
      boss.parts.push(b);
    }
    sim.enemies.splice(sim.enemies.indexOf(boss), 1);
    emit({ type: 'despawn', id: boss.id });
    boss.split = { bodies, ...rule };
  }

  /**
   * A boss whose role has `bodies` (`{ into, at }`) is from its arrival ships of role `into`, one at each place of `at`
   * in its own frame, none of them ever joining: each with its own hull, hardening (`knee`, `free`) and seals (`marks`,
   * shares of that hull, highest first). Its own hull is theirs, summed, so its bar and its phases follow them. With a
   * `last`, one more of that role is counted in from the start, and shows itself only when the rest are down (see stepSplit).
   */
  function embody(boss, { into, at, last = null }) {
    boss.parts = [];
    boss.sockets = [];
    const looks = createRng(boss.look).fork('bodies'), f = boss.flight;
    const bodies = at.map((spot) => addBody(boss, into, new Vector3(...spot).applyQuaternion(f.quaternion).add(f.position), looks.int(0, 0xffffffff)));
    boss.dmg.hull = boss.dmg.hullMax = pooledHull(bodies) + (last ? ROLE_STATS[last].hull * sim.difficulty.hull : 0);
    splitInto(boss, bodies, last && { last });
  }

  /** A body of `boss`'s, a ship of `role` at `pos`, that hardens and seals as it does. */
  function addBody(boss, role, pos, look) {
    const { knee, free, marks } = ROLE_STATS[role], body = addEnemy(role, pos, boss.flight.quaternion.clone(), look, { fenced: boss.fenced, side: boss.side });
    body.dmg.staying = createStaying(body.dmg.hullMax, knee, marks, free);
    body.phase = 1;
    return body;
  }

  /**
   * Enemies that fly on their own: a boss's parts, ground targets and hostile satellites don't count toward MAX_ENEMIES (a works' guard still on its rail does, and all of a prison barge's wave, from when her hatch opens).
   * A boss in several bodies has left `sim.enemies` (they are its parts) but still counts as the one flier it is.
   */
  function freeEnemies() {
    let n = sim.boss?.alive && sim.boss.split ? 1 : 0;
    if (sim.boss?.role === 'barge') n += yetToCome(sim.boss.ai.line) + yetToCome(sim.boss.ai.elites);
    let fins = 0;
    for (const e of sim.enemies) {
      if ((e.mount && !e.ai?.holds && !e.riot && !e.pair) || (e.onStrip && e.onStrip.host !== sim.fort?.body) || e.grounded || ROLE_STATS[e.role].moored === true || e.called || e.bought || e.keeps || e.gang) continue; // what a Bloom ability brought, you bought aboard, or your Hive-ark sent, is yours, not the field's; what stands on a deck is not on it yet, but for what a sky fortress is sending out
      if (e.role === 'needlefin') fins++;
      else n++;
    }
    return n + Math.ceil(fins / FINS_PER_SLOT);
  }

  /** Room for a whole needlefin shoal: under fieldMax, with fewer than MAX_SHOALS live. */
  function roomForShoal() {
    const shoals = new Set(sim.enemies.filter((e) => e.alive && e.role === 'needlefin').map((e) => e.ai.shoal));
    return shoals.size < MAX_SHOALS && fieldMax - freeEnemies() >= roomFor('needlefin', 1);
  }

  /**
   * A needlefin shoal of `size` fins of one look round `at` (a spawn point if none), whole or not at all (see
   * roomForShoal). Born of `mother` (a ship), it bursts out in its first run at `prey` (a point), each fin leaving at
   * its boost speed along the line to them, turned just clear of her body (see clearOf); `fenced` as for addEnemy.
   */
  function spawnShoal(at, quaternion, look, { mother = null, prey = null, size = SHOAL_SIZE, fenced = false } = {}) {
    if (!roomForShoal()) return [];
    const center = at ?? findSpawnPoint();
    if (!center) return [];
    const fins = [];
    const cols = Math.min(3, size), rows = Math.ceil(size / 3); // rows of three, 6 apart, centred on `center`
    for (let i = 0; i < size; i++) {
      const p = center.clone().add(_v.set(((i % 3) - (cols - 1) / 2) * 6, rng.range(-3, 3), (Math.floor(i / 3) - (rows - 1) / 2) * 6));
      const fin = addEnemy('needlefin', p, quaternion, look, { fenced });
      if (mother) {
        const to = clearOf(p, prey, mother.flight.position, mother.radius + fin.radius, new Vector3());
        fin.flight.quaternion.setFromUnitVectors(NOSE, to);
        fin.flight.velocity.copy(to).multiplyScalar(ROLE_STATS.needlefin.flight.boostSpeed);
      }
      fins.push(fin);
    }
    createShoal(fins, randomUnit(rng, new Vector3()), mother && { pos: mother.flight.position, radius: mother.radius });
    return fins;
  }

  /**
   * Into `out`: the way from `from` toward `to`, turned (in the plane they make with `center`) just enough to pass the
   * sphere of `radius` round `center`; straight out from it when `from` is inside it.
   */
  function clearOf(from, to, center, radius, out) {
    out.copy(to).sub(from).normalize();
    const c = _v.copy(center).sub(from), d = c.length();
    if (d <= radius) return out.copy(from).sub(center).normalize();
    c.divideScalar(d);
    const edge = Math.asin(radius / d);
    if (c.angleTo(out) >= edge) return out;
    const n = _w.crossVectors(c, out);
    if (n.lengthSq() < 1e-12) n.crossVectors(c, Math.abs(c.y) < 0.9 ? UP : _right.set(1, 0, 0));
    return out.copy(c).applyAxisAngle(n.normalize(), edge);
  }

  /** Each standing caller's lights flash as it calls. */
  function flashCallers() {
    for (const e of sim.enemies) if (e.alive && e.role === 'relay') e.ai.flash = RELAY_FLASH;
  }

  /** The way to fly from `p`, under the great pieces, for a berth of a great ship's (see wreckcourse.js) to be ahead and a little off the nose: any of those least far over or under, about as far off as it `arrives`. */
  function towardBerth(p, { arrives, course: { among } }) {
    const far = (arrives.near + arrives.far) / 2 + ON_THE_WAY, cost = (b) => Math.abs(b.distanceTo(p) - far) / 100 + Math.abs(b.y - p.y) / 100;
    const by = berthsOf(sim, among).map((b) => [cost(b), b]).sort((a, b) => a[0] - b[0]), draws = createRng(seed).fork('her berth');
    const to = draws.pick(by.filter(([c]) => c < by[0][0] + ANY_OF)).at(1).clone().sub(p), up = Math.asin(to.y / to.length()) / 2;
    return new Vector3(to.x, 0, to.z).normalize().applyAxisAngle(UP, (draws.next() < 0.5 ? 1 : -1) * BOSS_OFF_MIN * (Math.PI / 180)).multiplyScalar(Math.cos(up)).setY(Math.sin(up));
  }

  /** Clear of the boundary by BOSS_EDGE and of every body's heat by BOSS_BODY, or of both by `room` if that is more; and in the rogues' space of its great pieces. */
  const bossRoom = (p, room) => p.length() < plan.arena - Math.max(BOSS_EDGE, room) && !bulks.some((b) => b.pos.distanceTo(p) < b.clear + Math.max(BOSS_BODY, room));

  /** Where one that flies `among` great pieces jumps in: at the berth about as far off as it `arrives` that is nearest to the middle of what the player sees, yet off their nose. */
  function findBerth({ near, far }, among) {
    const { position, quaternion } = player.flight, back = _q.copy(quaternion).invert(), least = Math.tan(BOSS_OFF_MIN * (Math.PI / 180));
    const cost = (b) => {
      const d = b.distanceTo(position), { x, y, z } = _v.copy(b).sub(position).applyQuaternion(back), side = Math.abs(x) / Math.max(1, -z), up = Math.abs(y) / Math.max(1, -z);
      return (z > 0 ? 4 + z / d : Math.min(4, Math.max(up, side / VIEW_WIDER))) + (Math.hypot(side, up) < least ? 1 : 0) + Math.max(0, near - d) / 25 + Math.max(0, d - far) / 300;
    };
    const by = berthsOf(sim, among).filter((b) => b.length() <= plan.arena - among.long).map((b) => [cost(b), b]).sort((a, b) => a[0] - b[0]);
    return by[0][1].clone();
  }

  /**
   * A boss arrives in view but off the nose: BOSS_OFF_MIN to BOSS_OFF_MAX degrees from where the player looks, toward
   * a random side, BOSS_NEAR to BOSS_FAR away; if that spot has no room, others in the same cone, then a random
   * direction that has it, else toward the centre. A very big one comes farther off, with more room (its role's `arrives`).
   */
  function findBossSpot({ near = BOSS_NEAR, far = BOSS_FAR, room = 0 } = {}) {
    const ahead = Math.max(BOSS_AHEAD, near);
    const f = player.flight;
    const p = new Vector3();
    forwardOf(f.quaternion, _fwd);
    rightOf(f.quaternion, _right);
    upOf(f.quaternion, _bossUp);
    for (let i = 0; i < BOSS_TRIES; i++) {
      const off = (rng.range(BOSS_OFF_MIN, BOSS_OFF_MAX) * Math.PI) / 180, side = rng.range(0, Math.PI * 2);
      const dist = rng.range(near, far);
      p.copy(_fwd).multiplyScalar(Math.cos(off))
        .addScaledVector(_right, Math.sin(off) * Math.cos(side))
        .addScaledVector(_bossUp, Math.sin(off) * Math.sin(side))
        .multiplyScalar(dist).add(f.position);
      if (bossRoom(p, room)) return p;
    }
    for (let i = 0; i < BOSS_TRIES; i++) {
      randomUnit(rng, p).multiplyScalar(ahead).add(f.position);
      if (bossRoom(p, room)) return p;
    }
    _v.copy(f.position).negate();
    if (_v.lengthSq() < 1e-6) _v.set(0, 0, -1);
    return p.copy(f.position).addScaledVector(_v.normalize(), ahead);
  }

  function compactEnemies() {
    let j = 0;
    for (const e of sim.enemies) if (e.alive) sim.enemies[j++] = e;
    sim.enemies.length = j;
  }

  /**
   * `ship` is destroyed, `by` the side whose damage finished it (`'player'`, `'wing'`, or null for anything else: an
   * enemy, the ground, a debug key). The player's kills score, count and drop; the wing's score WING_SHARE (all in a
   * squadron sector, see scoreWingKill). A rogue you or the wing down pays its bounty (ROGUE_BOUNTY), unless fenced or a part.
   * `killer`: the named pilot whose damage finished it, if one did (your downing names their callsign). A named pilot
   * of its own is downed (see downPilot) by its last blow, `blow` of its hull: a whole hull for a death with none (a
   * rammer going off, a debug key); `last` what their deeds keep of it (see downPilot).
   */
  function destroy(ship, by, killer = null, blow = 1, last = null) {
    if (!ship.alive) return;
    if (ship.guard) { // the old guard is driven off, never lost
      ship.dmg.hull = 1;
      ship.dmg.dead = false;
      sim.guardHelp?.drivenOff();
      return;
    }
    ship.alive = false;
    if (ship.pilot) downPilot(ship, blow, by, last);
    if (mini()?.has(ship)) { // a mini-boss's part: no wreck of its own (see walkerfight.js, diverfight.js, fortfight.js)
      emit({ type: 'despawn', id: ship.id });
      mini().down(ship, by);
      return;
    }
    letsGo(ship);
    if (sim.ship.rack) rack.died(ship);
    const hauls = !razing && !terrain ? crescents.hauls(ship) : null; // left whole for the Crescent, a burnt hull adrift
    if (hauls) crescents.wreck({ of: ship.id, as: hauls, plan: ship.plan, palette: ship.wing ? null : ship.palette, look: ship.look ?? ship.id, radius: ship.radius }, ship.flight.position, ship.flight.quaternion, ship.flight.velocity);
    const wreck = !hauls && bodily(ship) && !ship.stand && ship.role !== 'airfield' ? breakUp(ship) : null; // a boss in several bodies has none of its own to break up
    emit({ type: 'explode', pos: ship.flight.position.clone(), size: sim.gangs?.isHauler(ship) ? HAULER_BLAST : ship.radius * (ROLE_STATS[ship.role]?.blast ?? 1), id: ship.id, role: ship.role, wreck, ...(ship.dark && { dark: true }), ...(ship.disarmed && riding(ship) && { torn: true }) }); // torn: a big ship's gun, off it whole (see disarm)
    if (!hauls && !noteClaim(ship, wreck)) {
      noteFallen(ship, wreck);
      smallCraft?.fell(ship, wreck);
      old?.craft.fell(ship, wreck);
    }
    if (ship.role === 'husk') {
      stopClaim(ship, by);
      return;
    }
    if (ship === player) {
      cancelHolds(); // a lock or charge must not fire from the wreck when the trigger is let go
      endModules();
      emit({ type: 'playerDestroyed', by: killer?.callsign ?? null });
      return;
    }
    if (ship.shuttle) {
      rescue.lost(ship);
      emit({ type: 'despawn', id: ship.id });
      return;
    }
    if (ship.freighter) {
      const convoy = isConvoy(ship);
      if (convoy) sim.mission.lost++;
      // a convoy's says how many of it are left to save
      emit({ type: 'freighterLost', id: ship.id, left: convoy ? sim.mission.total - sim.mission.saved - sim.mission.lost : null, tender: lighting });
      emit({ type: 'despawn', id: ship.id });
      if (convoy) convoyGone();
      return;
    }
    if (ship.stand) {
      emit({ type: 'standDown', id: ship.id, at: ship.stand.at, kind: ship.stand.kind, thing: ship.stand.id, pos: ship.flight.position.clone() });
      return;
    }
    if (ship.station) {
      if (!sim.mission.done) stationLost(); // once held, it stays held (see holdStation)
      emit({ type: 'despawn', id: ship.id });
      return;
    }
    if (ship.violet) { // you, again: no kill, score, bounty or drop, for it comes as often as it likes
      emit({ type: 'despawn', id: ship.id });
      return;
    }
    if (ship.wing) {
      if (ship.brood) brood.fell(ship); // it will regrow: no wingman lost
      else if (!ship.fusion && !ship.spore && !ship.ofBase && !ship.guard) { // (the base's own are none of yours to lose) a wild creature leaves nothing behind
        const shot = by !== 'player' && ship.attackedAt === sim.time, gone = mateDown(ship);
        const unanswered = Boolean(gone) && aid.down(ship, shot && gone.how !== 'gotOut'); // they had called, and nobody came
        const pod = fetches() && gone?.how === 'burned';
        if (pod) rescue.drop(ship);
        emit({ type: 'wingDown', id: ship.id, callsign: ship.callsign, ...gone, ...(pod ? { pod } : {}), ...(unanswered ? { unanswered } : {}) }); // a taken one too: lost, and it pays nothing
        sim.wingLost++;
        if (ship.mate) callout('down', voices(), { who: ship.callsign, lost: ship, shot, unanswered }); // said by another
      } else if (by === 'player') { // one the Bloom fused is lost already (see fuseHost): it pays as a fusion
        sim.kills++;
        scoreKill(ship);
      } else if (by === 'wing') scoreWingKill(ship);
      emit({ type: 'despawn', id: ship.id });
      return;
    }
    sim.groundFight?.fell(ship, by);
    if (sim.groundFight && (by || front)) payForce(ship); // (a bombing run you earned is nobody's, and two armies' battle knows it)
    const wasPaid = paidFor(ship); // a part in a place already paid pays and drops nothing
    // A boss that is only its bodies (a Swarm) was killed as they were: its fall is that boss defeated, no kill of its own.
    const fall = Boolean(ROLE_STATS[ship.role].bodies);
    if (by === 'player') {
      defeat((ship.role === 'vehicle' && unitPage(ship.plan.design)) || ship.role, ship.side);
      if (!fall) {
        const f = player.flight;
        if (f.boosting) f.boost = Math.min(playerParams.boostMax, f.boost + sim.ship.slipstream * playerParams.boostMax); // Slipstream
        sim.kills++;
        if (ship.kit && !ship.pilot?.back) sim.elites[ship.role] = (sim.elites[ship.role] ?? 0) + 1;
        scoreKill(ship);
        yourKill(ship);
      }
    } else if (by === 'wing' && !fall) scoreWingKill(ship);
    if (by) {
      if (ship.kit) {
        if (!wasPaid) kitDrops(ship);
      } else if (!wasPaid && !ship.woken) dropFrom(ship); // a woken wreck dropped what it had as it first died
      if (ship.ace) {
        const credits = Math.round(bountyFor(sim.sector) * (by === 'wing' ? WING_BOUNTY : 1));
        sim.bounty += credits;
        sim.acePaid += credits;
        emit({ type: 'bounty', name: ship.ace, credits, by });
      } else if ((ship.taken?.from ?? ship.side) === 'rogue' && !ship.fenced && !ship.mount && !wasPaid) { // a part (a Reaver's plate) is its host's: none of its own, nor what is paid for already; a rogue a rider took is still a rogue
        rogueBounty(ship, by);
        if (sim.gangs?.isHauler(ship)) { // stopped with its load aboard: what a freighter saved pays
          const load = rescueFor(sim.sector ?? 1);
          sim.rescue += load;
          emit({ type: 'haulerStopped', id: ship.id, credits: load, pos: ship.flight.position.clone() });
        }
      }
    }
    spillHoard(ship); // whoever destroyed it, what it took comes back

    emit({ type: 'despawn', id: ship.id });
    for (const dome of sim.domes) powerLost(dome, ship.id); // its line goes dark; its dome falls with its last (see stepDomes)
    if (ship.role === 'airfield') sim.airfield.fell();
    if (ship.role === 'reactor') sim.yards?.fell(ship);
    if (ship.objective && sim.objective) targetDown(ship);
    if (ROLE_STATS[ship.role].brood) broods.push({ ship, role: ROLE_STATS[ship.role].brood, count: BROOD }); // it bursts at the next hatch
    const host = ship.mount?.host;
    if (host) for (const p of host.parts) {
      if (p.mount.under === ship) p.hidden = false; // a plate's fall bares the gland under it
      if (p.mount.on === ship) destroy(p, null); // a Guard's mirrors go down with it
    }
    // A guard blew: its share of GUARD_TEARS (its part of those that guard with it, see stages.js), or a frame of launch doors its own.
    if (host?.alive && guarding(host, ship)) tearHull(host, by, ship.flight.position, ship.mount.door !== null ? blowFrame(host, ship, emit) : GUARD_TEARS / host.parts.filter((p) => guarding(host, p)).length); // the fallen among them
    if (host?.alive && host.role === 'ghost') tearHull(host, by, ship.flight.position, GHOST_TEARS);
    if (host?.alive && host.role === 'greatgate') gateLoses(host, ship, by);
    if (host?.alive && host.role === 'devilfish') tearHull(host, by, ship.flight.position, RAY_TEARS);
    if (host?.split?.bodies.includes(ship) && host.alive) bodyDown(host, ship, by);
    for (const part of ship.parts ?? []) destroy(part, null); // a host's parts go down with it, unscored
    if (ship === sim.boss) bossDown(ship);
    if (ship === sim.courier) courierDown(ship);
    if (host?.capital) capitalPartDown(host, ship, by);
  }

  /**
   * Part `part` of capital ship `cap`'s is down, by `by`: its engines' share drives it, a bay takes the fighters aboard
   * it down with it (see bayLost) and its twin burns with it, unscored, a terrace battery jams the doors it guards open
   * (see capitaldoors.js), a section whose steps are all done falls (in a raid it rolls the ship), and the part that
   * cripples it (see capitalraid.js crippled) says so, and counts it defeated if it was yours (as a boss's kill does).
   */
  function capitalPartDown(cap, part, by) {
    if (cap === sim.crescent) return void crescents.partDown(cap, part, by);
    if (cap.flagship) return void cruisers.partDown(cap, part, by);
    if (cap.sat) return void rivalSat.partDown(cap, part, by);
    if (cap.rogue) return void rogueCruisers.partDown(cap, part, by);
    if (cap.leads) return void waveCruisers.partDown(cap, part, by);
    if (!cap.alive) return; // broken up: its parts went down with it
    cap.drive = driveOf(cap);
    cap.hive?.down(part);
    for (const door of part.mount.doors ?? []) jamDoor(cap, door);
    const fleet = fleetOf(cap);
    if (part.role === BAY && fleet && !part.mending) bayLost(fleet, part); // one under repair held nobody
    if (by === 'player' && fleet?.commander) broke(fleet.commander, sim.time);
    if (part.burnt) return; // a twin's: the part it burnt with does the rest
    if (part.mount.twin !== null) {
      for (const p of cap.parts) {
        if (!p.alive || p.mount.twin !== part.mount.twin) continue;
        p.burnt = true;
        destroy(p, null);
      }
    }
    const shields = [...cap.shields], dark = [...cap.fallen];
    const fell = settle(cap);
    if (!cap.battle) {
      cap.roll += fell * SECTION_ROLL;
      for (const s of shields) if (!cap.shields.has(s)) emit({ type: 'sectionShield', capital: cap.id, section: s });
      if (!crippled(cap)) { // the last to fall is the clear's to say
        for (const s of cap.fallen) if (!dark.includes(s)) emit({ type: 'sectionDark', capital: cap.id, section: s, name: cap.plan.sections[s].name, count: cap.fallen.size });
      }
    }
    if (cap.crippled || !crippled(cap)) return;
    cap.crippled = true;
    if (raid?.cap === cap) raid.follow = raid.follower; // where the finisher opens: one follows you in
    if (by === 'player' && !cap.battle) defeat(cap.design); // a battle's capital counts once destroyed (fleet battles PR 4), never crippled
    emit({ type: 'capitalCrippled', id: cap.id, design: cap.design, by, pos: cap.flight.position.clone() });
  }

  /** Whether `boss`'s last body has yet to show itself (see embody). */
  const oneMore = (boss) => Boolean(boss.split.last) && boss.split.bodies.at(-1).role !== boss.split.last;

  /** A body of `boss`'s is down, by `by`: its hull is what is left of theirs, and its last body takes it down, where it fell. */
  function bodyDown(boss, body, by) {
    if (oneMore(boss) || boss.split.bodies.some((b) => b.alive)) return void poolBodies(boss);
    boss.dmg.hull = 0;
    boss.flight.position.copy(body.flight.position);
    destroy(boss, by);
  }

  /** `boss`'s hull is its bodies', summed, and its phase follows it. */
  function poolBodies(boss) {
    boss.dmg.hull = pooledHull(boss.split.bodies) + (oneMore(boss) ? ROLE_STATS[boss.split.last].hull * sim.difficulty.hull : 0);
    if (boss.dmg.hull > 0) updatePhase(boss); // the last body's fall is its end, not a phase
  }

  /** A body that hardens and seals has lost hull: each mark of its own it reaches seals it, as a boss's (see staying.js). */
  function sealAtMark(body) {
    const s = body.dmg.staying;
    if (!s || body.dmg.hull <= 0) return;
    const phase = 1 + s.marks.filter((m) => body.dmg.hull <= m * s.full).length;
    if (phase <= body.phase) return;
    body.phase = phase;
    sealHull(body);
  }

  /** `ship`'s hull (a boss's, a body's) takes nothing for a while, and says so. */
  function sealHull(ship) {
    seal(ship.dmg.staying);
    emit({ type: 'bossSeal', id: ship.id, role: ship.role, pos: ship.flight.position.clone(), radius: ship.radius });
  }

  /**
   * How destroyed `ship` breaks up (see wreck.js), for its `explode` event: its pose and velocity (a part's, its boss's)
   * and its cells, each `{ seed, center, hulk }` in its own frame. A big wreck keeps its cells of largest reach as
   * hulks, each a sphere of HULK_FILL of its reach, drifting with HULK_MOMENTUM of the ship's velocity plus HULK_KICK
   * outward; one that would be born on a living ship (which it would crash into) stays a chunk, though a boss's own
   * parts, which go down with it (see bossDown), never stop it. Past MAX_WRECK_HULKS the oldest start their fade. In a
   * fleet battle it keeps none: a big ship's wreck `stays`, scenery nothing meets, burning where it fell (see render/wreckage.js); so
   * does an attacker's vehicle's and dropship's, which `lies` on the ground, or comes down on it, that far under its middle. One shot down over a battle `falls` so, burning.
   */
  function breakUp(ship) {
    const f = ship.flight, velocity = (ship.mount?.host ?? ship).flight.velocity.clone();
    if (ship.role === 'greatgate') return { quaternion: f.quaternion.clone(), velocity, cells: [], stays: false, lies: null }; // it stands where it broke open (gateWreck)
    if (ship.ofGarage) return { quaternion: f.quaternion.clone(), velocity, cells: [], stays: false, lies: null }; // it lies there as it is, burnt out (render/base/driving.js)
    if (ship.plan.breaks) return { ...fallApart(ship), quaternion: f.quaternion.clone(), velocity };
    const kind = wreckClass(ship, !terrain), { falls } = ship, lies = ship.role === 'vehicle' || ship.lander ? ship.plan.foot : falls ? ship.radius * 0.35 : null, stays = lies !== null || (battle !== null && kind === 'big');
    const cells = cutPlan(ship.plan, wreckRng, WRECK_CHUNKS[kind]).map((c) => ({ ...c, hulk: null }));
    const keep = [...cells].sort((a, b) => b.reach - a.reach).slice(0, stays ? 0 : WRECK_HULKS[kind]);
    const ships = keep.length ? shipsHere().filter((s) => s.alive && s.mount?.host !== ship) : [];
    for (const cell of keep) {
      const pos = cell.center.clone().applyQuaternion(f.quaternion).add(f.position);
      const radius = cell.reach * HULK_FILL;
      if (ships.some((s) => pos.distanceTo(s.flight.position) < radius + s.radius * COLLIDE_SCALE)) continue;
      const out = pos.clone().sub(f.position);
      const vel = velocity.clone().multiplyScalar(HULK_MOMENTUM).addScaledVector(out.lengthSq() > 1e-9 ? out.normalize() : out, HULK_KICK);
      cell.hulk = createHulk({ pos, vel, radius, life: HULK_LIFE[kind], side: ship.side });
      cell.hulk.whole = cells; // one ship's wreck: one thing to a close call
      wreckHulks.push(cell.hulk);
    }
    crowdWrecks();
    if (keep.length) rebuildObstacleGrid();
    return { quaternion: f.quaternion.clone(), velocity, cells, stays, lies, ...(falls && { falls }), ...(ship.lasting && { lasting: true }) };
  }

  /** Past MAX_WRECK_HULKS hulks the oldest go. */
  function crowdWrecks() {
    const fading = wreckHulks.filter((w) => !w.claimed); // a hulk the Bloom is claiming lasts its creep (see beginClaim)
    const over = wreckHulks.length - MAX_WRECK_HULKS;
    for (let i = 0; i < Math.min(over, fading.length); i++) fading[i].life = Math.min(fading[i].life, HULK_FADE);
  }

  /** Warship `ship` begins to fall apart (see breakup.js), its pieces solid: its `fall`, and no chunks. */
  function fallApart(ship) {
    const fall = createFall(ship, sim.time, wreckRng), ships = shipsHere().filter((s) => s.alive && s.mount?.host !== ship);
    const hulks = fallHulks(ship, fall, (pos, radius) => !ships.some((s) => pos.distanceTo(s.flight.position) < radius + s.radius * COLLIDE_SCALE));
    for (const h of hulks) {
      h.whole = hulks; // one ship's wreck: one thing to a close call
      wreckHulks.push(h);
    }
    crowdWrecks();
    rebuildObstacleGrid();
    falling.push({ ship, fall });
    return { cells: [], stays: false, fall };
  }

  // Wrecks waking (the creature expansion, §1; see wake.js). A ship that dies where the Bloom is, while a wave is
  // fought, is noted as it breaks up (noteClaim), and its claim begins at the next stepClaims: a husk, the Bloom's
  // growth, stands where it died (a small ship's, its chunks visual) or rides the largest hulk of its wreck (a big
  // ship's), creeping for WAKE_TIME; then the wreck rises as a fusion of what it was (rise). Shot away first (any
  // fire may), it is stopped, and the wreck under it goes with it (stopClaim). At most WAKE_CAP claims a sector
  // (`sim.wakes`); a debug clearance (raze) leaves none, and the debug key's wreck (wakeWreck) is claimed anywhere in
  // space.
  const claims = []; // the claims noted this step, begun at the next stepClaims: { ship, as, hulk, pos, quaternion, wave }
  let razing = false, forced = false;

  /** Dead `ship` (its wreck `wreck`, see breakUp) is noted for the Bloom to claim, if it may wake here and now: whether it was. Over your base nothing wakes but what its Crescent hauls. */
  function noteClaim(ship, wreck) {
    if (sim.crescent?.alive || razing || terrain || sim.baseFight?.by === 'bloom' || (!forced && (sim.wakes >= WAKE_CAP || !wakesIn(sim.territory, sim.phase)))) return false;
    const as = wakeAs(ship);
    if (!as) return false;
    const hulks = (wreck?.cells ?? []).map((c) => c.hulk).filter(Boolean);
    const hulk = hulks.length ? hulks.reduce((a, b) => (b.radius > a.radius ? b : a)) : null;
    sim.wakes++;
    claims.push({ ship, as, hulk, pos: ship.flight.position.clone(), quaternion: ship.flight.quaternion.clone(), wave: sim.phase === 'wave' ? sim.waveIndex : null });
    return true;
  }

  /**
   * Claim `c` begins: its husk spawns, the Bloom's, gunless and held in place, HUSK_SHARE of the toughness the wreck
   * would rise with. On a hulk it is HUSK_OVER the hulk's sphere (a shot meets the growth first) and the hulk is the
   * Bloom's (flesh: no Reaver strips it) and `claimed` (it outlasts a crowd of wrecks' fade, see breakUp); a hulk
   * stripped or gone before the claim begins wakes nothing (its slot comes back). It rises without the bounty rings
   * it wore: it carries no bounty now.
   */
  function beginClaim(c) {
    const { ship, as, hulk } = c;
    if (hulk && (hulk.stripped || !hulk.alive)) {
      sim.wakes--;
      return;
    }
    const h = growOn({ of: ship.id, as, hulk, plan: ship.plan, palette: ship.wing ? null : ship.palette, look: ship.look ?? ship.id, radius: ship.radius, pos: hulk ? hulk.pos.clone() : c.pos, quaternion: c.quaternion, wave: c.wave });
    if (hulk) Object.assign(hulk, { side: 'bloom', claimed: true });
    emit({ type: 'wakeClaim', id: h.id, of: ship.id, pos: h.flight.position.clone(), big: hulk !== null, callsign: ship.wing ? ship.callsign : null });
  }

  /** The Bloom's growth stands on a wreck, at `pos`: of ship `of`, `radius` big, to rise as `as` in its own hull (`plan`), paint and look; on `hulk`, or null. Its husk. */
  function growOn({ of, as, hulk, plan: body, palette: paint, look, radius: size, pos, quaternion, wave }) {
    const grown = fusionStats(as.role, as.host);
    const dmg = createDamageable({ hull: HUSK_SHARE * WAKE_HULL * (grown.hull + grown.flesh) * sim.difficulty.hull });
    const radius = hulk ? hulk.radius * HUSK_OVER : size * HUSK_SIZE;
    const plan = growthPlan(createRng(look).fork('growth'), radius);
    const palette = pickPalette(createRng(look).fork('growth paint'), 'creature', 'husk');
    const h = makeShip('husk', plan, palette, ROLE_STATS.husk.flight, dmg, pos, quaternion, { side: 'bloom', class: 'creature' });
    // What it claims: the dead ship's id, the hulk it rides (or null), what it rises as, and its hull, paint and look.
    h.claim = { of, hulk, role: as.role, host: as.host, plan: withoutBounty(body), palette: paint, look, hauled: false, shutIn: false }; // `hauled`: on the Crescent's line, `shutIn`: inside it (see crescent.js)
    Object.assign(h, { fusion: null, erratic: null, wave, look, hidden: false, elite: false });
    sim.enemies.push(h);
    emit({ type: 'spawn', ship: h });
    return h;
  }

  /**
   * The claims a step on: those noted begin, each husk rides its hulk and creeps, and rises at full. A hulk gone from
   * under its husk (crushed, eaten) wakes nothing: the husk goes quietly and its slot comes back, as a hulk stripped
   * before its claim began gives its own.
   */
  function stepClaims(dt) {
    for (const c of claims) beginClaim(c);
    claims.length = 0;
    for (const h of sim.enemies) {
      if (!h.alive || h.role !== 'husk' || h.claim.hauled) continue;
      const { hulk } = h.claim;
      if (hulk && !hulk.alive) {
        h.alive = false;
        sim.wakes--;
        emit({ type: 'despawn', id: h.id });
        continue;
      }
      if (hulk) {
        h.flight.position.copy(hulk.pos);
        h.flight.velocity.copy(hulk.vel);
      }
      h.ai.creep = Math.min(1, h.ai.creep + dt / WAKE_TIME);
      if (h.ai.creep >= 1 - 1e-9) rise(h);
    }
  }

  /**
   * Husk `h`'s wreck rises: the husk and its hulk go, and a fusion of what it claimed takes their place, in the dead
   * ship's own hull captured (fusion.js capture; a wingman's or a rival's overgrown, in its own paint), at WAKE_HULL of
   * its fused toughness, `woken` (it never wakes again) and of the husk's wave. No pilot, kit, elite or bounty comes
   * back: a named pilot's fate was settled as they fell.
   */
  function rise(h) {
    const c = h.claim;
    h.alive = false;
    if (c.hulk?.alive) removeHulk(c.hulk);
    const e = wokenShip(c, h.flight.position.clone(), h.flight.quaternion.clone(), h.flight.velocity, h.wave);
    emit({ type: 'wakeRise', id: e.id, of: c.of, husk: h.id, pos: h.flight.position.clone() });
    emit({ type: 'despawn', id: h.id });
  }

  /** The ship claim `c` wakes as, at `pos`, of wave `wave`. */
  function wokenShip(c, pos, quaternion, velocity, wave) {
    const e = addEnemy(c.role, pos, quaternion, c.look, { host: c.host, body: c.plan, paint: c.palette });
    for (const k of ['hull', 'hullMax', 'flesh', 'fleshMax', 'fleshRate']) e.dmg[k] *= WAKE_HULL;
    e.flight.velocity.copy(velocity);
    e.woken = true;
    e.elite = false;
    e.wave = wave;
    return e;
  }

  /** Husk `h` is destroyed, by `by` (see destroy): its claim is stopped, the wreck under it gone too; it pays nothing. */
  function stopClaim(h, by) {
    if (h.claim.hulk?.alive) removeHulk(h.claim.hulk);
    emit({ type: 'wakeStop', id: h.id, of: h.claim.of, pos: h.flight.position.clone(), by });
    emit({ type: 'despawn', id: h.id });
  }

  /** Wreck hulk `w` is gone at once: its growth rose from it, or was shot away with it. */
  function removeHulk(w) {
    w.alive = false;
    wreckHulks.splice(wreckHulks.indexOf(w), 1);
    rebuildObstacleGrid();
  }

  /**
   * The wreck hulks a step on: drifting, slowing by HULK_DRAG, their spheres shrinking over their last HULK_FADE, gone
   * at none left; a warship's ride its pieces, its blasts going off as it falls (see breakup.js); the obstacle grid follows them while any last (see step).
   */
  function stepWrecks(dt) {
    for (let i = falling.length - 1; i >= 0; i--) {
      const { ship, fall } = falling[i];
      const blast = (pos, size) => emit({ type: 'explode', pos, size, id: -1, role: ship.role });
      if (ship.role === 'barge') lastBursts(ship.ai.block, sim.time, blast);
      if (stepFall(ship, fall, sim.time, blast)) continue;
      falling.splice(i, 1);
      if (!ship.turns) continue;
const at = new Vector3(), turn = new Quaternion();
      piecePose(fall, 0, sim.time, at, turn);
      at.add(new Vector3(...ship.plan.falls.at[0]).sub(fall.pieces[0].center).applyQuaternion(turn)); // where a destroyer breaks in two
      blastShips([player, ...sim.wing, ...sim.enemies.filter((e) => !e.mount)], at, LAST_BLAST.radius, LAST_BLAST.damage, null);
    }
    if (!wreckHulks.length) return;
    const drag = Math.exp(-HULK_DRAG * dt);
    for (let i = wreckHulks.length - 1; i >= 0; i--) {
      const h = wreckHulks[i];
      h.life -= dt;
      if (h.life <= 0) {
        h.alive = false;
        wreckHulks.splice(i, 1);
        continue;
      }
      if (h.piece) rideHulk(h, sim.time, dt);
      else {
        h.pos.addScaledVector(h.vel, dt);
        h.vel.multiplyScalar(drag);
      }
      h.radius = hulkRadius(h);
    }
    gridMoved = true;
  }

  /**
   * One more `id` destroyed by the player, when it is one of the encounters (a boss's parts are not); a shared raider
   * role's counted for `side` too, when that side built it (a fusion's side, the Bloom, builds none: it wakes another's).
   */
  function defeat(id, side = null) {
    if (!isEncounter(id)) return;
    sim.defeated[id] = (sim.defeated[id] ?? 0) + 1;
    if (SIDE_ROLES.has(id) && buildersOf(id).includes(side)) sim.sideDefeats = addSideCounts(sim.sideDefeats, { [side]: { [id]: 1 } });
  }

  /**
   * A ground target is down, by whatever destroyed it: one fewer left, and with the last the objective is done and
   * pays its bonus (see objectiveDone).
   */
  function targetDown(ship) {
    const o = sim.objective, n = sim.landing?.worth(ship) ?? 1;
    if (o.lost || n === 0) return;
    o.left -= n;
    emit({ type: 'targetDown', role: ship.role, left: o.left, total: o.total, pos: ship.flight.position.clone() });
    if (o.left === 0) objectiveDone();
  }

  /** What `n` escaped vehicles take off the surface bonus: their share of its targets at the start, rounded. */
  const escapedShare = (n) => Math.round((SURFACE_BONUS * sim.sector * n) / sim.objective.total);

  /**
   * The surface's last target is down or escaped (see escape): the objective is done, and pays SURFACE_BONUS × the
   * sector less the share its escaped vehicles took (`deduction`: escaped ÷ its targets at the start, rounded).
   */
  function objectiveDone() {
    const o = sim.objective;
    o.done = true;
    o.deduction = escapedShare(o.escaped);
    o.bonus = SURFACE_BONUS * sim.sector - o.deduction;
    sim.score += o.bonus;
    emit({ type: 'objectiveDone', bonus: o.bonus, deduction: o.deduction });
  }

  /**
   * Low flight: under LOW_HEIGHT over the surface (the liquid's, over a sea or lava) at over LOW_SPEED of top speed.
   * Each full second of it pays LOW_POINTS × the combo and keeps a running combo from running out; it is announced
   * when it starts and stops, and a part second is lost when it stops.
   */
  function stepLowFlight(dt) {
    const low = sim.low, f = player.flight;
    const on = player.alive && f.position.y - terrain.surfaceAt(f.position.x, f.position.z) < LOW_HEIGHT
      && f.velocity.length() > LOW_SPEED * playerParams.maxSpeed;
    if (on !== low.on) {
      low.on = on;
      low.time = 0;
      emit({ type: 'lowFlight', on });
    }
    if (!on) return;
    low.time += dt;
    if (low.time < 1) return;
    low.time -= 1;
    sim.score += LOW_POINTS * sim.combo;
    if (sim.comboTimer > 0) sim.comboTimer = COMBO_WINDOW;
  }

  /**
   * A boss's hull loses `share` of its maximum at `at`, past the shield, the armour, any breach and the hardening (not
   * its floor, nor its next phase mark); a sealed hull's comes off as the seal ends.
   */
  function tearHull(host, by, at, share) {
    const d = host.dmg, tear = share * d.hullMax;
    if (d.staying?.seal > 0) d.staying.torn += tear;
    else loseHull(d, tear);
    emit({ type: 'hit', targetId: host.id, pos: at.clone(), shield: false, effect: null, cls: host.class });
    if (d.dead) destroy(host, by);
    else updatePhase(host);
  }

  /**
   * The boss's phase follows its hull; each new one is announced, sheds (unscored) its parts of the role it `shed`s, and
   * seals a boss's hull (see staying.js; a plain enemy of its role has nothing to seal), unless it `shatters`, which it
   * does in its seal's place, or `opens` there (the Gate, whose hull is hurt through every change), or it is only `staged` there (a show's), or it is in several bodies, which seal at their own
   * marks (see sealAtMark). What is left of a stage that has ended (see
   * boss.js BOSS_FORMS) goes with it: it tears nothing off the hull, as it guards no more, and pays you as your kill.
   */
  function updatePhase(boss, staged = false) {
    const phase = phaseReached(boss);
    if (phase <= boss.phase) return;
    boss.phase = phase;
    emit({ type: 'bossPhase', role: boss.role, phase });
    if (boss.dmg.staying && !staged && !phaseOf(boss).shatters && !phaseOf(boss).opens && !boss.split) sealHull(boss);
    const shed = phaseOf(boss).shed;
    if (shed) for (const p of boss.parts) if (p.role === shed) destroy(p, null);
    for (const p of boss.parts) if (p.mount.stage && p.mount.stage < phase) destroy(p, staged ? null : 'player');
    if (boss.plan.bared && phase >= (boss.plan.bareAt ?? BOSS_PHASES[boss.role].length)) boss.hull = hullOf({ boxes: boss.plan.bared }); // what is left of it with its prow gone
  }

  /** The boss's hull, or a body's, a step on (see staying.js): as its seal ends, what its guards tore meanwhile comes off, and may bring its next phase. */
  function stepStay(ship, dt) {
    const s = ship.dmg.staying;
    if (!stepStaying(s, dt)) return;
    const { torn } = s;
    s.torn = 0;
    emit({ type: 'bossUnseal', id: ship.id, torn: torn > 0 });
    if (torn === 0) return;
    loseHull(ship.dmg, torn); // never its last: a hull just sealed has more than all its guards tear
    updatePhase(ship); // only a boss has guards that tear
  }

  /**
   * The boss is down, its parts with it (see destroy): so are the eggs an ovarch has in flight, unhatched, its
   * globs and its acid, on you as well, a Devilfish's light on any of you, a Storm Fort's balls of lightning, and its parts' blades; its hull breaks up. (The director clears the sector.)
   */
  function bossDown(boss) {
    sim.cloud.clear();
    player.acid = 0;
    if (boss.role === 'devilfish') {
      for (const s of [player, ...sim.wing]) s.dmg.clung = 0;
      sim.projectiles.forEachActive((b) => { b.clings = 0; }); // nor does what it still has in the air leave any
    }
    const parts = new Set(boss.parts.map((p) => p.id));
    sim.ordnance.forEachActive((o) => {
      if ((boss.role === 'arsenal' || o.drum) && o.kind === 'missile' && o.source === boss.id) o.target = null; // its missiles and torpedoes, and a prison barge's rockets, lose you, and fly on
      const own = (o.kind === 'egg' || o.kind === 'glob' || o.kind === 'mine' || o.ball) ? o.source === boss.id : o.kind === 'blade' && parts.has(o.source);
      if (!own) return;
      emit({ type: 'ordnanceHit', targetId: null, pos: o.pos.clone() });
      sim.ordnance.kill(o);
    });
    if (!boss.plan.breaks && boss.role !== 'greatgate') for (const z of [-0.6, 0, 0.6]) { // bow, middle and stern; a warship's go off as it falls, and the Gate's as it opens
      const at = new Vector3(0, 0, z * boss.radius);
      emit({ type: 'explode', pos: hullPoint(boss, at, at), size: boss.radius * 0.2, id: -1, role: boss.role });
    }
    if (boss.role === 'ironmaw') ironmawEnds(boss);
    if (boss.role === 'greatgate') sim.gateWreck = breakOpen(boss, gateIo);
    for (const e of sim.enemies) if (e.role === 'stormrod' || e.onStrip?.host === boss) destroy(e, null); // what stands on its deck burns with it
    if (boss.role === 'organ') guardsEnd(boss.ai.bay.guards);
    if (boss.role === 'barge') guardsEnd(sim.enemies.filter((e) => e.carrier === boss.id));
    if (boss.role === 'ghost') endFalses(boss, falseIo.gone);
    sim.boss = null;
    callout('bossDown', voices(), { enemy: boss });
  }

  /** An Organ's guards, or a prison barge's waves, go down with it: those on their rails at once, the rest dark where they fly, each to burst in its turn over the next GUARDS_LAST seconds (see stepOrphans). */
  function guardsEnd(guards) {
    const flying = guards.filter((g) => g.alive && !g.mount);
    for (const g of guards) if (g.alive && g.mount) destroy(g, null);
    flying.forEach((g, i) => {
      Object.assign(g, { stun: Infinity, disarmed: true });
      orphans.push({ ship: g, at: sim.time + (GUARDS_LAST * (i + 1)) / flying.length });
    });
  }
  /** Of guards left dark by the fall of what they guarded, those whose turn has come burst, unscored. */
  function stepOrphans() {
    while (orphans.length > 0 && orphans[0].at <= sim.time) destroy(orphans.shift().ship, null);
  }

  /** An Ironmaw's end: its rail fires wild, away from you and hurting nothing, and its furnace bursts out of its open bow. */
  function ironmawEnds(boss) {
    const from = gunPoint(boss, 0, new Vector3()), way = from.clone().sub(player.flight.position).normalize().addScaledVector(upOf(boss.flight.quaternion, _up), 0.8).normalize();
    emit({ type: 'beam', from, to: from.clone().addScaledVector(way, RAIL.reach), owner: 'enemy', heavy: true });
    emit({ type: 'explode', pos: mawOf(boss, new Vector3()), size: boss.radius * 0.25, id: -1, role: boss.role });
  }

  /** What burns `ship` or presses on it this step, from the way `from`: it lands nowhere, a little at a time. */
  const burn = (ship, amount, from, pastShield = false) => hurt(ship, amount, null, from, null, null, -1, 1, pastShield, null, true);

  let hadHost = false; // whether the slug that hurts a pod in its seat now has hurt the ship it is seated on already

  /**
   * Damage a ship. `fromDir` points from the ship toward the source (used for the player's hit flash). `by` is the side
   * that dealt it (see destroy). `kind` is the weapon's kind of damage (see matchups.js), null for untyped damage,
   * met by the ship's shield and then its class (yours, your wing's and the freighter's your side's: see makeShip;
   * none for an unaligned pilot, so untyped). `source` is the id of the ship that fired it
   * (-1: none), which a wingman remembers as its attacker. The player's damage to a breached enemy is multiplied by its
   * breach. A shut
   * barbshell's shell (see shut) takes SHELL_TAKES of any damage, and the hit reads weaker for it. A covered gland
   * takes none: the hit lands on the plate over it, as one on a boss's shut part (see boss.js isShut) lands on its
   * hull; one on its weak point, a part that passes its hits on, does `weak` times as much to its hull. An Organ's sound goes `pastShield`: past an aegis bubble too. A capital's part under its ring's shield (see capitalraid.js
   * shielded), and a bay behind its door anything but open (behindDoor), takes none: in a fleet battle what keeps it closed takes the
   * hit in its place (keeperOf). A jammed gear takes none, and one a
   * hit would break jams what it drives instead (see jamGear). `vel`: the way a bolt, a missile, an arc's leap or a flare flew as it met it, for the piece its line goes on through (see losePiece); a blast's or a beam's is from whoever fired it. `burns`: it is no blow, so no plate bolted
   * on you takes any of it (see burn).
   */
  function hurt(ship, amount, hitPos, fromDir, by, kind = null, source = -1, weak = 1, pastShield = false, vel = null, burns = false, shot = null) {
    if (!ship.alive || arriving(ship) || ship.claim?.shutIn) return; // nothing hurts a ship still jumping in, nor a wreck shut in the Crescent
    if (ship.sat && !(ship = rivalSat.struck(hitPos))) return; // on its hull: what stands nearest of what it is broken by takes it
    if (ship.onStrip?.host === sim.crescent && sim.crescent) amount *= IN_THE_GATE;
    if (sim.crescent && (ship === sim.crescent || ship.mount?.host === sim.crescent) && isSpent(sim.crescent)) amount *= BURNS.opens;
    if (ship.falseOf) return void falseIo.gone(ship, 'torn');
    if (BY_ITSELF.has(source) && !pack.mayHit(ship)) return; // nothing that fires by itself takes a challenge, quarter or one on one from you
    if (ship === player && source >= 0 && by === null) { // who is shooting at you, whatever it takes (a guardian's charge)
      sim.hurtYou.by = source;
      sim.hurtYou.at = sim.time;
    }
    if ((ship === player && unhit()) || outOfPhase(ship, sim.time)) return;
    if (ship.seatedOn && !sweep && !hadHost) hurt(ship.seatedOn, amount, hitPos, fromDir, by, kind, source, weak, pastShield, vel, burns); // a pod in its seat on the Crescent (spacepods.js): no shot at one is lost on the ship; a blast's: strike
    if ((lastWatch ?? starFight)?.foe === ship && sim.mission.done) return; // beaten: nothing hurts him any more, nor the Starwake
    if (ship.guarding) {
      const takes = postTakes(ship, vel, fromDir ?? shooterPos(by, source)?.clone().sub(ship.flight.position) ?? null);
      amount *= takes;
      if (takes < 1 && ship.wing) sim.guardHelp?.struck();
      else if (takes < 1 && by === 'player') lastWatch.met();
    }
    if (ship.wing && ship.side === player.side && pilotShips.has(source)) amount *= RIVAL_ON_MATE;
    const { groundFight } = sim;
    if ((front ? groundFight?.ended : groundFight?.over === 'won') && groundFight.holds(ship)) return; // it is held, or a battle on the ground is decided: nothing of it breaks any more
    if (lighting && ship.freighter && sim.mission.fired !== null) return; // the beacon is lit: nothing takes its tender any more
    if (ship.stand?.kind === 'tower') amount *= towerFire(attackers.get(source), sim.time);
    const baseShip = by === 'wing' && sim.baseFight !== null && sim.baseFight.ships.has(source); // one of the base's own ships: what it destroys pays nothing, as with its guns
    if (baseShip) by = null;
    if (groundFight && by === 'player') groundFight.mark(ship);
    else if (by === 'wing' && sim.baseFight?.sat) sim.baseFight.sat.hit(ship);
    else if ((beacon || wound || standoff) && ourFire(by)) provoke(ship, sim.time);
    else if (groundFight && by === null && source >= 0) amount *= groundFight.takes(ship, source); // your side's guns: they hit what you have shot harder
    if (ship.struckHull) amount = ship.struckHull(amount, hitPos, vel, fromDir, by, source, kind); // rockets on their rails, coils on a back (see vehicles.js)
    if (duel && ship.side === player.side && pilotShips.has(source)) amount *= DUEL.fire;
    if (by === 'wing' && ship.fenced && sim.home?.allies.has(source)) return; // your capital's allies never hurt the boss or its adds, even with a shot still flying once they have gone
    if (covered(ship)) {
      hurt(ship.mount.under, amount, hitPos, fromDir, by, kind, source);
      return;
    }
    if (mini()?.has(ship) && !mini().takes(ship, by, amount)) {
      if (hitPos) emit({ type: 'hit', targetId: ship.id, pos: hitPos.clone(), shield: false, effect: closedBy(sim, ship) ?? 'weak', cls: ship.class });
      return;
    }
    if (isShut(ship)) { // shut away, it is hull
      hurt(shutInto(ship), amount, hitPos, fromDir, by, kind, source);
      return;
    }
    const relay = ROLE_STATS[ship.role]?.relay;
    if (relay !== undefined) { // a part that never dies: a Carrier's bridge passes its hull all of it
      hurt(ship.mount.host, amount * relay, hitPos, fromDir, by, kind, source, ROLE_STATS[ship.role].weak);
      return;
    }
    const passes = ship.mount && !strays(ship) && ROLE_STATS[ship.role]?.passes;
    if (passes) { // a part that breaks, and passes its host a share besides (an Ironmaw's launcher)
      hurt(ship.mount.host, amount * passes, hitPos, fromDir, by, kind, source);
      if (!ship.alive) return;
    }
    const keeper = keeperIn(ship);
    if (keeper) { // closed, what keeps it so takes the hit
      const was = layersOf(keeper), ringed = shielded(ship);
      hurt(keeper, amount, null, fromDir, by, kind, source);
      const worn = layersOf(keeper) < was;
      if (hitPos) emit({ type: 'hit', targetId: ship.id, pos: hitPos.clone(), shield: ringed && worn, effect: worn ? null : 'weak', cls: ship.class });
      return;
    }
    if (ship.role === 'clamp') amount *= clampTakes(ship);
    const finisher = isFinisherPart(ship), striker = battle?.ships.get(source);
    if (ship.mount?.host.battle && by !== 'player' && (finisher || (!striker?.bomber && !(weighty && striker?.attacks && strikesPart(striker, ship)) && !pilotShips.has(source) && !mateShips.has(source)))) { // in a battle only the ships that go for a capital's parts, a named pilot of either side, and you, break them; its finisher only you
      if (hitPos) emit({ type: 'hit', targetId: ship.id, pos: hitPos.clone(), shield: false, effect: 'weak' });
      return;
    }
    if (ship.mount?.host.hullBar && battle?.ships.get(source)?.extra) pierce(ship.mount.host.hullBar, amount);
    if (ship.mount?.host.battle && by === 'player' && !finisher && !ship.mount.host.flagship) amount *= YOUR_FIRE;
    if (ship.mount?.host.battle && battle.squad?.strikers.has(source)) amount *= STRIKER_FIRE;
    const { task } = ship.mount?.host ?? ship; // a fleet ship's own part (an Aegis's ring) is hit as it is
    if (task) {
      const shooter = by === 'player' ? player : shipOf(source);
      if (shooter?.task || battle?.ships.has(shooter?.of)) amount *= FLEET_FIRE;
      if (shooter) wasHit(task, shooter);
    }
    if (ship.ai?.hitBy !== undefined) ship.ai.hitBy = by === 'player' ? player.id : source; // an attacker's vehicle turns on a gun that hits it, and a rocket rack on you (see vehicles.js)
    if (ship.strike) ship.strike.hitBy = (by === 'player' ? player : shipOf(source)) ?? ship.strike.hitBy;
    const fleetShot = by === null && battle?.ships.get(source)?.friendly === true;
    if (fleetShot) by = 'wing'; // your fleet's damage is your side's, its kills paid in full (see scoreWingKill)
    else if (by === null && source >= 0 && allies.has(source)) by = 'wing'; // what a Bloom ability brought fights for you: its kills are the wing's, as a call's are
    if (ship.mount?.host.capital && shielded(ship)) { // its ring's emitters keep it from harm
      if (hitPos) emit({ type: 'hit', targetId: ship.id, pos: hitPos.clone(), shield: true, effect: 'weak' });
      return;
    }
    if (ship.mount?.host.capital && behindDoor(ship)) { // a bay behind its shut armoured door
      if (hitPos) emit({ type: 'hit', targetId: ship.id, pos: hitPos.clone(), shield: false, effect: 'weak' });
      return;
    }
    if (ship.digs) { // a digger in the ground (digger.js): what is heavy, or bursts by it, throws it out; right under it nothing else gets to it
      const heavy = weighty || bursts;
      if (ship.under && !heavy) {
        if (hitPos) emit({ type: 'hit', targetId: ship.id, pos: hitPos.clone(), shield: false, effect: 'sealed', cls: ship.class });
        return;
      }
      if (heavy) ship.thrown = true;
    }
    if (ship.jam > 0) { // a jammed gear
      if (hitPos) emit({ type: 'hit', targetId: ship.id, pos: hitPos.clone(), shield: false, effect: 'weak' });
      return;
    }
    if (by === 'player' && ship.mount?.host.capital && ship.role !== ENGINE) ship.mount.host.engaged = sectionOf(ship); // the section you are at
    if (ship.role === FORGE && ship.mount && sim.finisher.turnsAway(shooterPos(by, source))) { // the heat
      if (hitPos) emit({ type: 'hit', targetId: ship.id, pos: hitPos.clone(), shield: true, effect: 'weak' });
      return;
    }
    if (raid && ship.mount?.host === raid.cap && (by === 'player' || by === 'wing')) raiseAlarm(sectionOf(ship)); // an engine has none
    if (FLYERS.has(ship.role) && ourFire(by)) noteHarm(ship, by === 'player' ? player.id : source, amount, sim.time); // each goes for who hurts it
    if (ship.role === 'warden') {
      if (ourFire(by)) noteHarm(ship, by === 'player' ? player.id : source, amount, sim.time); // stopped or not, it turns to who shoots it
      if (ploughStops(ship, vel, fromDir)) {
        if (hitPos) emit({ type: 'hit', targetId: ship.id, pos: hitPos.clone(), shield: false, effect: 'sealed', cls: ship.class });
        return;
      }
    }
    if (ship.riot) amount = plateTakes(ship, amount, vel, fromDir ?? (hitPos && shooterPos(by, source)?.clone().sub(ship.flight.position)) ?? null); // one of a prison barge's riot line (what burns on it comes from nowhere)
    const typed = !kind || !ship.class ? UNTYPED : { shield: multiplier(kind, 'shield'), flesh: multiplier(kind, 'creature'), hull: multiplier(kind, ship.class) };
    const edge = by === 'player' ? sim.ship.shieldEdge : 1; // the Bloom's acid edge on a shield (see sides.js BLOOM_EDGE)
    const mult = edge === 1 ? typed : { ...typed, shield: typed.shield * edge };
    const shelled = shut(ship) ? SHELL_TAKES : ship.role === 'shutter' ? shutterTakes(ship, amount, vel, fromDir, sim.time, weighty) : ship.role === 'bulwark' ? plateShare(ship, vel, fromDir, weighty) : ship.role === 'skyguard' && weighty ? SKYGUARD.heavy : 1;
    const first = ship.dmg.shield > 0 ? typed.shield : ship.dmg.flesh > 0 ? typed.flesh : typed.hull; // the layer the hit lands on first, read by its matchup (the edge is no matchup)
    const sealed = ship.dmg.shield <= 0 && ship.dmg.staying?.seal > 0; // a boss's hull that nothing gets through
    const effect = sealed ? 'sealed' : effectOf(first * shelled);
    const warded = ship.wardedBy !== null; // it takes its warder's `takes` (see ward)
    const ghost = ship.role === 'ghost' ? ship : ship.mount?.host.role === 'ghost' ? ship.mount.host : null;
    if (ghost && (by !== null || source >= 0)) noteGhostHit(ghost, amount, source, sim.time, { landed: hitPos !== null, sweep });
    const armour = ship !== sim.boss || !isGuarded(ship) ? 1 : ship.role === 'stormfort' ? bubbleTakes(ship, shooterPos(by, source)) : BOSS_ARMOR; // on its hull alone in a fight in stages, on the whole hit in any other
    const boost = ship === player ? braced() * (starFight ? breachFactor(player.breach) : 1) : by === 'player' ? breachFactor(ship.breach) * reachFactor(ship) * lean(kind) * (ship.star?.opens ?? 1) : 1; // only the Starwake's missile breaches the player
    const dealt = amount * ship.wardTakes * (ship.form ? 1 : armour) * shelled * boost * plated(ship) * (ship.role === 'devilfish' && jointsOpen(ship) ? RAY.wrap.takes : ship.role === 'greatgate' ? gateHit(ship, hitPos) : 1);
    struckGlowing(ship, amount);
    const whole = dealt > 0 && kind && ROLE_STATS[ship.role]?.whole === kind ? ship.dmg.hullMax * 10 : dealt; // (one of this kind is enough for it)
    const passed = pastShield ? whole : soakBubble(ship, whole, mult.shield); // an aegis bubble over it takes the hit first
    const hullWas = ship.dmg.hull;
    let r = applyDamage(ship.dmg, passed, mult, (ship.form ? armour : 1) * weak, pastShield, ship === player ? capitalOwn.plated(hitPos, fromDir, burns) : ship.fits ? old.ship.plated(ship, hitPos, fromDir, burns) : ship.plates && hitPos ? platesMeet(ship, hitPos) : null);
    if (ship === player) r = capitalOwn.spare(r);
    else if (old && r.destroyed && !ship.mount && !ship.wing) r = old.ship.spare(ship, r);
    ship.hurtAt = sim.time;
    if (ship.star) ship.star.struck(r.hullDamage, hitPos !== null);
    else if (ship === player && kind === 'acid' && source === starFight?.foe.id) starFight.seared();
    if (ship.lander && r.destroyed) ship.lander.blow = passed / ship.dmg.hullMax; // (how hard: see stalkers.js BAIL)
    if (ship.lander && hitPos && r.hullDamage > 0 && !r.destroyed) tearLander(ship, hitPos, r.hullDamage, by, source);
    if (ship.ai?.walker && hitPos && r.hullDamage > 0 && !r.destroyed) {
      const torn = tearLeg(ship, hitPos, vel ?? _pieceFrom.copy(hitPos).sub(shooterPos(by, source) ?? ship.flight.position), r.hullDamage, by, source);
      if (torn) emit({ type: 'legTorn', id: ship.id, ...torn });
    }
    if (ship.pieces && hitPos && r.hullDamage > 0 && !r.destroyed) losePiece(ship, r.hullDamage, vel ? _pieceFrom.copy(hitPos).sub(vel) : shooterPos(by, source), hitPos, by, source, fleetShot);
    if (_shorn) emit({ type: 'pieceOff', id: ship.id, piece: _shorn.name, does: 'plate', points: r.destroyed ? 0 : payPart(ship, 'plate', by, source, fleetShot), pos: hitPos.clone(), by });
    if (_shorn && !told.bare && !ship.friendly && isBare(ship.plates, _shorn.side)) {
      told.bare = true;
      emit({ type: 'destroyerBare', id: ship.id, pos: ship.flight.position.clone() });
    }
    _shorn = null;
    const works = by === 'player' || by === 'wing' ? ship.stoodOn ?? ship.ai?.holds : null; // what stands on a gas giant's works, or guards it
    if (works) hurtOn(works, by === 'player' ? player.id : source, sim.time);
    if (ship.pair && ourFire(by)) Object.assign(ship.pair, { by: by === 'player' ? player.id : source, at: sim.time }); // whom the rest of a prison barge's elites turn on
    const guarded = ship.escorts ? ship : ship.mount?.host; // a hit on a Reaver's plate is a hit on it
    if (guarded?.escorts) breakOff(guarded, by, source);
    if (ship === sim.boss && ship.dmg.hull > 0) updatePhase(ship);
    if (sim.boss && sim.wing.length > 0 && (by === 'player' || by === 'wing') && (ship === sim.boss || ship.mount?.host === sim.boss)) noteHarm(sim.boss, by === 'player' ? player.id : source, r.shieldDamage + r.hullDamage, sim.time);
    if (sim.wing.length > 0 && (by === 'player' || by === 'wing') && mini()?.has(ship)) noteHarm(mini().core, by === 'player' ? player.id : source, r.hullDamage, sim.time);
    const of = ship.mount?.host;
    if (of?.battle && of.hullBar) noteHarm(of, by === 'player' ? player.id : source, r.shieldDamage + r.hullDamage, sim.time); // whom its extra wave goes for (see callWave)
    const { hurtBy } = of ?? ship, sum = hurtBy?.[by]; // the rogues' cruiser remembers what hurt it (see roguecruiserback.js)
    if (sum) hurtBy.last = kind;
    if (sum && kind) sum[kind] = (sum[kind] ?? 0) + r.shieldDamage + r.hullDamage;
    if (sim.waveCruiser && (of === sim.waveCruiser || ship === sim.waveCruiser) && (by === 'player' || by === 'wing')) noteHarm(sim.waveCruiser, by === 'player' ? player.id : source, r.shieldDamage + r.hullDamage, sim.time);
    if (ship === sim.crescent && ship.laden && ourFire(by)) ship.laden.yours += r.hullDamage; // (over your base: your own harm hurries its pods, none of the base's)
    if (of?.unspoken && by === 'player' && !BY_ITSELF.has(source)) rivalSat.touched(ship, r.shieldDamage + r.hullDamage); // (what you fire: a mate's shots, or a drone's, are no attack of yours)
    if (of?.split?.bodies.includes(ship)) { // a body's hit is its boss's
      if (by === 'wing') noteHarm(ship, source, r.hullDamage, sim.time); // which of them your wing is on (see prismfight.js toCover)
      sealAtMark(ship);
      poolBodies(of);
    }
    if (hitPos) {
      const hit = { type: 'hit', targetId: ship.id, pos: hitPos.clone(), shield: warded || passed < dealt || r.shieldDamage > 0, effect, cls: ship.class, ...(ship === sim.boss && { by }), ...(ship === player && capitalOwn.onPlate && { plate: true }) };
      if (by === 'player') hit.yours = true; // (likewise only heard)
      if (shot) hit.shot = shot; // the kind of the projectile that did it, for what hears it (nothing here reads it)
      emit(hit);
    }
    if (ship === player) {
      if (fromDir) emit({ type: 'playerHit', fromDir: fromDir.clone() }); // a flare's burning is no blow: its own cues say it
      afterPlayerDamage(r);
    } else if (r.shieldBroken && ship.kit?.novaArmed) kitNova(ship);
    if (ship.wing && hitPos) ship.stayOut = false; // told to stay out, it holds that until it is hit (no star's heat or scrape)
    if (ship.mate && ship.pilot && !r.destroyed) mateHit(ship, hullWas, source); // a fused mate is their pilot no more (see fuseHost)
    if (ship.brood && !r.destroyed) brood.hurt(ship);
    onAir?.struck(ship, by, source);
    if (by === 'player' && hitPos) { // not your acid burning on (stepBurns)
      aid.hitByYou(ship);
      sim.guardHelp?.youHit();
      parley.hit(ship);
    }
    if (duel && by === 'player' && ship.role === 'rival') duel.answer(ship); // whoever that rival was on holds on longer
    if (ship.role === 'wingman' && source >= 0) {
      ship.attacker = source;
      ship.attackedAt = sim.time;
    }
    if (ship.flying && source >= 0 && source !== sim.home?.cap.id) ship.flying.hurtBy = source; // a grudge-holder's quarry (see ai.js grudgeOf): never your capital's turrets
    if (ship.flying && (by !== null || source >= 0)) ship.flying.hitAt = sim.time; // a named pilot or an ace dodges a shot's hit, yours or a ship's, not a rock's or the heat's (see wing.js dodgeControls)
    if (ship !== player && source >= 0 && source !== ship.id && source !== sim.home?.cap.id) { // a guardian rival's charge (see ai.js guardOf): never your capital's turrets either
      const h = (sim.hurtSide[ship.side] ??= { by: -1, of: -1, at: -Infinity });
      h.by = source;
      h.of = ship.id;
      h.at = sim.time;
    }
    REVEALS[ship.role]?.(ship, by);
    if (ship === struckCruiser()) {
      if (r.destroyed) (ship === sim.crescent ? crescents : ship.rogue ? rogueCruisers : waveCruisers).down(ship, by);
    } else if (r.destroyed && ship === lastWatch?.foe) { // he does not die of it
      ship.dmg.hull = 1;
      lastWatch.beaten();
    } else if (r.destroyed && ship.guard) destroy(ship, by); // driven off: nobody's kill
    else if (r.destroyed && ROLE_STATS[ship.role]?.jam) jamGear(ship);
    else if (r.destroyed && ROLE_STATS[ship.role]?.uncounted) destroy(ship, null); // nobody's kill, whoever shot it: no score, log, drop or food
    else if (r.destroyed) {
      const killer = ship === player || ship.wing ? pilotShips.get(source) ?? null : null; // a named pilot downing your side
      if (killer) {
        const log = sim.pilotLog[killer.id];
        if (ship === player) {
          log.killedYou = true;
          log.felled = blowAt(sim.sector, kind);
        } else log.kills++;
        if (ship !== player) squadScored(squads, source);
      }
      const mate = ship !== player && !ship.wing ? mateShips.get(source)?.pilot : null; // a squadron mate's kill, while they fly for you
      const hunter = sim.lead && by === 'wing' ? sim.wing.find((w) => w.id === source) : null;
      if (hunter) noteKill(hunter, sim);
      if (by === 'wing') sim.guardHelp?.killed(source);
      if (mate) sim.pilotLog[mate.id].kills++;
      fleetKill = paysWhole(source, fleetShot);
      if (ship !== player && !ship.wing && !ship.friendly) brood?.wreck(ship.flight.position, hunter?.brood ? source : -1);
      // Who did it, for a named pilot's deeds (memory.js): the other side's named pilot, or you; a turret or a rock, nobody.
      const who = !ship.pilot ? null : ship.mate ? pilotShips.get(source)?.id : by === 'player' ? 'you' : mate?.id;
      destroy(ship, by, killer, r.hullDamage / ship.dmg.hullMax, who ? { who, ...blowAt(sim.sector, kind) } : null);
      fleetKill = false;
      if (mate) mateKill(mateShips.get(source), ship);
    }
  }
  const _pieceFrom = new Vector3();
  /** A shot from `from` took `amount` off `ship`'s hull at `at`: a piece it goes through may come off with it (see pieces.js). */
  function losePiece(ship, amount, from, at, by, source, fleetShot) {
    const off = from && hurtPiece(ship, amount, from, at);
    const jammed = sim.snow === ship;
    if (off?.does === 'dish') { sim.ordnance.blind(ship.id, SALVO.blind); jams(); } // (it steered them, and jammed your radar)
    const cleared = jammed && !sim.snow && !told.clear; // (the radar's line says the dish is down)
    if ((off?.does === 'gun' || off?.does === 'dish') && isDestroyer(ship.role) && !ship.friendly && !cleared) emit({ type: 'destroyerDisarmed', what: off.does, id: ship.id, pos: ship.flight.position.clone() });
    if (off) emit({ type: 'pieceOff', id: ship.id, piece: off.name, does: off.does, points: payPart(ship, off.does, by, source, fleetShot), pos: hullPoint(ship, off.at, new Vector3()), by });
    if (cleared) snowSaid(ship, false);
  }
  /** What a destroyer's plates let through of the blow that lands at `at` (damage.js `catches`): the one over that place is worn, or blown off (`_shorn`). */
  const platesMeet = (ship, at) => (blow) => {
    const plate = plateAt(ship.plates, _plateAt.copy(at).sub(ship.flight.position).applyQuaternion(_plateTurn.copy(ship.flight.quaternion).invert())), stood = plate && !plate.off;
    const through = throughPlate(plate, blow);
    if (stood && plate.off) _shorn = plate;
    return through;
  };
  const _plateAt = new Vector3(), _plateTurn = new Quaternion();
  let _shorn = null;
  let fleetKill = false; // the kill being scored is your fleet's (see hurt and scoreWingKill)

  /**
   * Named pilot `e` is downed by a last blow of `share` of their hull, by `by` (destroy's): broken up at once by a
   * blow of BREAKUP_SHARE or more, else burned (campaign settles whether they lived, see pilots.js settlePilots). `last`,
   * for a blow with a name behind it, is `{ who, sector, kind }`, kept for their deeds (memory.js).
   */
  function downPilot(e, share, by, last) {
    // A mate is your own pilot: one you shot down was a rider's (turned), never your rival's, so the Bloom's doing.
    // Your capital's ward (capitalstate.js) takes a mate in however their ship went: they got out, and are home already.
    // So does your old one's for its own (oldship.js), who are out again in another ship.
    const p = e.pilot, again = !e.mate && Boolean(battle?.squad?.ships.includes(e)) && old !== null && old.ship.wards(p), warded = e.mate ? sim.yours.ward && fetches() : again;
    const downed = { how: warded ? 'gotOut' : share >= BREAKUP_SHARE ? 'brokeUp' : 'burned', ...(warded ? { fetched: true } : {}), by: by === 'player' && !e.mate ? 'you' : 'other', ...(duel ? { duel: true } : {}), ...(battle && !e.mate ? { battle: true } : {}), ...last };
    if (warded && e.mate) rescue.took(e);
    if (again) battle.squad.stowed.push({ ship: e, bay: rivalBay(old.cap, e.flight.position), wait: old.ship.homeTime, again });
    squadLost(squads, e);
    settled(p.id);
    const single = !e.mate && parley.downed(e, by === 'player');
    const spared = duel?.downed(e) === true; // a duel puts out two a side at most: a third got out
    if (!spared && !(p.warded && sim.pilotLog[p.id].downed?.by === 'you')) sim.pilotLog[p.id].downed = downed; // one its ward sent out again stays your victory
    if (again) p.warded = true;
    if (e.mate) return; // a mate's wingDown says it (see destroy)
    // A nemesis goes down by their title, and a victory of yours over them by its count, as the bank will have it (story.js).
    const victory = p.nemesis && !spared && !downed.battle && downed.by === 'you' ? { falls: p.nemesis.falls + 1 } : {};
    if (p.nemesis) e.pilot.finished = victory.falls >= NEMESIS.lives;
    emit({ type: 'pilotDown', id: e.id, name: fullName(p), callsign: p.callsign, how: spared ? 'gotOut' : downed.how, by: downed.by, ...(single ? { single } : {}), ...(p.nemesis ? { title: p.nemesis.title } : {}), ...victory });
  }

  /** What a wingDown says of a squadron mate (`ship.mate`): their `name` and how they went down (see downPilot); nothing of an anonymous wingman. */
  const mateDown = (ship) => (ship.mate ? { name: fullName(ship.mate), how: sim.pilotLog[ship.mate.id].downed?.how ?? 'gotOut' } : null);

  /**
   * A gear a hit would have broken (see the gear's role) jams what its mount drives for its role's `jam` instead: a part
   * (its ship) is stunned that long, and an act of its host's (its name) held (see boss.js jammed). Its hull and shield
   * refill, and it takes no damage until its jam ends.
   */
  function jamGear(gear) {
    const d = gear.dmg, { jam } = ROLE_STATS[gear.role], drives = gear.mount.drives;
    d.dead = false;
    d.hull = d.hullMax;
    d.shield = d.shieldMax;
    gear.jam = jam;
    if (drives && typeof drives === 'object') drives.stun = Math.max(drives.stun, jam);
    emit({ type: 'gearJam', id: gear.id, pos: gear.flight.position.clone() });
  }

  /** What a hit on `ship` is multiplied by for the plates standing on it (see the Reaver's `plating`): its cover less a plate. */
  function plated(ship) {
    const plating = ROLE_STATS[ship.role]?.plating; // the player's, a wingman's and the freighter's roles have no stats
    return plating ? 1 - plating.cover * standingPlates(ship) : 1;
  }

  /** An ovarch's gland while the plate it lies under stands: hidden, and whatever reaches it lands on the plate. */
  function covered(e) { return e.mount?.under?.alive === true; } // (hoisted: the parts of two ground armies' crawlers are asked before this line is reached)

  /** A barbshell whose shell is shut, or a pop-up gun sunk under its lids: closed, and not breached (a breach lets damage through it while it holds). */
  const shut = (ship) => SHELLED.has(ship.role) && ship.ai.mode === 'shut' && !breached(ship.breach);

  /**
   * What the player's damage to `target` is multiplied by for its distance (Marksman, Knife fighter): the flown ship's
   * `falloff.far` beyond FAR_SHOT, `falloff.near` inside NEAR_SHOT, else 1.
   */
  function reachFactor(target) {
    const { near, far } = sim.ship.falloff;
    if (near === 1 && far === 1) return 1;
    const d = target.flight.position.distanceTo(player.flight.position);
    return d > FAR_SHOT ? far : d < NEAR_SHOT ? near : 1;
  }

  /**
   * What the player's own damage of `kind` is multiplied by for the side it flies for (its refit's lean, see sides.js):
   * the flown ship's `kinds` entry, 1 for untyped damage. It rides with the matchup, so a hit reads as its matchup says.
   */
  const lean = (kind) => (kind ? sim.ship.kinds[kind] : 1);

  /**
   * What damage to the player is multiplied by as it flies now: its brace while boosting or not (Fortress, Momentum),
   * an armour surge's cut while it runs, and a Switchblade's wings as they stand.
   */
  const braced = () => (player.flight.boosting ? sim.ship.brace.boosting : sim.ship.brace.cruising) * takenMul(player.ability) * wingsMul(player.wings, 'taken');

  /**
   * A drain on `ship` (a leech's, a cloud's, a zone's) from `source` (a ship's id, or -1): on you, damage like a hit but
   * with no hit flash or sound every step; on any other ship, a hit (see hurt) with no point it lands at, so no flash.
   * One that eats at your `skin` (a leech's, an acid cloud's; not a place's harm, a zone's) a shed's fresh skin keeps off.
   */
  function drain(ship, amount, source = -1, skin = true) {
    if (ship !== player) {
      hurt(ship, amount, null, null, null, null, source);
      return;
    }
    if (!player.alive || unhit() || (skin && drainProof(player.ability))) return; // a shed's fresh skin takes none
    const r = capitalOwn.spare(applyDamage(player.dmg, soakBubble(player, amount * braced())));
    afterPlayerDamage(r);
    if (r.destroyed) destroy(player, null);
  }

  /**
   * What any damage to the player sets off: the flawless run ends with hull damage; a broken shield may fire the nova;
   * the hull falling to the ship's second wind, the first time in the sector, refills the shield (Second wind), and a
   * shield refilled so is not announced down, though the hit broke it. Your squadron says so as the hull falls under
   * LAST_HULL (radio.js), whatever took it there, or one of them comes for you (aid.js). A hit your capital pulls you
   * back from (capitalown.js) sets off neither: one rescue a hit.
   */
  function afterPlayerDamage(r) {
    if (r.hullDamage > 0 || r.fleshDamage > 0) sim.flawless = false; // flesh is hull (a Bloom pilot's, see sides.js)
    const d = player.dmg, thin = LAST_HULL * d.hullMax;
    if (!r.pulled && d.hull < thin && d.hull + r.hullDamage >= thin && !d.dead && !aid.lastHull()) callout('lastHull', voices());
    const secondWind = r.hullDamage > 0 && !r.pulled && !d.dead && d.hull <= sim.ship.secondWind * d.hullMax && !player.perkUses.secondWind;
    if (secondWind) {
      player.perkUses.secondWind = true;
      d.shield = d.shieldMax;
    }
    if (r.shieldBroken) {
      if (!secondWind) emit({ type: 'shieldDown' });
      if (player.shield.novaDamage > 0 && player.novaArmed) novaBlast();
    }
  }

  /**
   * A player kill scores its points (pointsOf) times the combo, but for a boss or its part, which the combo never
   * multiplies. A kill inside the window first raises the combo, and every kill restarts its window, except a kill of
   * a part whose place is already paid (see pointsOf), which leaves the combo as it was.
   */
  function scoreKill(ship) {
    if (!paidFor(ship)) {
      sim.combo = sim.comboTimer > 0 ? Math.min(COMBO_MAX, sim.combo + 1) : 1;
      sim.comboTimer = COMBO_WINDOW;
    }
    const points = pointsOf(ship) * (payScaleOf(ship) ? 1 : sim.combo);
    payPlace(ship, points);
    sim.score += points;
    sim.killScore += points;
    emit({ type: 'kill', role: ship.role, points, combo: sim.combo, by: 'player', pos: ship.flight.position.clone() });
  }

  /** Whether `ship` is a boss's part, or a carrier's reserve fighter, whose place's share of its pay was paid (see pointsOf). */
  const paidFor = (ship) => ship.place?.paid === true;
  /**
   * A scored kill of a boss's part, for `points`, pays its place's share; a capital's part adds them to what its parts
   * have paid (see armParts), which a fleet battle's win makes up to the whole (see directBattle).
   */
  const payPlace = (ship, points) => {
    if (ship.place) ship.place.paid = true;
    const host = ship.mount?.host;
    if (host?.partsPaid !== undefined && ship.role !== TURRET) host.partsPaid += points; // a small gun's are no share of its pay
  };

  /** The pay scale of the boss `ship` is or rides (see spawnBoss), or undefined for any other ship. */
  const payScaleOf = (ship) => (ship.role === TURRET && ship.mount?.host.capital ? 1 : (ship.mount?.host ?? ship).payScale);

  /** The share of its points and its bounty that a ship of the rogues' own space's waves pays (run.js ROGUE_PAY); the crews', of no wave, and anybody's elsewhere, 1. */
  const onTheirGround = (ship) => (plan.litter && Number.isInteger(ship.wave) ? ROGUE_PAY : 1);
  /** A rogue's bounty is paid, whoever of yours downed it: a Reaver's and their cruiser's are their own. */
  function rogueBounty(ship, by) {
    const base = ROGUE_BOUNTY[ship.role] ?? (ship.elite ? ROGUE_BOUNTY.elite : ROGUE_BOUNTY.plain);
    const credits = Math.round(onTheirGround(ship) * (ship.back ? bountyOf(base, ship.back) : base));
    sim.bounty += credits;
    emit({ type: 'bounty', name: null, credits, by });
  }

  /**
   * What a kill of `ship` pays before the combo: a boss's or its part's POINTS at its boss's pay scale, rounded; any
   * other's POINTS times its rank, ELITE_POINTS for a kitted elite and ACE_POINTS for an ace; a woken wreck WAKE_SCORE of
   * its POINTS, rounded. A ship of a boss-less sector's final wave pays FINALE_PAY of that, rounded, and the lead the
   * final wave was given as a plain ship (the boss odds design, Built). One of many has its share of it alone (its `raider`'s, baseraiders.js). A part pays once a place:
   * one in a place already paid (a socket's rebuild) pays nothing, nor does what is paid by its share of a battle on the ground (payForce).
   */
  function pointsOf(ship) {
    if (paidFor(ship) || ship.byShare) return 0;
    const scale = payScaleOf(ship);
    if (scale) {
      const host = ship.mount?.host, ends = host?.owes && host.split.bodies.every((b) => b === ship || !b.alive); // the last of a Swarm of three
      return Math.round((POINTS[ship.role] + (ends ? host.owes : 0)) * scale);
    }
    const points = ship.raider ? Math.round(POINTS[ship.role] * ship.raider.paysShare) : ship.woken
      ? POINTS[ship.role] * WAKE_SCORE // a woken wreck, at its share (it never carries a kit)
      : POINTS[ship.role] * (!ship.kit || ship.finaleLead ? 1 : ship.ace ? ACE_POINTS : ELITE_POINTS);
    return Math.round(onTheirGround(ship) * points * (finale && !cruiserDue && ship.wave === waves.length - 1 ? FINALE_PAY : 1)); // a cruiser's has none of the ships that share is for
  }

  /**
   * The wing destroyed `ship`: WING_SHARE of its points (pointsOf), rounded, or in a sector the wing flies (a squadron's,
   * an escort's with a wing) all of them (so it pays about what a solo sector does), as does your fleet's kill in a
   * fleet battle (see hurt), and no combo (neither raised nor reset, nor its window restarted). It is not your kill: no
   * kill, defeat or elite is counted.
   */
  function scoreWingKill(ship) {
    const points = Math.round(pointsOf(ship) * (winged || fleetKill ? 1 : WING_SHARE));
    payPlace(ship, points);
    sim.score += points;
    sim.killScore += points;
    emit({ type: 'kill', role: ship.role, points, combo: 1, by: 'wing', pos: ship.flight.position.clone() });
  }

  /** Whether your side's shot from `source` pays in full where the wing's pays its share: your fleet's in a battle, and a brood's, as a squadron's. */
  const paysWhole = (source, fleetShot) => fleetShot || Boolean(sim.lead && sim.wing.find((w) => w.id === source)?.brood);
  /** A part that does `does` comes off `ship`, which still stands: what it pays, as a kill of `by`'s would but for the combo (PART_POINTS). */
  function payPart(ship, does, by, source, fleetShot) {
    if (ship.friendly || (by !== 'player' && by !== 'wing')) return 0;
    const points = Math.round((PART_POINTS[does] ?? 0) * (ship.raider?.paysShare ?? 1) * (by === 'player' || winged || paysWhole(source, fleetShot) ? 1 : WING_SHARE));
    sim.score += points;
    sim.killScore += points;
    return points;
  }

  /** How many times as often things drop here: SALVAGE_DROPS in a salvage field, else once. */
  const salvaged = () => (twist === 'salvage' ? SALVAGE_DROPS : 1);

  /** A player kill may leave a hull patch or a credit chip where it died (more often in a salvage field, less often one of many: its `raider`'s share), if the pool has room. */
  function dropFrom(ship) {
    const part = ship.raider?.paysShare ?? 1, roll = dropRng.next() / (salvaged() * part);
    const kind = roll < DROP_HULL ? 'hull' : roll < DROP_HULL + DROP_CHIP ? 'credits' : null;
    if (kind) addPickup(kind, ship.flight.position, ship.flight.velocity.clone().multiplyScalar(DROP_CARRY), false);
    const pod = part === 1 || dropRng.chance(part) ? seeds?.drop() : null;
    if (pod) addPickup('seed', ship.flight.position, ship.flight.velocity.clone().multiplyScalar(DROP_CARRY), false, pod);
  }

  /** A consumable kind, any of the list evenly. */
  const supplyKind = () => supplyRng.pick(CONSUMABLE_IDS);
  /** A consumable kind `odds` of the time, else null. */
  const supplied = (odds) => (supplyRng.chance(odds) ? supplyKind() : null);

  /**
   * An elite or an ace killed by the player always leaves a credit chip, and ELITE_SUPPLY of the time (more often in a
   * salvage field) a consumable beside it, a radius above.
   */
  function kitDrops(ship) {
    const vel = ship.flight.velocity.clone().multiplyScalar(DROP_CARRY);
    addPickup('credits', ship.flight.position, vel, false);
    const item = supplied(ELITE_SUPPLY * salvaged());
    if (item) addPickup('consumable', _v.set(0, ship.radius, 0).add(ship.flight.position), vel, false, item);
  }

  /** The drops held in hoards (see stepIntakes): each keeps its slot in the pickup pool until its hoard spills. */
  const hoarded = () => sim.enemies.reduce((n, e) => n + (e.ai?.hoard?.length ?? 0), 0);

  /**
   * A pickup of `kind` at `pos` moving at `vel`, if the pool has room (it, else null): a slot free and not kept for a
   * hoard, so the field's drops and the hoards' never outnumber the pool and every hoard's spill has room. `salvage`
   * when a salvage field sent it; `item` the consumable's id when `kind` is 'consumable', else null.
   */
  function addPickup(kind, pos, vel, salvage, item = null) {
    const free = sim.pickups.reduce((n, x) => n + (x.alive ? 0 : 1), 0);
    if (free <= hoarded()) return null;
    const p = sim.pickups.find((x) => !x.alive);
    Object.assign(p, { id: nextPickupId++, kind, item, life: DROP_LIFE, alive: true, salvage });
    p.pos.copy(pos);
    p.vel.copy(vel);
    emit({ type: 'drop', kind, item, pos: p.pos.clone(), salvage });
    return p;
  }

  /**
   * `ship`'s hoard (the drops its intake took, see stepIntakes) spills where it died: each a drop again as it was (its
   * kind, item and salvage flag) with a fresh life, in the slots it kept in the pool (see addPickup), laid round its
   * middle on a fixed spiral (no draw: what it took never shifts a stream) and drifting out from it at SPILL_KICK on
   * top of DROP_CARRY of its velocity. The hoard empties as it spills (freeing its slots for its drops), so nothing it
   * took comes back twice.
   */
  function spillHoard(ship) {
    const hoard = ship.ai?.hoard;
    if (!hoard?.length) return;
    const n = hoard.length, f = ship.flight;
    hoard.splice(0).forEach((h, k) => {
      const y = n > 1 ? 1 - (2 * k) / (n - 1) : 0, round = Math.sqrt(1 - y * y), a = k * GOLDEN_ANGLE;
      _w.set(round * Math.cos(a), y, round * Math.sin(a));
      _v.copy(_w).multiplyScalar(ship.radius).add(f.position);
      addPickup(h.kind, _v, _w.multiplyScalar(SPILL_KICK).addScaledVector(f.velocity, DROP_CARRY), h.salvage, h.item);
    });
  }

  /**
   * One consumable of `id` for the player: into the carry when it has room under the ship's caps (see consumables.js
   * carryRefusal and addOne), the selection moving onto it when the selected kind is out; otherwise stowed, for the
   * stock when the run banks. A drop is never wasted. True when it was stowed.
   */
  function supply(id) {
    if (carryRefusal(player.consumables, id, ship.carry)) {
      sim.stowed[id] = (sim.stowed[id] ?? 0) + 1;
      return true;
    }
    addOne(player.consumables, id, ship.carry);
    player.pick = cleanPick(player.consumables, player.pick);
    return false;
  }

  /**
   * A consumable of `id` delivered straight to the player (see supply), with no pickup to chase, since a guaranteed
   * drop must never fade in a hard fight: `from` the sector's boss (`'boss'`), a saved freighter (`'freighter'`) or a dead ship's crate with the pool full (`'crate'`), or your ship's foundry (`'foundry'`, capitalown.js).
   */
  function deliver(id, from) {
    emit({ type: 'supply', id, stowed: supply(id), from });
  }

  /**
   * In a salvage field, through the waves and the breathers, a hull patch or a credit chip drifts in toward the ship
   * every SALVAGE_EVERY, from a clear spot (isClearSpawn); with none found in a dozen tries, none comes that time. One
   * piece in SALVAGE_SUPPLY is a consumable in its place (its hull-or-chip roll still made, so the salvage stream never
   * shifts).
   */
  function driftSalvage(dt) {
    if (!player.alive || (sim.phase !== 'wave' && sim.phase !== 'breather')) return;
    salvageTimer -= dt;
    if (salvageTimer > 0) return;
    salvageTimer = SALVAGE_EVERY;
    for (let attempt = 0; attempt < 12; attempt++) {
      const dir = new Vector3(salvageRng.range(-1, 1), salvageRng.range(-1, 1), salvageRng.range(-1, 1));
      if (dir.lengthSq() < 1e-6) dir.set(1, 0, 0);
      dir.normalize();
      const at = player.flight.position.clone().addScaledVector(dir, salvageRng.range(SALVAGE_NEAR, SALVAGE_FAR));
      if (!isClearSpawn(at)) continue;
      const kind = salvageRng.chance(0.5) ? 'hull' : 'credits';
      const item = supplied(SALVAGE_SUPPLY);
      addPickup(item ? 'consumable' : kind, at, dir.multiplyScalar(-SALVAGE_DRIFT), true, item);
      return;
    }
  }

  /**
   * Drops drift and slow, are pulled to a ship within MAGNET (times the ship's Tractor), are collected on touch, and fade at the end of their life.
   * Salvage does not slow: it keeps closing on the ship at SALVAGE_DRIFT, relative to the ship, until the magnet has it.
   */
  function stepPickups(dt) {
    const f = player.flight;
    for (const p of sim.pickups) {
      if (!p.alive) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.alive = false;
        continue;
      }
      const d = player.alive ? _v.copy(f.position).sub(p.pos).length() : Infinity;
      if (d <= player.radius + PICKUP_REACH) {
        collect(p);
        continue;
      }
      if (d < MAGNET * ship.magnet) p.vel.lerp(_w.copy(_v).multiplyScalar(PICKUP_PULL / d).add(f.velocity), 1 - Math.exp(-PICKUP_STEER * dt));
      else if (p.salvage && player.alive) p.vel.copy(_v).multiplyScalar(SALVAGE_DRIFT / d).add(f.velocity);
      else p.vel.multiplyScalar(Math.exp(-PICKUP_DRAG * dt));
      p.pos.addScaledVector(p.vel, dt);
    }
  }

  /**
   * A pickup touched: a hull patch mends, a chip pays (each times the ship's; its `pickup` event carries the `credits`
   * it paid), a consumable is supplied (into the carry, or stowed).
   */
  function collect(p) {
    p.alive = false;
    if (p.kind === 'consumable') {
      emit({ type: 'pickup', kind: p.kind, item: p.item, stowed: supply(p.item) });
      return;
    }
    if (p.kind === 'seed') { // it hatches as the run banks (see run.js endRun)
      sim.seeds.push(p.item);
      emit({ type: 'pickup', kind: p.kind, item: p.item });
      return;
    }
    const d = player.dmg;
    if (p.kind === 'hull') {
      d.hull = Math.min(d.hullMax, d.hull + HULL_PATCH * ship.drops.patch * d.hullMax);
      emit({ type: 'pickup', kind: p.kind });
      return;
    }
    const credits = Math.round(CHIP_CREDITS * ship.drops.chip);
    sim.chips += credits;
    emit({ type: 'pickup', kind: p.kind, credits });
  }

  /** The nova shield broke: a shockwave around the player hurts every enemy close by. */
  function novaBlast() {
    const { novaRadius, novaDamage } = player.shield;
    player.novaArmed = false;
    emit({ type: 'burst', kind: 'nova', owner: 'player', pos: player.flight.position.clone(), radius: novaRadius });
    blast(player.flight.position, novaRadius, novaDamage, 'player', kindOf('nova'));
  }

  /**
   * Gun cooldown. While the trigger is held, the time left over past each shot
   * carries into the next, so the average rate is exactly 1/period rather than
   * rounded down to whole steps. Released, no credit builds up.
   */
  function trigger(ship, held, period, dt) {
    ship.fireCooldown -= dt;
    if (held && ship.fireCooldown <= 0) {
      ship.fireCooldown += period;
      return true;
    }
    if (ship.fireCooldown < 0) ship.fireCooldown = 0;
    return false;
  }

  /** The ship's gun `k`, in world space, written to `out` (turned with its mount, if it is on one). */
  const muzzle = gunPoint;

  /** The ship's next gun, in world space, written to `out` (the guns take turns). */
  const nextMuzzle = (ship, out) => muzzle(ship, ship.gunIndex++ % ship.plan.guns.length, out);

  /** What a boss's form (see boss.js BOSS_FORMS) says of its part `e`. */
  const formOf = (e) => e.mount?.host.form?.parts[e.role];

  /** Seconds between an enemy's shots: its role's, for a boss's part as its form has it and quickened by its boss's phase; a volley's own are not (`volleys`). */
  const fireInterval = (e) => (e.salvo && (e.gunIndex + 1) % e.salvo.shots === 0 ? e.salvo.rest : 0) + (e.mount?.host.capital ? (e.mount.host.fireEvery ?? e.mount.host.plan.fireEvery)[e.role] : ROLE_STATS[e.role].fireInterval * (e.mount && !ROLE_STATS[e.role].volleys ? phaseOf(e.mount.host).fire * (formOf(e)?.fire ?? 1) / deckPace(e) : 1));

  /**
   * The damage scale of `ship`'s own attacks: the sector's, and for a boss or a part of one that grown past sector
   * CURVE_TOP (see run.js bossGrowth). Every attack a boss or a part makes reads it; its fighters and every other ship
   * read the sector's alone. (A declaration, as kitDamage is.)
   */
  const heldDebris = (a) => a.hold !== undefined; // a host's orbiting piece: its own line shots pass it
  /** What the Maelstrom's breath needs of the world (maelstromfight.js stepMaelstrom). */
  const maelstromIo = {
    sim,
    rng: maelstromRng,
    target: () => enemyAim(sim),
    seen: (ship) => visible(sim, ship),
    ahead: (p, turn, t, out) => curveAhead(p.position, p.velocity, turn, t, out),
    emit,
  };

  /** What a line shot meets and whom it hurts (see lineshot.js): you, and a wingman as any boss's line of fire does. */
  const notStructure = (a) => !a.structure;
  /** What a destroyer's attacks need of the world (hegemonyattacks.js): its slug meets every ship of every side, and only a planet, a moon or a great hull stops it. */
  const _hatch = new Vector3(), _met = new Vector3();
  const _about = new Vector3(), _aside = new Vector3(), _round = new Vector3(), turning = { ship: null, range: 0, clear: 0, best: null, fresh: false }, told = { field: false, bare: false, turned: false, jammed: false, clear: false, drones: false }; // (`told`: what has been said of enemy destroyers in this sector)
  /** Who sent missile `o`, if it is one `ship`'s dish may turn: one its small guns may fire at, big or small, still alive; no part of a ship, nothing on the ground, no post's gun, not the boss, nothing of the Bloom's. Else null. */
  function senderFor(ship, o) {
    for (const s of smallMarks(ship)) if (s.id === o.source) return s.alive && !s.mount && !s.grounded && !s.ofPost && s !== sim.boss && s.side !== 'bloom' ? s : null;
    return null;
  }
  const mayTurn = (o) => {
    if (o.kind !== 'missile') return;
    if (o.target === player && o.age < turning.clear) turning.fresh = true;
    const off = o.pos.distanceTo(turning.ship.flight.position);
    if (off <= turning.range && o.turnRate > 0 && !o.rack && !o.turned && senderFor(turning.ship, o)) { turning.range = off; turning.best = o; }
  };
  /** Whether nothing stops `ship`'s fire from `from` short of `mark` at `to`: the hull a part sits on, close by it, does not. */
  const comesTo = (ship, from, to, mark) => !lineStops(from, to, _met, notStructure, ship) || Boolean(mark?.mount && _met.distanceTo(to) <= shotRadius(mark) * HIT_SCALE);
  const seesPart = (ship, part) => comesTo(ship, ship.flight.position, part.flight.position, part);
  const railIo = {
    time: () => sim.time, sector: () => sim.sector ?? 1, scale: damageScale, cuts: cutRocks,
    stops: (from, to, out, ship) => lineStops(from, to, out, notStructure, ship),
    reaches: (ship, from, to) => comesTo(ship, from, to, ship.ai.quarry),
    meets: (who, from, to, width) => shipHit(who, from, to, width, HIT_SCALE),
    warns: (ship, lane, lasts) => emit({ type: 'destroyerRail', id: ship.id, friendly: ship.friendly, pos: lane.from.clone(), lasts }),
    fires(ship, lane) {
      emit({ type: 'destroyerSlug', id: ship.id, friendly: ship.friendly, pos: lane.from.clone(), to: lane.to.clone() });
      const sat = ship.raider && sim.baseFight?.solid[0]; // (your satellite stops it, and is hurt by it as by any shot of theirs)
      if (sat && capitalEntry(lane.from, _met.copy(lane.to).addScaledVector(lane.dir, 1), 0)?.cap === sat) sat.struck({ owner: 'enemy', damage: RAILGUN.damage * lane.scale });
    },
    ships(each, ship) {
      if (ship?.attacks.part?.alive) each(ship.attacks.part);
      if (player.alive) each(player);
      for (const w of sim.wing) if (w.alive) each(w);
      for (const f of sim.freighters) if (f.alive && !arriving(f)) each(f);
      for (const e of sim.enemies) if (e.alive && !e.mount && !arriving(e)) each(e);
      const cruiser = struckCruiser();
      if (cruiser?.alive && !arriving(cruiser)) each(cruiser);
    },
    hurt(who, amount, at, back, ship) {
      const lands = () => hurt(who, who === player && ship.friendly ? amount * OWN_NAVY : amount, at.clone(), back.clone(), null, null, ship.id);
      if (who.mount) heavily(lands); else lands(); // (a capital's part takes its great attacks only: see hurt)
    },
    friend: (ship) => (ship.friendly && player.alive ? player : null), against: (ship, who) => hostile(ship.side, who.side), size: (who) => shotRadius(who) * HIT_SCALE,
    rocks: (at, reach, out) => obstacleGrid.query(at, reach, out), breaks: (a) => { if (a.hp !== Infinity && !a.structure) crumble(a); },
    rolls: (ship, charge, lasts, first) => emit({ type: 'destroyerCharge', id: ship.id, friendly: ship.friendly, pos: charge.at.clone(), lasts, first }),
    hushes: (ship, charge) => emit({ type: 'destroyerHush', id: ship.id, friendly: ship.friendly, pos: charge.at.clone() }),
    rings: (ship, charge) => emit({ type: 'destroyerRing', id: ship.id, friendly: ship.friendly, pos: charge.at.clone(), up: charge.up.clone() }),
    lights: (ship, at, lasts) => emit({ type: 'destroyerCradle', id: ship.id, friendly: ship.friendly, pos: at.clone(), lasts }),
    launches(ship, pos, vel, via) {
      const prey = preyShip(ship, sim), { speed, turnRate, skin, life, damage, size } = GREAT_MISSILE;
      const o = prey?.alive ? sim.ordnance.spawn({
        kind: 'missile', big: true, opens: OPENS, pos, vel, via, speed, turnRate, skin, life, size, damage: damage * damageScale(ship),
        target: prey, targetId: prey.id, owner: 'enemy', source: ship.id, damageKind: fireOf(ship), side: firesFor(ship),
      }) : null;
      if (o) emit({ type: 'missile', big: true, pos: o.pos.clone(), mouths: [o.pos.clone()], count: 1, homing: true, owner: 'enemy', friendly: ship.friendly });
      return o !== null;
    },
    comes: (ship) => sim.ordnance.comesFrom(ship.id),
    lifts: (ship, attack, at, lasts) => emit({ type: 'destroyerHatches', attack, id: ship.id, friendly: ship.friendly, pos: at.clone(), lasts }),
    room: (n) => sim.ordnance.max - sim.ordnance.activeCount >= n,
    /** Whom `ship`'s salvo may go for within `range`, into `out`: whom it is after first. Gives your place among them, or -1. */
    marks(ship, range, out) {
      const prey = preyShip(ship, sim), from = ship.flight.position;
      out.length = 0;
      if (prey?.alive) out.push(prey);
      if (prey?.mount) return -1; // a part: all of them go for it
      for (const o of smallMarks(ship)) if (o !== prey && o.alive && !o.hidden && !o.unseen && !o.mount && o.flight.position.distanceTo(from) <= range) out.push(o);
      return out.indexOf(player);
    },
    sends(ship, prey, damage, steers, pos, vel, via) {
      const { speed, turnRate, life, leap } = SALVO;
      sim.ordnance.spawn({
        kind: 'missile', pos, vel, via, speed, turnRate, life, steers, leap, damage: damage * damageScale(ship), target: prey, targetId: prey.id,
        owner: 'enemy', source: ship.id, damageKind: fireOf(ship), side: firesFor(ship),
      });
    },
    pierces(ship, steers, pos, vel, via) {
      const prey = preyShip(ship, sim), { speed, turnRate, skin, life, damage } = BREACH;
      const o = prey?.alive ? sim.ordnance.spawn({
        kind: 'missile', pierce: true, pos, vel, via, speed, turnRate, skin, life, steers, damage: damage * damageScale(ship),
        target: prey, targetId: prey.id, owner: 'enemy', source: ship.id, damageKind: fireOf(ship), side: firesFor(ship),
      }) : null;
      if (o) emit({ type: 'missile', pierce: true, pos: o.pos.clone(), mouths: [o.pos.clone()], count: 1, homing: true, owner: 'enemy', friendly: ship.friendly });
      return o !== null;
    },
    /** The nearest missile within `range` that `ship`'s dish may turn; null, too, while one has come at you for less than `clear` s. */
    turnable(ship, range, clear) {
      Object.assign(turning, { ship, range, clear, best: null, fresh: false });
      sim.ordnance.forEachActive(mayTurn);
      return turning.fresh ? null : turning.best;
    },
    aims: (ship, o, lasts) => emit({ type: 'destroyerDish', id: ship.id, friendly: ship.friendly, pos: o.pos.clone(), lasts }),
    /** `o` comes about, `ship`'s now, at whoever sent it. */
    turns(ship, o) {
      const to = senderFor(ship, o), { speed, turnRate, life } = ENEMY_MISSILE;
      if (!to) return;
      const own = o.owner === 'enemy' ? o.damage / damageScale(to) : o.damage; // (an enemy's is scaled as it is fired)
      _round.copy(o.vel).normalize();
      _aside.copy(o.pos).sub(ship.flight.position);
      _aside.addScaledVector(_round, -_aside.dot(_round)); // out from the ship, square to its way
      if (_aside.lengthSq() < 1) _aside.copy(UP).addScaledVector(_round, -_round.y);
      if (_aside.lengthSq() < 0.01) _aside.set(1, 0, 0);
      _about.copy(o.pos);
      _aside.normalize().multiplyScalar(TURNBACK.wide).add(_about);
      sim.ordnance.kill(o);
      sim.ordnance.spawn({
        kind: 'missile', turned: true, pos: _about, vel: _round.multiplyScalar(speed), via: _aside, speed, turnRate, life, damage: Math.min(own, TURNBACK.most) * damageScale(ship),
        target: to, targetId: to.id, owner: 'enemy', source: ship.id, damageKind: fireOf(ship), side: firesFor(ship),
      });
      const ours = !ship.friendly && (to === player || sim.wing.includes(to)), first = ours && !told.turned;
      told.turned ||= ours;
      emit({ type: 'missileTurned', id: ship.id, friendly: ship.friendly, first, pos: _about.clone() });
    },
    sent: (ship) => emit({ type: 'missile', pos: ship.flight.position.clone(), mouths: SALVO.hatches.map((h) => hullPoint(ship, _hatch.fromArray(h), new Vector3())), count: SALVO.hatches.length, homing: true, owner: 'enemy', friendly: ship.friendly }),
  };
  /** What its drones need besides (deckdrones.js). */
  Object.assign(railIo, {
    draw: () => destroyerRng.next(), leads: leadTarget,
    close(ship, range) {
      for (const o of smallMarks(ship)) if (drawsFire(o) && o.flight.position.distanceTo(ship.flight.position) <= range) return true;
      return false;
    },
    nearest(drone, range) {
      let best = null, near = range;
      for (const o of smallMarks(drone)) {
        const d = drawsFire(o) ? o.flight.position.distanceTo(drone.flight.position) : Infinity;
        if (d <= near) { near = d; best = o.flight; }
      }
      return best;
    },
    clear: (ship, from, to) => bears(BOXES.compact, _droneFrom.copy(from).sub(ship.flight.position).applyQuaternion(_droneTurn.copy(ship.flight.quaternion).invert()).toArray(_dronePort), _droneTo.copy(to).sub(ship.flight.position).applyQuaternion(_droneTurn)),
    glows: (ship, at, lasts) => emit({ type: 'destroyerRack', id: ship.id, friendly: ship.friendly, pos: at.clone(), lasts }),
    drone(ship, at, turn) {
      const e = addEnemy('deckdrone', at.clone(), turn.clone(), destroyerRng.int(0, 0xffffffff), { side: ship.side, fenced: ship.fenced, radius: DRONES.radius });
      e.friendly = ship.friendly;
      e.of = ship.id;
      if (ship.raider) e.ai.power = ship.ai.power; // (they fire as hard as it does)
      if (ship.task) battle.ships.set(e.id, e); // a fleet's: known to the battle's rules as its ship is (see hurt)
      return e;
    },
    leaves(ship, opened) {
      const first = opened > 1 && !ship.friendly && !told.drones;
      told.drones ||= first;
      emit({ type: 'destroyerDrones', id: ship.id, friendly: ship.friendly, first, pos: ship.flight.position.clone() });
    },
    shoots(drone, from, dir) {
      const { speed, damage, spread } = DRONES.bolt;
      spreadDirection(dir, spread, drone.draws ?? rng, dir);
      if (flyerShot(drone, from, dir, { speed, damage, life: (DRONES.reach * 1.2) / speed })) emit({ type: 'shot', owner: 'enemy', friendly: drone.friendly, id: drone.id, kind: voiceOf(drone), pos: from.clone(), dir: dir.clone() });
    },
  });
  const _droneFrom = new Vector3(), _droneTo = new Vector3(), _droneTurn = new Quaternion(), _dronePort = [0, 0, 0];
  /** Whether a drone goes for `o`: a small ship it can see. */
  const drawsFire = (o) => o.alive && !o.hidden && !o.unseen && !o.mount && !ROLE_STATS[o.role]?.big;
  /** Every destroyer's attacks through `dt`, and the lines still burning of those that are gone. */
  function stepRails(dt) {
    let n = 0;
    for (const lane of sim.slugLanes) {
      const { ship } = lane;
      if (ship.alive) {
        const mark = quarry(ship, sim);
        stepAttacks(ship, mark.quaternion ? mark : null, dt, railIo, !(ship.stun > 0) && !ship.leaves && !arriving(ship)); // (with nobody to go for, its mark is only a place)
      } else if (!stepLeft(ship, dt, railIo)) continue;
      sim.slugLanes[n++] = lane;
    }
    sim.slugLanes.length = n;
    for (const ship of sim.enemies) {
      if (!isDestroyer(ship.role) || !ship.alive) continue;
      if (!told.field && !ship.friendly && !arriving(ship)) {
        told.field = true;
        emit({ type: 'destroyerIn', id: ship.id, pos: ship.flight.position.clone() });
      }
      if (ship.role !== 'destroyercompact') continue;
      const mark = quarry(ship, sim);
      stepSalvos(ship, mark.quaternion ? mark : null, dt, railIo, !(ship.stun > 0) && !ship.leaves && !arriving(ship));
      stepTurnback(ship, dt, railIo, !(ship.stun > 0) && !ship.leaves && !arriving(ship));
      stepRacks(ship, dt, railIo, !(ship.stun > 0) && !ship.leaves);
    }
    jams();
  }
  /** Which of the Compact's destroyers jams your radar: the nearest that has you in reach, its dish standing. Never `gone`, which leaves the field. */
  function jams(gone = null) {
    let near = null, most = SNOW.range * SNOW.range;
    for (const ship of sim.enemies) {
      if (ship.role !== 'destroyercompact') continue;
      ship.attacks.jams = false;
      if (!player.alive || !ship.alive || ship === gone || ship.friendly || arriving(ship) || !dishStands(ship)) continue;
      const far = ship.flight.position.distanceToSquared(player.flight.position);
      if (far < most) { most = far; near = ship; }
    }
    sim.snow = near;
    if (!near) return;
    near.attacks.jams = true;
    snowSaid(near, true);
  }
  /** Your radar is jammed (`on`), or clear again as `ship`'s dish came off: each told once a fight. */
  function snowSaid(ship, on) {
    const what = on ? 'jammed' : 'clear';
    if (told[what]) return;
    told[what] = true;
    emit({ type: 'destroyerSnow', id: ship.id, on, pos: ship.flight.position.clone() });
  }
  const lineIo = {
    player, wing: () => sim.wing, may: (w) => (w === player ? w.alive : mayStrike(w)), at: (w) => w.flight.position, radius: (w) => shotRadius(w) * HIT_SCALE,
    stop: (from, to, out, clearOf) => lineStops(from, to, out, heldDebris, clearOf),
    others: (ship, each) => { if ((ship.mount?.host ?? ship).rogue) forRogue(each); }, // the rogues' cruiser's meet every navy's and the Bloom's too
    hurt: (w, damage, at, way, ship) => {
      const was = layersOf(w);
      hurt(w, damage * damageScale(ship), at, way, null, null, ship.id);
      return layersOf(w) < was;
    },
  };
  /** Every ship but yours that the rogues' cruiser's fire meets, to `each`. */
  function forRogue(each) {
    for (const e of sim.enemies) if (e.alive && !arriving(e) && hostile('rogue', e.side)) each(e);
  }

  function damageScale(ship) {
    if (ship?.ai?.power) return ship.ai.power; // a gun of your base's (see baseguns.js), or a dropship over it
    const role = (ship?.mount?.host ?? ship)?.role ?? '';
    if (role === 'walkercore' || role === 'divercore' || role === 'fortcore') return mini().hits;
    return Object.hasOwn(BOSS_PHASES, role) ? sim.difficulty.damage * bossGrowth(sim.curve ?? 1) : sim.difficulty.damage;
  }

  /**
   * How hard kitted `e`'s kit hits, over its items' own: the enemies' difficulty, or for a wingman the wing's growth.
   * (A declaration, as kitGun and overdriving are: a wing carried into a leg is armed while the sim is still built.)
   */
  function kitDamage(e) {
    return e.wing ? wingGrowth(sim.difficulty.damage) : damageScale(e);
  }

  /**
   * The shot a kit primary fires this step (see kitShot; an overdrive runs it faster), or null for a ship without one:
   * KIT_DPS times its own guns' damage a second, an enemy role's or a plain wingman's. An ally's aim strays (kitShot's
   * `stray`): an elite wingman's not at all, a mate's by their accuracy (see fireWing); an enemy's is null.
   */
  function kitGun(e) {
    if (!e.kit?.primary) return null;
    if (e.star) return e.star.shot();
    if (e.violet) { // yours, at its share of your harm
      const shot = primaryShot(e.kit.primary, tuning);
      shot.damage *= TWIN.harm;
      return shot;
    }
    const dps = e.wing ? WING_GUN.damage * WING_GUN.rate * kitDamage(e) : (tuning.enemyBoltDamage * kitDamage(e) * (e.role === 'rival' ? RIVAL_FIRE : e.ace ? aceFire(e.role, sim.curve ?? 1) : 1)) / ROLE_STATS[e.role].fireInterval;
    const stray = e.wing ? (e.flying ? e.flying.fly.spread - 1 : 0) : null;
    const shot = kitShot(e.kit.primary, tuning, dps, overdriving(e) ? e.kit.module.stats.rateMul : 1, stray), { every } = e.kit.plan;
    if (every) { // his own gun's rate, and as much harm in the same time (see oldguard.js)
      shot.damage *= (every / shot.period) * (e.kit.plan.harm ?? 1);
      shot.period = every;
    }
    return shot;
  }

  /**
   * Arm `e` (an enemy, or an elite wingman) with `kit` (planKit's, kept as its `plan`): its roster primary, if any, and
   * its secondaries with a kit's numbers (see kitSecondaryStats). `glint` counts down a rail slug's tell. The enemy
   * elites take turns with their secondaries (`shared`, see kitFree), and so does a squadron sector's wing (pairs.js WING_GAP); an ace and any other wing wait only
   * on their own.
   */
  function armKit(e, kit) {
    const ace = Boolean(e.ace) || e.pilot?.tier === 'veteran'; // a veteran flies their kit as an ace does
    const arms = kit.arms ?? kit.level; // a mate's arms, module and nova blast fly at their tier's level, their shield at the level bought (see squadron.js mateKit)
    const module = kit.module
      ? { id: kit.module, stats: statsFor(kit.module, arms), active: 0, cooldown: 0, throws: kit.module === 'flares' ? (ace ? ACE_THROWS : ELITE_THROWS) : 0, react: 0 }
      : null;
    const shieldStats = kit.shield ? { ...statsFor(kit.shield, kit.level), ...(kit.shield === 'nova' ? { novaDamage: statsFor('nova', arms).novaDamage } : {}) } : null; // its nova's blast is arms
    e.kit = {
      plan: kit,
      primary: kit.primary ? createPrimary(kit.primary, arms) : null,
      secondaries: kit.secondaries.map((id, slot) => createSecondary(id, arms, slot, slowLock(kitSecondaryStats(id, arms, ace, kitDamage(e)), e.flying?.fly.lock ?? 1))),
      module, shield: kit.shield ?? null, shieldStats, novaArmed: kit.shield === 'nova',
      ace, shared: !ace && !e.wing, glint: 0, scatterTurn: 0, cool: 0, empNear: 0, empWind: 0, prey: undefined, // prey: a rival's kit's last (see stepEnemyKits)
    };
    if (kit.each) { // so many small ones to a target, and as much harm between them
      const { stats } = e.kit.secondaries.find((x) => x.id === 'swarm');
      stats.damage *= stats.perTarget / kit.each;
      stats.perTarget = kit.each;
    }
    if (!e.wing && e.role !== 'rival' && kit.shield === 'bulwark') bulwarkShield(e.dmg, shieldStats, kit.level); // a wingman's and a rival's are built from its kit's (see addWingman, addRival)
    kitGun(e); // its primary's shot filled now: the AI leads with its speed (see boltSpeed in ai.js)
  }

  /** Kit secondary stats `st` with their lock or paint `k` times slower (a named pilot's reflexes: see pilots.js pilotFlying). */
  function slowLock(st, k) {
    if (st.lockTime !== undefined) st.lockTime *= k;
    if (st.paintInterval !== undefined) st.paintInterval *= k;
    return st;
  }

  /** Put back what an elite's kit had spent when it left the last leg (`state`, see foldLeg). */
  function restoreKit(kit, { secondaries, module, novaArmed }) {
    secondaries.forEach(({ charges, rechargeT }, i) => Object.assign(kit.secondaries[i], { charges, rechargeT }));
    if (module) Object.assign(kit.module, module);
    kit.novaArmed = novaArmed;
  }

  /**
   * A bulwark ace's shield: its capacity and regen rate scaled as the bulwark's are over the standard shield's at
   * `level`, and the bulwark's long wait before it comes back.
   */
  function bulwarkShield(d, st, level) {
    const std = statsFor('standard', level);
    d.shieldMax *= st.capacity / std.capacity;
    d.shield = d.shieldMax;
    d.regenRate *= st.regenRate / std.regenRate;
    d.regenDelay = st.regenDelay;
  }

  /** Is kitted `e`'s overdrive running. */
  function overdriving(e) {
    return e.kit?.module?.id === 'overdrive' && e.kit.module.active > 0;
  }

  /**
   * A kit's module this step. Repair starts once its hull is down to REPAIR_AT and heals the item's share of the
   * player's hull (as a share of the ship's own) over its duration; overdrive starts with its `prey` (you, seen, for an
   * enemy; a wingman's enemy; null for none) within OVERDRIVE_RANGE inside SEEK_CONE and runs the kit primary faster.
   * Each then waits out its cooldown. A nova shield re-arms once it is full again.
   */
  function stepKitModule(e, prey, dt) {
    const kit = e.kit, mod = kit.module;
    if (kit.shield === 'nova' && !kit.novaArmed && e.dmg.shield >= e.dmg.shieldMax) kit.novaArmed = true;
    if (mod?.id === 'flares') stepFlareModule(e, mod, dt);
    if (!mod || (mod.id !== 'repair' && mod.id !== 'overdrive')) return;
    mod.cooldown = Math.max(0, mod.cooldown - dt);
    if (mod.active > 0) {
      const run = Math.min(dt, mod.active);
      if (mod.id === 'repair') {
        const d = e.dmg;
        d.hull = Math.min(d.hullMax, d.hull + ((mod.stats.amount / tuning.playerHull) * d.hullMax * run) / mod.stats.duration);
      }
      mod.active -= run;
      if (mod.active <= 0) emit({ type: 'kitModule', id: e.id, item: mod.id, on: false });
      return;
    }
    if (mod.cooldown > 0) return;
    const start = mod.id === 'repair' ? e.dmg.hull <= REPAIR_AT * e.dmg.hullMax : prey !== null && inSight(e, prey, OVERDRIVE_RANGE, SEEK_CONE);
    if (!start) return;
    mod.active = mod.stats.duration;
    mod.cooldown = mod.stats.duration + mod.stats.cooldown;
    emit({ type: 'kitModule', id: e.id, item: mod.id, on: true, pos: e.flight.position.clone() });
  }

  /**
   * An elite's flares: once one of the other side's homing missiles (or a mine after it) has been within FLARE_WARN of it for FLARE_REACT, it
   * throws FLARE_COUNT flares, if it has a throw left, is past FLARE_GAP since its last and is not stunned (a stun starts
   * its reaction over). A throw the pool refuses spends nothing.
   */
  function stepFlareModule(e, mod, dt) {
    mod.cooldown = Math.max(0, mod.cooldown - dt);
    const near = (o) => FLARE_WARN * o.speed, threat = mod.throws > 0 && mod.cooldown <= 0 && !(e.stun > 0) && (missileOn(e, near) || (e.guard && missileOn(player, near, e.flight.position, mod.stats.seek)));
    mod.react = threat ? mod.react + dt : 0;
    if (mod.react < FLARE_REACT * (e.flying?.fly.react ?? 1)) return; // a named pilot or an ace by their reflexes
    mod.react = 0;
    if (throwFlares(e, mod.stats, FLARE_COUNT) === 0) return;
    mod.throws--;
    mod.cooldown = FLARE_GAP;
  }

  /**
   * Is one of the other side's homing missiles or hunting mines (yours or the wing's on an enemy, an enemy's on a wingman) on `e`, within `reach(it)` of it, and with
   * `from` within `of` of that too.
   */
  function missileOn(e, reach, from = null, of = 0) {
    const side = ownerOf(e);
    let on = false;
    sim.ordnance.forEachActive((o) => {
      if (!on && rivals(o.owner, side) && homes(o) && o.target === e) on = o.pos.distanceTo(e.flight.position) <= reach(o) && (from === null || o.pos.distanceTo(from) <= of);
    });
    return on;
  }

  /**
   * A nova shield of a kit (an ace's, an elite wingman's) broke: a burst around it hurts the other side close by
   * (NOVA_SCALE of the item's damage, times its kit's damage scale; see kitDamage).
   */
  function kitNova(e) {
    const { novaRadius, novaDamage } = e.kit.shieldStats, owner = ownerOf(e);
    e.kit.novaArmed = false;
    emit({ type: 'burst', kind: 'nova', id: e.id, owner, pos: e.flight.position.clone(), radius: novaRadius });
    blast(e.flight.position, novaRadius, NOVA_SCALE * novaDamage * kitDamage(e), owner, kindOf('nova'), e.id, firesFor(e));
  }

  /** May kitted `e` fire a kit secondary now: past its own KIT_GAP, and past the enemy elites' shared one if it shares it, or in a squadron sector its wing's (see pairs.js WING_GAP). */
  const kitFree = (e) => e.kit.cool <= 0 && (!e.kit.shared || sim.kitGap <= 0) && !(e.wing && sim.lead?.gap > 0 && inSquad(e, sim));

  /** `e` fired a kit secondary: it waits KIT_GAP, and so (if it shares their gap) do the other enemy elites; your squadron's wing WING_GAP. */
  function kitFired(e, wait = KIT_GAP) {
    e.kit.cool = wait;
    if (e.kit.shared) sim.kitGap = wait;
    if (e.wing && sim.lead && inSquad(e, sim)) sim.lead.gap = sim.lead.every;
  }

  /** `e`'s kit item for its act (ACT_ITEMS) with a charge, when it may fire one now (kitFree), or null. */
  const actItem = (e) => (e.kit && kitFree(e) ? e.kit.secondaries.find((s) => ACT_ITEMS[e.role]?.includes(s.id) && s.charges > 0) ?? null : null);

  /** `prey` (the player, or a wingman's enemy) is within `range` of `e` and inside `cone` degrees of its nose (of its tail, `back`), and no great piece of a dead ship is between. */
  function inSight(e, prey, range, cone, back = false) {
    const f = e.flight;
    _v.copy(prey.flight.position).sub(f.position);
    const d = _v.length();
    forwardOf(f.quaternion, _fwd);
    if (back) _fwd.negate();
    return d > 0 && d <= range && _fwd.dot(_v) >= d * Math.cos(cone * DEG) && !(round && hidden(obstacleGrid, f.position, prey.flight.position, 0, _between));
  }
  const _between = [];

  const kitTarget = [player]; // what a kit swarm may paint, or a frigate's swarm fire at
  const _kitPrey = [null]; // a rival's swarm's: what they fight (see kitPreyOf)

  /**
   * What kitted enemy `e`'s kit is turned on this step: a rival's (the owner's of 2026-12-08), what they fight (wing.js
   * rivalThink: you, a ship of your side, or what else their quarry is, a decoy or another side's ship, while it shows
   * and has arrived; null with none); any other's, you, while you are alive and seen. An elite's and an ace's stay on you.
   */
  function kitPreyOf(e) {
    if (e.role !== 'rival') return player.alive && !player.unseen ? player : null;
    const foe = e.mind.foe;
    if (foe === player) return player.alive && !player.unseen ? player : null;
    return foe?.alive && !foe.hidden && !arriving(foe) ? foe : null;
  }

  /**
   * Each kitted enemy's secondaries this step, each by its rule, at its prey (see kitPreyOf: you, or for a rival what
   * they fight, a wingman or a mate alike). A seeker or swarm holds its lock or paint while the prey stays within
   * SEEK_RANGE and SEEK_CONE, and lets go once it is ready; a prey leaving the cone resets it (a let-go lock would fire
   * straight ahead). Flak fires at a prey within FLAK_RANGE and FLAK_CONE, a mine drops for one within MINE_BEHIND
   * behind, and an EMP winds up for EMP_WIND once the prey has been within EMP_IN of its radius for EMP_DWELL. Nothing
   * locks or fires at an unseen player, nor from a stunned ship. Only a lock on you warns you (and your Lock slow slows
   * it). Elites fire one item per KIT_GAP between them; an ace waits only on its own.
   */
  function stepEnemyKits(dt) {
    sim.kitGap = Math.max(0, sim.kitGap - dt);
    sim.lockingPlayer.length = 0;
    for (const e of sim.enemies) {
      const kit = e.kit;
      if (!e.alive || !kit || arriving(e)) continue;
      if (e === starFight?.foe) {
        starFight.second(dt);
        continue;
      }
      kit.cool = Math.max(0, kit.cool - dt);
      const prey = kitPreyOf(e), onYou = prey === player;
      if (e.role === 'rival' && kit.prey !== prey) { // a rival turned on another: what its kit held on the last one lets go
        if (kit.prey !== undefined) for (const s of kit.secondaries) resetSecondary(s);
        kit.prey = prey;
      }
      const able = prey !== null && !e.friendly && !(e.stun > 0) && !(e.pilot?.breakT > 0); // a named pilot breaking off hurt holds their kit; one on your side (your rider's) turns none of it on you
      stepKitModule(e, able ? prey : null, dt);
      for (const s of kit.secondaries) {
        if (ACT_ITEMS[e.role]?.includes(s.id)) {
          stepSecondary(s, { held: false, target: null, candidates: NONE }, dt); // it recharges; its act fires it
          continue;
        }
        const free = kitFree(e);
        let held = false, answered = false;
        if (s.use === 'lock' || s.use === 'paint') {
          const rule = able && inSight(e, prey, SEEK_RANGE, SEEK_CONE) && !capitalOwn.veils(prey);
          if (s.phase !== 'idle' && !rule) resetSecondary(s);
          const ready = s.phase === 'locked' || (s.phase === 'painting' && s.painted.length > 0 && s.paintT <= 0);
          held = rule && (s.phase !== 'idle' || (free && s.charges > 0)) && !(ready && free);
        } else if (s.id === 'emp') {
          if (kit.empWind > 0 && !able) kit.empWind = 0; // stunned, or the prey unseen: called off, its charge kept
          if (kit.empWind > 0) held = (kit.empWind -= dt) <= 0;
          else if (free && s.charges > 0 && !(e.stun > 0) && !e.friendly && missileOn(e, () => s.stats.radius) && !(player.alive && shipGap(player, e.flight.position, 0) <= s.stats.radius)) {
            held = answered = true; // your missile inside its reach, and you outside it: a pulse at once wipes it
          } else {
            kit.empNear = able && shipGap(prey, e.flight.position, 0) <= EMP_IN * s.stats.radius ? kit.empNear + dt : 0;
            if (kit.empNear >= EMP_DWELL && free && s.charges > 0) {
              kit.empNear = 0;
              kit.empWind = EMP_WIND;
              kitFired(e, EMP_WIND + KIT_GAP); // no other item within KIT_GAP of the pulse
              emit({ type: 'empWind', id: e.id, radius: s.stats.radius, wind: EMP_WIND });
            }
          }
        } else if (s.id === 'flak') held = able && free && s.charges > 0 && inSight(e, prey, FLAK_RANGE, FLAK_CONE);
        else if (s.id === 'mines') held = able && free && s.charges > 0 && inSight(e, prey, MINE_BEHIND, 90, true);
        const before = s.phase;
        _kitPrey[0] = prey;
        const shot = stepSecondary(s, { held, target: onYou ? player : prey, candidates: onYou ? kitTarget : _kitPrey, slow: onYou ? sim.ship.lockSlow : 1 }, dt);
        if (onYou && before === 'idle' && (s.phase === 'locking' || s.phase === 'painting')) emit({ type: 'lockWarn', id: e.id });
        if (onYou && s.phase !== 'idle' && sim.lockingPlayer.at(-1) !== e) sim.lockingPlayer.push(e);
        if (shot && fireSecondary(e, s.stats, shot)) {
          spendCharge(s);
          if (s.id !== 'emp' || answered) kitFired(e); // a wound-up EMP's gap ran from its wind-up
        }
      }
    }
  }

  /**
   * Each elite wingman's kit this step, at the enemy it fights (see foeOf) by the mirror of the enemy elites' rules
   * (stepEnemyKits), with that enemy in your place: a seeker, penetrator or swarm locks or paints while it sits within
   * SEEK_RANGE inside SEEK_CONE and lets go once ready (the swarm painting the enemies in its cone, nearest its nose
   * first); the lance charges the same way and lets go once charged with the enemy inside the aim assist; flak fires at
   * it within FLAK_RANGE inside FLAK_CONE, a mine drops for it within MINE_BEHIND behind, and an EMP pulses once it has
   * been within EMP_IN of the pulse's radius for EMP_DWELL, or at once with an enemy missile on the wingman inside it.
   * With no enemy to fight it fires nothing but that answer to a missile. A wingman waits only on its own KIT_GAP
   * (and in a squadron sector on the gap its wing shares, see pairs.js WING_GAP), with no wind-up and no warning:
   * nothing of it is aimed at you.
   */
  function stepWingKits(dt) {
    for (const w of sim.wing) {
      const kit = w.kit;
      if (!w.alive || !kit || arriving(w) || w.stun > 0) continue; // a wingman a rider holds limp uses nothing
      kit.cool = Math.max(0, kit.cool - dt);
      const foe = w.quiet ? null : foeOf(w); // (the old guard, while you hit nothing: see guardhelp.js)
      stepKitModule(w, foe, dt);
      for (const s of kit.secondaries) {
        const free = kitFree(w) && s.charges > 0;
        let held = false;
        // With no ship in its nose, a swarm takes a Swarm's drones, as yours does: they are no ships (see droneswarm.js).
        const drones = s.use === 'paint' && sim.swarm && !(foe && inSight(w, foe, SEEK_RANGE, SEEK_CONE))
          ? sim.swarm.paintable(w.flight.position, forwardOf(w.flight.quaternion, _nose), s.stats.cone, s.painted) : NONE;
        // All in its nose painted, it holds to one it has, and its paint with it.
        const prey = drones[0] ?? (s.use === 'paint' && sim.swarm ? s.painted.find((m) => m.drone !== undefined && m.alive && inSight(w, m, SEEK_RANGE, SEEK_CONE)) : undefined) ?? foe;
        if (s.use === 'lock' || s.use === 'paint' || s.use === 'charge') {
          const rule = prey !== null && inSight(w, prey, SEEK_RANGE, SEEK_CONE);
          if (s.phase !== 'idle' && !rule) resetSecondary(s);
          const ready = s.phase === 'locked' || (s.phase === 'painting' && s.painted.length > 0 && s.paintT <= 0)
            || (s.phase === 'charging' && s.chargeT >= s.stats.chargeTime && inSight(w, foe, s.stats.range, tuning.aimAssist));
          held = rule && (s.phase !== 'idle' || free) && !(ready && kitFree(w));
        } else if (s.id === 'emp') {
          kit.empNear = foe && shipGap(foe, w.flight.position, 0) <= EMP_IN * s.stats.radius ? kit.empNear + dt : 0;
          held = free && (kit.empNear >= EMP_DWELL || missileOn(w, () => s.stats.radius));
          if (held) kit.empNear = 0;
        } else if (s.id === 'flak') held = free && foe !== null && inSight(w, foe, FLAK_RANGE, FLAK_CONE);
        else if (s.id === 'mines') held = free && foe !== null && inSight(w, foe, MINE_BEHIND, 90, true);
        let candidates = held && s.use === 'paint' ? swarmCandidates(w, forwardOf(w.flight.quaternion, _nose), s.stats.cone) : NONE;
        if (held && candidates.length === 0) candidates = drones;
        const shot = stepSecondary(s, { held, target: prey, candidates }, dt);
        if (shot && fireSecondary(w, s.stats, shot)) {
          spendCharge(s);
          kitFired(w);
        }
      }
    }
  }

  /**
   * Wingman `w` is squadron mate `mate` (squadron.js squadronFor's), flying by their traits (pilots.js pilotFlying) and
   * habit on the wing (see wing.js), logged as met (`sim.pilotLog`) for the bank to settle: `w.mate` is who they are
   * (carried to a planet's next leg), `w.pilot` their nerve now and `w.flying` how they fly, as a rival's (see addRival),
   * until they are lost.
   */
  function seatMate(w, mate) {
    w.mate = mate;
    const was = mateFlying.get(mate.id); // relaunched from your capital's bay: the same sector, so the same pilot's state
    w.pilot = was?.pilot ?? { ...mate, broke: Boolean(duel), breakT: 0 }; // in a duel its nerve rules alone pull them out (see duelfight.js)
    w.flying = was?.flying ?? createFlying(mate, pilotFlying, sim.lead ? 1 : null); // they dodge in a squadron sector (see wing.js DODGE)
    mateFlying.set(mate.id, { pilot: w.pilot, flying: w.flying });
    sim.pilotLog[mate.id] ??= { downed: null, killedYou: false, kills: 0, ...(mate.reserve ? { reserve: true } : {}) };
    mateShips.set(w.id, w);
    if (was && !(sim.home && !holdsAboard(sim.home.cap, player.side))) callout('relaunch', [w]); // back from the bay, repaired, not thrown out of it; the wing's arrival is one call (see squadronArrival)
  }

  /**
   * One of the squadron mates `from` calls `what` on the radio (radio.js CALLS): a `callout` event when the radio lets
   * it through. `about` is what it is about: the callsigns and count a line may name (`who`, `foe`, `n`), and what its
   * facts are asked of (voices/facts.js). None from a mate gone, or one a rider has turned. Presentation only: nothing
   * in the fight reads the radio, and it draws from its own stream.
   */
  function callout(what, from, about = {}) {
    const heard = from.filter((w) => w.alive && w.mate && !w.mate.reserve && w.pilot && w.side === player.side);
    const line = heard.length > 0 ? noticed(sim, sim.radio.say({ what, from: heard, ...about, is: asking({ sim, air, ...about }) }, sim.time)) : null;
    if (line) emit({ type: 'callout', ...line });
    return line;
  }

  /** An enemy still flying against you, free (no part of a ship, none on your side): a sector so left is not clear on the radio. */
  const flyingFoe = (e) => e.alive && !e.mount && !e.friendly && e.side !== player.side;

  /** The mates who may speak for the wing (a downing, a clear): alive, flying for you, no rider on them. */
  function voices() {
    return sim.wing.filter((w) => w.alive && w.mate && w.pilot && w.side === player.side && !w.taken);
  }

  /** A space event's line in the comms: a mate's, else your side's control where your side is in the sector, else your own ship's; `far`: from far behind you, always your control. */
  function saySpace(text, far = false) {
    const mate = far ? undefined : voices()[0], control = SIDE_IDS.includes(player.side) && (far || sim.home || territory?.kind === 'yours');
    emit({ type: 'callout', what: 'space', id: mate?.id ?? -1, name: mate?.callsign ?? (control ? `${SIDES[player.side].short} control` : SHIPS[sim.ship.id].name), text });
  }

  /** The next wave, `groups`, comes: a later one is said (a watch has a line of its own: see spawnPlanned). */
  function waveSaid(groups) {
    if (sim.waveIndex > 0 && !groups.some((g) => g.watch)) callout('wave', voices(), { groups, index: sim.waveIndex });
  }

  /**
   * Squadron mate `w` took a hit from `source` that left their hull at what it is from `hullWas`: they call for help
   * (aid.js), or under HURT_SHARE of it say they are hit hard, unless it broke their nerve (breaking off says it: see mateMoves; never on a convoy or a
   * station, which they guard to the end: see wing.js think); a grudge-holder hit by an enemy that is not their grudge
   * already says they have a new one.
   */
  function mateHit(w, hullWas, source) {
    const d = w.dmg, under = HURT_SHARE * d.hullMax, breaks = nerveGone(w) && homeOf(sim) === player;
    if (!aid.hit(w, source) && hullWas >= under && d.hull < under && !breaks) callout('hurt', [w], { shot: source >= 0 });
    if (w.flying.habit === 'grudge' && source >= 0 && source !== w.attacker && sim.enemies.some((e) => e.id === source)) callout('grudge', [w]);
  }

  /**
   * Squadron mate `w` killed `e`: of a named rival pilot, their name; of the one shooting at you, a save; one of
   * KILL_COUNTS on their record, or their third in a moment, that; else a plain kill. A part of a ship is none of these.
   */
  function mateKill(w, e) {
    if (e.mount) return;
    const h = sim.hurtYou, save = e.id === h.by && sim.time - h.at <= GUARD_TIME;
    const n = KILL_COUNTS[killsOf(sim, air, w)], third = sim.radio.third(w.pilot.id, sim.time);
    callout(e.pilot ? 'rival' : save ? 'save' : n ? 'count' : third ? 'streak' : 'kill', [w], { enemy: e, n, ...(e.pilot ? aboutRival(e.pilot) : {}) });
  }

  /** You killed `e` (no part of a ship): a named rival's name, a mate it was shooting at says so, or your third in a moment is said. */
  function yourKill(e) {
    if (e.mount) return;
    parley.killed(e);
    const third = sim.radio.third('you', sim.time);
    const saved = sim.wing.filter((w) => w.mate && w.attacker === e.id && sim.time - w.attackedAt <= GUARD_TIME && !aid.thanks(w));
    if (e.pilot) e.pilot.finished || callout('rival', voices(), aboutRival(e.pilot)); // your nemesis's end is not talked over (voices/onair.js)
    else if (saved.length > 0) callout('saved', saved, { enemy: e });
    else if (third) callout('spree', voices());
  }

  /**
   * Squadron mate `w` has thought (wing.js think), from breaking off for `breakT` and fighting `foe` before: they say
   * so as they break off and as they come back, and a guardian as they turn on the one shooting at you.
   */
  function mateMoves(w, breakT, foe) {
    const p = w.pilot;
    if (breakT === 0 && p.breakT > 0) callout('break', [w]);
    else if (breakT > 0 && p.breakT === 0) callout('back', [w]);
    else if (w.mind.doing === 'guard' && w.mind.foe !== foe && w.mind.foe?.id === sim.hurtYou.by) callout('guard', [w]); // the one shooting at you, not one only closing
  }

  /** Enemy `e` is an elite: ELITE_HULL times its hull and shield. */
  function makeElite(e) {
    e.elite = true;
    toughen(e, ELITE_HULL);
  }

  /** Enemy `e` is a bounty's ace: aceHull times its hull and shield, a name drawn from the aces' own stream, and an
   * ace's skill (pilots.js ACE_FLYING) and its sector's dodge (aceDodgeAt). No roster pilot: it has no `pilot`. */
  function makeAce(e) {
    toughen(e, aceHull(e.role, sim.curve ?? 1));
    e.pieces = null; // its duel is measured whole
    e.ace = aceRng.pick(ACE_NAMES);
    e.flying = createFlying(ACE_FLYING, rivalFlying, aceDodgeAt(sim.curve ?? 1));
  }

  /** `e` with `k` times its hull, shield and flesh (an elite, or an ace). */
  function toughen(e, k) {
    const d = e.dmg;
    d.hull *= k;
    d.hullMax *= k;
    d.shield *= k;
    d.shieldMax *= k;
    d.flesh *= k;
    d.fleshMax *= k;
    d.fleshRate *= k;
  }

  /**
   * A fleet (see capitalraid.js): capital `cap`'s fighters, at most `most` of them out at once (with the field's room,
   * see fieldMax), each fitted by `fit` as it comes out (a battle's, see fitFor). A capital raid has one, which calls
   * its own out (see stepScramble), a fleet battle one a side: `hangar`, its reserve, the groups aboard yet to leave,
   * `leaving`, the one leaving a bay now, `gap`, the seconds till the next may (see stepLaunches), its `commander`,
   * who picks it, whether its last twelve have begun to leave (`reserves`), whether its extra wave is `called` and its ships while they are `due` (see callWave). Its fighters under repair are `stowed` (a
   * raid's stay so till called), those lost with a bay `lost`, those docked so far `docked`, and those flying `out` (as of
   * its step).
   */
  function createFleet(cap, groups, { most = Infinity, fit = null, commander = null } = {}) {
    const fleet = {
      cap, hangar: groups, leaving: null, gap: 0, stowed: [], lost: 0, docked: 0, most, fit, commander, reserves: false, called: false, due: null, destroyers: [], out: 0,
      bays: cap.parts.filter((p) => p.role === BAY).map((part) => ({ part })),
    };
    fleets.push(fleet);
    return fleet;
  }

  /** The fleet capital `cap` launches, or null with none. */
  const fleetOf = (cap) => fleets.find((f) => f.cap === cap) ?? null;

  /**
   * A capital raid opens (see capitalraid.js): capital ship `design`, flown by `side` and carrying its parts, jumps in
   * broadside RAID_AHEAD ahead of you, its patrol jumping in ESCORT_OUT off its flank toward you. The rest of its
   * scramble is aboard until its alarms ring (see raiseAlarm and stepScramble). Its fighters fly for its side, unfenced
   * as its waves would be. Null with a raid open or no room for the capital.
   */
  function openRaid(design, side) {
    if (raid) return null;
    const [{ position, quaternion }] = clearBroadside(player.flight, [{ distance: RAID_AHEAD, hull: capitalHull(CAPITAL_PLANS[design]) }], bulks);
    const cap = sim.warpCapital(position, quaternion, design, { side, parts: true });
    if (!cap) return null;
    const has = meetShip(sim.foeShip = cap, sector?.foes);
    const rival = SIDE_IDS.find((id) => id !== sim.ship.side); // whose wrecks the Bloom's fusions are
    const looked = (g) => ({ ...g, look: raidFighterRng.int(0, 0xffffffff), ...(g.fusion && { host: rival }) });
    const [patrol, ...alarms] = SCRAMBLE.map((_, k) => scrambleOf(k, cap.side).map(looked));
    raid = createFleet(cap, [], { most: MAX_ENEMIES });
    Object.assign(raid, {
      alarms, // the groups of each alarm yet to ring
      calls: [], // the groups called and leaving, first first: `{ ships, bay (its own, a repaired one's), from, waited, flare }`
      struck: new Set(), // the sections you have attacked
      gap: 0, // seconds till the next may leave
      follow: null, // the follower's look, from the cripple until it is by you
      follower: looked(cap.plan.living ? HIVE_FOLLOWER : FOLLOWER),
      mend: mendPlace(cap.plan), // where its hurt go instead of a bay (see hiveark.js)
      finisher: null, // its finisher, once it is crippled and the win paid (see finisher.js)
    });
    old = oldShipOf(cap, has, player);
    if (has.flatOrders) alarms.at(-1).push(looked(MORE_RAIDERS));
    const toward = player.flight.position.clone().sub(position).normalize(), along = forwardOf(quaternion, new Vector3());
    const ships = shipsOfGroups(patrol);
    ships.forEach((ship, i) => {
      const at = position.clone().addScaledVector(toward, ESCORT_OUT).addScaledVector(along, (i - (ships.length - 1) / 2) * ESCORT_SPREAD);
      raider(raid, ship, at, lookRotation(at, player.flight.position, new Quaternion()));
    });
    emit({ type: 'capitalRaid', id: cap.id, design, side: cap.side });
    return cap;
  }

  /** The raided capital's finisher opens (see finisher.js). */
  function openRaidFinisher() {
    raid.finisher = sim.finisher = openFinisher(raid.cap, finisherWorld);
  }

  /** `groups` as the ships they hold, one `{ role, elite, look }` each. */
  const shipsOfGroups = (groups) => groups.flatMap(({ role, count, elite, look, host }) => Array.from({ length: count }, () => ({ role, elite, look, host })));

  /** `ship` of a raid's scramble jumps in at `at` (the patrol and the follower), one of `fleet`'s. */
  function raider(fleet, ship, at, facing) {
    const e = sim.spawnEnemy(ship.role, at, facing, ship.look, { side: fleet.cap.side, host: ship.host });
    if (!e) return null;
    e.carrier = fleet.cap.id;
    e.elite = false;
    if (ship.elite) makeElite(e);
    warpIn(e);
    return e;
  }

  /**
   * You (or your wing) damaged a part of section `s` of the raid's capital: the first time for that section, the next
   * alarm rings, its groups leaving as one call.
   */
  function raiseAlarm(s) {
    if (s === null || raid.struck.has(s)) return;
    raid.struck.add(s);
    const groups = raid.alarms.shift();
    if (!groups) return;
    if (!raid.bays.some((b) => b.part.alive)) return; // no bay standing, no one comes, and no card says they will
    const ships = shipsOfGroups(groups);
    raid.calls.push({ ships, bay: null, from: null, waited: 0, flare: 0, held: 0 });
    emit({ type: 'alarm', capital: raid.cap.id, count: ships.length });
  }

  /**
   * How bay `b` of `fleet`'s stands to you: how squarely its mouth faces you (`facing`, over 0 from outside it), and
   * whether you are `seen` to be looking at it: within BAY_VIEW of where you point, facing you, with a clear line to it.
   */
  function bayAim(fleet, b) {
    const cap = fleet.cap, f = player.flight, slot = cap.plan.bays[b.part.mount.bay];
    mouthPoint(cap, slot, LAUNCH_OUT, _bayAt);
    _slotOpen.fromArray(slot.open).applyQuaternion(cap.flight.quaternion);
    _v.copy(f.position).sub(_bayAt).normalize();
    const facing = _slotOpen.dot(_v), aim = -forwardOf(f.quaternion, _fwd).dot(_v);
    _aim.facing = facing;
    _aim.aim = aim;
    _aim.seen = aim >= Math.cos(BAY_VIEW) && facing > 0 && !capitalEntry(f.position, _bayAt, 0);
    return _aim;
  }

  /**
   * The bay of `fleet`'s for a call to leave from, or null: of those standing, the one most nearly where you point that
   * you are seen looking at; with none, and `any`, `from` while it still faces you, else the one facing you best.
   */
  function launchBay(fleet, any, from) {
    let best = null, most = -Infinity;
    for (const b of fleet.bays) {
      if (!b.part.alive) continue;
      const { seen, aim, facing } = bayAim(fleet, b);
      const score = seen ? 10 + aim : !any ? -Infinity : b === from && facing > 0 ? 2 : facing;
      if (score > most) [best, most] = [b, score];
    }
    return best;
  }

  /** The guard's minelayer `e` works across the mouth of the bay standing nearest it: its `haunt` (see ai.js). */
  function haunt(fleet, e) {
    const b = nearestBay(fleet, e.flight.position);
    if (!b) {
      e.haunt = null;
      return;
    }
    const cap = fleet.cap;
    e.haunt ??= { at: new Vector3(), along: new Vector3() };
    mouthPoint(cap, cap.plan.bays[b.part.mount.bay], HAUNT_OUT, e.haunt.at);
    forwardOf(cap.flight.quaternion, e.haunt.along);
  }

  /** Where the follower jumps in: FOLLOW_BEHIND behind you, else (something in the way) above, beside or below you. */
  function followAt() {
    const f = player.flight;
    const spot = (x, y, z) => new Vector3(x, y, z).applyQuaternion(f.quaternion).multiplyScalar(FOLLOW_BEHIND).add(f.position);
    const sides = [[0, 0, 1], [0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, -1, 0]];
    for (const [x, y, z] of sides) {
      const at = spot(x, y, z);
      if (!capitalEntry(f.position, at, FOLLOW_CLEAR) && isClearSpawn(at)) return at;
    }
    return spot(0, 0, 1);
  }

  /**
   * A raid's bays send its calls out (the design, §3): the first call's ships one at a time, LAUNCH_GAP apart, while the
   * field has room, each from a bay you are looking at; with none for BAY_WAIT, from the one facing you best (a repaired
   * fighter's from its own). A bay flares FLARE_TIME before it launches: the first, any it moves to, and one that has
   * been held back by a full field. No bay standing, no one comes. Once it is crippled, the follower jumps in behind you.
   */
  function stepScramble(fleet, dt) {
    for (let i = fleet.stowed.length - 1; i >= 0; i--) { // the repaired come back on top, each by its own bay
      const s = fleet.stowed[i];
      if (s.repair > 0) continue;
      fleet.stowed.splice(i, 1);
      fleet.calls.push({ ships: [s], bay: s.bay, from: null, waited: 0, flare: 0, held: 0 });
    }
    fleet.gap = Math.max(0, fleet.gap - dt);
    const room = fleet.out < fleet.most && freeEnemies() < fieldMax;
    if (fleet.follow && room && player.alive) {
      if (raider(fleet, fleet.follow, followAt(), player.flight.quaternion.clone())) fleet.follow = null;
      return;
    }
    const call = fleet.calls[0];
    if (!call) return;
    if (!room) {
      call.held += dt;
      return;
    }
    if (call.held > FLARE_TIME) call.from = null; // its flare is long out: warn again
    call.held = 0;
    if (!call.from || (call.flare <= 0 && fleet.gap <= 1e-9)) { // one is due: from where?
      let bay = call.bay;
      if (!bay) {
        const looked = call.from !== null && bayAim(fleet, call.from).seen;
        bay = looked ? call.from : launchBay(fleet, false) ?? (call.waited >= BAY_WAIT ? launchBay(fleet, true, call.from) : null);
        if (!bay) {
          call.waited += dt;
          return;
        }
        if (bayAim(fleet, bay).seen) call.waited = 0;
      }
      if (bay !== call.from) {
        call.from = bay;
        call.flare = FLARE_TIME;
        const slot = fleet.cap.plan.bays[bay.part.mount.bay];
        emit({ type: 'bayFlare', capital: fleet.cap.id, id: bay.part.id, bay: bay.part.mount.bay, pos: mouthPoint(fleet.cap, slot, 0, new Vector3()) });
      }
    }
    const part = call.from.part;
    openDoor(fleet.cap, part.mount.bay);
    call.flare = Math.max(0, call.flare - dt);
    if (call.flare > 1e-9 || fleet.gap > 1e-9 || doorShut(fleet.cap, part.mount.bay)) return;
    const ship = call.ships[0], e = launchFighter(fleet, part, ship);
    if (!e) return; // no room after all: it stays aboard and goes next step
    if (ship.elite) {
      makeElite(e);
      old?.ship.dressed(e);
    }
    e.scrambled = sim.time;
    fleet.out++;
    fleet.gap = ship.role === 'skimmer' && call.ships[1]?.role === 'skimmer' ? LAUNCH_RIPPLE : LAUNCH_GAP; // a sac bursts its clump
    emit({ type: 'scramble', id: part.id, pos: part.flight.position.clone() });
    call.ships.shift();
    if (!call.ships.length) fleet.calls.shift();
  }

  /**
   * A fleet battle opens (see battle.js): your side's capital (see battleDesign, in its paint) jumps in broadside
   * BATTLE_BESIDE behind where you came in, the rival's BATTLE_APART beyond it, flank to flank, each with a full hull
   * bar, its parts (a battle's, see armParts) and its fleet: its escort jumping in beside it toward the foe, the rest
   * aboard for its bays, in groups that each have a job (see fleetjobs.js: yours with your rank's extra swarms), its
   * commander's to send.
   * Your squadron warps in where you came in (see squadronArrival: every mate with the run, no anonymous wingmen), and
   * you open aboard your capital (see stepOpening). Null unless both capitals have room.
   */
  function openBattle(rival) {
    if (sim.capitals.length > MAX_CAPITALS - 2) return null;
    const f = player.flight, side = sim.ship.side;
    const [a, b] = clearBroadside(f, [ // one frame for both, clear of the bodies
      { distance: -BATTLE_BESIDE, hull: capitalHull(CAPITAL_PLANS[battleDesign(side)]) },
      { distance: BATTLE_APART - BATTLE_BESIDE, hull: capitalHull(CAPITAL_PLANS[battleDesign(rival)]) },
    ], bulks);
    const ours = sim.warpCapital(a.position, a.quaternion, battleDesign(side), { side, hull: 1, parts: 'battle' });
    readyShip(ours, sim.yours);
    const theirs = sim.warpCapital(b.position, b.quaternion, battleDesign(rival), { side: rival, hull: 1, parts: 'battle' });
    const has = meetShip(sim.foeShip = theirs, sector.foes);
    soundAsIs(ours);
    soundAsIs(theirs);
    guards = guardsOf(ours, theirs);
    old = oldShipOf(theirs, has, ours);
    const perks = sim.ship.perks ?? null;
    const looked = (groups) => groups.map((g) => {
      const looks = new Map(); // one design a role in a group, as a wave's
      for (const { role } of g.ships) if (!looks.has(role)) looks.set(role, battleRng.int(0, 0xffffffff));
      return { ...g, ships: g.ships.map((s) => ({ ...s, look: looks.get(s.role) })) };
    });
    battle = { ships: new Map(), over: null, scatter: [], look: 0, ours: null, theirs: null, war: null, squad: null, healed: false }; // `healed`: whether a part of theirs has yet, which is said once
    battle.ours = createFleet(ours, looked(fleetGroups(ours.side, perks?.extraSquads ?? 0)), { most: FLEET_OUT, fit: fitFor(ours, theirs, perks), commander: createCommander(ours.side) });
    battle.theirs = createFleet(theirs, looked([...fleetGroups(theirs.side), ...(has.flatOrders ? [MORE_BOMBERS] : [])]), { most: FLEET_OUT, fit: fitFor(theirs, ours, null), commander: createCommander(theirs.side) });
    battle.war = createWar(battle.ours, battle.theirs);
    cruisers.stand(ours, theirs);
    cruisers.stand(theirs, ours);
    lookAcross();
    escortFor(battle.ours, theirs);
    escortFor(battle.theirs, ours);
    for (const fleet of [battle.ours, battle.theirs]) laterDestroyersFor(fleet);
    squadronArrival(MAX_WING, false); // where you came in, before you are aboard
    sim.home = berthAt(ours, battle.ours); // and it takes them in from then on
    boardForOpening(ours, theirs);
    emit({ type: 'battleOpen', ours: ours.id, theirs: theirs.id, rival });
    return battle;
  }

  /**
   * The opening's start (the fleet battles design, §2): you aboard capital `cap`, on the deck of the bay whose mouth
   * faces `foe` most squarely (it frames the rival far off), as landing leaves you aboard, with no landing said (the bay
   * panel is not for this) and none counted; the stick the game's, a lock or charge let go.
   */
  function boardForOpening(cap, foe) {
    const toward = _rel.copy(foe.flight.position).sub(cap.flight.position).normalize();
    const facing = (b) => _slotOpen.fromArray(b.open).applyQuaternion(cap.flight.quaternion).dot(toward);
    const bay = cap.plan.bays.reduce((best, b) => (facing(b) > facing(best) ? b : best));
    const from = deckLocal(bay, player.radius, new Vector3(), _dockTurn);
    player.landing = { cap, bay, phase: 'aboard', t: GLIDE_TIME, aboardT: 0, from, ease: 1, turn: _dockTurn.clone(), swapped: false };
    cancelHolds();
    sim.opening = { phase: 'warp', t: 0, held: true }; // `held`: a skip button down, as one may be from the sector before
    stepLanding(0); // on the deck now, not a step on
    if (capitalOwn.bolt()) emit({ type: 'refit', id: player.id });
  }

  /**
   * The opening a step on: your capital drops out of warp (phase 'warp', the view outside it), then you wait in its bay
   * (phase 'bay') OPENING_BAY, then are launched (see flingOut), the bay's door held open for it as any (see
   * openForYou); untouchable aboard, and for the launch's guard after. A press of fire, boost or a secondary in
   * `controls` (yours, before the game takes the stick; one held since before the opening counts once let go) skips
   * it: your capital's jump cut short if it is still jumping in, and launched now.
   */
  function stepOpening(controls, dt) {
    const o = sim.opening, cap = player.landing.cap;
    const down = controls.fire || controls.boost || controls.secondary, pressed = down && !o.held;
    o.held = down;
    if (pressed) {
      if (arriving(cap)) {
        cap.arrival = Math.min(cap.arrival, dt); // it arrives on this step (see stepCapitals), its parts with it
        for (const p of cap.parts) p.arrival = Math.min(p.arrival, dt);
        for (const x of cap.cruiser ? [cap.cruiser, ...cap.cruiser.parts] : []) x.arrival = Math.min(x.arrival, dt);
      }
      flingOut(false);
      return;
    }
    if (o.phase === 'warp' && arriving(cap)) return;
    if (o.phase === 'warp') Object.assign(o, { phase: 'bay', t: 0 });
    if ((o.t += dt) >= OPENING_BAY - 1e-9) flingOut(false); // launched, as landing launches you (and the opening over)
  }

  /**
   * Your side's capital in a squadron sector (see yourcapital.js) takes its place as the sector opens: broadside
   * YOURS_AHEAD ahead of you, already there, flown for your side, with no parts (nothing hurts it, nothing breaks). Its
   * cover is its point-defence mounts, a Bastion's terrace mounts and a gun in each bay's mouth (see yourcapital.js),
   * their first shots spread over COVER_EVERY. A General's capital holds an extra squad aboard (see stepHome).
   * `allies`: the id of every ally it has launched, out, aboard or gone (a shot of one's still flying spares the boss's
   * adds: see hurt).
   */
  function standYourCapital(design) {
    const { position, quaternion } = sim.capitalSpot(YOURS_AHEAD, design);
    const cap = sim.warpCapital(position, quaternion, design, { side: ship.side, arrived: true });
    if (!cap) return null;
    cap.improved = sim.yours.improved;
    guards = guardsOf(cap, null);
    const guns = [
      ...cap.plan.mounts.filter((m) => m.kind === 'pd' || m.kind === 'terrace').map((m) => ({ pos: new Vector3(...m.pos), up: new Vector3(...m.up) })),
      ...docksOf(cap.plan).map((slot) => ({ pos: new Vector3(...slot.center).addScaledVector(new Vector3(...slot.open), depthOf(slot)), up: new Vector3(...slot.open) })),
    ];
    return {
      ...berthAt(cap), reserve: SQUAD * sim.ship.perks.extraSquads,
      cover: guns.map((g, i) => ({ ...g, wait: (i / guns.length) * COVER_EVERY })),
    };
  }

  /** What your capital `cap` puts out round itself, improved, its small craft with it, against `foe`, the rival's (none in a squadron sector). */
  function guardsOf(cap, foe) {
    smallCraft = createCrew(cap, sim.yours.crew, { sim, emit, newId: () => nextId++ });
    return createGuards(cap, sim.yours.guards, foe, { sim, emit, newId: () => nextId++, cover: stepCover });
  }

  /** What works against you on the enemy's capital `cap`, with the numbers `has` (capitalstate.js meetShip), its plates toward `foe`; null with nothing bought for it. */
  function oldShipOf(cap, has, foe) {
    if (!bought(cap.improved)) return null;
    const ship = createOldShip(cap, has, { sim, emit, takeIn });
    const world = { sim, newId: () => nextId++, cover: coverAgainst, emit: (ev) => emit({ ...ev, foe: true }), home: ship.salvaged };
    return { cap, ship, craft: createCrew(cap, has.crew, world), guards: createGuards(cap, has.guards, foe, world) };
  }

  /** Ship `e` of your old capital's, shot down, is off the mouth of its bay nearest it, on its way in (see oldship.js spare); false with none standing. */
  function takeIn(e) {
    const cap = sim.foeShip, index = rivalBay(cap, e.flight.position);
    if (index === null) return false;
    const bay = e.pilot ? index : fleetOf(cap).bays.find((b) => b.part.mount.bay === index);
    leap(e, mouthPoint(cap, cap.plan.bays[index], APPROACH, new Vector3()));
    e.dock = { cap, bay, phase: 'approach', point: new Vector3() };
    e.flight.velocity.copy(cap.flight.velocity);
    interrupt(e);
    return true;
  }

  /** What the Hive-ark, your capital `home`, does beyond the others (see hivehome.js). */
  function standHive(home) {
    const hive = createHiveHome(home.cap, {
      sim, emit, mouth: (slot, out, at) => mouthPoint(home.cap, slot, out, at), repairTime, launchSpeed: LAUNCH_SPEED, launchOut: LAUNCH_OUT,
      add: (at, facing, look) => addEnemy('skimmer', at, facing, look, { draws: createRng(look).fork('skimmer') }),
      join: (e) => home.allies.add(e.id),
    }, { seed, reserve: home.reserve });
    home.reserve = 0; // a General's extra squad are its skimmers: you have no navy wing to replace
    hive.take(sim.wing);
    return hive;
  }

  /**
   * Where your wing comes home: capital `cap`, with `fleet` its battle fleet (null in a squadron sector, whose capital has
   * no parts). `stowed`, the wingmen aboard; `hurried`, whether its crews are (see hurryCrews; with its bays improved, always).
   */
  function berthAt(cap, fleet = null) {
    return { cap, fleet, stowed: [], reserve: 0, count: 0, allies: new Set(), cover: [], hurried: sim.yours.quick };
  }

  /** Whether your capital takes ships in now: here, and in a battle its bar not down. */
  function berthOpen() {
    return Boolean(sim.home) && takesIn(sim.home.cap, player.side);
  }

  /** Whether your capital fetches pods now: one that takes ships in, and not the Hive-ark. */
  function fetches() {
    return berthOpen() && !sim.home.cap.plan.maw;
  }

  /** Whether your capital sells anything now (see bayorders.js SOLD): the Hive-ark only to one who came with a brood. */
  function sells() {
    return berthOpen() && (!sim.home.cap.plan.maw || Boolean(brood));
  }

  /** The plan bays of your capital that stand: all of them in a squadron sector, in a battle those whose part is alive. */
  function standingBays() {
    return docksOf(sim.home.cap.plan).map((_, i) => i).filter((i) => bayOpen(sim.home.cap, i));
  }

  /** Your capital's standing bays, by index, nearest `pos` first. */
  function baysNearest(pos) {
    const cap = sim.home.cap;
    const d = docksOf(cap.plan).map((slot) => mouthPoint(cap, slot, 0, _bayAt).distanceTo(pos));
    return standingBays().sort((a, b) => d[a] - d[b]);
  }

  /**
   * An ally from `spec` leaves your capital's bay `bay`, LAUNCH_OUT clear of its mouth, its door (a Bastion's) opened.
   * `back`: one that had docked, coming out again.
   */
  function launchAlly(spec, bay, back = false) {
    const cap = sim.home.cap, slot = docksOf(cap.plan)[bay];
    const out = _slotOpen.fromArray(slot.open).applyQuaternion(cap.flight.quaternion).clone();
    openDoor(cap, bay);
    const w = addWingman(spec, mouthPoint(cap, slot, LAUNCH_OUT, new Vector3()), { cap, out });
    w.flight.position.addScaledVector(out, w.radius);
    sim.home.allies.add(w.id);
    emit({ type: 'allyLaunched', id: w.id, callsign: w.callsign, capital: cap.id, pos: w.flight.position.clone(), ...(back ? { back } : {}) });
    return w;
  }

  /** Whether `w` is one of your wing that docks at your capital: none on a timer nor the old guard, and in a squadron sector one it launched. */
  function boards(w) {
    return !w.beacon && !w.called && !w.guard && (sim.home.fleet !== null || Boolean(w.brood) || w.carrier === sim.home.cap.id);
  }

  /**
   * Your capital a step on: its allies repaired aboard come out again whole from the bay they went into; each ally out
   * breaks off for a bay when hurt (see dockAlly); a General's extra squad launches an ally in place of one lost, while
   * fewer than its count are out or aboard and the wing has room; and its turrets cover the space near its hull (see
   * stepCover). In a battle it is the berth of your wing alone (your fleet's comings and goings are stepFleets'), and
   * once its bar is down it throws out what is aboard, as it does you. Nothing once it has gone.
   */
  function stepHome(dt) {
    const h = sim.home;
    if (!h) return;
    if (h.fleet && (!h.cap.alive || h.cap.core)) {
      turnOut();
      return;
    }
    if (!h.cap.alive || arriving(h.cap)) return;
    if (!h.fleet && h.cap.doors.length && clearOfEnemies(h.cap, sim)) for (let i = 0; i < h.cap.doors.length; i++) openDoor(h.cap, i); // see yourcapital.js
    for (const s of h.stowed) s.repair = Math.max(0, s.repair - dt);
    for (let i = h.stowed.length - 1; i >= 0; i--) {
      if (h.stowed[i].repair > 0) continue;
      const [s] = h.stowed.splice(i, 1);
      if (s.ship.brood) h.hive.rise(s);
      else launchAlly(s.spec, s.bay, true);
    }
    h.hive?.step(dt);
    let held = 0; // a General's reserve replaces the card's wing, never a bought ship
    for (const s of h.stowed) if (!s.spec.bought) held++;
    for (const w of sim.wing) {
      if (!w.alive || !boards(w)) continue;
      if (!w.bought) held++;
      if (w.lift) continue;
      if (w.side === player.side) dockAlly(w);
      else w.dock = null; // turned by a rider (see turn): the Bloom's while it is, and no ally of your capital's
    }
    if (h.reserve > 0 && held < h.count && wingRoom() > 0 && wingArrival(1, { carrier: h.cap.id }).length > 0) h.reserve--;
    stepCover(h.cap, h.cover, HOME_GUNS, dt);
  }

  /** Your capital falling: whoever was making for a bay turns back to the fight, and whoever is aboard is thrown out as they went in. */
  function turnOut() {
    for (const w of sim.wing) w.dock = null;
    for (const s of sim.home.stowed.splice(0)) {
      const { hull, shield, flesh } = s.ship.dmg;
      const w = launchAlly(s.spec, s.bay, true);
      Object.assign(w.dmg, { hull: Math.min(hull, w.dmg.hullMax), shield, flesh });
    }
  }

  /**
   * Bay `bay` of your capital's plan is down in a battle: whoever is aboard in it is lost with it, as its fighters are (a
   * named mate shot down: see downPilot), and whoever was making for it turns for the nearest standing, or, with none, back
   * to the fight.
   */
  function wingBayLost(bay) {
    const h = sim.home, gone = h.stowed.filter((s) => s.bay === bay);
    h.stowed = h.stowed.filter((s) => s.bay !== bay);
    for (const { ship: w } of gone) {
      if (w.mate) downPilot(w, 0, null);
      emit({ type: 'wingDown', id: w.id, callsign: w.callsign, ...mateDown(w), aboard: true });
      sim.wingLost++;
      if (w.mate) callout('down', voices(), { who: w.callsign, lost: w, shot: false });
    }
    for (const w of sim.wing) {
      if (w.dock?.bay !== bay) continue;
      const [to] = baysNearest(w.flight.position);
      if (to === undefined) w.dock = null;
      else Object.assign(w.dock, { bay: to, phase: 'approach' });
    }
  }

  /** A defend's station a step on (see standStation): its shield recharging, and its turrets covering the space near it. */
  function stepStation(dt) {
    const st = sim.station;
    if (!st?.alive) return;
    stepDamageable(st.dmg, dt);
    stepCover(st, st.turrets, STATION_GUNS, dt);
  }

  /**
   * Ally `w` of your capital: hurt to RETREAT_AT of its hull it breaks off (unless told to stay out, till its next hit),
   * or called it does (see callHome), for the bay nearest it, out in front of its mouth APPROACH off and then in, its
   * door (if it has one) held open; inside, it is stowed (see stowAlly).
   */
  function dockAlly(w) {
    const cap = sim.home.cap;
    if (!w.dock && (arriving(w) || w.stayOut || w.dmg.hull > RETREAT_AT * w.dmg.hullMax || !makeForBay(w, false))) return;
    if (flyIn(w, cap, docksOf(cap.plan)[w.dock.bay], w.dock.bay)) stowAlly(w, cap);
  }

  /**
   * `ship`, making for hangar slot `slot` of capital `cap` (`ship.dock`, `{ phase, point }`), a step on: true once it is
   * inside; else its door `door` (a bay's index; null: it has none) held open and its point set, out in front of the
   * mouth APPROACH off and then in, and round again if it missed the mouth.
   */
  function flyIn(ship, cap, slot, door) {
    const d = ship.dock;
    if (inBay(cap, slot, ship.flight.position, 0)) return true;
    if (door !== null) openDoor(cap, door);
    if (d.phase === 'in' && besideBay(cap, slot, ship.flight.position, ship.radius)) d.phase = 'approach';
    if (d.phase === 'approach' && mouthPoint(cap, slot, APPROACH, d.point).distanceTo(ship.flight.position) < LINED_UP) d.phase = 'in';
    mouthPoint(cap, slot, d.phase === 'in' ? -depthOf(slot) : APPROACH, d.point); // in: the slot's middle
    return false;
  }

  /**
   * Ally `w` turns for the nearest bay standing, its fight dropped and its fire held (see wing.js dockControls), `called`
   * by you or by its own hull: false with no bay.
   */
  function makeForBay(w, called) {
    const [bay] = baysNearest(w.flight.position), cap = sim.home.cap;
    if (bay === undefined) return false;
    w.dock = { cap, bay, phase: 'approach', point: mouthPoint(cap, docksOf(cap.plan)[bay], APPROACH, new Vector3()) };
    Object.assign(w.mind, { foe: null, doing: 'escort', think: 0 }); // so, turned back, it takes a station or a fight at once
    emit({ type: 'allyRetreat', id: w.id, callsign: w.callsign, capital: cap.id, pos: w.flight.position.clone(), ...(called ? { called } : {}) });
    return true;
  }

  /** Ally `w` is aboard, off the field but keeping its place in the wing: repaired and rearmed over REPAIR_TIME, or hurried (see stepHome). */
  function stowAlly(w, cap) {
    sim.home.stowed.push({ spec: w.spec, ship: w, bay: w.dock.bay, repair: repairTime() });
    w.alive = false;
    emit({ type: 'allyDocked', id: w.id, callsign: w.callsign, capital: cap.id, pos: w.flight.position.clone() });
    emit({ type: 'despawn', id: w.id });
    aid.home(w);
  }

  /** How long a repair aboard your capital takes now. */
  function repairTime() {
    return sim.home?.hurried ? HURRIED_REPAIR : REPAIR_TIME;
  }

  /** Whether wingman `w` can be called home now: one that docks, yours, free, not already coming, and a bay to take it. */
  function canCall(w) {
    return berthOpen() && w.alive && boards(w) && !w.dock && w.side === player.side && !w.taken && !w.leaving && !arriving(w) && standingBays().length > 0;
  }

  /** Whether `w` is hurt enough for the call that takes every hurt ship. */
  function hurtPast(w) {
    return w.dmg.hull < CALL_HOME * w.dmg.hullMax;
  }

  /**
   * Call wingman `id` home: it flies for a bay as one hurt does, whatever it was doing (guarding you, or calling for help,
   * which bringing it home answers: see aid.js). Free; the price is its absence.
   */
  function callHome(id) {
    const w = sim.wing.find((x) => x.id === id);
    if (!w || !canCall(w)) return false;
    w.stayOut = false;
    aid.calledHome(w);
    return makeForBay(w, true);
  }

  /** Wingman `id` stays out: its way home taken back until it is on its last approach, and its own hull holds off till its next hit. */
  function stayOut(id) {
    const w = sim.wing.find((x) => x.id === id);
    if (!w?.alive || w.dock?.phase !== 'approach') return false;
    w.dock = null;
    w.stayOut = true;
    aid.stays(w);
    return true;
  }

  /** For the rest of this landing a repair aboard your capital takes HURRIED_REPAIR, your wing's and your fleet's, those under way too. */
  function hurryCrews() {
    const h = sim.home;
    if (player.landing?.phase !== 'aboard' || !berthOpen() || h.hurried) return false;
    h.hurried = true;
    for (const s of [...h.stowed, ...(h.fleet?.stowed ?? [])]) s.repair = Math.min(s.repair, HURRIED_REPAIR);
    return true;
  }

  /**
   * The bay's picture of your own: `rows`, one a wingman (see yourcapital.js homeRows), `hurt`, how many the call for
   * every hurt ship would take, `fleet` (a battle's: ships `out`, in `repair` and `aboard` ready) or null, and `hurried`.
   * Null with no capital of yours taking ships in.
   */
  function homeStatus() {
    if (!berthOpen()) return null;
    const h = sim.home, rows = homeRows(sim.roll, sim.wing, h.stowed, standingBays().length > 0, canCall, { pods: sim.pods, canFetch: rescue.canFetch });
    let fleet = null;
    if (h.fleet) {
      const repair = h.fleet.stowed.filter((s) => s.repair > 0).length;
      let out = 0;
      for (const e of sim.enemies) if (e.alive && e.carrier === h.cap.id) out++;
      fleet = { out, repair, aboard: h.fleet.hangar.reduce((n, g) => n + g.ships.length, 0) + h.fleet.stowed.length - repair + leaving(h.fleet) };
    }
    return { rows, hurt: sim.wing.filter((w) => w.alive && hurtPast(w) && canCall(w)).length, fleet, hurried: h.hurried };
  }

  /**
   * The turrets of your side's `cap` (your capital's, see yourcapital.js, or a defend's station's, see defend.js),
   * `turrets`, firing `guns` (`{ reach, every, damage }`): each, its wait over, fires at the enemy nearest it within
   * `reach` inside COVER_CONE of the way its mount faces, then waits `every`, else looks again after COVER_IDLE. Never
   * at a fenced ship (the boss, its parts and adds), a bounty's ace (yours to take, as the wing leaves it: see wing.js
   * huntable), one still jumping in, one on the ground, or one not hostile to your side.
   */
  function stepCover(cap, turrets, guns, dt) {
    const cos = Math.cos(COVER_CONE);
    for (const t of turrets) {
      if ((t.wait -= dt) > 0) continue;
      const up = _coverUp.copy(t.up).applyQuaternion(cap.flight.quaternion);
      const at = hullPoint(cap, t.pos, _coverAt).addScaledVector(up, COVER_MUZZLE);
      let foe = null, best = guns.reach;
      for (const e of sim.enemies) {
        if (!e.alive || e.fenced || e.ace || e.grounded || e.terms || arriving(e) || !hostile(ship.side, e.side)) continue;
        _coverRel.copy(e.flight.position).sub(at);
        const d = _coverRel.length();
        if (d < best && _coverRel.dot(up) >= cos * d && !capitalEntry(at, e.flight.position, BOLT_RADIUS)) [foe, best] = [e, d];
      }
      t.wait = foe ? guns.every : COVER_IDLE;
      t.foe = foe;
      if (foe) fireCover(cap, at, foe, guns.damage);
    }
  }

  /** The same for the platforms of an old ship of yours (see oldship.js): at the nearest of you, your wing and your fleet, as an enemy's fire. */
  function coverAgainst(cap, turrets, guns, dt) {
    const cos = Math.cos(COVER_CONE);
    for (const t of turrets) {
      if ((t.wait -= dt) > 0) continue;
      const up = _coverUp.copy(t.up).applyQuaternion(cap.flight.quaternion);
      const at = hullPoint(cap, t.pos, _coverAt).addScaledVector(up, COVER_MUZZLE);
      let foe = null, best = guns.reach;
      for (const e of foesOf('enemy', cap.side)) {
        if (e.mount || (e === player && (player.unseen || sheltered()))) continue;
        _coverRel.copy(e.flight.position).sub(at);
        const d = _coverRel.length();
        if (d < best && _coverRel.dot(up) >= cos * d && !capitalEntry(at, e.flight.position, BOLT_RADIUS)) [foe, best] = [e, d];
      }
      t.wait = foe ? guns.every : COVER_IDLE;
      t.foe = foe;
      if (!foe) continue;
      const dir = coverAim(cap, at, foe);
      const vel = dir.clone().multiplyScalar(tuning.boltSpeed).add(cap.flight.velocity);
      const kind = fireKind(cap.side, 'pdturret');
      if (sim.projectiles.spawn({ pos: at, vel, damage: guns.damage * sim.difficulty.damage, owner: 'enemy', life: tuning.boltLife, radius: BOLT_RADIUS, damageKind: kind, source: cap.id, side: cap.side })) {
        emit({ type: 'shot', owner: 'enemy', id: cap.id, kind, pos: at.clone(), dir: dir.clone() });
        old.ship.told('platforms');
      }
    }
  }

  /** The way from `from`, on `cap`, to where `foe` will be. */
  function coverAim(cap, from, foe) {
    _coverRel.copy(foe.flight.velocity).sub(cap.flight.velocity);
    const dir = leadTarget(from, foe.flight.position, _coverRel, tuning.boltSpeed, _coverAim) ? _coverAim.sub(from) : _coverAim.copy(foe.flight.position).sub(from);
    return dir.normalize();
  }

  /** A turret of your side's `cap` fires from `from` at `foe`, led: a bolt of `damage` (grown as the wing's guns are) of your side's kind, owner `'cover'`, paying nothing. */
  function fireCover(cap, from, foe, damage) {
    const dir = coverAim(cap, from, foe);
    const vel = dir.clone().multiplyScalar(tuning.boltSpeed).add(cap.flight.velocity);
    if (sim.projectiles.spawn({ pos: from, vel, damage: damage * wingGrowth(sim.difficulty.damage), owner: 'cover', life: tuning.boltLife, radius: BOLT_RADIUS, damageKind: fireKind(ship.side, 'pdturret'), source: cap.id, side: ship.side })) {
      emit({ type: 'shot', owner: 'cover', id: cap.id, pos: from.clone(), dir: dir.clone() });
    }
  }

  /**
   * How ship `s` (see fleetjobs.js JOBS) of the battle fleet of capital `home` is fitted as it comes out (see
   * createFleet): known to the battle's rules (see hurt), about its task, one that breaks parts a `bomber` of `foe`'s,
   * an elite as any (see makeElite), and for your side toughened by your rank's `perks` (see battle.js perkHull: a
   * rival's fleet takes none; an elite needs no elite leader's hull besides).
   */
  const fitFor = (home, foe, perks) => (e, s) => {
    battle.ships.set(e.id, e);
    e.berth = s;
    e.task = createTask(s.kind, home, foe);
    e.post = postOf(battle.war, home, s.kind, s.place);
    e.ai.quarry = null;
    if (e.role === 'dart') e.ai.flank = s.flank; // the flank it flies on the ship it screens (see ai.js escort)
    if (HEAVY.has(s.kind)) e.bomber = foe;
    if (s.elite) makeElite(e);
    const k = perkHull(e.role, perks, s.lead && !s.elite, s.job === 'escort');
    if (k !== 1) toughen(e, k);
  };

  /** `fleet`'s first destroyer, where it has one, and its escort (see battle.js BATTLE_ESCORT) jump in, the escort off its capital's flank toward `foe`, spread along it: the rival's destroyer comes in its escort's place. */
  function escortFor(fleet, foe) {
    const cap = fleet.cap, pos = cap.flight.position;
    if (destroyersFor(fleet) > 0) {
      bringDestroyer(fleet, 0);
      if (fleet !== battle.ours) return;
    }
    const toward = foe.flight.position.clone().sub(pos).normalize(), along = forwardOf(cap.flight.quaternion, new Vector3());
    const roles = BATTLE_ESCORT.flatMap((g) => Array.from({ length: g.count }, () => g.role));
    roles.forEach((role, i) => {
      const at = pos.clone().addScaledVector(toward, BATTLE_ESCORT_OUT).addScaledVector(along, (i - (roles.length - 1) / 2) * BATTLE_ESCORT_SPREAD);
      const e = sim.spawnEnemy(role, at, lookRotation(at, foe.flight.position, new Quaternion()), battleRng.int(0, 0xffffffff), { side: cap.side });
      if (!e) return;
      e.carrier = cap.id;
      e.elite = false;
      fleet.fit(e, { role, kind: 'escort', job: 'escort', lead: i === 0, elite: false, look: e.look });
      warpIn(e);
    });
  }

  /** How many of its navy's destroyers fly with `fleet` (see battle.js destroyersOf); `destroyers: false` is for the tests and tools that fly it without, to compare. */
  const destroyersFor = (fleet) => (sector.battle.destroyers !== false ? destroyersOf(fleet.cap.side, sim.sector ?? 1, fleet === battle.ours) : 0);

  /** The `place`th of them jumps in at its station (see battle.js stationOf), or the nearest clear spot about it, its nose to the middle ground. */
  function bringDestroyer(fleet, place) {
    const cap = fleet.cap, role = `destroyer${cap.side}`, post = postOf(battle.war, cap, 'destroyer', place).position, at = clearAbout(post) ?? post;
    const e = sim.spawnEnemy(role, at, lookRotation(at, battle.war.middle.position, new Quaternion()), destroyerRng.int(0, 0xffffffff), { side: cap.side });
    if (!e) return;
    e.carrier = cap.id;
    e.elite = false;
    fleet.fit(e, { role, kind: 'destroyer', place, job: 'escort', lead: true, elite: false, look: e.look });
    warpIn(e);
  }

  /** `spot`, or one of those about it, the nearest first, with room for a destroyer: no rock, body, hull or ship there, and inside the arena; null with none. */
  function clearAbout(spot) {
    const at = new Vector3(), ships = [player, ...sim.wing, ...sim.enemies].filter((e) => e.alive && !e.mount);
    const free = () => isClearSpawn(at, REACH) && sim.solidHulls.every((h) => hullGap(h, at) > REACH + 20) && ships.every((e) => e.flight.position.distanceTo(at) > ROOM_TO_JUMP);
    for (let off = 0; off <= 4 * ROOM_TO_JUMP; off += ROOM_TO_JUMP) for (const way of ABOUT) if (at.copy(spot).addScaledVector(way, off) && free()) return at;
    return null;
  }

  /** A wave's destroyer of `side`, in a list of its own: about `spot` or a wave's usual place, where there is room for it; with none the list is empty, and it waits. */
  function comeDestroyer(side, spot = findSpawnPoint()) {
    const at = spot && clearAbout(spot), e = at && sim.spawnEnemy(`destroyer${side}`, at, undefined, destroyerRng.int(0, 0xffffffff), { side });
    return e ? [e] : [];
  }

  /** Those of `fleet` after the first come each at its time, in place of ships of its reserve (a Compact one's drones take no room: see freeEnemies). */
  function laterDestroyersFor(fleet) {
    fleet.destroyers = DESTROYERS_AT.slice(1, destroyersFor(fleet));
    const takes = DESTROYER_WEIGHT[fleet === battle.ours ? 'ours' : 'theirs'];
    fleet.destroyers.forEach(() => makeRoom(fleet.hangar, takes, (role) => WAVE_WEIGHT[role] ?? 1));
  }
  const destroyerDue = (fleet) => (sim.time >= fleet.destroyers[0] ? 1 : 0);

  /** The next of them, once due, when the field has room: it is kept for it, as for an extra wave. */
  function bringLater(fleet) {
    if (!destroyerDue(fleet) || fieldRoomLeft() < 0) return;
    bringDestroyer(fleet, destroyersFor(fleet) - fleet.destroyers.length);
    fleet.destroyers.shift();
  }

  /**
   * The capital of `fleet`, far enough behind `foe` (see extrawave.js calls), calls in its extra wave, once a battle: more
   * of its side's ships, each fitted as its fleet's are and counted among those out (its bays send no more till there is
   * room again), jump in behind it. In a full field they are `due`: neither side's bays fill what room comes free (see
   * fieldRoomLeft) till it holds them all. One that docks hurt comes out again as any of the fleet's. The comms say it.
   */
  function callWave(fleet, foe) {
    const cap = fleet.cap;
    if (!fleet.called && calls(cap.hullBar, foe.hullBar, sim.time)) [fleet.called, fleet.due] = [true, waveFor(sim.sector ?? 1)];
    if (!fleet.due || fieldRoomLeft() < 0) return;
    const wave = fleet.due;
    fleet.due = null;
    const pos = cap.flight.position, along = forwardOf(cap.flight.quaternion, new Vector3());
    const from = pos.clone().sub(foe.flight.position).setLength(WAVE_BEHIND).add(pos);
    from.y += WAVE_OVER;
    wave.forEach((s, i) => {
      const at = from.clone().addScaledVector(along, (i - (wave.length - 1) / 2) * WAVE_SPREAD);
      const e = sim.spawnEnemy(s.role, at, lookRotation(at, foe.flight.position, new Quaternion()), battleRng.int(0, 0xffffffff), { side: cap.side });
      if (!e) return;
      e.carrier = cap.id;
      e.elite = false;
      e.extra = true;
      fleet.fit(e, { ...s, lead: false, elite: false, look: e.look });
      toughen(e, WAVE_HULL);
      warpIn(e);
    });
    emit({ type: 'extraWave', capital: cap.id, count: wave.length });
    saySpace(fleet === battle.ours ? 'Our capital has called for help. More of ours are jumping in.' : 'Their capital called for help. Those ships go for our hull.');
  }

  /**
   * The battle a step on, once its fleets have: each capital's guns follow the tug of war (see battle.js gunScale); a
   * capital broken up takes its parts with it, unscored; the first bar down to TURNING_POINT is the battle's turning
   * point, when each side may have more out at once; every fleet ship's task is stepped (see fleetjobs.js stepTasks), and
   * each side's commander looks across every LOOK_EVERY; the battle ends as the rival's capital breaks up (won) or your
   * capital's bar is down (lost), and the beaten fleet's ships warp out in turn.
   */
  function stepBattle(dt) {
    if (!battle) return;
    const a = battle.ours.cap, b = battle.theirs.cap;
    const fight = a.hullBar.hp > 0 && b.hullBar.hp > 0;
    if (fight) {
      a.guns.scale = gunScale(a, b);
      b.guns.scale = gunScale(b, a);
    }
    healParts(a, sim.time, dt, fight);
    const healing = healParts(b, sim.time, dt, fight);
    if (healing && !battle.healed) {
      battle.healed = true;
      emit({ type: 'rivalHeals', capital: b.id });
    }
    for (const cap of [a, b]) {
      if (cap.alive) continue;
      for (const p of cap.parts) { // gone with its sections (see capitalbreak.js): no blast or wreck of their own
        if (!p.alive) continue;
        p.alive = false;
        emit({ type: 'despawn', id: p.id });
      }
    }
    if ([a, b].some((cap) => cap.hullBar.hp <= TURNING_POINT * cap.hullBar.max)) battle.ours.most = battle.theirs.most = FLEET_OUT_MOST;
    if (fight && !battle.over) {
      bringLater(battle.ours);
      bringLater(battle.theirs);
      callWave(battle.ours, b);
      callWave(battle.theirs, a);
    } else for (const fleet of [battle.ours, battle.theirs]) { fleet.due = null; fleet.destroyers.length = 0; } // decided: no room is kept for a wave, or a destroyer, that has not come
    cruisers.step(dt);
    muster();
    stepTasks(battle.war, sim.time, player, openPart, seesPart);
    stepRivals(dt);
    if (sim.time >= battle.look) lookAcross();
    if (b.hullBar.hp <= 0) sim.battleLeft ??= brokenBy(a); // as the rival falls, whoever finishes it and when
    if (!battle.over && b.finishedBy) endBattle('won', b);
    else if (!battle.over && a.hullBar.hp <= 0) endBattle('lost', a);
    for (let i = battle.scatter.length - 1; i >= 0; i--) {
      const { ship: e, at } = battle.scatter[i];
      if (e.alive && sim.time < at) continue;
      battle.scatter.splice(i, 1);
      if (e.alive) flee(e);
    }
  }

  /**
   * The rival's named squadron a step on (see enemysquad.js), in a battle of a war (`sector.pilots`): they arrive together
   * SQUADRON_AT in, off their capital toward yours; a striker goes for your capital's parts; one hurt to RETREAT_AT goes
   * home to a standing bay as your allies do, unless sworn, and is out again HOME_TIME on; shot down, they are out. Once
   * their capital's bar is down none goes home.
   */
  function stepRivals(dt) {
    if (!sector.pilots) return;
    const cap = battle.theirs.cap, docks = cap.alive && !cap.core;
    if (!battle.squad) {
      if (sim.time < SQUADRON_AT || battle.over || !docks) return;
      arriveRivals();
    }
    const q = battle.squad;
    for (let i = q.stowed.length - 1; i >= 0; i--) {
      const s = q.stowed[i];
      if (!docks || !bayOpen(cap, s.bay)) { // the bay, and whoever is aboard it, lost
        q.stowed.splice(i, 1);
        if (docks && !s.again) downPilot(s.ship, 0, null);
      } else if ((s.wait -= dt) <= 0) {
        q.stowed.splice(i, 1);
        relaunchRival(s.ship, cap, s.bay);
      }
    }
    for (const e of q.ships) {
      if (!e.alive || arriving(e)) continue;
      if (e.dock && (!docks || !bayOpen(cap, e.dock.bay))) e.dock = null;
      if (!e.dock && docks && !e.pilot.sworn && e.dmg.hull <= (old?.ship.retreatAt ?? RETREAT_AT) * e.dmg.hullMax) {
        const bay = rivalBay(cap, e.flight.position);
        if (bay !== null) {
          e.dock = { cap, bay, phase: 'approach', point: new Vector3() };
          interrupt(e);
          if (!e.pilot.pulled) emit({ type: 'pilotPulls', id: e.id, callsign: e.pilot.callsign }); // said once a trip home
          e.pilot.pulled = true;
        }
      }
      if (e.dock) {
        if (!flyIn(e, cap, cap.plan.bays[e.dock.bay], e.dock.bay)) continue;
        q.stowed.push({ ship: e, bay: e.dock.bay, wait: old?.ship.homeTime ?? HOME_TIME });
        e.alive = false;
        e.dock = null;
        emit({ type: 'despawn', id: e.id });
      } else if (e.strike) {
        const s = e.strike, quarry = strikeQuarry(e, battle.ours.cap, sim.time, openPart);
        s.order.quarry = quarry;
        e.order = quarry ? s.order : null;
      }
    }
  }

  function arriveRivals() {
    const cap = battle.theirs.cap, home = battle.ours.cap.flight.position;
    const pilots = enemySquadron(squadronRng, { cast: sector.pilots.cast, mates: sector.squadron ?? [], sector: sim.sector ?? 1, side: cap.side });
    const at = home.clone().sub(cap.flight.position).setLength(ARRIVE_OUT).add(cap.flight.position);
    const { ships } = spawnFlight(pilots, at, lookRotation(at, home, new Quaternion()), null);
    ships.forEach((e) => {
      e.pilot.broke = true; // hurt, they go home: they never break off on their own
      if (!e.pilot.sworn) e.strike = createStrike(); // one sworn goes for whom they swore at
    });
    battle.squad = { ships, stowed: [], strikers: new Set(ships.filter((e) => e.strike).map((e) => e.id)) };
  }

  /** The standing bay of capital `cap` (its plan's index) whose mouth is nearest `pos`, or null with none. */
  function rivalBay(cap, pos) {
    let best = null, near = Infinity;
    cap.plan.bays.forEach((slot, i) => {
      const d = bayOpen(cap, i) ? mouthPoint(cap, slot, 0, _bayAt).distanceTo(pos) : Infinity;
      if (d < near) [best, near] = [i, d];
    });
    return best;
  }

  /** Rival `e`, repaired and rearmed aboard capital `cap`, leaves its bay `bay` again. */
  function relaunchRival(e, cap, bay) {
    const slot = cap.plan.bays[bay];
    const out = _slotOpen.fromArray(slot.open).applyQuaternion(cap.flight.quaternion).clone();
    const pos = mouthPoint(cap, slot, LAUNCH_OUT + e.radius, new Vector3());
    openDoor(cap, bay);
    Object.assign(e.dmg, { hull: e.dmg.hullMax, shield: e.dmg.shieldMax, dead: false });
    Object.assign(e, { alive: true, stun: 0, mind: createMind(), order: null });
    e.pilot.pulled = false;
    if (e.pilot.warded) { // in their second ship (see oldship.js wards): to fight, and it counts for no elite more
      e.pilot.back = true;
      Object.assign(e, { dock: null, terms: undefined });
    }
    if (e.strike) e.strike = createStrike();
    e.ai.quarry = null;
    armKit(e, e.kit.plan);
    e.flight.position.copy(pos);
    e.flight.quaternion.copy(lookRotation(pos, pos.clone().add(out), new Quaternion()));
    e.flight.velocity.copy(out).multiplyScalar(LAUNCH_SPEED).add(cap.flight.velocity);
    e.flight.throttle = 1;
    old?.ship.launched(e, null, out);
    old?.ship.dressed(e);
    sim.enemies.push(e);
    emit({ type: 'spawn', ship: e });
  }

  /** Each side's commander looks across at the other (see commander.js); you aboard for the opening have not landed. */
  function lookAcross() {
    const { ours, theirs } = battle, you = sim.opening ? null : player;
    battle.look = sim.time + LOOK_EVERY;
    for (const [mine, foe] of [[ours, theirs], [theirs, ours]]) watch(mine.commander, viewOf(mine, foe, sim.time, you, mine.commander.seen.at(-1)));
  }

  /** The ship of id `id` that flies free in a battle (a fleet's, a named pilot, a mate), or null: never you, nor a capital's gun. */
  function shipOf(id) {
    if (id < 0) return null;
    const e = battle.ships.get(id) ?? sim.wing.find((w) => w.id === id) ?? sim.enemies.find((x) => x.id === id);
    return e && !e.mount ? e : null;
  }

  /** Where whoever dealt a hit flies, or undefined with nobody there to have. */
  function shooterPos(by, source) {
    if (by === 'player') return player.flight.position;
    return (sim.wing.find((w) => w.id === source) ?? sim.enemies.find((e) => e.id === source))?.flight.position;
  }

  /** Debug: capital `cap` crippled, unscored: every part but its engines down. */
  function crippleNow(cap) {
    cap.hive?.regrowAll();
    for (const p of cap.parts) if (p.alive && p.role !== ENGINE) destroy(p, null);
    compactEnemies();
  }

  /** A part a living capital grows mid-fight (a root, a sac back), idle as one it arrived with would be. */
  function pinGrown(host, plan, mount, place) {
    const part = addPart(host, plan, mount, place);
    part.idle = IDLE_PARTS.has(part.role);
    return part;
  }

  /** A capital's part `part` is gone without being broken (a Hive-ark's root drawn back). */
  function withdrawPart(part) {
    part.alive = false;
    emit({ type: 'despawn', id: part.id });
  }

  /** Sac `part` has grown back in `old`'s place: its fleet's bay again. */
  function regrownPart(old, part) {
    for (const fleet of fleets) for (const b of fleet.bays) if (b.part === old) b.part = part;
  }

  /** Who is out this step for the battle's tasks (see fleetjobs.js createWar): each fleet's ships on duty, and whom they may fight. */
  function muster() {
    const { ours, theirs } = battle;
    for (const f of [ours, theirs]) f.ships.length = f.foes.length = 0;
    for (const e of sim.enemies) {
      if (!e.alive || e.mount || e.fenced || e.hidden || arriving(e)) continue;
      if (onDuty(e)) (e.task.home === ours.cap ? ours : theirs).ships.push(e);
      if (hostile(e.side, ours.cap.side)) ours.foes.push(e);
      if (hostile(e.side, theirs.cap.side)) theirs.foes.push(e);
    }
    theirs.foes.push(player);
    for (const w of sim.wing) if (w.alive && !arriving(w)) theirs.foes.push(w);
    for (const f of sim.freighters) if (f.alive) theirs.foes.push(f); // the rescue shuttle: no other flies in a battle
  }

  /**
   * The battle is `over` ('won' or 'lost') with capital `cap` (the beaten one) down: who finished it is said (see
   * capitalfight.js finishedBy: the finishing bonus is yours, see directBattle). Won, the rival capital counts as
   * defeated whoever finished it (a boss downed, see run.js masteryGained), and its fleet's ships scatter and warp out,
   * one every SCATTER_GAP, and it launches no more.
   */
  function endBattle(over, cap) {
    battle.over = sim.battleOver = over;
    if (over === 'lost') sim.battleLeft = brokenBy(cap);
    cruisers.leave(cap);
    emit({ type: 'battleOver', won: over === 'won', by: cap.finishedBy, design: cap.design, side: cap.side, pos: cap.flight.position.clone() });
    if (over !== 'won') return;
    defeat(cap.design);
    let k = 0;
    for (const e of sim.enemies) if (e.alive && e.carrier === cap.id) battle.scatter.push({ ship: e, at: sim.time + SCATTER_GAP * ++k });
    for (const e of battle.squad?.ships ?? []) if (e.alive) jumpOut(e);
    if (battle.squad) battle.squad.stowed.length = 0;
  }

  /** The battle's state for the HUD (see the sim's battleStatus). */
  function battleStatus() {
    const of = (fleet) => {
      const c = fleet.cap;
      let out = 0, bombers = 0;
      for (const e of sim.enemies) {
        if (!e.alive || e.carrier !== c.id) continue;
        out++;
        if (e.bomber) bombers++;
      }
      return {
        design: c.design, side: c.side, hp: c.hullBar.hp, max: c.hullBar.max, core: c.core && !c.fall?.over ? c.core.left : null,
        breaking: Boolean(c.fall?.over), crippled: c.crippled, out, bombers, broadside: c.guns.scale, standing: c.parts.reduce((n, q) => n + works(q), 0), repair: fleet === battle.ours ? repairs.under() : null,
        aboard: fleet.hangar.reduce((n, g) => n + g.ships.length, 0) + fleet.stowed.length + leaving(fleet),
      };
    };
    return { ours: of(battle.ours), theirs: of(battle.theirs), over: battle.over };
  }

  /**
   * Each fleet's fighters repair aboard, break off for a bay and dock, and its bays standing launch (crippled, none
   * stands), once its capital has arrived. A capital fallen (its bar down: its core exposed, then broken up) launches
   * and takes in no more: its fighters making for a bay turn back to the fight (the fleet battles design, §6).
   */
  function stepFleets(dt) {
    for (const fleet of fleets) {
      const cap = fleet.cap;
      if (!cap.alive) for (const p of cap.parts) if (p.alive) { // gone (broken up, or jumped): what it carried goes with it
        p.alive = false;
        emit({ type: 'despawn', id: p.id });
      }
      if (!cap.alive || cap.core) {
        for (const e of sim.enemies) if (e.alive && e.carrier === cap.id && e.dock) e.dock = null;
        continue;
      }
      if (arriving(cap)) continue;
      cap.hive?.step(dt);
      for (const s of fleet.stowed) s.repair = Math.max(0, s.repair - dt);
      fleet.out = 0;
      for (const e of sim.enemies) {
        if (!e.alive || e.carrier !== cap.id) continue;
        if (!e.lift && !e.turns) dockFighter(fleet, e); // (a destroyer goes into no bay)
        if (e.alive && !e.bought) fleet.out++;
        if (fleet === raid && e.role === 'minelayer') haunt(fleet, e);
      }
      if (fleet === raid) stepScramble(fleet, dt);
      else {
        for (let i = fleet.stowed.length - 1; i >= 0; i--) if (fleet.stowed[i].repair === 0) mended(fleet, i);
        stepLaunches(fleet, dt);
      }
    }
  }

  /** `fleet`'s `i`th ship aboard is repaired: back in its reserve, or, bought, out again from a bay standing (none: it waits). */
  function mended(fleet, i) {
    const s = fleet.stowed[i];
    if (!s.bought) {
      rejoin(fleet.hangar, fleet.stowed.splice(i, 1)[0]);
      return;
    }
    const bay = s.bay?.part && works(s.bay.part) ? s.bay.part.mount.bay : standingBays()[0];
    if (bay === undefined || !holdDoor(bay)) return;
    const { bay: _bay, repair: _repair, bought: _bought, ...spec } = fleet.stowed.splice(i, 1)[0];
    launchBomber(spec, bay);
  }

  /**
   * Fighter `e` of `fleet`'s: at RETREAT_AT of its hull it breaks off (its fire held, see ai.js docking) for the
   * nearest bay standing, out in front of its mouth APPROACH off and then in, its door (if it has one) held open for it all the way home,
   * so it has swung open by the time it turns in; inside, it is stowed (see stow).
   */
  function dockFighter(fleet, e) {
    const cap = fleet.cap;
    if (!e.dock) {
      if (e.dmg.hull > (old && cap === sim.foeShip ? old.ship.retreatAt : RETREAT_AT) * e.dmg.hullMax) return;
      const bay = (!cap.crippled && fleet.mend) || nearestBay(fleet, e.flight.position);
      if (!bay) return;
      e.dock = { cap, bay, phase: 'approach', point: new Vector3() };
      interrupt(e); // a charge or a lunge broken off
      emit({ type: 'fighterRetreat', id: e.id, capital: cap.id, pos: e.flight.position.clone() });
    }
    if (cap.crippled && e.dock.bay.slot) { // the maw takes no more in
      e.dock = null;
      return;
    }
    const { part, slot } = e.dock.bay; // a bay with a door, or the maw, with none
    if (flyIn(e, cap, slot ?? cap.plan.bays[part.mount.bay], part ? part.mount.bay : null)) stow(fleet, e);
  }

  /** `fleet`'s bay standing nearest `pos`, or null with none. */
  function nearestBay(fleet, pos) {
    let best = null, bestD = Infinity;
    for (const b of fleet.bays) {
      const d = works(b.part) ? b.part.flight.position.distanceTo(pos) : Infinity;
      if (d < bestD) [best, bestD] = [b, d];
    }
    return best;
  }

  /** The world point `out` off hangar slot `slot`'s mouth (in, for less than 0) of capital `cap`, into `at`. */
  function mouthPoint(cap, slot, out, at) {
    _slotAt.fromArray(slot.center).addScaledVector(_slotOpen.fromArray(slot.open), depthOf(slot) + out);
    return hullPoint(cap, _slotAt, at);
  }

  /** Fighter `e` of `fleet`'s is aboard its bay, gone from the field: it is repaired and rearmed there over REPAIR_TIME, and leaves again as what it was. */
  function stow(fleet, e) {
    const cap = fleet.cap, its = cap === sim.foeShip ? old?.ship : undefined;
    fleet.stowed.push({ ...(e.berth ?? { role: e.role, look: e.look, elite: e.elite === true, host: e.fusion ?? null }), bay: e.dock.bay.slot ? null : e.dock.bay, // mended in the maw, it leaves by a sac
      repair: fleet === sim.home?.fleet ? repairTime() : its?.repair ?? REPAIR_TIME, bought: e.bought === true, ...(its && { mended: true, item: its.landed(e) }) });
    fleet.docked++;
    e.alive = false;
    emit({ type: 'fighterDocked', id: e.id, capital: cap.id, first: fleet.docked === 1, pos: e.flight.position.clone() });
    emit({ type: 'despawn', id: e.id });
  }

  /**
   * A battle's `fleet` sends its groups out, one at a time from one bay, its ships LAUNCH_RIPPLE apart: once the `gap`
   * since the last is up (longer the fewer of its bays stand: see groupGap) its commander says which goes, if any fits
   * the room there is (see commander.js order; `most`, more once it spends its last twelve, and fieldMax), its bay the
   * next standing in turn. A bay behind a door (a Bastion's, see capitaldoors.js) opens it to launch, its first ship out
   * once it has swung open all the way, and holds it open while the group goes. Emits `groupAway { capital, job, count, last, navy, hunts }` (one of
   * its last twelve; its side's own warship with it; sent after you) as a group is sent, and before the first of its last
   * twelve, once it spends them, `reservesOut { id }` (its capital's).
   */
  function stepLaunches(fleet, dt) {
    const l = fleet.leaving;
    if (l) {
      openDoor(fleet.cap, l.bay.part.mount.bay); // held open while its group goes, and DOOR_HOLD after the last
      if ((l.t -= dt) > 0 || doorShut(fleet.cap, l.bay.part.mount.bay)) return;
      if (!launchFighter(fleet, l.bay.part, l.ships[0])) return; // no room after all: it stays aboard and goes next step
      fleet.out++;
      l.t = LAUNCH_RIPPLE;
      l.ships.shift();
      if (l.ships.length === 0) fleet.leaving = null;
      return;
    }
    if ((fleet.gap -= dt) > 1e-9) return;
    fleet.gap = 0;
    const standing = fleet.bays.filter((b) => works(b.part)), room = Math.min(fleet.most - fleet.out, fieldRoomLeft());
    if (standing.length === 0) return;
    const out = outFor(fleet), { commander, cap } = fleet;
    const sent = order(commander, sim.time, fleet.hangar, out, room, standing.length);
    if (commander.spent) fleet.most = FLEET_OUT_MOST;
    if (!sent) {
      fleet.gap = THINK_EVERY;
      return;
    }
    const { group, along, hunts } = sent, gone = [group, ...along], ships = gone.flatMap((g) => g.ships);
    if (group.last && commander.spent && !fleet.reserves) {
      fleet.reserves = true;
      emit({ type: 'reservesOut', id: cap.id });
    }
    emit({ type: 'groupAway', capital: cap.id, job: group.job, count: ships.length, last: group.last, navy: along.some((g) => g.job === 'navy'), hunts });
    fleet.hangar = fleet.hangar.filter((g) => !gone.includes(g));
    const bay = standing.find((b) => fleet.bays.indexOf(b) > (fleet.last ?? -1)) ?? standing[0];
    fleet.last = fleet.bays.indexOf(bay);
    openDoor(cap, bay.part.mount.bay);
    fleet.leaving = { bay, ships: hunts ? ships.map((s) => (s.kind === 'hunt' ? { ...s, kind: 'chase' } : s)) : ships, t: 0 };
    fleet.gap = groupGap(standing.length, fleet.bays.length);
    emit({ type: 'scramble', id: bay.part.id, pos: bay.part.flight.position.clone() });
  }

  /**
   * What `fleet` has out as its commander counts it: `all` and `heavy`, its own, and how many on each job; your fleet's
   * commander plans round your bay orders too, the fighters covering your capital among its guards and your bombers on
   * its bombing run (never in `all`: they fly over its cap).
   */
  function outFor(fleet) {
    const out = { all: fleet.out, heavy: 0 };
    for (const e of sim.enemies) {
      if (!e.alive || e.carrier !== fleet.cap.id) continue;
      out[e.berth.job] = (out[e.berth.job] ?? 0) + 1;
      if (e.bomber && !e.bought) out.heavy++;
    }
    if (fleet === sim.home?.fleet) for (const w of sim.wing) if (w.alive && w.bought && w.job === 'cover') out.guards = (out.guards ?? 0) + 1;
    return out;
  }

  /** The ships of `fleet`'s group leaving now that are still in its bay: the field keeps room for them. */
  const leaving = (fleet) => fleet.leaving?.ships.length ?? 0;
  /** How many more ships a battle's field holds, room kept for those leaving a bay and for an extra wave that is due. */
  const fieldRoomLeft = () => fieldMax - freeEnemies() - fleets.reduce((n, f) => n + leaving(f) + (f.due?.length ?? 0) + destroyerDue(f), 0);

  /**
   * Fighter `ship` of `fleet`'s (its `role` and `look`, and in a battle its job's: see fleetjobs.js JOBS) leaves bay part
   * `part`'s mouth, LAUNCH_OUT clear of it, at LAUNCH_SPEED on the capital's way, fitted for its fleet.
   */
  function launchFighter(fleet, part, ship) {
    const cap = fleet.cap, slot = cap.plan.bays[part.mount.bay];
    const out = _slotOpen.fromArray(slot.open).applyQuaternion(cap.flight.quaternion).clone();
    const pos = mouthPoint(cap, slot, LAUNCH_OUT, new Vector3());
    const e = sim.spawnEnemy(ship.role, pos, lookRotation(pos, pos.clone().add(out), new Quaternion()), ship.look, { side: cap.side, host: ship.host });
    if (!e) return null;
    e.flight.position.addScaledVector(out, e.radius);
    e.flight.velocity.copy(out).multiplyScalar(LAUNCH_SPEED).add(cap.flight.velocity);
    e.flight.throttle = 1;
    e.carrier = cap.id;
    e.elite = false;
    fleet.fit?.(e, ship);
    if (old && cap === sim.foeShip) {
      old.ship.launched(e, ship, out);
      old.ship.dressed(e);
    }
    return e;
  }

  /**
   * A squadron sector's answer to a wing grown from `from` places to `to` (the hangar command design, §4.2): the field
   * grows at once (see bayorders.js answeredRoom), and each wave not yet begun gains the ships a card of that many places
   * has over the first plan. A named pilot hired into the last of them (`mate`) counts as one of your squadron flying
   * does. A dead place filled again is not answered.
   */
  function answerWing(from, to, mate = null) {
    const had = answeredMates, mates = mate ? [...had, mate] : had, card = wingOf(mix);
    const room = answeredRoom((places) => fieldRoom(territory, { ...mix, wing: places }, places === card ? flying.length : mates.length), card, to);
    answeredMates = mates;
    sim.fieldMax = fieldMax += room - roomGrown;
    roomGrown = room;
    if (sim.waves.length === 0) return;
    const extra = extraShips(planFor({ ...mix, wing: from }, had, false), planFor({ ...mix, wing: to }, mates, false));
    for (let i = (sim.phase === 'arrive' ? -1 : sim.waveIndex) + 1; i < waves.length; i++) if (extra[i]?.length) waves[i] = [...waves[i], ...extra[i]];
  }

  /** Your capital's bay `bay`'s door (a Bastion's) opened and held: whether a ship can leave through it now. */
  function holdDoor(bay) {
    openDoor(sim.home.cap, bay);
    return !doorShut(sim.home.cap, bay);
  }

  /** Where a ship lifting off from your capital's bay `bay` starts (at its back, above the deck), and its way out. */
  function liftStart(bay, radius) {
    const cap = sim.home.cap, slot = docksOf(cap.plan)[bay];
    const out = new Vector3().fromArray(slot.open).applyQuaternion(cap.flight.quaternion);
    const pos = mouthPoint(cap, slot, radius + 2 - 2 * depthOf(slot), new Vector3()).addScaledVector(upOf(cap.flight.quaternion, _w), LIFT_UP);
    return { pos, out, lift: { out, mouth: mouthPoint(cap, slot, 0, new Vector3()) } };
  }

  /** A wingman from `spec` lifts off inside your capital's bay `bay`. */
  function launchWing(spec, bay) {
    const { pos, out, lift } = liftStart(bay, WING_LIFT_RADIUS);
    const w = addWingman(spec, pos, { cap: sim.home.cap, out });
    w.lift = lift;
    sim.home.allies.add(w.id);
    return w;
  }

  /** Creature `spec.id` of your brood, fallen here, lifts off regrown inside your Hive-ark's maw (see broodwing.js), in its old place in the bay's list. */
  function launchBrood(spec, bay) {
    const { pos, out, lift } = liftStart(bay, WING_LIFT_RADIUS), w = brood.regrow(spec.id, pos);
    lookRotation(pos, pos.clone().add(out), w.flight.quaternion);
    w.flight.velocity.copy(out).multiplyScalar(LAUNCH_SPEED).add(sim.home.cap.flight.velocity);
    w.flight.throttle = 1;
    w.lift = lift;
    sim.roll[sim.roll.findIndex((o) => o.brood?.id === spec.id)] = w;
    emit({ type: 'spawn', ship: w });
  }

  /** The rescue shuttle for `pod` lifts off inside your capital's bay `bay` (see rescue.js): a plain wingman's hull and speed, and no gun. */
  function launchShuttle(pod, bay) {
    const { pos, out, lift } = liftStart(bay, WING_LIFT_RADIUS), look = createRng(pod.ship).fork('shuttle');
    const dmg = createDamageable(wingHull());
    const f = makeShip('freighter', planSideShip(look, 'courier', sim.ship.side), wornPalette(look, sim.ship.side, true), scaledParams(tuning, wingShip(SHUTTLE_SHIP)), dmg, pos, lookRotation(pos, pos.clone().add(out), new Quaternion()), YOURS);
    f.flight.velocity.copy(out).multiplyScalar(LAUNCH_SPEED).add(sim.home.cap.flight.velocity);
    f.flight.throttle = 1;
    Object.assign(f, { wing: true, freighter: true, shuttle: pod, lift, dock: null });
    sim.freighters.push(f);
    emit({ type: 'spawn', ship: f });
  }

  /** Ship `f` (the rescue shuttle) steered into the nearest bay of your capital's standing, another picked as its own falls: true once inside, null with none. */
  function bringIn(f) {
    const cap = sim.home.cap;
    if (f.dock && !bayOpen(cap, f.dock.bay)) f.dock = null;
    if (!berthOpen() || standingBays().length === 0) return null;
    f.dock ??= { cap, bay: baysNearest(f.flight.position)[0], phase: 'approach', point: new Vector3() };
    return flyIn(f, cap, docksOf(cap.plan)[f.dock.bay], f.dock.bay);
  }

  /** A bought bomber (`spec`, a fleet ship's) lifts off inside your capital's bay `bay`, over the field's room. */
  function launchBomber(spec, bay) {
    const cap = sim.home.cap, { pos, out, lift } = liftStart(bay, BOMBER_LIFT_RADIUS);
    const e = addEnemy(spec.role, pos, lookRotation(pos, pos.clone().add(out), new Quaternion()), spec.look, { side: cap.side });
    e.flight.velocity.copy(out).multiplyScalar(LAUNCH_SPEED).add(cap.flight.velocity);
    e.flight.throttle = 1;
    Object.assign(e, { carrier: cap.id, elite: false, bought: true, lift });
    sim.home.fleet.fit(e, spec);
    return e;
  }

  /**
   * Bay part `part` of `fleet`'s is down: the fighters aboard it (repairing, ready or launching, and in a battle half
   * its share of the reserve: see fleetjobs.js loseShare) go down with it, and any making for it turn for the nearest
   * bay standing, or, with none, back to the fight.
   */
  function bayLost(fleet, part) {
    const b = fleet.bays.find((x) => x.part === part);
    let aboard = fleet.stowed.filter((s) => s.bay === b).length;
    fleet.stowed = fleet.stowed.filter((s) => s.bay !== b);
    if (fleet.leaving?.bay === b) {
      aboard += leaving(fleet);
      fleet.leaving = null;
    }
    if (fleet === raid) {
      for (const c of fleet.calls) {
        if (c.bay === b) aboard += c.ships.length; // repaired and about to leave it
        else if (c.from === b) Object.assign(c, { from: null, waited: 0 }); // its call takes another
      }
      fleet.calls = fleet.calls.filter((c) => c.bay !== b);
    }
    else aboard += loseShare(fleet.hangar, fleet.bays.filter((x) => x === b || works(x.part)).length);
    fleet.lost += aboard;
    if (sim.home?.fleet === fleet) wingBayLost(part.mount.bay);
    for (const e of sim.enemies) {
      if (e.dock?.bay !== b) continue;
      const to = nearestBay(fleet, e.flight.position);
      if (to) Object.assign(e.dock, { bay: to, phase: 'approach' });
      else e.dock = null;
    }
    if (aboard > 0) emit({ type: 'fightersLost', capital: fleet.cap.id, count: aboard, pos: part.flight.position.clone() });
  }

  /** `fleet`'s state for the HUD (see the sim's raidStatus). */
  function fleetStatus(fleet) {
    const { cap } = fleet;
    let out = 0;
    for (const e of sim.enemies) if (e.alive && e.carrier === cap.id) out++;
    const ready = fleet.stowed.filter((s) => s.repair === 0).length;
    const job = raidJob(cap, player.flight.position);
    return {
      cap, design: cap.design, side: cap.side, crippled: cap.crippled, out, lost: fleet.lost,
      aboard: fleet.alarms.flat().reduce((n, g) => n + g.count, 0) + fleet.calls.reduce((n, c) => n + c.ships.length, 0) + ready,
      repair: fleet.stowed.length - ready,
      job, steps: job ? stepsOf(cap, job.section) : [],
      finisher: fleet.finisher ?? null,
    };
  }

  /** One of a boss's own fighters at `pos`: its design and livery, and the size its deck says (see the carrier's plan). */
  const spawnCraft = (host, pos, quaternion) => sim.spawnEnemy('dart', pos, quaternion, host.fighterLook, { fenced: host.fenced, radius: host.plan.strip?.craft });

  /** A fighter of `host`'s for its deck (see carrierfight.js), jumping in with it if it still is. Null with no room. */
  function deckCraft(host) {
    const dart = spawnCraft(host, host.flight.position.clone(), host.flight.quaternion.clone());
    if (dart) dart.arrival = host.arrival;
    return dart;
  }

  /** A carrier's keel mines: out of its belly's hatches, falling clear of it (see KEEL_MINES). */
  function dropKeelMines(ship) {
    const down = upOf(ship.flight.quaternion, new Vector3()).negate(), m = ENEMY_MINE, { hatches } = ship.plan;
    for (let i = 0; i < KEEL_MINES.count; i++) {
      const pos = hullPoint(ship, _from.fromArray(hatches[i % hatches.length]), new Vector3()).addScaledVector(down, LAUNCH_OUT);
      _w.copy(down).multiplyScalar(KEEL_DROP).add(ship.flight.velocity);
      if (sim.ordnance.spawn({ kind: 'mine', ...hunting(m), pos, vel: _w, damage: m.damage * damageScale(ship), blast: m.blast, fuse: m.fuse, arm: MORTAR_ARM, life: m.life, owner: 'enemy', source: ship.id, damageKind: fireOf(ship), side: firesFor(ship) })) {
        emit({ type: 'mineDrop', pos: pos.clone(), owner: 'enemy' });
      }
    }
  }

  /** A carrier's two escorts come out by its bays as they open: its form's kind, its own, to the count of CARRIER_FIGHTERS. */
  function launchEscorts(host) {
    const bays = host.parts.filter((p) => p.alive && p.role === 'hangar');
    for (let i = 0; i < 2 && bays.length > 0; i++) {
      const bay = bays[i % bays.length], f = bay.flight, out = forwardOf(f.quaternion, _fwd);
      const pos = f.position.clone().addScaledVector(out, bay.radius + LAUNCH_OUT * (2 + i));
      const ship = sim.spawnEnemy(host.form.escort, pos, f.quaternion.clone(), undefined, { fenced: host.fenced });
      if (!ship) return;
      ship.carrier = host.id;
      ship.escort = host;
      ship.flight.velocity.copy(out).multiplyScalar(LAUNCH_SPEED).add(f.velocity);
      host.fighters++;
      emit({ type: 'scramble', id: bay.id, pos: pos.clone() });
    }
  }

  const deckIo = {
    spawn: () => deckCraft(sim.boss),
    launched(dart) {
      dart.carrier = sim.boss.id; // a boss's fighters are its own
      sim.boss.fighters++;
      emit({ type: 'scramble', id: dart.id, pos: dart.flight.position.clone() });
    },
  };

  /** A hangar bay launches up to two fighters out of its mouth, while its carrier has fewer than CARRIER_FIGHTERS out. */
  function scramble(bay) {
    const host = bay.mount.host, f = bay.flight;
    const out = forwardOf(f.quaternion, _fwd), up = upOf(f.quaternion, _up);
    let launched = 0;
    for (let i = 0; i < 2 && host.fighters < CARRIER_FIGHTERS; i++) {
      const pos = f.position.clone().addScaledVector(out, bay.radius + LAUNCH_OUT).addScaledVector(up, i ? -4 : 4);
      const dart = spawnCraft(host, pos, f.quaternion.clone()); // a boss's fighters are its
      if (!dart) break;
      dart.carrier = host.id;
      dart.flight.velocity.copy(out).multiplyScalar(LAUNCH_SPEED).add(f.velocity);
      host.fighters++;
      launched++;
    }
    if (launched > 0) emit({ type: 'scramble', id: bay.id, pos: f.position.clone() });
  }

  /**
   * A carrier's reserve scrambles in its last stand (see the carrier in ai.js): fighters drop out of its belly's hatches,
   * one from each in turn, up to CARRIER_FIGHTERS out, the first of them an elite in a kit. Each place in a launch pays
   * once (see paidFor), however many launches fill it, so a stand held open is not worth farming.
   */
  function launchReserve(host) {
    if (!host.reserve) {
      host.reserve = Array.from({ length: CARRIER_FIGHTERS }, () => ({ paid: false }));
      emit({ type: 'lastStand', id: host.id, role: host.role, side: host.side, pos: host.flight.position.clone() });
    }
    const f = host.flight, { hatches } = host.plan, down = upOf(f.quaternion, new Vector3()).negate();
    for (let i = 0; host.fighters < CARRIER_FIGHTERS; i++) {
      const pos = hullPoint(host, _from.fromArray(hatches[i % hatches.length]), new Vector3()).addScaledVector(down, LAUNCH_OUT * (1 + 2 * Math.floor(i / hatches.length)));
      const dart = spawnCraft(host, pos, f.quaternion.clone());
      if (!dart) return;
      dart.carrier = host.id;
      dart.flight.velocity.copy(down).multiplyScalar(LAUNCH_SPEED).add(f.velocity);
      dart.place = host.reserve[i];
      host.fighters++;
      if (i === 0) {
        makeElite(dart);
        armKit(dart, planKit(reserveRng, 'dart', null, gunsAtSector(sim.sector ?? 1)));
      }
      if (i < hatches.length) emit({ type: 'scramble', id: host.id, pos: pos.clone() });
    }
  }

  /**
   * The oldest part of `host`'s riding a mount that can detach is launched: `free` from then on, no longer pinned or
   * held, it flies by its own AI, leaving along its mount's normal at LAUNCH_SPEED on top of its host's velocity. Its
   * socket stays its until it dies (see rebuildSockets). Null with none riding.
   */
  function launchPart(host) {
    const part = host.parts.find((p) => p.alive && p.mount.detach && !p.mount.free);
    if (!part) return null;
    part.mount.free = true;
    part.flight.velocity.copy(host.flight.velocity).addScaledVector(part.mount.up, LAUNCH_SPEED);
    emit({ type: 'scramble', id: part.id, pos: part.flight.position.clone() });
    return part;
  }

  /**
   * Each socket of `host`'s (a mount that can detach) whose part has died gets a new one on the same mount, of the
   * same plan, its role's `rebuild` seconds after, while the host stands (never, for a role without a `rebuild`).
   */
  function rebuildSockets(host) {
    if (!host.alive) return; // its parts went with it
    for (const socket of host.sockets) {
      if (socket.ship.alive) continue;
      socket.down ??= sim.time;
      if (sim.time - socket.down < (ROLE_STATS[socket.part.role].rebuild ?? Infinity) - 1e-9) continue; // a role without one never rebuilds
      socket.ship = addPart(host, socket.part.plan, mountOn(socket.part.mount, host.parts), socket.ship.place);
      socket.down = null;
    }
  }

  /**
   * A boss in several bodies, or one that may shatter, a step on. In bodies, it is where its live ones are, at their mean
   * and their mean velocity. One that shatters (its role's `shatter`, see shatter.js): whole in a phase that `shatters`,
   * its `whole` timer runs down, and at none it shatters; shattered, its fuse runs down, and at none, once a shot they
   * make between them is over (prismfight.js boosting), its ships are `fusing`, all they had begun broken off: it faces
   * you and stands where they would lie about it, and once each has come to its place there they join. Once one of them
   * is down the others never join again: it cannot be whole.
   */
  function stepSplit(boss, dt) {
    const rule = ROLE_STATS[boss.role].shatter;
    const split = boss.split;
    if (!split) {
      if (!rule || !phaseOf(boss).shatters || arriving(boss)) return;
      boss.whole = Math.max(0, boss.whole - dt);
      if (boss.whole === 0) shatterBoss(boss, rule);
      return;
    }
    if (oneMore(boss) && !split.bodies.some((s) => s.alive)) { // all it showed are down: here is the one it did not (the Swarm says where: droneswarm.js)
      const body = addBody(boss, split.last, split.bodies.at(-1).flight.position.clone(), createRng(boss.look).fork('last body').int(0, 0xffffffff));
      body.wave = null;
      body.mount = { host: boss, free: true };
      boss.parts.push(body);
      split.bodies.push(body);
    }
    const ships = split.bodies.filter((s) => s.alive);
    const f = boss.flight;
    f.position.set(0, 0, 0);
    f.velocity.set(0, 0, 0);
    for (const s of ships) {
      f.position.add(s.flight.position);
      f.velocity.add(s.flight.velocity);
    }
    f.position.divideScalar(ships.length);
    f.velocity.divideScalar(ships.length);
    if (!rule) return;
    if (ships.length < split.bodies.length) {
      split.fusing = false;
      split.timer = Infinity;
      return;
    }
    if (!split.fusing) {
      split.timer = Math.max(0, split.timer - dt);
      if (split.timer > 0 || boosting(boss)) return;
      split.fusing = true;
      lookRotation(f.position, player.flight.position, f.quaternion);
      emit({ type: 'lockingUp', role: boss.role, pos: f.position.clone() });
    }
    wholeAt(boss.plan, f.quaternion, ships, f.position);
    if (fuseReady(boss, ships, rule)) fuseBoss(boss, rule, ships);
  }

  /**
   * `boss` shatters by its `rule`: what it had begun is broken off, its own ship leaves the fight, and a ship of each
   * role of `rule.into` breaks away at `rule.kick`, from where its plan says it lies in it (`apart`), in line with it, a
   * part of it flying free (`mount: { host, free }`) in its livery. Each has an even share of its maximum hull, and of
   * its hull (at its floor, as a staged show floors it); once they have been apart before, of its hull what it had left
   * then, less its share of what the whole has lost since. Each hardens as its boss does. The parts that lie on one of
   * them (a Prism's mirrors, on its Guard) ride it from here, the first time mended.
   */
  function shatterBoss(boss, rule) {
    const f = boss.flight, d = boss.dmg, { knee, free } = ROLE_STATS[boss.role], looks = createRng(boss.look).fork('ships'), { pools } = boss;
    breakOffPrism(boss, prismIo);
    const all = pools && rule.into.reduce((sum, role) => sum + pools[role], 0);
    const ships = rule.into.map((role) => {
      const spot = boss.plan.apart[role], stats = ROLE_STATS[role];
      const out = new Vector3(...spot.out).normalize().applyQuaternion(f.quaternion), at = hullPoint(boss, _v.fromArray(spot.at), new Vector3());
      const dmg = createDamageable({ hull: d.hullMax / rule.into.length, floor: d.floor });
      dmg.hull = pools ? (d.hull * pools[role]) / all : d.hull / rule.into.length;
      dmg.staying = createStaying(dmg.hullMax, knee, [], free);
      const ship = makeShip(role, planShip(looks, role), boss.palette, stats.flight, dmg, at, f.quaternion.clone(), { side: boss.side, class: stats.class, fenced: boss.fenced });
      ship.flight.velocity.copy(f.velocity).addScaledVector(out, rule.kick);
      sim.enemies.push(ship);
      emit({ type: 'spawn', ship });
      return ship;
    });
    if (!pools) for (const p of boss.parts) mend(p);
    seatMirrors(boss, ships.find((s) => s.role === 'guard'));
    splitInto(boss, ships, { timer: rule.fuse, fusing: false });
    emit({ type: 'bossShatter', role: boss.role, pos: f.position.clone() });
  }

  /** A boss's part, whole again: one that was down stands where it was (what it paid, it has paid). */
  function mend(part) {
    part.dmg.hull = part.dmg.hullMax;
    if (part.alive) return;
    part.alive = true;
    part.dmg.dead = false;
    if (!sim.enemies.includes(part)) sim.enemies.push(part);
    emit({ type: 'spawn', ship: part });
  }

  /** `boss`'s mirrors ride `ship`, one of the three it has come apart into, or with none its own hull, where they lie in the whole. */
  function seatMirrors(boss, ship = null) {
    for (const { mount } of boss.parts) {
      if (mount.kind !== 'reflector') continue;
      const { at } = boss.plan.apart[(ship ?? mount.on).role];
      mount.offset.addScaledVector(_v.fromArray(at), ship ? -1 : 1);
      mount.on = ship;
    }
  }

  /**
   * `boss`'s `ships` have met: it is one again, back in the fight where they met (its position, see stepSplit), its hull
   * theirs, as it was; they are gone (unscored, unexploded), and it is whole for `rule.whole`.
   */
  function fuseBoss(boss, rule, ships) {
    boss.dmg.hull = pooledHull(ships);
    boss.pools = Object.fromEntries(ships.map((s) => [s.role, s.dmg.hull]));
    seatMirrors(boss);
    for (const s of ships) {
      s.alive = false;
      emit({ type: 'despawn', id: s.id });
    }
    for (let i = boss.parts.length - 1; i >= 0; i--) if (ships.includes(boss.parts[i])) boss.parts.splice(i, 1);
    boss.split = null;
    boss.whole = rule.whole;
    rejoined(boss);
    sim.enemies.push(boss);
    emit({ type: 'spawn', ship: boss });
    emit({ type: 'bossFuse', role: boss.role, pos: boss.flight.position.clone() });
  }

  /**
   * A host's parts (a boss's, a small machine's) turn on their mounts, each the way its mount turns (see createMount;
   * they are pinned after): a part whose role has a `spin` of its own (a saw) at that, but not while it is stunned
   * (jammed).
   */
  function turnParts(host, dt) {
    for (const p of host.parts) {
      const { spin } = ROLE_STATS[p.role];
      if (spin !== undefined && !(p.stun > 0)) p.mount.spin += p.mount.turn * spin * dt;
    }
  }

  /** How many of the boss's fighters still fly. */
  function countFighters(boss) {
    let n = 0;
    for (const e of sim.enemies) if (e.alive && e.carrier === boss.id) n++;
    boss.fighters = n;
  }

  /**
   * An enemy's shot from its next gun, along that gun's mount's barrel if it is on one, else along its nose, spread a
   * little: a bolt (at its role's `boltSpeed` and `spread` where it has them), or with `shot` (its kit primary's) that
   * gun's bolt, slug or pellets (see fireKit). A rail slug spreads as a bolt does
   * (unspread, it never missed); its glint is the warning. A mount that fires is stamped with the time (its kick).
   */
  /**
   * A capital's gun's own hull, if a bolt fired from `from` at `vel` never meets it in its `life` (so it need not be
   * tested against it every step: a capital's guns throw many shots through the space close round it), or null.
   */
  function flownClear(ship, from, vel, life) {
    const cap = ship.mount?.host;
    if (!cap?.capital) return null;
    _clearEnd.copy(vel).sub(cap.flight.velocity).multiplyScalar(life).add(from); // as the hull sees it fly
    return shipHit(cap, from, _clearEnd, BOLT_RADIUS, 1) === null ? cap : null;
  }

  function fireEnemy(ship, shot = null) {
    const f = ship.flight, g = ship.gunIndex++ % ship.plan.guns.length, k = pivotOf(ship.plan, g);
    if (gunGone(ship, g)) return;
    muzzle(ship, g, _v);
    const stats = ROLE_STATS[ship.role];
    const spread = (stats.spread ?? tuning.enemySpread) * (ship.grounded && sim.calls ? RADAR_SPREAD : 1) * (ship.flying?.fly.spread ?? 1);
    spreadDirection(k >= 0 ? barrel(ship, k, _n) : forwardOf(f.quaternion, _n), spread, ship.draws ?? rng, _n); // a brought ship's on its own stream (see bring)
    const laid = shot && ship.kit.laid;
    if (laid && (_w.copy(laid).sub(_v).angleTo(_n) < ship.kit.plan.lays || ship.star?.drawn())) _n.copy(_w).normalize();
    let fired;
    const flak = ship.role === 'broadside' ? takeShell(ship, sim.time) : null;
    if (flak) fired = fireBroadsideFlak(ship, _v, _n, flak);
    else if (shot) fired = fireKit(ship, _v, _n, shot);
    else {
      _w.copy(_n).multiplyScalar(stats.boltSpeed ?? tuning.enemyBoltSpeed).add(f.velocity);
      const life = ship.role === 'broadside' ? shellLife(ship, ENEMY_BOLT_LIFE) : ship.salvo?.lives ?? ENEMY_BOLT_LIFE; // a great gun's gets there from however far
      fired = sim.projectiles.spawn({
        pos: _v, vel: _w, damage: (formOf(ship)?.damage ?? stats.boltDamage ?? tuning.enemyBoltDamage) * damageScale(ship) * (ship.salvo?.hits ?? 1), owner: 'enemy', life, radius: stats.boltRadius ?? BOLT_RADIUS, kind: stats.boltLook, ...(ship.ai.feeds && { feeds: ship.ai.feeds.id, fill: SHUTTER.fill }),
        damageKind: fireOf(ship), source: ship.id, side: firesFor(ship), burst: stats.burst ?? 0, clearOf: flownClear(ship, _v, _w, life),
        fall: ship.ai.rise > 0 ? overWall(ship, _v, _n, stats.boltSpeed) : 0, // (a field gun's, over the ground between)
      });
      if (fired) emit({ type: 'shot', owner: 'enemy', friendly: ship.friendly, id: ship.id, kind: voiceOf(ship), pos: _v.clone(), dir: _n.clone() });
    }
    if (fired && k >= 0) ship.pivots[k].fired = sim.time;
    if (fired) ship.star?.fires();
  }

  /** Enemy `e`'s rails alight for `left` seconds before its slug; one who lays his gun (oldguard.js LAYS) picks now where you will be by then, by how you fly now. */
  function lightRails(e, left) {
    if (e.kit.plan.lays) {
      const t = e.star?.guess ?? preyShip(e, sim)?.flight;
      if (!t) return; // nobody to lay it on
      e.kit.laid = t.position.clone().addScaledVector(t.velocity, left);
    }
    e.kit.glint = left;
    emit({ type: 'glint', id: e.id, pos: e.flight.position.clone() });
  }

  /**
   * Kitted `ship`'s kit primary `shot` from `from` along `dir`, its side's: one bolt or slug, or its pellets' pattern.
   * Returns whether anything left it.
   */
  function fireKit(ship, from, dir, shot) {
    const owner = ownerOf(ship);
    let fired = false;
    if (shot.pellets === 1) fired = spawnKitBolt(ship, from, dir, shot, owner);
    else {
      rightOf(ship.flight.quaternion, _right);
      upOf(ship.flight.quaternion, _up);
      scatterPattern(shot.pellets, shot.cone, ship.kit.scatterTurn, _pattern);
      ship.kit.scatterTurn = (ship.kit.scatterTurn + GOLDEN) % (Math.PI * 2);
      for (const p of _pattern) {
        _dir.copy(dir).addScaledVector(_right, Math.tan(p.x)).addScaledVector(_up, Math.tan(p.y)).normalize();
        if (spawnKitBolt(ship, from, _dir, shot, owner)) fired = true;
      }
    }
    if (fired) emit({ type: 'shot', owner, friendly: ship.friendly, id: ship.id, kind: voiceOf(ship), weapon: ship.kit.primary.id, pos: from.clone(), dir: dir.clone() });
    return fired;
  }

  /**
   * Enemy `ship`'s gun is torn off it (see rack.js): from here its trigger does nothing, nor its role's own shot
   * (GUN_ACTS), one it was aiming or winding up lost. All else it does as it did. A big ship's gun comes off whole: you
   * destroyed it.
   */
  function disarm(ship) {
    ship.disarmed = true;
    if (riding(ship)) {
      brood?.wreck(ship.flight.position, -1);
      return destroy(ship, 'player');
    }
    if (ROLE_STATS[ship.role].lance) interrupt(ship);
    if (ship.kit?.glint > 0) ship.kit.glint = 0;
  }

  /**
   * A barbshell's volley: BARB_COUNT barbs from its mouth at BARB_SPEED, fanned BARB_FAN apart across its prey's path
   * (see ai.js quarry) about its aim at where it will be (straight out of its mouth if that is behind it).
   */
  function volley(ship) {
    const f = ship.flight, t = quarry(ship, sim);
    const from = muzzle(ship, 0, new Vector3());
    const out = forwardOf(f.quaternion, new Vector3());
    const aim = (leadTarget(from, t.position, t.velocity, BARB_SPEED, new Vector3()) ?? t.position.clone()).sub(from).normalize();
    if (!(aim.dot(out) > 0)) aim.copy(out);
    const across = t.velocity.clone().projectOnPlane(aim); // the way their path runs past the aim…
    if (across.lengthSq() < 1) rightOf(f.quaternion, across).projectOnPlane(aim); // …or the shell's own side
    if (across.lengthSq() < 1e-6) upOf(f.quaternion, across).projectOnPlane(aim);
    across.normalize();
    const dir = new Vector3();
    for (let i = 0; i < BARB_COUNT; i++) {
      const a = (i - (BARB_COUNT - 1) / 2) * BARB_FAN;
      dir.copy(aim).multiplyScalar(Math.cos(a)).addScaledVector(across, Math.sin(a)).multiplyScalar(BARB_SPEED).add(f.velocity);
      sim.projectiles.spawn({
        pos: from, vel: dir, damage: BARB_DAMAGE * sim.difficulty.damage, owner: 'enemy', life: BARB_LIFE, radius: BARB_RADIUS, kind: 'barb',
        damageKind: fireOf(ship), source: ship.id, side: firesFor(ship),
      });
    }
    emit({ type: 'shot', owner: 'enemy', friendly: ship.friendly, id: ship.id, kind: voiceOf(ship), pos: from.clone(), dir: aim.clone() });
  }

  /**
   * One of a kit primary's projectiles, `owner`'s, from `pos` along `dir`. A Needle dart carries the ship its shooter is
   * on: a wingman's foe (see wing.js foeOf), an enemy's prey (ai.js preyShip: its side quarry, else you).
   */
  function spawnKitBolt(ship, pos, dir, shot, owner) {
    _w.copy(dir).multiplyScalar(shot.speed).add(ship.flight.velocity);
    const target = shot.turn > 0 ? (ship.wing ? foeOf(ship) : preyShip(ship, sim)) : null;
    return sim.projectiles.spawn({
      pos, vel: _w, damage: shot.damage, owner, life: shot.life, radius: BOLT_RADIUS, kind: shot.kind, pierce: shot.pierce,
      damageKind: shot.damageKind, source: ship.id, side: firesFor(ship), target, turn: shot.turn, seek: shot.seek, leaps: shot.leaps, leap: shot.leap, falloff: shot.falloff, bounces: shot.bounces, bounce: shot.bounce, violet: ship.violet === true,
    });
  }

  /**
   * Where an aiming lance's line runs to (a sniper's, an Aegis's: its role's `lance`): its range along its aim, or the
   * first rock, hulk, prop or body on it.
   */
  function traceAim(ship, range = ROLE_STATS[ship.role].lance.range) {
    muzzle(ship, 0, _from);
    _to.copy(ship.ai.aim).multiplyScalar(range).add(_from);
    const met = hitsTerrain(_from, _to, _v, null, false, !ship.friendly);
    ship.ai.reach = met ? _from.distanceTo(_v) : range;
    return met;
  }

  /** Where whoever `ship` goes for is, or, of you unseen, was last seen; null: nobody. */
  const seenAt = (ship) => { const prey = preyShip(ship, sim); return prey === player && player.unseen ? sim.lastSeen : prey?.flight.position ?? null; };
  /** Where a striker's line runs to, as far as its shot flies, and where that passes whoever it is for (its ring is drawn there; 0: behind it, or nobody). */
  function traceStrike(ship) {
    traceAim(ship, STRIKER.speed * STRIKER.life);
    const { ai } = ship, at = seenAt(ship);
    ai.far = at ? Math.min(ai.reach, Math.max(0, _to.copy(at).sub(_from).dot(ai.aim))) : 0;
  }
  /** Whom a Bloom flyer's attack is for, if it is not you: `mate`, their id. */
  const atWhom = (ship) => { const prey = preyShip(ship, sim); return prey && prey !== player ? { mate: prey.id } : {}; };
  /** One enemy bolt of `ship`'s from `from` along `dir`, its side's, with `more` of its own. */
  const flyerShot = (ship, from, dir, { speed, damage, ...more }) => sim.projectiles.spawn({
    pos: from, vel: _bounce.copy(dir).multiplyScalar(speed), damage: damage * damageScale(ship), owner: ownerOf(ship), radius: BOLT_RADIUS, damageKind: fireOf(ship), source: ship.id, side: firesFor(ship), ...more,
  });
  const _markLists = []; // { side, at, ships, wing, freighters, list }
  /** Whom the small guns of `ship`, its drones and its dish are for: its side's foes (see foesOf), no part of a great ship, listed once a step for all that side's. One killed since stays in it: ask `alive`. */
  function smallMarks(ship) {
    const side = firesFor(ship);
    let l = null;
    for (let i = 0; i < _markLists.length; i++) if (_markLists[i].side === side) l = _markLists[i];
    if (!l) _markLists.push((l = { side, at: -1, ships: 0, wing: 0, freighters: 0, list: [] }));
    if (l.at !== sim.time || l.ships !== sim.enemies.length || l.wing !== sim.wing.length || l.freighters !== sim.freighters.length) {
      l.at = sim.time; l.ships = sim.enemies.length; l.wing = sim.wing.length; l.freighters = sim.freighters.length;
      let n = foesBefore('enemy', side, l.list, 0);
      for (const e of sim.enemies) if (!e.mount && enemyFoe('enemy', side, e)) l.list[n++] = e;
      l.list.length = foesAfter('enemy', l.list, n); // cut, never emptied first (see foesOf)
    }
    return l.list;
  }
  /** A bolt of a destroyer's small gun (smallguns.js). */
  const smallShot = (ship, from, dir) => {
    spreadDirection(dir, SMALL.spread, ship.draws ?? rng, dir);
    if (flyerShot(ship, from, dir, { speed: SMALL.speed, damage: SMALL.damage, life: (SMALL.range * 1.2) / SMALL.speed })) emit({ type: 'shot', owner: 'enemy', friendly: ship.friendly, id: ship.id, kind: voiceOf(ship), pos: from.clone(), dir: dir.clone() });
  };
  /** A striker's shot, along the line it showed (see bloomflyers.js). */
  function fireStrike(ship) {
    muzzle(ship, 0, _from);
    if (!flyerShot(ship, _from, ship.ai.aim, { speed: STRIKER.speed, damage: STRIKER.damage, life: STRIKER.life, near: STRIKER.blast, kind: 'strike' })) return;
    emit({ type: 'strike', id: ship.id, friendly: ship.friendly, pos: _from.clone(), dir: ship.ai.aim.clone() });
  }
  /** One shot of the ship that loads `ship`, a shutter, into it. */
  function feedShutter(ship) {
    const by = ship.ai.feeder, at = ship.flight;
    muzzle(by, 0, _from);
    if (!leadTarget(_from, at.position, at.velocity, SHUTTER.speed, _to)) _to.copy(at.position);
    const way = _to.sub(_from).normalize();
    if (flyerShot(by, _from, way, { speed: SHUTTER.speed, damage: SHUTTER.sipDamage, life: SHUTTER.life, kind: 'acidfire', feeds: ship.id, fill: SHUTTER.sipFill })) emit({ type: 'shot', owner: 'enemy', friendly: by.friendly, id: by.id, kind: voiceOf(by), pos: _from.clone(), dir: way.clone() });
  }
  /** A shutter open throws back what it gathered, from its eye, at where whoever filled it will be. */
  function throwBack(ship) {
    const prey = preyShip(ship, sim), at = prey === player && player.unseen ? null : prey?.flight; // (you gone from sight: along its nose, where it last saw you)
    _from.copy(ship.flight.position);
    if (!at || !leadTarget(_from, at.position, at.velocity, SHUTTER.speed, _to)) _to.copy(at?.position ?? forwardOf(ship.flight.quaternion, _to).add(_from));
    const way = _to.sub(_from).normalize();
    for (let i = 0; i < SHUTTER.bolts; i++) flyerShot(ship, _from, thrownWay(i, way, _n), { speed: SHUTTER.speed, damage: SHUTTER.damage, life: SHUTTER.life, kind: 'acidfire' });
    emit({ type: 'throwBack', id: ship.id, friendly: ship.friendly, pos: _from.clone(), dir: way.clone() });
  }

  /**
   * A lance's beam (a sniper's, an Aegis's) along its locked aim, stopped by rocks, hulks, props and bodies (which it
   * does not cut), hurting every foe on it (see foesOf) its lance's damage, of its side's kind; with a charge in its
   * kit's lance (a sniper's), the kit's lance fires along the aim instead.
   */
  function fireSnipe(ship) {
    const lance = actItem(ship), spec = ROLE_STATS[ship.role].lance;
    if (lance) {
      fireLance(ship, { ...lance.stats, range: spec.range }, kindOf('lance'), 0, ship.ai.aim); // no farther than its aim line
      spendCharge(lance);
      kitFired(ship);
      return;
    }
    rouse(traceAim(ship), ship.friendly);
    _to.copy(ship.ai.aim).multiplyScalar(ship.ai.reach).add(_from);
    const stop = fireStop('enemy', firesFor(ship), _from, _to);
    if (stop) stopAt(stop.by, _from, _to, stop.t, _to, spec.damage * sim.difficulty.damage, 'enemy', ship.id);
    const hits = [];
    for (const e of foesOf('enemy', firesFor(ship))) {
      const t = segmentSphereHit(_from, _to, e.flight.position, e.radius * HIT_SCALE + SNIPE_BEAM);
      if (t !== null) hits.push({ ship: e, amount: spec.damage * sim.difficulty.damage, at: _from.clone().lerp(_to, t), from: ship.ai.aim.clone().negate() });
    }
    strike(hits, null, fireOf(ship), ship.id);
    emit({ type: 'beam', from: _from.clone(), to: _to.clone(), owner: 'enemy' });
  }

  /** Wingman `w` flies with you, here: what a boss does to you it may do to them. */
  const mayStrike = (w) => w.alive && !arriving(w) && w.side === player.side;
  /** A boss's line of fire from `from` to `to`, `width` wide, is on wingman `w`, whomever it was meant for: a beam, a rail shot, a stream. */
  const onLine = (w, from, to, width) => mayStrike(w) && segmentSphereHit(from, to, w.flight.position, shotRadius(w) * HIT_SCALE + width) !== null;

  /**
   * A ship's beam (`ai.beam`, see beam.js) while it charges or sweeps: each beam of its fan from its emitter along its
   * aim, its BEAMS range long or up to the first rock, hulk, prop or body on it (its `reach`, which it does not cut).
   * Sweeping, each beam hurts a player on it once a pass, and a wingman once a pass whichever of them it is on.
   */
  function traceBeam(ship) {
    const beam = ship.ai.beam, spec = BEAMS[ship.role];
    for (let i = 0; i < beam.split; i++) {
      emitterOf(ship, _from);
      _to.copy(beam.aims[i]).multiplyScalar(spec.range).add(_from);
      const met = hitsTerrain(_from, _to, _v);
      beam.reach[i] = met ? _from.distanceTo(_v) : spec.range;
      if (beam.mode !== 'sweep') continue;
      rouse(met, ship.friendly);
      _to.copy(beam.aims[i]).multiplyScalar(beam.reach[i]).add(_from);
      for (const w of sim.wing) {
        if (beam.mates.has(w.id) || !onLine(w, _from, _to, spec.width)) continue;
        beam.mates.add(w.id);
        hurt(w, spec.damage * damageScale(ship), w.flight.position.clone(), beam.aims[i].clone().negate(), null, null, ship.id);
      }
      if (beam.burned[i] || !player.alive) continue;
      const t = segmentSphereHit(_from, _to, player.flight.position, shotRadius(player) * HIT_SCALE + spec.width);
      if (t === null) continue;
      beam.burned[i] = true;
      hurt(player, spec.damage * damageScale(ship), _v.copy(_from).lerp(_to, t), _w.copy(beam.aims[i]).negate(), null, null, ship.id);
    }
  }

  /**
   * A rail shot (see the Ironmaw's railgun; `spec` is `{ reach, width, damage }`): a line from `from` along `dir` (a
   * unit vector) out to `reach`, or to the first rock, hulk, prop or body on it, which it does not cut. It hurts a
   * player or a wingman within `width` of it (past their radius) once, for `damage` times the damage scale, shoving them along it
   * at RAIL_SHOVE, and shows as a heavy beam.
   */
  function fireRail(ship, from, dir, spec) {
    _to.copy(dir).multiplyScalar(spec.reach).add(from);
    const met = hitsTerrain(from, _to, _v);
    if (met) _to.copy(_v);
    rouse(met, false);
    if (player.alive) {
      const t = segmentSphereHit(from, _to, player.flight.position, shotRadius(player) * HIT_SCALE + spec.width);
      if (t !== null) {
        player.flight.velocity.addScaledVector(dir, RAIL_SHOVE); // before the hurt (see the mimic's bite)
        hurt(player, spec.damage * damageScale(ship), _w.copy(from).lerp(_to, t), dir.clone().negate(), null, null, ship.id);
      }
    }
    for (const w of sim.wing) {
      if (!onLine(w, from, _to, spec.width)) continue;
      w.flight.velocity.addScaledVector(dir, RAIL_SHOVE);
      hurt(w, spec.damage * damageScale(ship), w.flight.position.clone(), dir.clone().negate(), null, null, ship.id);
    }
    emit({ type: 'beam', from: from.clone(), to: _to.clone(), owner: 'enemy', heavy: true });
  }

  /**
   * A shrapnel spit (`spec` is a role's `spew`: see the Ironmaw's spec, Reusable parts): `count` enemy bolts from `from`
   * round `dir` (a unit vector), laid evenly over a fan `spec.fan` wide (see scatterPattern), each at `spec.speed` on
   * top of the spitter's velocity, hurting `spec.damage` times the damage scale and living `spec.life`.
   */
  function spew(ship, from, dir, spec, count) {
    _right.crossVectors(dir, Math.abs(dir.y) < 0.99 ? UP : _w.set(1, 0, 0)).normalize();
    _up.crossVectors(_right, dir);
    scatterPattern(count, spec.fan / 2 / DEG, 0, _pattern);
    for (const p of _pattern) {
      _dir.copy(dir).addScaledVector(_right, Math.tan(p.x)).addScaledVector(_up, Math.tan(p.y)).normalize();
      _w.copy(_dir).multiplyScalar(spec.speed).add(ship.flight.velocity);
      sim.projectiles.spawn({
        pos: from, vel: _w, damage: spec.damage * damageScale(ship), owner: 'enemy', life: spec.life, radius: BOLT_RADIUS,
        damageKind: fireOf(ship), source: ship.id, side: firesFor(ship),
      });
    }
    emit({ type: 'spew', id: ship.id, pos: from.clone(), dir: dir.clone(), count });
  }

  /**
   * A blade leaves launcher `ship`'s mouth (`ai.from`) along its aim (`ai.dir`), straight (see ironmawfight.js BLADES):
   * it does its damage for its reach, then tumbles on harmless as long as it fades.
   */
  function throwBlade(ship) {
    const { speed, reach, fade, damage, radius } = BLADES, out = reach / speed;
    const thrown = sim.ordnance.spawn({
      kind: 'blade', pos: ship.ai.from, vel: _dir.copy(ship.ai.dir).multiplyScalar(speed), damage: damage * damageScale(ship),
      fuse: radius, life: out + fade, out, owner: 'enemy', source: ship.id,
    });
    if (thrown) emit({ type: 'bladeThrow', id: ship.id, pos: ship.ai.from.clone(), dir: ship.ai.dir.clone() });
  }

  /** A boss's piece or blade, `radius` round, goes from `p0` to `p1` through each wingman it meets, hurting them `damage` once (`through`: those it has met): it was not stopped by them on its way to you. Whether `mark` was one. */
  function throughWing(through, p0, p1, radius, damage, source, mark = null) {
    let hit = false;
    for (const w of sim.wing) {
      if (!mayStrike(w) || through.has(w)) continue;
      const t = shipHit(w, p0, p1, radius, HIT_SCALE);
      if (t === null) continue;
      through.add(w);
      hit ||= w === mark;
      hurt(w, damage, p0.clone().lerp(p1, t), p0.clone().sub(w.flight.position).normalize(), null, null, source);
    }
    return hit;
  }

  /**
   * A blade a step on (see throwBlade): it buries itself in the first rock, hulk or prop it meets, hurting it, or in the
   * ground; the first ship of yours it passes within its radius takes its damage once, and it shatters. Shots don't stop it.
   */
  function flyBlade(o) {
    if (!(o.damage > 0)) return; // spent: it tumbles on and harms nothing
    const met = hitsTerrain(o.prev, o.pos, _v);
    let first = met ? o.prev.distanceTo(_v) / Math.max(1e-9, o.prev.distanceTo(o.pos)) : Infinity, ship = null;
    for (const s of [player, ...sim.wing]) {
      if (s === player ? !player.alive : !mayStrike(s)) continue;
      const t = shipHit(s, o.prev, o.pos, o.fuse, HIT_SCALE);
      if (t !== null && t < first) { first = t; ship = s; }
    }
    if (first === Infinity) return;
    if (!ship) rouse(met, false);
    const at = o.prev.clone().lerp(o.pos, first);
    if (ship) {
      emit({ type: 'bladeHit', id: o.source, pos: at.clone() });
      hurt(ship, o.damage, at, o.prev.clone().sub(ship.flight.position).normalize(), null, null, o.source);
    } else {
      emit({ type: 'hit', targetId: null, pos: at.clone(), shield: false, effect: null });
      if (met.pos) hitObstacle(met, o.damage, false, null, at);
    }
    sim.ordnance.kill(o);
  }

  /**
   * Crusher jaws closing (`spec` is a role's `jaws`: see the Ironmaw's spec, Reusable parts) on the point `from` (a
   * maw), facing `dir` (a unit vector): you and every wingman within `spec.reach` of it (past their radius) and within
   * `spec.cone` of `dir` are shoved `spec.shove` out of the cone, square to its axis, and hurt `spec.damage` times the damage scale;
   * every rock there is crushed (unscored). It emits `jawsSlam { id, pos, hit }` (`hit`: whether it caught the player).
   */
  function slam(ship, from, dir, spec) {
    const inside = (pos, pad) => {
      _w.copy(pos).sub(from);
      const d = _w.length();
      return d <= spec.reach + pad && (d < 1e-6 || _w.angleTo(dir) <= spec.cone);
    };
    for (const a of asteroids) if (a.alive && inside(a.pos, a.radius)) shatter(a, false, false);
    const hit = player.alive && inside(player.flight.position, player.radius);
    emit({ type: 'jawsSlam', id: ship.id, pos: from.clone(), hit });
    for (const s of [player, ...sim.wing]) {
      if (s === player ? !hit : !(mayStrike(s) && inside(s.flight.position, s.radius))) continue;
      const out = _w.copy(s.flight.position).sub(from);
      out.addScaledVector(dir, -out.dot(dir));
      if (out.lengthSq() < 1e-6) rightOf(ship.flight.quaternion, out);
      out.normalize();
      s.flight.velocity.addScaledVector(out, spec.shove); // before the hurt (see the mimic's bite)
      hurt(s, spec.damage * damageScale(ship), s.flight.position.clone(), out.clone().negate(), null, null, ship.id);
    }
  }

  /** A minelayer's mine, dropped behind it; past ENEMY_MINES of the enemies' dropped mines live, the oldest goes. */
  function layEnemyMine(ship) {
    roomForMine('enemy', ENEMY_MINES);
    const f = ship.flight;
    _from.copy(forwardOf(f.quaternion, _fwd)).multiplyScalar(-ship.radius * LAUNCH_AHEAD).add(f.position);
    _w.copy(f.velocity).multiplyScalar(MINE_DROP_SPEED);
    const m = ENEMY_MINE;
    if (sim.ordnance.spawn({
      kind: 'mine', ...hunting(m), pos: _from, vel: _w, damage: m.damage * sim.difficulty.damage, blast: m.blast, fuse: m.fuse, arm: m.arm, life: m.life, owner: 'enemy',
      damageKind: fireOf(ship), side: firesFor(ship), dropped: true,
    })) {
      emit({ type: 'mineDrop', pos: _from.clone(), owner: 'enemy' });
    }
  }

  /**
   * An enemy's homing missiles, one from each of its launchers, at its quarry: its side quarry (the decoy, a wingman
   * or the freighter), else the player. Every launcher sits on a mount (a battery's rails, a frigate's pods, the
   * tubes of a dreadnought's racks that still stand), so each missile leaves along its rail or tube within RAIL_SPREAD, kicking it, and the launch
   * flashes at each mouth.
   */
  function launchEnemyMissiles(ship) {
    const item = actItem(ship);
    const prey = mateOf(ship, 'racks') ?? sideQuarry(ship, sim) ?? player;
    spend(ship, 'racks');
    if (launchPasses(ship, item !== null)) return;
    if (item && prey.alive) { // a frigate's kit: one roster seeker at its prey, or a swarm's pair at the player while seen
      if (item.id === 'swarm' && player.unseen) return; // nothing fires at an unseen player, whatever the frigate flies at
      const shot = item.id === 'swarm' ? { fire: 'swarm', targets: kitTarget } : { fire: item.id, target: prey };
      if (fireSecondary(ship, item.stats, shot)) {
        spendCharge(item);
        kitFired(ship);
      }
      return;
    }
    const tubes = ship.role === 'dreadnought' ? openTubes(ship) : ship.plan.guns.map((_, g) => g).filter((g) => !gunGone(ship, g));
    if (!prey.alive || sim.ordnance.max - sim.ordnance.activeCount < tubes.length) return;
    const m = ENEMY_MISSILE, mouths = [];
    for (const g of tubes) {
      mouths.push(muzzle(ship, g, _from).clone());
      const k = pivotOf(ship.plan, g);
      spreadDirection(barrel(ship, k, _dir), RAIL_SPREAD, rng, _dir);
      ship.pivots[k].fired = sim.time;
      sim.ordnance.spawn({
        kind: 'missile', pos: _from, vel: _dir.multiplyScalar(m.speed), damage: m.damage * damageScale(ship), life: m.life,
        turnRate: m.turnRate, speed: m.speed, target: prey, targetId: prey.id, owner: 'enemy', source: ship.id,
        damageKind: fireOf(ship), side: firesFor(ship),
      });
    }
    emit({ type: 'missile', pos: ship.flight.position.clone(), mouths, count: tubes.length, homing: true, owner: 'enemy', friendly: ship.friendly });
  }

  /**
   * A mine mortar's mine, lobbed from its tube to a point MORTAR_HANG over the ground (or the deck it stands on) within MORTAR_SPREAD of the
   * mortar: launched at the speed the mines' drag brings to rest there, armed once it has risen. Its tube kicks.
   */
  function lobMine(ship) {
    muzzle(ship, 0, _from);
    const a = rng.range(0, Math.PI * 2), d = rng.range(0, MORTAR_SPREAD), site = ship.flight.position;
    const x = site.x + Math.cos(a) * d, z = site.z + Math.sin(a) * d;
    _to.set(x, (gasWorks ? site.y : terrain.surfaceAt(x, z)) + rng.range(...MORTAR_HANG), z);
    _w.copy(_to).sub(_from).multiplyScalar(-Math.log(MINE_DRAG));
    const m = ENEMY_MINE;
    if (sim.ordnance.spawn({ kind: 'mine', ...hunting(m), pos: _from, vel: _w, damage: m.damage * sim.difficulty.damage, blast: m.blast, fuse: m.fuse, arm: MORTAR_ARM, life: m.life, owner: 'enemy', source: ship.id })) {
      ship.ai.flash = MORTAR_FLASH;
      ship.pivots[0].fired = sim.time; // its tube kicks
      emit({ type: 'mineDrop', pos: _from.clone(), owner: 'enemy' });
    }
  }

  /**
   * A mine of `ship`'s sent out to rest at a point `shell` ([near, far]) from it in a direction from `stream`: launched
   * at the speed its drag brings to rest there, armed as a mortar's is, living TENDER_MINE_LIFE. Whether
   * it went.
   */
  function sendMine(ship, stream, shell) {
    const from = ship.flight.position.clone(), m = ENEMY_MINE;
    const rest = randomUnit(stream, new Vector3()).multiplyScalar(stream.range(...shell)).add(from);
    const vel = rest.sub(from).multiplyScalar(-Math.log(MINE_DRAG));
    return sim.ordnance.spawn({ kind: 'mine', ...hunting(m), pos: from, vel, damage: m.damage * damageScale(ship), blast: m.blast, fuse: m.fuse, arm: MORTAR_ARM, life: TENDER_MINE_LIFE, owner: 'enemy', source: ship.id });
  }

  /** A mine tender's mine, TENDER_SHELL out in a direction from the hostile satellites' stream. */
  function tendMine(ship) {
    if (sendMine(ship, hostileRng, TENDER_SHELL)) emit({ type: 'mineDrop', pos: ship.flight.position.clone(), owner: 'enemy' });
  }

  /** Where an ovarch's brood bursts from (into `out`): BROOD_CLEAR past its radius, along the line from its centre through its sac. */
  const ventOf = (ship, out) => hullPoint(ship, out.fromArray(ship.plan.sac).setLength(ship.radius + BROOD_CLEAR), out);

  /**
   * An ovarch births a needlefin shoal (see spawnShoal) at its vent, its fighters' look, marked as its own (`parent`)
   * and outside any wave, already running at the player as the enemies see them (see enemyAim), or, with none to run
   * at, circling. (It waits for room before its tell: see the ovarch in ai.js.)
   */
  function birth(ship) {
    const at = ventOf(ship, new Vector3());
    const fins = spawnShoal(at, ship.flight.quaternion, ship.fighterLook, { mother: player.alive ? ship : null, prey: enemyAim(sim).position, fenced: ship.fenced });
    if (fins.length === 0) return;
    for (const f of fins) f.parent = ship.id;
    emit({ type: 'birth', id: ship.id, pos: at });
  }

  /**
   * An ovarch lobs a clutch of EGG_CLUTCH eggs (those that keep it under EGG_MAX in flight) from its vent, each to hatch
   * EGG_REACH off within EGG_SPREAD of the line to the player as the enemies see them (see enemyAim; or the way it
   * faces, with no player), all from its own stream: launched at the speed the mines' drag slows to reach there
   * EGG_HATCH later, as it hatches (see hatchEgg).
   */
  function layClutch(ship) {
    let live = 0;
    sim.ordnance.forEachActive((o) => { if (o.kind === 'egg' && o.source === ship.id) live++; });
    const from = ventOf(ship, new Vector3()), aim = new Vector3(), off = new Vector3();
    if (player.alive) aim.copy(enemyAim(sim).position).sub(from).normalize();
    else forwardOf(ship.flight.quaternion, aim);
    let laid = 0;
    for (let k = 0; k < EGG_CLUTCH && live + laid < EGG_MAX; k++) {
      randomUnit(ovarchRng, off).cross(aim);
      if (off.lengthSq() < 1e-9) off.set(aim.y, -aim.x, 0);
      const dir = aim.clone().applyAxisAngle(off.normalize(), ovarchRng.range(0, EGG_SPREAD));
      const vel = dir.multiplyScalar((ovarchRng.range(...EGG_REACH) * -Math.log(MINE_DRAG)) / (1 - MINE_DRAG ** EGG_HATCH));
      if (!sim.ordnance.spawn({ kind: 'egg', pos: from, vel, life: EGG_HATCH, owner: 'enemy', source: ship.id })) break;
      laid++;
    }
    if (laid > 0) emit({ type: 'clutch', id: ship.id, pos: from });
  }

  /**
   * An egg left unshot hatches: EGG_SPORES spores burst from it, as many as there is room for under fieldMax, its
   * mother's (its `source`), and only if she lives through the step (an egg never outlives her: see bossDown).
   */
  function hatchEgg(o) {
    const mother = sim.enemies.find((e) => e.id === o.source && e.alive);
    const count = Math.min(EGG_SPORES, fieldMax - freeEnemies() - broods.reduce((n, b) => n + b.count, 0));
    if (mother && count > 0) broods.push({ ship: mother, role: 'spore', count, sent: true, at: o.pos.clone() });
  }

  /** An ovarch's wall of acid a step on (see ovarch.js): rocks and bodies stop it, its acid clings. */
  function stepSac(ship, dt) {
    stepBurst(ship, player, sim.wing.filter(mayStrike), dt, (from, to) => hitsTerrain(from, to, _v) !== null, (who, from) => {
      if (who === player) player.acid = CLING.time;
      hurt(who, BURST.damage * damageScale(ship), who.flight.position.clone(), from.clone().sub(who.flight.position).normalize(), null, null, ship.id);
    });
  }

  /**
   * An acid glob bursts at `at`: its splash (a blast: see burst), then its cloud: one puff as big as it says
   * (`puff`), a lone ovarch glob's seven of LOB_PUFF, one on the point and one LOB_PUFF out along each of the six ways of
   * the lob's own frame (its flight, a way square to it, and the third), so they overlap with no gap.
   */
  function splashAcid(o, at) {
    const center = at.clone(), f = o.vel.clone(), { puff } = o; // the burst spends it
    burst(o, center, 'acid');
    if (puff > 0) {
      sim.cloud.lay(center, puff);
      return;
    }
    if (f.lengthSq() < 1e-12) f.set(0, 0, -1);
    f.normalize();
    const r = new Vector3().crossVectors(f, UP);
    if (r.lengthSq() < 1e-6) r.crossVectors(f, new Vector3(1, 0, 0));
    r.normalize();
    const u = new Vector3().crossVectors(r, f);
    sim.cloud.lay(center, LOB_PUFF);
    for (const way of [f, r, u]) for (const sign of [1, -1]) sim.cloud.lay(way.clone().multiplyScalar(sign * LOB_PUFF).add(center), LOB_PUFF);
  }

  /**
   * A beam tower's line while it aims or fires: from its emitter (left in `_from`) along its aim, TOWER_REACH long or
   * up to the first rock, prop, structure, body or ground on it (`ai.reach`, its end left in `_to`). Firing, it
   * burns a player on it once a shot; one of your base's, whoever on it is against you.
   */
  function traceTower(ship) {
    const ai = ship.ai;
    muzzle(ship, 0, _from);
    _to.copy(ai.aim).multiplyScalar(TOWER_REACH).add(_from);
    const met = hitsTerrain(_from, _to, _v, null, ship.friendly, !ship.friendly);
    ai.reach = met ? _from.distanceTo(_v) : TOWER_REACH;
    _to.copy(ai.aim).multiplyScalar(ai.reach).add(_from);
    if (ai.mode !== 'fire' || ai.burned) return;
    rouse(met, ship.friendly);
    if (ship.friendly) {
      ai.burned = true; // all on it as it starts
      const hits = [];
      for (const e of foesOf('enemy', firesFor(ship))) {
        const t = segmentSphereHit(_from, _to, e.flight.position, e.radius * HIT_SCALE + TOWER_BEAM);
        if (t !== null) hits.push({ ship: e, amount: TOWER_DAMAGE * damageScale(ship), at: _from.clone().lerp(_to, t), from: ai.aim.clone().negate() });
      }
      strike(hits, null, fireOf(ship), ship.id);
      return;
    }
    if (!player.alive) return;
    const t = segmentSphereHit(_from, _to, player.flight.position, shotRadius(player) * HIT_SCALE + TOWER_BEAM);
    if (t === null) return;
    ai.burned = true;
    hurt(player, TOWER_DAMAGE * sim.difficulty.damage, _v.copy(_from).lerp(_to, t), _w.copy(ai.aim).negate(), null, null, ship.id);
  }

  /**
   * Point defense turns its mount for `dt` toward the nearest of the player's missiles and mines (your base's: the
   * attackers' missiles, mines and shells) within PD_RANGE in
   * clear sight of its barrel (`ai.track`, from the mount's centre; null with none), and brings it down once its timer
   * has run out and its barrel has been on that one shot (within ON_AIM) for PD_TURN.
   */
  function intercept(ship, dt) {
    const ai = ship.ai;
    muzzle(ship, 0, _from);
    let best = null, bestD = PD_RANGE;
    sim.ordnance.forEachActive((o) => {
      if (ship.friendly ? o.owner !== 'enemy' || !against(o.side) || !BASE_PD.has(o.kind) : o.owner !== 'player' || (o.kind !== 'missile' && o.kind !== 'mine')) return;
      const d = o.pos.distanceTo(_from);
      if (d < bestD && !hitsTerrain(_from, o.pos, _v, null, ship.friendly)) { best = o; bestD = d; }
    });
    if (!best) { ai.track = null; ai.target = null; return; }
    ai.track = (ai.track ?? new Vector3()).copy(best.pos).sub(pivotPoint(ship, 0, _v)).normalize();
    if (best !== ai.target) { ai.target = best; ai.since = Infinity; }
    if (turnPivot(ship, 0, ai.track, dt) >= ON_AIM) ai.since = Infinity; // off it: its tell starts again once it is on
    else if (ai.since === Infinity) ai.since = sim.time;
    if (ai.timer > 0 || sim.time - ai.since < PD_TURN - 1e-9) return;
    emit({ type: 'intercept', id: ship.id, from: muzzle(ship, 0, _from).clone(), to: best.pos.clone() });
    ship.pivots[0].fired = sim.time;
    sim.ordnance.shootDown(best);
    ai.target = null;
    ai.timer = ship.friendly ? BASE_PD_GAP / ai.quick : PD_GAP;
  }

  /** What a warning's event says when it is wingman `w`'s, not yours: `{ mate }`, their id; nothing for yours. */
  const meantFor = (w) => (w ? { mate: w.id } : null);
  const forMate = (ship, attack) => meantFor(mateOf(ship, attack));

  let rodPlan = null; // every rod's of a Storm Fort's walls (stormwall.js)
  /** What a Ghost's false ghosts need of the world (ghostfalse.js). */
  const falseIo = {
    falseShots: () => (sim.falseShots ??= createProjectiles(FALSE_SHOTS)),
    addFalse(ghost, pos) {
      const { flight, class: under, hull } = ROLE_STATS.falseghost;
      const f = makeShip('falseghost', ghost.plan, ghost.palette, flight, createDamageable({ hull }), pos, ghost.flight.quaternion.clone(), { side: ghost.side, class: under, fenced: ghost.fenced });
      Object.assign(f, { wave: null, falseOf: ghost });
      sim.enemies.push(f);
      emit({ type: 'spawn', ship: f });
      return f;
    },
    /** No kill, no wreck and no pay: it is only seen no more. */
    gone(f, what) {
      f.alive = false;
      f.torn = what === 'torn';
      emit({ type: 'ghost', what, id: f.id, pos: f.flight.position.clone() });
      emit({ type: 'despawn', id: f.id });
    },
  };

  /** What a Storm Fort's attacks need of the world (stormfortfight.js stepStorm). */
  const stormIo = {
    each(fn) {
      if (player.alive) fn(player);
      for (const w of sim.wing) if (mayStrike(w)) fn(w);
    },
    radius: (ship) => shotRadius(ship) * HIT_SCALE,
    damage: (ship, amount, at, from, by) => hurt(ship, amount * damageScale(by), at, from, null, null, by.id),
    stopped: (from, to, out) => Boolean(hitsTerrain(from, to, out)),
    rocks(at, reach, fn) {
      _near.length = 0;
      obstacleGrid.query(at, reach, _near);
      for (const r of _near) if (r.alive) fn(r);
    },
    shove: (ship, way) => ship.flight.velocity.add(way),
    addRod(fort, pos) {
      const { flight, class: under, hull } = ROLE_STATS.stormrod, dmg = createDamageable({ hull: hull * sim.difficulty.hull });
      const rod = makeShip('stormrod', rodPlan ??= planShip(createRng(0), 'stormrod'), fort.palette, flight, dmg, pos.clone(), new Quaternion(), { side: fort.side, class: under, fenced: fort.fenced });
      Object.assign(rod, { wave: null, place: { paid: true }, mount: { host: fort, free: true } }); // it pays nothing, and flies as its wall has it
      sim.enemies.push(rod);
      emit({ type: 'spawn', ship: rod });
      return rod;
    },
    dropRod(rod) {
      rod.alive = false;
      emit({ type: 'despawn', id: rod.id });
    },
    emit: (what, pos, who = null, to = null) => emit({ type: 'storm', id: sim.boss?.id, what, pos, to, ...(who === null || who === player ? sim.boss && firstTime(sim.boss, what) && { first: true } : meantFor(who)) }),
    throwBall: (by, pos, way, who) => sim.ordnance.spawn({
      kind: 'missile', ball: true, size: BALL.size, pos, vel: way.multiplyScalar(BALL.speed), damage: BALL.damage * damageScale(by), life: BALL.life,
      turnRate: BALL.turn, speed: BALL.speed, target: who, targetId: who.id, owner: 'enemy', source: by.id, side: firesFor(by),
    }),
  };

  /** What the Gate's body needs of the world (gatebody.js stepGateBody). */
  const gateIo = {
    newId: () => nextId++,
    fell: (part) => destroy(part, 'player'), // its arc is dead, and it with it: yours
    drop: (part) => destroy(part, null), // …or is thrown, and it with it: nobody's
    /** Its part `n` grown back in its gap, at `share` of its hull: paid for already. */
    regrow(host, n, share) {
      const p = bossParts(host.plan, host.look)[n], part = addPart(host, p.plan, mountOn(p.mount, host.parts), { paid: true });
      host.parts[n] = host.parts.pop();
      part.dmg.hull = part.dmg.hullMax *= share;
      return part;
    },
    emit: (what, more) => emit({ type: 'greatgate', id: sim.boss?.id, what, ...more }),
  };
  /** A hit at `at` on the Gate: noted, for it mends when none comes; and what it counts for there. */
  function gateHit(gate, at) {
    gate.ai.hitAt = sim.time;
    return gapTakes(gate, at);
  }
  /** Part `part` of the Gate is off it: its gap is open, what it tears comes off the hull, and a bow takes its great guns with it. */
  function gateLoses(gate, part, by) {
    const tear = losePart(gate, part), guns = part.role === 'gatebow' && gate.parts.find((p) => p.alive && p.role === 'gategun' && p.mount.joint.slice(-1) === part.mount.joint.slice(-1));
    if (guns) destroy(guns, by);
    if (tear > 0 && gate.alive) tearHull(gate, by, part.flight.position, tear);
  }

  /** A Devilfish's light clings to `ship`, which it has burned: told when it did not already. */
  function lightClings(ship, seconds) {
    if (ship.dmg.clung === 0) rayIo.emit('cling', ship.flight.position.clone(), ship);
    clingTo(ship.dmg, seconds);
  }

  /** What a Devilfish's attacks need of the world (devilfishattacks.js stepRay). */
  const rayIo = {
    each: stormIo.each, radius: stormIo.radius, stopped: stormIo.stopped, shove: stormIo.shove,
    damage(ship, ...hit) {
      const was = layersOf(ship);
      stormIo.damage(ship, ...hit);
      if (ship.alive && layersOf(ship) < was) lightClings(ship, clingsFor(sim.curve ?? 1));
    },
    you: (ship) => ship === player,
    bolt: (ship, pos, dir, { speed, reach, damage }, radius) => sim.projectiles.spawn({
      pos, vel: _w.copy(dir).multiplyScalar(speed), damage: damage * damageScale(ship), owner: 'enemy', life: reach / speed, radius, kind: 'quill', clings: clingsFor(sim.curve ?? 1), damageKind: fireOf(ship), source: ship.id, side: firesFor(ship),
    }),
    missile(ship, pos, dir, { speed, turnRate, life, damage }, who) {
      if (!sim.ordnance.spawn({
        kind: 'missile', grown: true, salvo: true, pos, vel: _w.copy(dir).multiplyScalar(speed), damage: damage * damageScale(ship), life, turnRate, speed, target: who, targetId: who.id, owner: 'enemy', source: ship.id,
        damageKind: fireOf(ship), side: firesFor(ship),
      })) return;
      const at = pos.clone();
      emit({ type: 'missile', pos: at, mouths: [at], count: 1, homing: true, owner: 'enemy', friendly: false });
    },
    emit: (what, pos, who, more) => emit({ type: 'ray', id: sim.boss?.id, what, pos, ...more, ...(who === player ? sim.boss && firstTime(sim.boss, what) && { first: true } : meantFor(who)) }),
  };

  /** What the Gate's attacks and its small guns need of the world (gateattacks.js burnGate, gateguns.js). */
  const gateFightIo = {
    each: stormIo.each, radius: stormIo.radius, bolt: rayIo.bolt, newId: gateIo.newId, drop: gateIo.drop, seals: sealHull,
    /** `amount` before the sector's scale, `through` of it past the shield. */
    damage(ship, amount, through, at, from, by) {
      const all = amount * damageScale(by), up = ship.dmg.shield > 0, { hull } = ship.dmg;
      hurt(ship, all * (1 - through), at, from, null, null, by.id);
      hurt(ship, all * through, null, null, null, null, by.id, 1, true);
      if (up && ship.dmg.hull < hull && through > 0) gateFightIo.emit('through', ship.flight.position, ship);
    },
    emit: (what, pos, who, more) => gateIo.emit(what, { pos: pos.clone(), ...more, ...(who === player ? sim.boss?.role === 'greatgate' && firstTime(sim.boss, `${what} ${more?.kind ?? more?.of}`) && { first: true } : meantFor(who)) }),
  };

  /** What an Organ's sound and its guards need of the world (organfight.js stepSound). */
  const soundIo = {
    get you() { return player; },
    /** A guard of `fort`'s at `pos` in its frame, facing as it does: in its livery and of its side, and it pays and drops nothing. */
    guard(role, fort, pos) {
      const g = addEnemy(role, hullPoint(fort, _v.fromArray(pos), new Vector3()), fort.flight.quaternion.clone(), guardRng.int(0, 0xffffffff), { fenced: fort.fenced, side: fort.side, paint: { ...fort.palette, side: fort.side }, draws: guardRng });
      g.place = { paid: true };
      return g;
    },
    each: stormIo.each,
    radius: stormIo.radius,
    bite(who, amount, front, by, first, deep) {
      const d = who.dmg, was = d.hull + d.flesh, at = who.flight.position.clone();
      hurt(who, amount * damageScale(by), at, front.dir.clone().negate(), null, null, by.id, 1, true);
      const took = was - d.hull - d.flesh;
      if (took > 0) soundIo.emit('bite', at, who, { id: who.id, took, again: !first, deep });
      return took > 0;
    },
    emit: (what, pos, who, more) => emit({ type: 'organ', what, pos, ...more, ...(who === player ? sim.boss && firstTime(sim.boss, what) && { first: true } : meantFor(who)) }),
  };

  /** What a boss's fight in a file of its own needs of the world to aim by… */
  const fightIo = {
    sim,
    target: () => enemyAim(sim),
    seen: (ship) => visible(sim, ship),
    lead: (from, p, turn, speed, out) => (leadCurve(from, p.position, p.velocity, turn, speed, out) ? out : out.copy(p.position)),
    ahead: (p, turn, t, out) => curveAhead(p.position, p.velocity, turn, t, out),
    emit,
  };
  const elitesAt = (depth) => {
    const pool = roleMix(depth).filter(([role]) => Object.hasOwn(KITS, role) && QUARRY_ROLES.includes(role)), all = pool.reduce((n, [, p]) => n + p, 0);
    return pool.map(([role, p]) => [role, p / all]);
  };
  /** …the prison barge's beam and scrap guns (bargefight.js stepBarge)… */
  const bargeIo = {
    each: stormIo.each,
    radius: stormIo.radius,
    damage: stormIo.damage,
    stop: (from, to, out) => stormIo.stopped(from, to, out),
    may: (s) => holdBar(s) === null,
    holds: (s) => !heldNow(s) && holdBar(s) === null,
    ahead: curveAhead,
    send(ship, { damage, ...spec }) {
      const o = sim.ordnance.spawn({ ...spec, kind: 'missile', damage: damage * damageScale(ship), owner: 'enemy', source: ship.id, damageKind: fireOf(ship), side: firesFor(ship) });
      if (o) emit({ type: 'missile', pos: o.pos.clone(), mouths: [], count: 1, homing: o.target !== null, owner: 'enemy', friendly: false, quiet: true }); // (heard by her own ear)
      return o;
    },
    gone(o) {
      emit({ type: 'ordnanceHit', targetId: null, pos: o.pos.clone(), salvo: true });
      sim.ordnance.kill(o);
    },
    point: (ship, at) => hullPoint(ship, at, at),
    shove: stormIo.shove,
    blast: (pos, size) => emit({ type: 'explode', pos, size, id: -1, role: 'barge' }),
    lose: withdrawPart,
    aim: (who) => (who === player ? sim.decoy?.flight ?? enemyAim(sim) : who.flight),
    bolt(ship, pos, dir, { speed, reach, damage }) {
      sim.projectiles.spawn({ pos, vel: _w.copy(dir).multiplyScalar(speed).add(ship.flight.velocity), damage: damage * damageScale(ship), owner: 'enemy', life: reach / speed, radius: BOLT_RADIUS, damageKind: fireOf(ship), source: ship.id, side: firesFor(ship), clearOf: ship });
    },
    fuel: (ship, pos, { damage, ...spec }) => sim.ordnance.spawn({ ...spec, kind: 'mine', fuel: true, pos, vel: ship.flight.velocity, arm: Infinity, size: FUEL_SIZE, damage: damage * damageScale(ship), owner: 'enemy', source: ship.id, damageKind: fireOf(ship), side: firesFor(ship) }), // never armed: it goes off when shot
    quench: (o) => sim.ordnance.kill(o),
    burst: (o) => burst(o, o.pos, 'mine'),
    goesUp: (ship, at, radius, amount) => blastShips(sim.enemies.filter((e) => e === ship || e.fenced), at, radius, amount, 'player'), // whoever set it off, it is your side's doing
    near(fn) {
      stormIo.each(fn);
      for (const e of sim.enemies) if (e.alive && e.fenced && !e.mount && e !== sim.boss) fn(e);
    },
    room: () => fieldMax - freeEnemies(),
    /** The clear way from `from` nearest to `way` for what is `pad` to every side, led `on` one already, where a great piece of the rogues' space stands within `far` on it; else null. */
    round(from, way, far, pad, on) {
      if (!round || !hidden(obstacleGrid, from, _w.copy(from).addScaledVector(way, far), pad)) return null;
      const out = new Vector3();
      return round.wayRound(from, way, pad, on, out) ? out : null;
    },
    recruit(role, ship, pos) {
      const s = addEnemy(role, hullPoint(ship, pos, new Vector3()), ship.flight.quaternion.clone(), riotRng.int(0, 0xffffffff), { fenced: ship.fenced, side: ship.side, draws: riotRng });
      s.carrier = ship.id; // a boss's fighters are its own
      return s;
    },
    elite(ship, pos) { // of the ships the rogues fly at this depth that carry a kit and pick whom they fight
      const s = bargeIo.recruit(pickRole(riotRng, elitesAt(sim.curve ?? 1)), ship, pos);
      makeElite(s);
      armKit(s, planKit(riotRng, s.role, null, gunsAtSector(sim.curve ?? 1)));
      return s;
    },
    rng: riotRng,
    emit: (what, pos, who, more) => emit({ type: 'barge', what, pos, ...more, ...(who === player ? sim.boss && firstTime(sim.boss, what === 'free' ? `free: ${more.why}` : what) && // each way you come loose is said once
      { first: true } : meantFor(who)) }),
  };
  /** …the Ovarch's acid (ovarchfight.js stepAcid)… */
  const acidIo = {
    ...fightIo,
    rng: ovarchRng,
    spit: (ship, pos, vel, life, puff) => sim.ordnance.spawn({ kind: 'glob', pos, vel, life, fuse: GLOB.fuse, blast: GLOB.blast, puff, damage: GLOB.damage * damageScale(ship), owner: 'enemy', source: ship.id }),
  };
  /** …and the Prism's shots (prismfight.js stepPrism). */
  const prismIo = {
    ...fightIo,
    /** A volley of crystals from `from` along unit way `dir`: one dead on, the rest round it in a cone. */
    throwCrystals(ship, from, dir) {
      _right.crossVectors(dir, Math.abs(dir.y) < 0.99 ? UP : _w.set(1, 0, 0)).normalize();
      _up.crossVectors(_right, dir);
      ship.ai.spin = (ship.ai.spin + GOLDEN) % (Math.PI * 2);
      scatterPattern(CRYSTALS.ring, CRYSTALS.cone, ship.ai.spin, _pattern);
      for (let i = -1; i < CRYSTALS.ring; i++) {
        _dir.copy(dir);
        if (i >= 0) _dir.addScaledVector(_right, Math.tan(_pattern[i].x)).addScaledVector(_up, Math.tan(_pattern[i].y)).normalize();
        sim.projectiles.spawn({
          pos: from, vel: _w.copy(_dir).multiplyScalar(CRYSTALS.speed), damage: CRYSTALS.damage * damageScale(ship), owner: 'enemy', life: CRYSTALS.reach / CRYSTALS.speed, radius: BOLT_RADIUS,
          damageKind: fireOf(ship), source: ship.id, side: firesFor(ship),
        });
      }
      emit({ type: 'crystals', id: ship.id, pos: from.clone(), dir: dir.clone(), ...(ship.ai.quarry && { mate: ship.ai.quarry.id }) });
    },
    /** The Guard `ship`, charging, hurts whoever it meets, each once (`struck`). */
    ram(ship, struck) {
      for (const who of [player, ...sim.wing]) {
        if (struck.has(who) || !(who === player ? who.alive : mayStrike(who)) || shipGap(ship, who.flight.position, 1) > who.radius * COLLIDE_SCALE + CONTACT_GAP) continue;
        struck.add(who);
        const away = awayFrom(ship, who.flight.position, new Vector3()), at = who.flight.position.clone().addScaledVector(away, -who.radius);
        emit({ type: 'contact', id: ship.id, role: ship.role, pos: at.clone() });
        hurt(who, RAM.damage * damageScale(ship), at, away.negate(), null, null, ship.id);
      }
    },
  };

  /** The one-off actions an enemy's controls can ask for (`act`), each given the ship and the step's `dt`. */
  const ACTS = {
    strikeCue: (ship) => emit({ type: 'strikeCue', id: ship.id, friendly: ship.friendly, pos: ship.flight.position.clone(), delay: STRIKER.line, ...atWhom(ship) }),
    strike: fireStrike,
    shutterRuns: (ship) => emit({ type: 'shutterRuns', id: ship.id, friendly: ship.friendly, pos: ship.flight.position.clone(), ...atWhom(ship) }),
    shutterOpens: (ship) => emit({ type: 'shutterOpens', id: ship.id, friendly: ship.friendly, pos: ship.flight.position.clone(), delay: SHUTTER.opens, ...atWhom(ship) }),
    throwBack,
    shutterFills: (ship) => emit({ type: 'shutterFills', id: ship.id, friendly: ship.friendly, pos: ship.flight.position.clone(), load: ship.ai.load }),
    feeds: feedShutter,
    cue: (ship) => emit({ type: 'snipe', id: ship.id, friendly: ship.friendly, pos: ship.flight.position.clone(), ...forMate(ship, 'shot') }),
    tractorCue: (ship) => emit({ type: 'tractorCue', id: ship.id, target: ship.ai.mark.id, you: ship.ai.mark === player, pos: ship.flight.position.clone() }),
    tractor: grabTractor,
    shoalRun: (ship) => emit({ type: 'shoalRun', id: ship.id, pos: ship.flight.position.clone() }),
    snipe: fireSnipe,
    mine: layEnemyMine,
    launch: launchEnemyMissiles,
    doors: (ship) => {
      const prey = sideQuarry(ship, sim) ?? player;
      if (player.alive) fireArsenal(ship, sim, { emit, forMate: (attack) => forMate(ship, attack), prey: prey === player && player.unseen ? null : prey, scale: damageScale(ship), kind: fireOf(ship), side: firesFor(ship) });
    },
    ghost: (ship) => fireGhost(ship, { sim, emit, scale: damageScale(ship), kind: fireOf(ship), side: firesFor(ship), voice: voiceOf(ship), mine: { ...hunting(ENEMY_MINE), blast: ENEMY_MINE.blast, fuse: ENEMY_MINE.fuse, arm: ENEMY_MINE.arm }, flares: throwFlares, clear: (s, p) => landsClear(s.flight.position, p, s.radius), near: oursNear, leap, ...falseIo }),
    lob: lobMine,
    siege: lobSiege,
    popShot: firePopup,
    flakLow: fireFlakLow,
    wallWarn: (ship) => emit({ type: 'flakWall', id: ship.id, friendly: ship.friendly, pos: ship.flight.position.clone(), radius: FLAK_WALL.blast, life: FLAK_WALL.light + FLAK_WALL.fly, ...forMate(ship, 'wall') }),
    wall: fireWall,
    smokeMark: (ship) => emit({ type: 'smokeMark', id: ship.id, friendly: ship.friendly, from: gunPoint(ship, 1, new Vector3()), pos: ship.ai.place.at.clone(), life: SMOKE_TELL + ship.ai.place.flies, ...forMate(ship, 'smoke') }),
    smokeShot: lobSmoke,
    rocket: fireRocket,
    weld: (ship) => emit({ type: 'weld', id: ship.id, pos: _v.set(0, 0, -1).applyQuaternion(ship.flight.quaternion).multiplyScalar(ship.radius).addScaledVector(ship.up, ship.radius * 0.3).add(ship.flight.position).clone() }),
    tend: tendMine,
    hullFlak: fireHullFlak,
    sideFlares: throwSideFlares,
    keelMines: dropKeelMines,
    escorts: launchEscorts,
    reserve: launchReserve,
    birth,
    clutch: layClutch,
    sacTell: (ship) => emit({ type: 'sacTell', id: ship.id, pos: ship.flight.position.clone() }),
    sacBurst: (ship) => {
      startBurst(ship);
      emit({ type: 'sacBurst', id: ship.id, pos: ship.ai.wave.center.clone() });
    },
    volley,
    lance: (ship) => { // a beam tower's burn starts: its line as it stands
      traceTower(ship);
      emit({ type: 'beam', from: _from.clone(), to: _to.clone(), owner: 'enemy' });
    },
    intercept,
    scramble,
    warn: (ship) => emit({ type: 'gunsLaid', id: ship.id, role: ship.role, pos: ship.flight.position.clone(), ...meantFor(ship.ai.warned) }),
    charge: (ship) => emit({ type: 'beamCharge', id: ship.id, role: ship.role, pos: ship.flight.position.clone(), ...forMate(ship, 'lance') }),
    brood: (ship) => {
      if (freeEnemies() + broods.reduce((n, b) => n + b.count, 0) < fieldMax) broods.push({ ship, role: ROLE_STATS[ship.role].sends, count: 1, sent: true });
    },
    pulse: (ship) => emitWave(ship, ROLE_STATS[ship.role].wave),
    bladeSpin: (ship) => { // a blade drops into a launcher's mouth and spins up; `first`: the fight's first for you, when the comms say what they are
      const host = ship.mount.host.ai, mate = forMate(ship, 'blade'), first = !host.armed && !mate?.mate;
      emit({ type: 'bladeSpin', id: ship.id, pos: ship.ai.from.clone(), ...(first && { first: true }), ...mate });
      host.armed ||= first;
    },
    blade: throwBlade,
    bowOpen: (ship) => emit({ type: 'bowOpen', id: ship.id, pos: mawOf(ship, new Vector3()) }), // an Ironmaw's bow parts: its intake pulls
    spew: (ship) => { // a shrapnel spit from its maw at the player's lead (along the turn it reads them flying, if it reads one), spending what it has chewed
      const spec = ROLE_STATS[ship.role].spew, t = attackAim(ship, sim, 'spew'), from = mawOf(ship, new Vector3());
      if (!leadCurve(from, t.position, _v.copy(t.velocity).sub(ship.flight.velocity), attackTurn(ship, sim, 'spew'), spec.speed, _to)) _to.copy(t.position);
      spend(ship, 'spew');
      const dir = _to.sub(from);
      if (dir.lengthSq() < 1e-9) forwardOf(ship.flight.quaternion, dir);
      spew(ship, from, dir.normalize(), spec, spewCount(spec, ship.ai.chewed ?? 0));
      ship.ai.chewed = 0;
    },
    jaws: (ship) => emit({ type: 'jawsOpen', id: ship.id, pos: mawOf(ship, new Vector3()) }), // its jaws' tell starts
    haul: (ship) => emit({ type: 'haul', id: ship.id, pos: ship.flight.position.clone() }), // an Ironmaw's engines roar
    spewGather: (ship) => emit({ type: 'spewGather', id: ship.id, pos: mawOf(ship, new Vector3()), ...forMate(ship, 'spew') }), // its spit's tell starts
    slam: (ship) => slam(ship, mawOf(ship, new Vector3()), forwardOf(ship.flight.quaternion, new Vector3()), ROLE_STATS[ship.role].jaws),
    railCharge: (ship) => emit({ type: 'railCharge', id: ship.id, pos: ship.flight.position.clone(), ...forMate(ship, 'rail') }),
    railLock: (ship) => emit({ type: 'railLock', id: ship.id, pos: ship.flight.position.clone(), ...forMate(ship, 'rail') }),
    rail: (ship) => { // an Ironmaw's rail shot, from its muzzle along its barrel
      ship.pivots[0].fired = sim.time;
      fireRail(ship, gunPoint(ship, 0, _from), barrel(ship, 0, _dir), RAIL);
      spend(ship, 'rail');
    },
    detach: (ship) => launchPart(ship),
    rev: (ship) => emit({ type: 'sawRev', id: ship.id, pos: ship.parts[0].flight.position.clone() }), // a buzzsaw's tell: its saw blazes, its dash next
    bite: (ship) => ship.flight.velocity.copy(enemyAim(sim).velocity), // a buzzsaw's saw bites: its dash spent, it holds on at their speed
  };

  /** Of those, a ship's gun's own: a lancer's shot, a frigate's missiles. */
  const GUN_ACTS = new Set(['cue', 'snipe', 'launch', 'strikeCue', 'strike', 'shutterOpens', 'throwBack']);

  /** Whether host `e` has a part of `role` standing; true when no role is named. */
  const stands = (e, role) => !role || (e.parts ?? []).some((p) => p.alive && p.role === role);

  /**
   * An enemy the world holds in place rather than flies: a boss's part, a ground target, a hostile satellite, a latched
   * ship (a leech), a dormant mimic, a clamped barbshell.
   */
  const anchored = (e) => riding(e) || Boolean(e.onStrip) || e.grounded || ROLE_STATS[e.role].moored === true || dormant(e) || clamped(e) || e.latch !== null || e.landing === true;

  /**
   * The ships creature `e` would hunt (see ai.js hunts), as its side's fire hurts them (see foesOf); one that does not
   * hunt (a fenced one) only you, as ever (see ai.js comesForYou).
   */
  const preyFor = (e) => (hunts(e) ? foesOf('enemy', e.side) : player.alive ? [player] : []);

  /**
   * The creatures' own rules, each step: leeches and riders latch onto their prey (see latchOn), a leech drains it and a
   * rider takes it (see ride), and either is shaken or stunned off, a rider only off you (see shakes); spores
   * pop on their prey or wither; running needlefins nip their prey; dormant mimics wake for any ship they would hunt,
   * and lunging ones bite their prey; raking veilwings rake their prey. What a
   * hunting creature does to its prey it does through `hurt` (a leech's drain through `drain`), whoever the prey is,
   * with itself as the source, and a kill it makes is no one's (it pays nothing).
   */
  function stepCreatures(dt) {
    const p = player.flight;
    const touching = (e, s, gap) => s?.alive === true && e.flight.position.distanceTo(s.flight.position) < s.radius + e.radius + gap;
    for (const e of sim.enemies) {
      if (!e.alive) continue;
      if (e.role === 'leech' || e.role === 'rider') {
        const ai = e.ai, leech = e.role === 'leech';
        ai.cooldown = Math.max(0, ai.cooldown - dt);
        if (!e.latch) {
          const host = preyShip(e, sim);
          if (e.leaves || ai.cooldown > 0 || e.stun > 0 || !host || host.unseen || !touching(e, host, LATCH_GAP)) continue;
          if (leech ? ridersOn(sim.enemies, host, 'leech').length >= LEECH_MAX : !rideable(host, sim, e)) continue;
          latchOn(e, host);
        }
        const host = e.latch.host;
        if (host.flight.boosting && shakes(e, host)) ai.shake += dt;
        if (!host.alive || e.stun > 0 || ai.shake >= (leech ? SHAKE_TIME : RIDER_SHAKE)) {
          shed(e);
          continue;
        }
        if (leech) drain(host, (host.dmg.shield > 0 ? LEECH_DRAIN : LEECH_BITE) * sim.difficulty.damage * dt, e.id);
        else ride(e, host, dt);
      } else if (e.role === 'spore') {
        e.ai.life -= dt;
        const prey = preyShip(e, sim);
        if (touching(e, prey, SPORE_POP)) {
          destroy(e, null);
          hurt(prey, SPORE_DAMAGE * sim.difficulty.damage, e.flight.position, _w.copy(e.flight.position).sub(prey.flight.position).normalize(), null, null, e.id);
        } else if (e.ai.life <= 0) destroy(e, null);
      } else if (e.role === 'needlefin') {
        const s = e.ai.shoal, prey = preyShip(e, sim);
        if (s.mode === 'run' && e.ai.nipped !== s.run && touching(e, prey, FIN_GAP)) { // once a run, flying on
          e.ai.nipped = s.run;
          hurt(prey, FIN_NIP * sim.difficulty.damage, e.flight.position, _w.copy(e.flight.position).sub(prey.flight.position).normalize(), null, null, e.id);
        }
      } else if (e.role === 'mimic') {
        const prey = preyShip(e, sim);
        if (e.hidden) {
          e.ai.timer -= dt;
          if (e.ai.timer <= 0 || preyFor(e).some((s) => e.flight.position.distanceTo(s.flight.position) < MIMIC_WAKE)) wake(e);
        } else if (e.ai.mode === 'lunge' && touching(e, prey, BITE_GAP)) {
          e.ai.mode = 'circle';
          e.ai.timer = MIMIC_GAP;
          const away = _w.copy(prey.flight.position).sub(e.flight.position).normalize();
          prey.flight.velocity.addScaledVector(away, BITE_SHOVE); // before the hurt: a nova it sets off reuses the scratch vectors
          hurt(prey, BITE_DAMAGE * sim.difficulty.damage, e.flight.position, away.clone().negate(), null, null, e.id);
        }
      } else if (e.role === 'veilwing' && e.ai.mode === 'rake' && !e.ai.struck) {
        const prey = preyShip(e, sim);
        if (!touching(e, prey, RAKE_GAP)) continue; // once a pass, flying on
        e.ai.struck = true;
        const away = _w.copy(prey.flight.position).sub(e.flight.position).normalize();
        prey.flight.velocity.addScaledVector(away, RAKE_SHOVE); // before the hurt (see the mimic's bite)
        hurt(prey, RAKE_DAMAGE * sim.difficulty.damage, e.flight.position, away.clone().negate(), null, null, e.id);
      }
    }
  }

  /**
   * The acid cloud ages (see cloud.js), and a player inside any puff is drained
   * CLOUD_DPS (times the damage scale), once a step however many puffs reach them. Out of it
   * the acid clings to them (`player.acid`, seconds left; see CLING), draining on, which holds their shield's refill;
   * a shed's fresh skin takes it off.
   */
  function stepCloud(dt) {
    sim.cloud.step(dt);
    if (sim.boss?.role === 'ovarch') { // its acid lies on your wing too, while they are in it
      for (const w of sim.wing) if (mayStrike(w) && sim.cloud.touches(w.flight.position, shotRadius(w))) drain(w, CLOUD_DPS * damageScale(sim.boss) * dt, sim.boss.id);
    }
    const inside = player.alive && sim.cloud.touches(player.flight.position, shotRadius(player)) && !underYours(player.flight.position);
    if (inside) player.acid = CLING.time;
    if (!player.alive || drainProof(player.ability)) player.acid = 0;
    if (player.acid <= 0) return;
    if (!inside) player.acid = Math.max(0, player.acid - dt);
    drain(player, CLOUD_DPS * (inside ? 1 : CLING.share) * damageScale(sim.boss) * dt); // only a boss lays it
  }

  /**
   * Your spore pods' clouds age, and each of your foes inside one (see foesOf: never you, your wing or a ship on your
   * side) takes that puff's `damage` a second, as your hit, acid while its shield holds and untyped once it is down (see
   * matchups.js sporeKind; every hit holds its shield's regen), once a step however many puffs or clouds reach it (the
   * strongest no standing dome stops), and a body once however many of its parts are in it (see strike).
   */
  function stepSpores(dt) {
    sim.spores.step(dt);
    if (sim.spores.activeCount === 0) return;
    sim.swarm?.spores(sim.spores, dt, player.id);
    const hits = [];
    for (const e of foesOf('player')) {
      if (!e.alive) continue;
      const puff = sim.spores.touching(e.flight.position, e.radius, (p) => (p.theirs || fireStop('player', null, p.pos, e.flight.position) ? 0 : p.damage));
      if (puff) hits.push({ ship: e, amount: puff.damage * dt, at: null, from: null });
    }
    if (starFight && player.alive && !sim.mission.done) { // its spores eat at you
      const puff = sim.spores.touching(player.flight.position, shotRadius(player), (p) => (p.theirs ? p.damage : 0));
      if (puff) drain(player, puff.damage * dt, starFight.foe.id);
    }
    strike(hits, 'player', (e) => sporeKind(e.dmg.shield > 0), player.id); // a boss and a part it is whole with: one body, eaten once
  }

  /** Each latched ship rides its spot on its host's hull (see latch.js). */
  function pinRiders() {
    for (const e of sim.enemies) if (e.alive && e.latch) pinLatched(e);
  }

  /**
   * Leech or rider `e` comes off its host: flung away from the hull, stunned for SHED_STUN, and unable to latch again for
   * RELATCH. What a rider held is freed (see release).
   */
  function shed(e) {
    const you = e.latch.host === player;
    if (e.called) { // yours (a Rider's): its ship freed, it goes (see dismiss)
      dismiss(e);
      return;
    }
    if (e.role === 'rider') release(e);
    detach(e, LATCH_GAP + 1, SHED_SPEED);
    e.ai.cooldown = RELATCH;
    e.stun = Math.max(e.stun, SHED_STUN);
    emit({ type: `${e.role}Shed`, id: e.id, you });
  }

  /**
   * Leech or rider `e` latches onto `host` (see latch.js), its shake started afresh, saying so (`you` when it is your
   * ship; a wingman's callsign for a rider). A rider on any ship but yours takes it (see take).
   */
  function latchOn(e, host) {
    e.ai.shake = 0;
    attach(e, host, e.role === 'leech' ? rng : riderSpotRng);
    const you = host === player;
    if (e.role === 'leech') {
      emit({ type: 'leechLatch', id: e.id, you });
      return;
    }
    e.ai.riding = 0;
    if (!you) take(host, e);
    emit({ type: 'riderLatch', id: e.id, host: host.id, you, callsign: host.callsign ?? null });
  }

  /**
   * Whether the host of latched `e` throws it by boosting: a leech, always (a ridden ship boosts to, see step); a
   * rider only off you, as the ship it holds is limp, then the Bloom's.
   */
  const shakes = (e, host) => e.role === 'leech' || host === player;

  /**
   * A rider takes `host` (an NPC ship or a wingman): stage one, limp for LIMP_TIME (its `stun`, as an EMP or a clamp
   * holds a ship), its side kept until then in `taken.from` (see turn and release).
   */
  function take(host, rider) {
    host.taken = { rider, from: host.side, turned: false };
    host.stun = Math.max(host.stun, LIMP_TIME);
  }

  /**
   * Rider `e` holds `host` (not you) a step on: at LIMP_TIME its host turns (see turn), and at FUSE_TIME it is the
   * Bloom's for good (see fuseHost). On you it does nothing here: your aim and guns are its (see riderOnYou).
   */
  function ride(e, host, dt) {
    if (host === player || e.called) return; // yours (a Rider's) took its ship at once and never fuses it
    e.ai.riding += dt;
    if (!host.taken.turned && e.ai.riding >= LIMP_TIME - 1e-9) turn(host);
    if (e.ai.riding >= FUSE_TIME - 1e-9) fuseHost(e, host);
  }

  /**
   * Stage two: `host` fights for the Bloom, its side the Bloom's (so every side's fire and quarry see it so, and it
   * theirs), its guns still its own (see fireOf). An enemy re-picks its quarry at once, a wingman its foe (see wing.js
   * think); every leech on it lets go (it is the Bloom's own now).
   */
  function turn(host) {
    host.taken.turned = true;
    host.side = 'bloom';
    regroup(host);
    for (const l of ridersOn(sim.enemies, host, 'leech')) shed(l);
    emit({ type: 'riderTurn', id: host.taken.rider.id, host: host.id, callsign: host.callsign ?? null });
  }

  /**
   * `ship` (an enemy or a wingman) has changed sides: it is friendly as its new side is to yours (see makeShip: a fleet
   * battle's ship of your capital a rider turns is fair game for your fire, and yours again once freed), an enemy
   * re-picks its quarry at once, a wingman thinks afresh.
   */
  function regroup(ship) {
    ship.friendly = !ship.fenced && !hostile(ship.side, player.side);
    if (ship.ai && 'quarryT' in ship.ai) ship.ai.quarryT = 0;
    if (ship.mind) ship.mind = createMind();
    newFoes(); // whose fire it meets has changed, mid-step too (a rider shot off its host)
    for (const l of _markLists) l.at = -1;
  }

  /**
   * Rider `e` lets go of what it held (it is shed, killed or stunned off): a live host is freed at once, back on its own
   * side, its limp's time left cut from its stun, and says so. Its host dead, there is only the record to clear.
   */
  function release(e) {
    const host = e.latch.host;
    if (host.taken?.rider !== e) return;
    const { from, turned } = host.taken;
    host.taken = null;
    allies.delete(host.id);
    if (!host.alive) return;
    if (!turned) host.stun = Math.max(0, host.stun - (LIMP_TIME - e.ai.riding));
    host.side = from;
    regroup(host);
    emit({ type: 'riderFree', id: e.id, host: host.id, callsign: host.callsign ?? null });
  }

  /**
   * The takeover is for good: rider `e` is consumed (gone, unscored) and `host` is a fusion of the side it was taken
   * from (see fusion.js): its flesh grown over its hull and shield (fuse), flying erratically from its own stream, its
   * look the Bloom's (gen/fusion.js) and built again (`refit`). A fused wingman is lost to you (see the HUD) and pays as a fusion; a
   * squadron mate so lost is downed (burned: the ship lost whole, the bank's survival roll says whether they got out)
   * and flies as their pilot no more.
   */
  function fuseHost(e, host) {
    if (host.pilot && host.mate) {
      sim.pilotLog[host.mate.id].downed = { how: 'burned', by: 'other' };
      settled(host.mate.id);
      host.pilot = null;
      host.flying = null;
    }
    if (host.wing) sim.wingLost++;
    host.fusion = host.taken.from;
    host.taken = null;
    fuse(host.dmg);
    host.erratic = createErratic(createRng(host.look).fork(`erratic ${host.id}`));
    Object.assign(host, capture(host.plan, host.palette, host.look));
    e.latch = null;
    e.alive = false;
    emit({ type: 'riderFuse', id: e.id, host: host.id, callsign: host.callsign ?? null, name: host.mate ? fullName(host.mate) : null });
    emit({ type: 'despawn', id: e.id });
    emit({ type: 'refit', id: host.id });
    for (const part of host.parts ?? []) { // what is mounted on it wears its paint (see addPart), and is drawn again as it is
      part.palette = host.palette;
      emit({ type: 'refit', id: part.id });
    }
  }

  /** The live rider latched on you, or null. */
  const riderOnYou = () => sim.enemies.find((e) => e.alive && e.role === 'rider' && e.latch?.host === player) ?? null;

  /**
   * Controls `c` with a rider on you (see riderOnYou): its aim pulled off the stick's by a slow wander of up to
   * RIDER_DRIFT in yaw and pitch, each at its own of DRIFT_RATES, phased by the rider's id. The stick stays yours.
   */
  function drifted(c, rider) {
    const yaw = RIDER_DRIFT * Math.sin(sim.time * DRIFT_RATES[0] + rider.id);
    const pitch = RIDER_DRIFT * Math.sin(sim.time * DRIFT_RATES[1] + 2 * rider.id);
    const across = _driftAxis.crossVectors(c.aimDir, c.aimUp).normalize();
    const aimDir = c.aimDir.clone().applyAxisAngle(c.aimUp, yaw).applyAxisAngle(across, pitch);
    return { ...c, aimDir };
  }
  const _driftAxis = new Vector3();

  /**
   * Each veilwing's veil, as it has flown and before anything picks a target: its `shown` time runs down, a veiled one
   * within VEIL_NEAR of its prey (see ai.js preyShip) shows itself, and it is veiled only gliding with nothing left to
   * show it.
   */
  function stepVeils(dt) {
    for (const e of sim.enemies) {
      if (!e.alive || e.role !== 'veilwing') continue;
      e.ai.shown = Math.max(0, e.ai.shown - dt);
      const prey = preyShip(e, sim);
      if (e.hidden && prey && e.flight.position.distanceTo(prey.flight.position) < VEIL_NEAR) unveil(e);
      e.hidden = e.ai.mode === 'glide' && e.ai.shown <= 0;
    }
  }

  /** A veilwing shows itself for VEIL_EXPOSE at least: it can be seen, targeted and marked. */
  function unveil(e) {
    e.ai.shown = Math.max(e.ai.shown, VEIL_EXPOSE);
    e.hidden = false;
  }

  /** What a hit (`by` a side, see hurt) or the EMP does to a creature that hides: a dormant mimic wakes; the player's shows a veilwing. */
  const REVEALS = { mimic: (e) => { if (e.hidden) wake(e); }, veilwing: (e, by) => { if (by === 'player') unveil(e); } };

  /** A dormant mimic shows itself: it can be seen, targeted and marked, and starts to hunt. */
  function wake(e) {
    e.hidden = false;
    e.ai.mode = 'circle';
    e.ai.timer = MIMIC_GAP;
    emit({ type: 'mimicWake', id: e.id, pos: e.flight.position.clone() });
  }

  /**
   * Ship `ship` sends a shockwave of `wave`'s numbers (see JELLY_WAVE in ai.js) out from where it is, of its side's kind.
   * A hunting creature's (a jelly's: see ai.js hunts) carries its side, and hurts every ship of a side hostile to it
   * that it passes; any other's (a boss's, a pulse drone's) only you (`side` null). `hits`: whom it has hit.
   */
  function emitWave(ship, wave) {
    sim.rings.push({ ...wave, center: ship.flight.position.clone(), r: 0, hits: [], kind: fireOf(ship), side: hunts(ship) || ship.mount?.host.role === 'ironmaw' ? ship.side : null, source: ship.id, scale: damageScale(ship) });
    emit({ type: 'shockRing', id: ship.id, pos: ship.flight.position.clone(), max: wave.max, speed: wave.speed });
  }

  /**
   * The shockwaves grow, each at its own speed to its own reach. Each hits every ship it reaches (see emitWave) once as
   * its shell passes it (within its radius plus the band), shoving it outward if it flies free; one that discharges
   * sets off every missile its shell passes this step, of either side: it goes off there, hurting nothing.
   */
  function stepRings(dt) {
    for (const ring of sim.rings) {
      const inner = ring.r - ring.band; // the shell sweeps from here out to its new radius (and band) this step
      ring.r += ring.speed * dt;
      if (ring.discharge) {
        sim.ordnance.forEachActive((o) => {
          if (o.kind !== 'missile') return;
          const d = o.pos.distanceTo(ring.center);
          if (d < inner || d > ring.r + ring.band) return;
          emit({ type: 'ordnanceHit', targetId: null, pos: o.pos.clone() });
          sim.ordnance.kill(o);
        });
      }
      if (!ring.side || hostile(ring.side, player.side)) pack.blast(ring.center, ring.r + ring.band, inner);
      for (const s of ring.side ? foesOf('enemy', ring.side) : player.alive ? [player] : []) {
        if (ring.hits.includes(s)) continue;
        const f = s.flight, d = f.position.distanceTo(ring.center);
        if (d < inner - shotRadius(s) || d > ring.r + ring.band + shotRadius(s)) continue; // swept, so a fast shell can't step over it
        ring.hits.push(s);
        const out = _w.copy(f.position).sub(ring.center).normalize();
        if (!s.mount && !s.grounded) f.velocity.addScaledVector(out, ring.shove); // before the hurt: a nova it sets off reuses the scratch vectors
        hurt(s, ring.damage * ring.scale, null, out.clone().negate(), null, ring.kind, ring.source);
      }
    }
    sim.rings = sim.rings.filter((ring) => ring.r < ring.max);
  }

  /**
   * Each brood since the last hatch bursts out of its ship, thrown outward (up out of its top and nose first, from a
   * hive), part of its wave (not held back by MAX_ENEMIES) and marked as its ship's (`parent`): a jelly's where it
   * died, a hive's spore, an ovarch's from an egg (`at`, where the egg lay).
   * Hatched after the step's damage, so the blast that killed a jelly never meets the spores it frees, and no loop
   * over the enemies sees the list grow under it; a spore a ship `sent` hatches only if the ship lived through the
   * step.
   */
  function hatch() {
    for (const { ship, role, count, sent, at: egg = null } of broods) {
      if (sent && !ship.alive) continue;
      for (let i = 0; i < count; i++) {
        const out = randomUnit(rng, new Vector3());
        if (ship.grounded) out.addScaledVector(UP, BROOD_RISE).normalize();
        const at = egg ? egg.clone() : out.clone().multiplyScalar(ship.radius).add(ship.flight.position);
        const heading = ship.grounded ? lookRotation(at, _v.copy(at).add(out), new Quaternion()) : undefined; // nose first out of a hive
        const spore = addEnemy(role, at, heading, rng.int(0, 0xffffffff), { fenced: ship.fenced }); // a fenced ship's brood is fenced with it
        spore.flight.velocity.copy(egg ? sim.zero : ship.flight.velocity).addScaledVector(out, BROOD_SPEED);
        spore.wave = ship.wave;
        spore.parent = ship.id;
      }
    }
    broods.length = 0;
  }

  /**
   * Each enemy is warded by the first live, unstunned warder (a role with a `ward`: a shield drone, an Aegis) of its own
   * side within its ward's `radius` of it, if any, taking the ward's `takes` of the damage. No warder is warded (as ai.js
   * `shelters` never shelters one), nor a warder's own parts. A ward that comes `from` a
   * part (an Aegis's ring) holds only while a part of that role of its warder's stands. A warder that starts to shelter
   * some (none the step before) sends a `ward`.
   */
  function ward() {
    for (const e of sim.enemies) {
      e.wardedBy = null;
      e.wardTakes = 1;
    }
    for (const d of sim.enemies) {
      const w = d.stats.ward;
      if (!w) continue;
      let sheltered = 0;
      if (d.alive && d.stun <= 0 && !arriving(d) && stands(d, w.from)) {
        for (const e of sim.enemies) {
          if (e !== d && e.mount?.host !== d && !e.stats.ward && e.side === d.side && e.alive && !e.hidden && !arriving(e) && e.wardedBy === null
            && e.flight.position.distanceTo(d.flight.position) <= w.radius) {
            e.wardedBy = d.id;
            e.wardTakes = w.takes;
            sheltered++;
          }
        }
      }
      if (sheltered > 0 && !d.ai.warding) emit({ type: 'ward', id: d.id, pos: d.flight.position.clone() });
      d.ai.warding = sheltered > 0;
    }
  }

  /** One of your primary's shots from `pos` along `dir`: a Needle dart carries your target as the aim has it (see aimAtTarget). */
  function spawnPlayerBolt(pos, dir, shot) {
    _w.copy(dir).multiplyScalar(shot.speed).add(player.flight.velocity);
    return sim.projectiles.spawn({
      pos, vel: _w, damage: shot.damage, owner: 'player', life: shot.life, radius: BOLT_RADIUS, kind: shot.kind, pierce: shot.pierce,
      damageKind: shot.damageKind, target: player.target, turn: shot.turn, seek: shot.seek, leaps: shot.leaps, leap: shot.leap, falloff: shot.falloff, bounces: shot.bounces, bounce: shot.bounce, taper: shot.taper, muzzle: shot.speed,
    });
  }

  /** Where each pellet of your next pull lies in its cone, the pattern turned on for the one after. */
  function scattered(shot) {
    shot.pattern(shot.pellets, shot.cone, player.scatterTurn, _pattern);
    player.scatterTurn = (player.scatterTurn + GOLDEN) % (Math.PI * 2);
    return _pattern;
  }

  /** One pull of the primary's trigger: a bolt or slug, or the scatter gun's pellets around the aimed line. */
  function firePrimary(shot) {
    const f = player.flight;
    if (player.primary.id === 'beamcarbine') gunCentre(player, _v); // one beam, from the middle
    else nextMuzzle(player, _v);
    aimPlayerBolt(_v, _n, shot);
    if (filling(player)) return hangPrimary(shot);
    let fired = false;
    if (shot.pellets === 1) fired = spawnPlayerBolt(_v, _n, shot);
    else {
      rightOf(f.quaternion, _right);
      upOf(f.quaternion, _up);
      for (const p of scattered(shot)) {
        _dir.copy(_n).addScaledVector(_right, Math.tan(p.x)).addScaledVector(_up, Math.tan(p.y)).normalize();
        if (spawnPlayerBolt(_v, _dir, shot)) fired = true;
      }
    }
    if (!fired) return;
    emit({ type: 'shot', owner: 'player', id: player.id, weapon: player.primary.id, pos: _v.clone(), dir: _n.clone() });
    attacked();
  }

  /**
   * A pull of the trigger while a Starfall fills its shell, from the muzzle in _v along _n: its shot, or each of its
   * pellets, hangs there; a gun that throws none lays one mote with all the pull would have done, its burn too.
   */
  function hangPrimary(shot) {
    const { shell, stats } = player.ability, mote = MOTES[player.primary.id] ?? null;
    _off.copy(_v).sub(player.flight.position);
    if (mote) layShot(shell, _off, shot, (shot.damage * shot.pellets + shot.burn * shot.period) * stats.harm, mote);
    else if (shot.pellets === 1) layShot(shell, _off, shot, shot.damage * stats.harm);
    else for (const p of scattered(shot)) layShot(shell, _off, shot, shot.damage * stats.harm, null, p);
    emit({ type: 'shot', owner: 'player', id: player.id, weapon: player.primary.id, hung: true, pos: _v.clone(), dir: _n.clone() });
    attacked();
  }

  /** Where to aim a `shot` of yours leaving `from` so it meets flight `t` (into `out`; null if nothing meets it): it carries your own velocity. */
  const leadPlayer = (from, t, shot, out) => leadTarget(from, t.position, _rel.copy(t.velocity).sub(player.flight.velocity), shot.speed, out);

  /**
   * Choose the player's target (nearest the aim, inside the cone and range, sticky against near-ties)
   * and work out its lead point (for `shot`) and whether a shot fired now would be on target.
   */
  function aimAtTarget(aimDir, shot) {
    player.onTarget = false;
    player.hasLead = false;
    player.leadAngle = Infinity;
    const pos = player.flight.position;
    if (!player.alive || stormy(pos)) { // nothing is seen out of a storm
      player.target = player.closed = player.why = null;
      return;
    }
    targeting.pick(aimDir, shot, wantedTarget);
    const current = player.target;
    if (!current) return;
    if (!leadPlayer(pos, current.flight, shot, player.lead)) return;
    player.hasLead = true;
    _v.copy(player.lead).sub(pos);
    player.leadAngle = forwardOf(player.flight.quaternion, _n).angleTo(_v);
    const hitAngle = Math.atan2(current.radius * HIT_SCALE + BOLT_RADIUS, _v.length());
    player.onTarget = player.leadAngle <= Math.max(tuning.aimAssist * DEG, hitAngle);
  }

  /**
   * The direction for a player `shot` leaving `gun`: onto the target's lead point when the
   * nose is inside the aim-assist cone and no rider rides you (it pulls the nose, see drifted, and the assist with it), otherwise along a line that meets the boresight at the target's range
   * (or CONVERGE_RANGE), so the two wing guns converge where the player is aiming.
   */
  function aimPlayerBolt(gun, out, shot) {
    const f = player.flight;
    if (player.hasLead && tuning.aimAssist > 0 && player.leadAngle <= tuning.aimAssist * DEG && !riderOnYou()) {
      const t = player.target.flight;
      if (leadPlayer(gun, t, shot, _gunLead)) {
        out.copy(_gunLead).sub(gun).normalize();
        return;
      }
    }
    const range = player.hasLead ? player.lead.distanceTo(f.position) : CONVERGE_RANGE;
    forwardOf(f.quaternion, out).multiplyScalar(range).add(f.position).sub(gun).normalize();
  }

  /**
   * The bodies' gravity and the wells' pull on a ship, after its flight step: the flight model turns it into drift to
   * steer against. A ship carrying a well, or one of its parts flying free, is never pulled by its own.
   */
  function pull(ship, dt) {
    const f = ship.flight;
    if (!ship.stats?.holds) f.velocity.addScaledVector(gravityAt(bodies, f.position, _g), dt);
    if (sim.wells.length) f.velocity.addScaledVector(pullOfWells(sim.wells, f.position, _g, sim.wellOf.get(ship.id) ?? ship), dt);
  }

  /**
   * The wells this step: those carried by live ships that have landed (one still jumping in pulls nothing), each placed
   * on its carrier. `sim.wellOf` maps a carrier's id, and its parts' ids, to it, so none is pulled by its own.
   */
  function stepWells() {
    sim.wells.length = 0;
    sim.wellOf.clear();
    for (const e of sim.enemies) {
      if (!e.alive || arriving(e) || !e.well || e.well.off) continue; // an Ironmaw's stands off while its bow is shut
      placeWell(e.well, e);
      sim.wells.push(e.well);
      sim.wellOf.set(e.id, e);
      for (const p of e.parts ?? []) sim.wellOf.set(p.id, e);
    }
  }

  /**
   * The debris a step on (see debris.js). A host with a `debris` spec takes hold of its pieces as it lands (none while
   * it jumps in), and one gone lets them go, breaking them. Held pieces turn round their hosts, and one whose tell has
   * ended is flung (see launchPiece); flung pieces fly (see flyPiece).
   */
  function stepDebrisField(dt) {
    for (const e of sim.enemies) {
      const spec = e.stats.debris;
      if (spec && !e.debris && e.alive && !arriving(e)) e.debris = holdDebris(debris, e, spec, debrisRng);
    }
    for (let i = debris.holds.length - 1; i >= 0; i--) {
      const hold = debris.holds[i];
      if (!hold.host.alive) for (const p of dropHold(debris, hold)) breakPiece(p);
    }
    stepDebris(debris, dt);
    for (const p of debris.pieces) {
      if (!p.alive) continue;
      if (p.mode === 'flung') {
        flyPiece(p);
        continue;
      }
      gridMoved = true;
      if (p.mode === 'tell' && p.tell <= 0) launchPiece(p);
    }
  }

  /**
   * A told piece is flung at what its host flies at, led along the turn its host reads them flying (`ai.turn`, see
   * ai.js readTurn; or straight with none), at its spec's speed. One whose mark has gone (dead, unseen or out of reach)
   * while it told goes back to its orbit.
   */
  function launchPiece(p) {
    const { host, spec } = p.hold, t = p.mark?.flight ?? enemyAim(sim);
    if (!(p.mark ? p.mark.alive : player.alive && visible(sim, host)) || t.position.distanceTo(host.flight.position) > spec.reach) {
      p.mode = 'orbit';
      return;
    }
    if (!leadCurve(p.pos, t.position, t.velocity, p.mark ? sim.zero : host.ai?.turn ?? sim.zero, spec.speed, _flingAim)) _flingAim.copy(t.position);
    _flingAim.sub(p.pos);
    if (_flingAim.lengthSq() < 1e-9) _flingAim.copy(p.pos).sub(host.flight.position);
    fling(p, _flingAim.normalize(), spec.speed);
    emit({ type: 'debrisFling', id: host.id, pos: p.pos.clone(), dir: _flingAim.clone() });
  }

  /**
   * A flung piece that reaches the player, or the wingman it was flung at, strikes them for its spec's damage (times the
   * damage scale) and breaks; it strikes any other wingman and flies on. One meeting a rock, a hulk, another host's piece or a body breaks there (it never meets its own hold's, leaving
   * through them), and one whose life is spent breaks where it is.
   */
  function flyPiece(p) {
    if (p.life <= 0) return breakPiece(p);
    const { host, spec } = p.hold, damage = spec.damage * damageScale(host);
    if (throughWing(p.through, p.prev, p.pos, p.radius, damage, host.id, p.mark)) {
      emit({ type: 'debrisStrike', id: host.id, pos: p.pos.clone() });
      return breakPiece(p);
    }
    const t = player.alive ? shipHit(player, p.prev, p.pos, p.radius, HIT_SCALE) : null;
    if (t !== null) {
      const at = p.prev.clone().lerp(p.pos, t);
      hurt(player, damage, at, p.prev.clone().sub(player.flight.position).normalize(), null, null, host.id);
      emit({ type: 'debrisStrike', id: host.id, pos: at });
      return breakPiece(p);
    }
    _near.length = 0;
    obstacleGrid.query(p.pos, p.radius, _near);
    for (const a of _near) if (a.alive && a.hold !== p.hold && a.pos.distanceTo(p.pos) < a.radius + p.radius) return breakPiece(p);
    for (const b of bodies) if (b.pos.distanceTo(p.pos) < b.radius + p.radius) return breakPiece(p);
  }

  /** A piece of debris breaks to dust where it is (no score). */
  function breakPiece(p) {
    p.alive = false;
    gridMoved = true;
    emit({ type: 'debrisBreak', pos: p.pos.clone(), radius: p.radius });
  }

  /**
   * Each intake (a well with a `drift`, see wells.js) drags what it can toward its centre, each by its drag there (never
   * past the centre), and chews up or takes what comes within its `bite`. Rocks and wreck hulks no bigger than its
   * `most` (any, without one): a rock crumbles whole (unscored), a hulk is crushed. Live drops, while its carrier's
   * hoard holds fewer than its `hold` (any number, without one): each leaves the field, no credit and no fade, into the
   * hoard (`ai.hoard`, `{ kind, item, salvage }`), until its carrier dies (see spillHoard). Each counts toward its
   * carrier's next spit (`ai.chewed`, see the world's spew) and emits `chew { id, pos, radius }` (a drop's radius 0,
   * its `drop` its kind).
   */
  function stepIntakes(dt) {
    for (const w of sim.wells) {
      const { drift, bite, most = Infinity, hold = Infinity } = w.spec;
      if (!drift || !w.carrier.alive) continue; // sim.wells is gathered as the step starts: one killed since takes nothing
      const ai = w.carrier.ai;
      for (const o of [...asteroids.filter((a) => a.alive), ...wreckHulks]) {
        if (o.alive === false || o.radius > most || !dragIn(w, o.pos, dt)) continue; // (not alive: a tank it chewed had it)
        gridMoved = true;
        if (o.pos.distanceTo(w.center) > bite) continue;
        if (wreckHulks.includes(o)) crushHulk(o);
        else shatter(o, false, false);
        ai.chewed = (ai.chewed ?? 0) + 1;
        emit({ type: 'chew', id: w.carrier.id, pos: o.pos.clone(), radius: o.radius });
      }
      for (const p of sim.pickups) {
        if (!p.alive || ai.hoard.length >= hold || !dragIn(w, p.pos, dt) || p.pos.distanceTo(w.center) > bite) continue;
        p.alive = false;
        ai.hoard.push({ kind: p.kind, item: p.item, salvage: p.salvage });
        ai.chewed = (ai.chewed ?? 0) + 1;
        emit({ type: 'chew', id: w.carrier.id, pos: p.pos.clone(), radius: 0, drop: p.kind });
      }
    }
  }

  /** Move `pos` toward well `w`'s centre by its drag there over `dt` (wellDrag), never past it; whether it dragged. */
  function dragIn(w, pos, dt) {
    const v = wellDrag(w, pos);
    if (v <= 0) return false;
    _w.copy(w.center).sub(pos);
    const d = _w.length();
    pos.addScaledVector(_w, Math.min(d, v * dt) / d);
    return true;
  }

  /**
   * Each ship that strips wrecks (a Reaver, see its role's `strip`) takes apart the wreck its AI is on (see ai.js
   * wreckOf) while within its `reach` of it (of its spot, see stripSpot), past both their hulls, and neither stunned
   * nor still jumping in: what is `left` of the wreck falls from whole to the strip's `left` over its `time`, a wreck
   * hulk's sphere with it (see hulkRadius; a derelict's spheres stand whole, scenery, and the view draws it bare once
   * stripped). Then the wreck is `stripped`, used up (no Reaver takes it again; the creature expansion's waking reads
   * it), a wreck hulk's husk drifting on to its end, and the ship bolts a plate (a part of its plating's role) into its
   * first slot clear (see the plan's `slots`); a wreck of a playable side's (a derelict's drawn side among them) turns
   * its stolen turret to that side's kind (a rogue's leaves it as it was). Emits `stripped { id, pos, radius, kind, plates }`
   * (a wreck hulk's centre and sphere; a derelict's skin facing the ship, at the ship's size).
   */
  function stepStrips(dt) {
    for (const e of sim.enemies) {
      const strip = e.stats.strip, w = e.ai?.wreck;
      if (!strip || !e.alive || !w?.alive || w.stripped || e.stun > 0 || arriving(e)) continue;
      const at = stripSpot(w, e.flight.position);
      if (e.flight.position.distanceTo(at.pos) > at.radius + e.radius + strip.reach) continue;
      w.left = Math.max(strip.left, w.left - ((1 - strip.left) * dt) / strip.time);
      if (w.left > strip.left) continue;
      w.stripped = true;
      e.ai.wreck = null;
      if (SIDE_IDS.includes(w.side)) e.stolen = fireKind(w.side, e.role);
      plate(e);
      const torn = w.spheres // a derelict's burst where it tore a plate off its skin, the Reaver's size; a wreck's its own
        ? { pos: at.pos.clone().addScaledVector(_v.copy(e.flight.position).sub(at.pos).normalize(), at.radius), radius: e.radius }
        : { pos: at.pos.clone(), radius: at.radius };
      emit({ type: 'stripped', id: e.id, ...torn, kind: e.stolen, plates: standingPlates(e) });
    }
  }

  /**
   * A plate bolted onto `ship` (see stepStrips): a part of its plating's role, in the first of its plan's slots with no
   * plate standing, at the slot's share of the ship's radius (its `size`), its look drawn from the ship's by how many it
   * has bolted on, so the sim's own stream shifts not.
   */
  function plate(ship) {
    const { into } = ROLE_STATS[ship.role].plating;
    ship.bolted++;
    const taken = new Set((ship.parts ?? []).filter((p) => p.alive && p.role === into).map((p) => p.slot));
    const slot = ship.plan.slots.findIndex((_, i) => !taken.has(i)), mount = ship.plan.slots[slot];
    const part = addPart(ship, planShip(createRng(ship.look).fork(`plate ${ship.bolted}`), into, ship.radius * mount.size), mount);
    part.slot = slot;
  }

  /** A wreck hulk crushed: gone at once. */
  function crushHulk(h) {
    h.alive = false;
    wreckHulks.splice(wreckHulks.indexOf(h), 1);
    emit({ type: 'hulkCrush', pos: h.pos.clone(), radius: h.radius });
  }

  /** The way up out of a gas giant's depths for a ship flying as `f`: steeply, the way it heads, into `out`. */
  const upward = (f, out) => forwardOf(f.quaternion, out).setY(0).normalize().multiplyScalar(0.45).setY(1).normalize();

  const pressing = { alarm: () => emit({ type: 'tooDeep' }), say: () => saySpace('Too deep. Climb.') };
  /** What a gas giant's cloud does to you this step, wherever you are in it: no shield comes back, and the pressure of its depths (see gasgiant.js). */
  function stepDepth(dt) {
    if (!player.alive) return;
    const under = cloud - player.flight.position.y;
    if (under > 0) player.dmg.regenTimer = Math.max(player.dmg.regenTimer, 2 * dt);
    const press = stepDive(sim.dive, under, dt, sim.time, pressing);
    if (press > 0) burn(player, press, _w.set(0, -1, 0), true);
  }

  /** Past the arena's edge (less `margin`): the boundary sphere in space, the square and (with `ceiling`) its ceiling on a surface. */
  function outsideArena(p, margin = 0, ceiling = true) {
    if (!terrain) return p.length() > plan.arena - margin;
    return Math.abs(p.x) > SURFACE.half - margin || Math.abs(p.z) > SURFACE.half - margin || (ceiling && p.y > terrain.ceiling - margin);
  }

  /**
   * The way home from `pos` past the arena's edge, into `out` (a unit vector): at the start point, unless a body's harm
   * (a star's heat reaches past the edge) lies across that line, nearer it than HOME_CLEAR, when the way is turned off
   * the body to pass round it, and out from it too once that near.
   */
  function homeward(pos, out) {
    out.copy(startPoint).sub(pos);
    const dist = out.length();
    out.divideScalar(dist);
    for (const b of bodies) {
      const keep = b.harm + HOME_CLEAR, to = _homeTo.copy(b.pos).sub(pos);
      const along = to.dot(out), gap = to.length();
      if (along <= 0 || along >= dist || gap * gap - along * along >= keep * keep) continue; // behind, past home, or clear
      to.divideScalar(gap);
      out.addScaledVector(to, -out.dot(to)); // round it: the way home less its part toward the body
      if (out.lengthSq() < 1e-6) out.set(0, 1, 0).addScaledVector(to, -to.y); // straight behind it: over the top
      out.normalize();
      if (gap < keep) out.addScaledVector(to, -Math.min(1, (keep - gap) / HOME_CLEAR)).normalize();
    }
    return out;
  }

  function keepInside(ship, dt) {
    const f = ship.flight;
    const outside = !starFight?.endless && outsideArena(f.position, 0, ship !== player || stage !== 'surface' || (endsOnSurface && !climbsAway())); // a surface leg is left by its ceiling, but the one that ends its sector
    // (The Starwake's road out, once you are aboard it, has no end, nor has its open sky.) The player's autopilot is steered home instead (see step), so its own flight model does the turning; the Gate, whose face is not the way it goes, comes home by its own (gateflight.js), and so does one that goes round great pieces past the edge (wreckcourse.js).
    if (outside && ship !== player && !ship.leaves && ship.role !== 'greatgate' && !(greatPieces.length > 0 && ROLE_STATS[ship.role]?.course?.among)) f.quaternion.rotateTowards(lookRotation(f.position, homeward(f.position, _home).add(f.position), _q), BOUNDARY_TURN_RATE * dt);
    if (ship === player && outside !== ship.outside) emit({ type: 'boundary', inside: !outside });
    ship.outside = outside;
  }

  /**
   * Contact hurt (see the Ironmaw's spec, Reusable parts): a player within CONTACT_GAP of a ship whose role has a
   * `contact` (past its hull's boxes, or its radius, and their own bumping radius) is hurt its `damage` (times the
   * damage scale) and shoved `shove` out of it, at most once every `rest` per ship. A stunned ship, or one still
   * jumping in, or one of your side's, hurts nothing. After the player has been pushed out of what they flew into (see collideTerrain).
   */
  function stepContact() {
    if (!player.alive) return;
    const p = player.flight, reach = player.radius * COLLIDE_SCALE + CONTACT_GAP;
    for (const e of sim.enemies) {
      const c = e.stats.contact;
      if (!c || !e.alive || e.stun > 0 || passedBy(e) || sim.time - e.touched < c.rest - 1e-9) continue;
      if (shipGap(e, p.position, 1) > reach) continue;
      e.touched = sim.time;
      closeCalls.touched(e);
      const away = awayFrom(e, p.position, new Vector3());
      p.velocity.addScaledVector(away, c.shove); // before the hurt (see the mimic's bite)
      const at = p.position.clone().addScaledVector(away, -player.radius);
      emit({ type: 'contact', id: e.id, role: e.role, pos: at.clone() });
      hurt(player, c.damage * damageScale(e), at, away.negate(), null, null, e.id);
    }
  }

  /** Push a ship out of a sphere, one flying at `velocity` if given; returns what shove does (-1 if it wasn't touching). */
  function pushOut(ship, center, radius, velocity = null) {
    const f = ship.flight;
    _n.copy(f.position).sub(center);
    const d = _n.length();
    const minD = radius + ship.radius * COLLIDE_SCALE;
    if (d >= minD) return -1;
    if (d < 1e-6) forwardOf(f.quaternion, _n).negate();
    else _n.divideScalar(d);
    if (!velocity) return shove(ship, minD - d);
    f.velocity.sub(velocity); // they meet as fast as they close
    const impact = shove(ship, minD - d);
    f.velocity.add(velocity);
    return impact;
  }
  /** pushOut of a loose thing's `box`, by the face it met. */
  function pushOutOfBox(ship, box) {
    const minD = ship.radius * COLLIDE_SCALE, gap = solidOut(box, ship.flight.position, _n);
    return gap >= minD ? -1 : shove(ship, minD - gap);
  }

  /**
   * Landing (see landing.js), after the player has flown: a mouth of a capital of your side's crossed inward this step (by
   * you and the capital's own way and turn, all three: one under way or turning toward you would else step its mouth past you),
   * anywhere in its opening and within its capture cone (straightIn), starts the glide, under LAND_SPEED against the
   * capital; over it the bay refuses you, said once (the deck then turns you away unhurt, see softBay). The stick is the
   * game's from here, a lock or charge is let go unfired, a latched leech or rider is scraped off, and the sector counts the
   * landing. The glide eases out from the speed you came in at (see glideEase).
   */
  function boardBay() {
    const f = player.flight;
    for (const cap of sim.capitals) {
      if (!takesIn(cap, sim.ship.side)) continue;
      const rel = _rel.copy(f.velocity).sub(cap.flight.velocity);
      hullPoint(cap, toLocal(cap.before, _prevPos, _was), _was); // where you were, beside where the capital has got to and turned to
      const bay = bayCrossed(cap, docksOf(cap.plan), _was, f, rel, player.radius * COLLIDE_SCALE, (b, i) => bayOpen(cap, i)); // its parts looked through last
      if (!bay) continue;
      if (rel.length() > LAND_SPEED) {
        emit({ type: 'bayRefused', capital: cap.id });
        return;
      }
      comeIn(cap, bay, rel.length());
      return;
    }
  }

  /** You are in bay `bay` of `cap`'s mouth, at `speed` against it: the glide in, the sector's count of landings and what lets go of you. */
  function comeIn(cap, bay, speed) {
    player.landing = startGlide(cap, bay, player.flight, player.radius, speed);
    player.outside = false; // pulled back from past the edge
    sim.landings++;
    cancelHolds();
    if (filling(player)) endAbility(); // nothing hangs, or falls, aboard
    for (const e of sim.enemies) if (e.alive && e.latch?.host === player) shed(e); // a leech or a rider on yours only
    emit({ type: 'landing', capital: cap.id });
  }

  /**
   * Your side's capital opens the door of the bay you are heading for (the bay the HUD cues, see landing.js
   * approachOf), whatever your speed, and holds the door of the bay you are landing in or aboard open, so it is open
   * DOOR_HOLD after you launch: behind its doors you land as on a capital without them.
   */
  function openForYou() {
    const l = player.landing;
    if (l) openDoor(l.cap, docksOf(l.cap.plan).indexOf(l.bay));
    else if (player.alive) {
      const a = approachOf(sim);
      if (a) openDoor(a.cap, a.bay);
    }
  }

  /**
   * The player landing, in place of its flight: the glide eases it out from the mouth to the deck over GLIDE_TIME (see
   * glideAlong), turning it to face out (see landing.js deckLocal); aboard it stays on the deck, carried with the capital.
   */
  function stepLanding(dt) {
    const l = player.landing, f = player.flight, cap = l.cap;
    _prevPos.copy(f.position);
    stepGlide(l, f, player.radius, dt);
    if (l.phase === 'aboard' && !sim.opening && (l.aboardT += dt) >= BAY_TIME - 1e-9) { // the bay's clock (a fleet battle's opening has its own, see stepOpening)
      emit({ type: 'bayClear', capital: cap.id });
      flingOut(false); // launched as Launch launches you
      return;
    }
    if (l.phase === 'glide' && l.t >= GLIDE_TIME) {
      l.phase = 'aboard';
      emit({ type: 'landed', capital: cap.id });
      capitalOwn.landed();
      if (capitalOwn.bolt()) emit({ type: 'refit', id: player.id });
    }
  }

  /**
   * Arm the player aboard with `loadout` (armed) on `next` (the ship flown, or the one changed to), carrying
   * `consumables` (a copy kept; the selection moved on if its kind has none): the ship's flight numbers and look
   * renewed (the view rebuilds its mesh on the `refit` event), the hull `hull` (null: full) and the shield full, every
   * item ready. The secondary selected stays selected while it is fitted, and the consumable kind while it is carried.
   */
  function armAboard(next, loadout, consumables, hull) {
    const slot = player.secondaries[player.selected]?.slot ?? 0;
    const kind = player.consumables[player.pick]?.id;
    ship = next; // the closure's ship: every rule of the flown ship reads it
    sim.ship = next;
    sim.loadout = loadout;
    refreshPlayerParams(false);
    const look = playerLook(next, loadout);
    Object.assign(player, { plan: look.plan, palette: look.palette, pivots: createPivots(look.plan), hull: hullOf(look.plan) });
    sim.twoGuns?.beside(berthOf(look.plan));
    armLoadout(hull, slot);
    player.plates = null; // the look is new, and with it what is bolted over it
    capitalOwn.bolt();
    player.consumables = copyCarry(consumables);
    const at = player.consumables.findIndex((c) => c.id === kind);
    player.pick = cleanPick(player.consumables, at >= 0 ? at : player.pick);
    emit({ type: 'refit', id: player.id });
  }

  /** Secondary or module `item` as it was fitted in its slot before a refit (one of `before`, see refitAboard), or null. */
  const fittedBefore = (before, item) => before.find((b) => b.slot === item.slot && b.id === item.id && b.level === item.level) ?? null;

  /**
   * A refit aboard (the landing design's §2): the same ship re-armed with `loadout`, carrying `consumables`. What
   * stays in its slot is the same item as before, all its state kept (a secondary's charges, a module's run and
   * cooldown, the ability's clamp or strike in flight, a Nightjar's dark); what is newly fitted arrives spent (a secondary
   * empty, a module or the ability cooling down from the start), so a refit is never a Rearm; a module or the ability
   * taken out while running ends, said as any end is. The hull stays as it is, the shield and the boost no fuller than
   * they were. False unless aboard.
   */
  function refitAboard(loadout, consumables) {
    if (player.landing?.phase !== 'aboard') return false;
    const { secondaries, modules, ability, dmg, flight, dark } = player;
    const boost = flight.boost;
    for (const m of modules) {
      const kept = loadout.modules.slice(0, loadout.moduleSlots)[m.slot]?.id === m.id;
      if (!kept && endModule(m)) announce(m, false);
    }
    if (ability?.active > 0 && loadout.abilities?.[seatOf(ship.side)]?.id !== ability.id) endAbility();
    armAboard(ship, loadout, consumables, dmg.hull);
    player.dmg.shield = Math.min(player.dmg.shield, dmg.shield);
    player.dmg.mendWait = dmg.mendWait;
    player.secondaries = player.secondaries.map((s) => fittedBefore(secondaries, s) ?? Object.assign(s, { charges: 0 }));
    player.modules = player.modules.map((m) => fittedBefore(modules, m) ?? Object.assign(m, { cooldown: m.stats.cooldown }));
    const a = player.ability;
    if (a) player.ability = ability?.id === a.id && ability.level === a.level ? ability : Object.assign(a, { cooldown: a.stats.cooldown });
    player.dark = dark;
    flight.boost = Math.min(boost, playerParams.boostMax);
    return true;
  }

  /**
   * A change of ship aboard (the landing design's §2), once per landing: `next` flown from here, armed with `loadout`
   * and carrying `consumables`, fully armed at full shield and full hull, or the hull it was left with earlier in this
   * sector (`sim.leftAboard`, where the ship you leave is kept as you leave it). Whatever ran on the ship you leave
   * ends. False unless aboard or once the ship has changed on this landing.
   */
  function changeShip(next, loadout, consumables) {
    const l = player.landing;
    if (l?.phase !== 'aboard' || l.swapped) return false;
    endModules();
    sim.leftAboard[ship.id] = player.dmg.hull;
    armAboard(next, loadout, consumables, Object.hasOwn(sim.leftAboard, next.id) ? sim.leftAboard[next.id] : null);
    if (next.rack) sim.rack.guns ??= grownSet(sim.sector ?? 1, next.rack.count); // first boarded in mid-run, the ark grows it a set
    player.flight.boost = playerParams.boostMax;
    l.swapped = true;
    return true;
  }

  /** Launch from the bay the player is aboard (see flingOut). False unless aboard. */
  function launch() {
    if (player.landing?.phase !== 'aboard') return false;
    flingOut(false);
    return true;
  }

  /**
   * The player out of its bay: facing out of the mouth, flung out at FLING_SPEED against the capital at full throttle,
   * untouchable for LAUNCH_GUARD; from the deck when aboard, from where it is mid-glide. `forced` when its capital, no
   * longer taking anyone in (see landing.js holdsAboard: fallen), throws it out. Its bays improved to launch rails
   * (capitalstate.js), from the deck at the ship's boost speed.
   */
  function flingOut(forced) {
    const l = player.landing, f = player.flight;
    deckPose(l.cap, l.bay, player.radius, _flungFrom, f.quaternion);
    if (l.phase === 'aboard') f.position.copy(_flungFrom);
    const rails = sim.yours.rails && !forced && l.phase === 'aboard'; // at full speed, the boost gauge full
    if (rails) f.boost = playerParams.boostMax;
    f.velocity.copy(forwardOf(f.quaternion, _w)).multiplyScalar(rails ? Math.max(FLING_SPEED, playerParams.boostSpeed) : FLING_SPEED).add(l.cap.flight.velocity);
    f.throttle = 1;
    f.knock = 0;
    f.spin.set(0, 0, 0);
    player.landing = null;
    if (sim.home) sim.home.hurried = sim.yours.quick;
    sim.opening = null; // out of the bay, a battle's opening is over however you left it
    player.guard = LAUNCH_GUARD;
    emit({ type: 'launch', capital: l.cap.id, forced, rails: rails ? docksOf(l.cap.plan).indexOf(l.bay) : null });
  }

  /** `controls` with the stick the game's while landing: the aim held along the nose, nothing pressed or held. */
  function stick(controls) {
    const f = player.flight;
    return {
      ...controls, aimDir: forwardOf(f.quaternion, new Vector3()), aimUp: upOf(f.quaternion, new Vector3()),
      throttle: 0, boost: false, brake: false, fire: false, secondary: false, select: null, modules: [], ability: false, useConsumable: false, nextConsumable: false,
    };
  }

  /**
   * Push a ship out of each solid of `host`'s hull it touches (a boss's, a part's or a capital ship's), each a crash by
   * its closing speed; its own brood (an ovarch's shoal, born behind it and flying past it) is pushed out without one, and
   * whoever a charging Guard meets (its ram is the hurt).
   * A host that can be hurt (not a capital ship, nor your side's: a defend's station) takes the player's Ram plate. Nothing far from the hull's bounding box
   * pays for its solids.
   */
  function pushOutOfHull(ship, host) {
    const minD = ship.radius * COLLIDE_SCALE, pos = ship.flight.position;
    if (pos.y - minD > host.roof || !nearHull(host, pos, minD) || throughIt(host, ship)) return;
    toLocal(host, pos, _own); // once, and again once it has been pushed
    const { solids } = host.hull;
    let near = solidsAlong(host.hull, _own, _own, minD, _touched);
    for (let k = 0; k < near; k++) {
      const solid = solids[_touched[k]];
      if (_own.distanceTo(solid.center) - solid.extent >= minD) continue;
      const gap = solidContact(host, solid, pos, _n, minD);
      if (gap >= minD) continue;
      const impact = shove(ship, minD - gap);
      if (ship.parent !== host.id && !softBay(ship, host, minD) && !charging(host) && !bearsDown(host) && !ofGate(host)) crash(ship, impact);
      if (host.dmg && !host.friendly && ship === player && impact > CRASH_SPEED && sim.ship.ram.dealt > 0) hurt(host, crashHurt(impact) * sim.ship.ram.dealt, null, _w.copy(_n), 'player'); // Ram plate
      const from = _touched[k];
      toLocal(host, pos, _own);
      near = solidsAlong(host.hull, _own, _own, minD, _touched); // where it was pushed to, the solids past this one
      k = -1;
      while (k + 1 < near && _touched[k + 1] <= from) k++;
    }
  }

  /**
   * Whether a ship pushed out of `host`'s hull (its collide radius `pad`) is the player in or at a bay of a capital of
   * its side's, which turns it away (too fast to land, or just past the opening's rim, see boardBay) unhurt: within
   * SOFT_RIM of its collide radius of a bay's box, so a shove that leaves it exactly its radius off a face is inside by
   * a margin, not by rounding. Everywhere else a hull crash hurts.
   */
  const softBay = (ship, host, pad) => ship === player && sim.capitals.includes(host) && takesIn(host, sim.ship.side)
    && docksOf(host.plan).some((b) => inBay(host, b, ship.flight.position, pad * SOFT_RIM));

  /**
   * Move a ship `depth` along the surface normal `_n`; returns the closing speed it hit at (0 if it wasn't closing).
   * Most of the closing speed is lost, the speed along the surface scrapes away with the impact's severity, and a
   * crash knocks the ship off line.
   */
  function shove(ship, depth) {
    const f = ship.flight;
    f.position.addScaledVector(_n, depth);
    const vn = f.velocity.dot(_n);
    if (vn >= 0) return 0;
    const impact = -vn;
    const severity = clamp(impact / IMPACT_FULL, 0, 1);
    f.velocity.addScaledVector(_n, impact).multiplyScalar(1 - FRICTION * severity).addScaledVector(_n, impact * RESTITUTION);
    if (impact > CRASH_SPEED) knockFlight(f, _n, severity);
    return impact;
  }

  /** What a crash at closing speed `impact` hurts by. */
  const crashHurt = (impact) => clamp(impact * 0.6, 5, 60);

  /** What of a collision's damage `ship` takes: the player's ship's share (Ram plate), else all. */
  const rammed = (ship) => (ship === player ? sim.ship.ram.taken : 1);

  /** A crash into rock or hull hurts by the closing speed. */
  const crash = (ship, impact) => {
    if (impact > CRASH_SPEED) hurt(ship, crashHurt(impact) * rammed(ship), null, _w.copy(_n).negate(), null);
  };

  /**
   * Whether `ship` ploughs through the field, breaking every rock it touches: the boss, and any boss-sized hull (big,
   * hit by its boxes). A smaller ship hit by boxes (an Aegis, its ring outside them; a Reaver, its plates)
   * meets the field as any.
   */
  const grinds = (ship) => ship === sim.boss || (Boolean(ship.hull) && ROLE_STATS[ship.role]?.big === true);

  /**
   * A boss breaks every rock it touches (see grinds); any other ship is pushed out of the rocks, hulks, props
   * and boss hull it meets. On a surface the ground then has the last word; in space the bodies and the star's heat do.
   */
  function collideTerrain(ship, dt) {
    if (grinds(ship)) grind(ship);
    else {
      const boss = sim.boss && !arriving(sim.boss) ? sim.boss : null; // a boss still jumping in touches nothing
      _near.length = 0;
      obstacleGrid.query(ship.flight.position, ship.radius, _near);
      for (const a of _near) {
        if (!a.alive) continue;
        const impact = a.box ? pushOutOfBox(ship, a.box) : pushOut(ship, a.pos, a.radius, a.velocity);
        if (impact >= 0 && a.hp === Infinity && _n.y > BEARS) ship.flight.held = true;
        crash(ship, impact);
      }
      if (boss?.hull && bodily(boss)) pushOutOfHull(ship, boss);
      if (boss) for (const b of boss.parts) if (b.alive && b.hull) pushOutOfHull(ship, b); // a prism's three
      for (const b of boss?.split?.bodies ?? NO_BODIES) if (b !== ship && b.alive && !b.hull && pushOut(ship, b.flight.position, b.radius) >= 0 && ship === player) closeCalls.touched(b);
      for (const cap of sim.solidHulls) pushOutOfHull(ship, cap); // a crash as into rock
      if (sim.gangs?.bulk.alive) pushOutOfHull(ship, sim.gangs.bulk); // the rogues' hauler, likewise
      if (sim.station?.alive) pushOutOfHull(ship, sim.station); // a defend's station, likewise
      for (const dome of sim.domes) if (dome.up && !(dome.yours && !hostile(ship.side, player.side))) pushOut(ship, dome.center, dome.radius); // pushed back, as at the edge: no crash
    }
    if (terrain) {
      touchGround(ship, dt);
      return;
    }
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      if (ship === player && sim.phase === 'leaving' && i === plan.descent) continue; // on its way down, under the clouds
      const impact = pushOut(ship, b.pos, b.radius);
      if (impact < 0) continue;
      const scorch = BODY_CONTACT_DPS * dt;
      _w.copy(_n).negate();
      if (impact > CRASH_SPEED) hurt(ship, crashHurt(impact) * rammed(ship) + scorch, null, _w, null);
      else burn(ship, scorch, _w);
    }
    if (star && bodies.length > 0 && ship.alive && ship.flight.position.distanceTo(star.pos) < star.harm) {
      burn(ship, STAR_HEAT_DPS * dt, _w.copy(star.pos).sub(ship.flight.position).normalize());
    }
  }

  /**
   * A ship that sinks into the ground (or the liquid over it) is lifted back onto it. Hitting it at GROUND_CRASH
   * destroys the ship, shield and all; a slower hit hurts by the closing speed, touching it scrapes, and lava burns. At a gas
   * giant's cloud everyone but you is lifted so, unhurt.
   */
  function touchGround(ship, dt) {
    if (cloud !== null && ship === player) return; // through it you fly (see stepDepth)
    const f = ship.flight, { x, z } = f.position;
    const depth = terrain.surfaceAt(x, z) + ship.radius * COLLIDE_SCALE - f.position.y;
    if (depth <= 0) return;
    terrain.normalAt(x, z, _n);
    f.position.y += depth;
    const impact = shove(ship, 0);
    if (cloud !== null) return; // borne up by the cloud, with nothing to strike
    _w.copy(_n).negate();
    if (impact >= GROUND_CRASH) {
      hurt(ship, Infinity, null, _w, null);
      return;
    }
    const lava = terrain.liquidAt(x, z)?.kind === 'lava';
    const scorch = (SCRAPE_DPS + (lava ? LAVA_DPS : 0)) * dt;
    if (impact > CRASH_SPEED) hurt(ship, clamp(impact * GROUND_HIT, 10, 60) * rammed(ship) + scorch, null, _w, null);
    else burn(ship, scorch, _w);
  }

  /**
   * Where (0–1) the segment from `p0` to `p1` first goes under the surface, or null if it stays above it: walked in
   * steps of at most GROUND_STEP, so a long beam meets the first hill on its way even when it ends in open air, and
   * the crossing found inside the first step that goes under. A gas giant's cloud stops only what the enemy has shot (`theirs`).
   */
  function groundHit(p0, p1, theirs = false) {
    if (cloud !== null && !theirs) return null;
    const under = (t) => {
      _ground.copy(p0).lerp(p1, t);
      return _ground.y < terrain.surfaceAt(_ground.x, _ground.z);
    };
    if (under(0)) return 0;
    const steps = Math.max(1, Math.ceil(p0.distanceTo(p1) / GROUND_STEP));
    for (let k = 1; k <= steps; k++) {
      if (!under(k / steps)) continue;
      let lo = (k - 1) / steps, hi = k / steps;
      for (let i = 0; i < 10; i++) {
        const t = (lo + hi) / 2;
        if (under(t)) hi = t;
        else lo = t;
      }
      return hi;
    }
    return null;
  }

  /**
   * The rocks (and debris) a boss's hull (or its sphere) touches break (no score); hulks, props and structures stand.
   * A hull looks only in the cells its box, as it lies, overlaps.
   */
  function grind(ship) {
    _near.length = 0;
    if (ship.hull) {
      hullBounds(ship, _lo, _hi);
      obstacleGrid.queryBox(_lo, _hi, _near);
    } else obstacleGrid.query(ship.flight.position, ship.radius, _near);
    for (const a of _near) {
      if (!a.alive || a.hp === Infinity || a.structure || a.hold?.host === ship || (ship.hull && !nearHull(ship, a.pos, a.radius))) continue; // its own pieces ride among its prongs; a long hull's box first
      if (shipGap(ship, a.pos, 1, a.radius) < a.radius) crumble(a);
    }
  }

  /**
   * `amount` of damage of `kind` to what a shot met at `at` in the obstacle grid, and its hit: a rock loses the raw
   * amount and breaks at none left (see hurtRock); a structure takes the player's damage only (an enemy's shot stops
   * on it, harmless); a hulk or prop never breaks.
   */
  function hitObstacle(o, amount, byPlayer, kind, at) {
    let effect = null;
    if (o.structure) {
      if (byPlayer) effect = hurtStructure(o.structure, amount, kind);
    } else effect = hurtRock(o, amount, byPlayer, kind);
    emit({ type: 'hit', targetId: null, pos: at, shield: false, effect });
  }

  /**
   * `amount` of damage of `kind` to rock `a` (or a piece of debris), which breaks at none left. A rock takes the raw
   * amount; a derelict satellite meets the player's weapons as a structure does (the matchup table's structure class
   * and the side's lean; their missiles and blasts reach it too, see collideOrdnance and burst). A hulk's or prop's
   * sphere never breaks. Returns the hit's matchup effect, or null.
   */
  function hurtRock(a, amount, byPlayer, kind) {
    if (!a.alive) return null; // a tank gone up beside it had it first
    if (a.yours && !byPlayer) return null; // a crate in the dead ship
    const typed = a.satellite && byPlayer && kind;
    const m = typed ? multiplier(kind, 'structure') : 1;
    a.hp -= amount * m * (typed ? lean(kind) : 1);
    if (a.hp <= 0) crumble(a, byPlayer);
    return m === 1 ? null : effectOf(m);
  }

  /** A breakable obstacle with no hp left breaks: a piece of debris (its hold's) to dust, a rock as rocks shatter. */
  function crumble(a, byPlayer = false) {
    if (a.hold) breakPiece(a);
    else if (fittings.includes(a)) {
      wreckInside.broken(a);
      rebuildObstacleGrid();
    } else shatter(a, byPlayer);
  }

  /**
   * A structure loses `amount` of damage of `kind` at its class's entry, times the side's lean and its breach (cover
   * never loses any), never past its floor (a share of its hp, 0 unless the show sets one), and goes down at none
   * left. Only the player hurts structures. Returns how the hit reads (see matchups.js): null for cover, a fallen
   * structure or a plain hit.
   */
  function hurtStructure(s, amount, kind = null) {
    if (!s.alive || s.hp === Infinity) return null;
    const m = multiplier(kind, structureClass(s.kind));
    s.hp = Math.max(s.floor * s.hpMax, s.hp - amount * m * lean(kind) * breachFactor(s.breach));
    for (const e of s.spheres) e.hp = s.hp;
    if (s.hp === 0) structureDown(s);
    return effectOf(m);
  }

  /**
   * A hit on a structure that nothing else marks (a missile, a blast, a beam): a hit at `at` (else the structure's
   * middle) when it reads strong or weak, so the matchup shows; a plain one stays unmarked, as before.
   */
  function markStructure(s, effect, at = null) {
    if (!effect) return;
    emit({ type: 'hit', targetId: null, pos: at ?? new Vector3(s.x, s.y + STRUCTURES[s.kind].height / 2, s.z), shield: false, effect });
  }

  /**
   * A structure is down. Only the player brings one down, by a shot or by a blast it set off, so it pays: its points
   * times the combo, keeping a running combo running without raising it (it is not a kill). A tank or pod goes up.
   */
  function structureDown(s) {
    s.alive = false;
    for (const e of s.spheres) e.alive = false;
    rebuildObstacleGrid();
    const k = STRUCTURES[s.kind], points = s.points * sim.combo, pos = new Vector3(s.x, s.y + k.height / 2, s.z);
    sim.score += points;
    defeat(s.kind);
    if (sim.comboTimer > 0) sim.comboTimer = COMBO_WINDOW;
    emit({ type: 'structureDown', id: s.id, kind: s.kind, points, pos });
    emit({ type: 'explode', pos: pos.clone(), size: Math.max(k.radius, k.height / 4), id: -1, role: s.kind });
    if (k.blast) fuelBlast(pos, k.blast);
  }

  /**
   * A fuel tank or spore pod goes up at `center`: its blast hurts every ship in range, the player too (never the
   * wing or your side's other ships, since it is the player's doing), and every structure, so the next tank in a row goes up with it. What it
   * destroys is the player's, who set it off.
   */
  function fuelBlast(center, { radius, damage, damageKind }) {
    emit({ type: 'burst', kind: 'fuel', pos: center.clone(), radius });
    sim.traffic?.blast(center, radius, damage);
    blastShips([player, ...foesOf('player').filter((e) => !e.wing)], center, radius, damage, 'player', damageKind);
    blastStructures(center, radius, damage, damageKind);
  }

  /** A blast's damage to the structures in its radius, falling off as it does for a ship (to a structure's nearest sphere). */
  function blastStructures(center, radius, damage, kind = null) {
    const c = center.clone(); // a tank going up inside the loop uses the shared scratch vectors
    for (const s of sim.structures) {
      if (!s.alive || s.hp === Infinity) continue;
      let d = Infinity;
      for (const e of s.spheres) d = Math.min(d, Math.max(0, e.pos.distanceTo(c) - e.radius));
      if (d < radius) markStructure(s, hurtStructure(s, damage * (1 - (0.5 * d) / radius), kind));
    }
  }

  /**
   * A rock over radius 5 splits into 2–3 half-size pieces (one not to `split` is crushed whole); smaller ones
   * crumble. Pieces fill broken rocks' slots first.
   * A derelict satellite breaks with no pieces, its slot never refilled, and leaves one drop when the player (`byPlayer`)
   * broke it: a hull patch one time in DERELICT_HULL, else a credit chip, which DERELICT_SUPPLY of the time (more often
   * in a salvage field) is a consumable instead.
   */
  function shatter(a, byPlayer = false, split = true) { // the rogues' litter: see looseThing
    a.alive = false;
    emit({ type: 'asteroidBreak', index: a.index, pos: a.pos.clone(), radius: a.radius, satellite: Boolean(a.satellite), ...(a.litter && { litter: a.litter }) });
    if (a.litter) { // it flies apart: no stones of it, and its slot is never another's
      rebuildObstacleGrid();
      if (LOOSE[a.litter.kind].blast) tankBlast(a.pos, LOOSE[a.litter.kind].blast, byPlayer);
      return;
    }
    if (a.satellite) {
      if (byPlayer) {
        defeat('derelict');
        voyage?.open(a);
        const hull = derelictRng.chance(1 / DERELICT_HULL);
        const item = hull ? null : supplied(DERELICT_SUPPLY * salvaged());
        addPickup(hull ? 'hull' : item ? 'consumable' : 'credits', a.pos, sim.zero, false, item);
      }
      rebuildObstacleGrid();
      return;
    }
    const r = a.radius * 0.5;
    const pieces = split && a.radius > 5 ? rng.int(2, 3) : 0;
    deadRocks.push(a.index);
    for (let i = 0; i < pieces; i++) {
      const reuse = deadRocks.length > 0;
      if (!reuse && asteroids.length >= maxAsteroids) break;
      const index = reuse ? deadRocks.shift() : asteroids.length;
      const body = {
        index,
        pos: randomUnit(rng, new Vector3()).multiplyScalar(r).add(a.pos), // `a` stays the broken rock even when a piece takes its slot
        radius: r, axis: randomUnit(rng, new Vector3()).toArray(), spin: rng.range(0.3, 1.2),
        variant: reuse ? asteroids[index].variant : rng.int(0, 5), satellite: null, hp: rockHp(r), hpMax: rockHp(r), alive: true,
      };
      asteroids[index] = body;
      emit({ type: 'asteroidSpawn', body });
    }
    rebuildObstacleGrid();
  }

  /**
   * The foes a shot of `owner`'s for `side` meets (see foesOf), indexed for shots (see broadphase.js): each owner's and
   * side's foes among the enemies listed and chunked once a step, for the bolts and then the
   * ordnance, rather than once a shot, as a fleet battle's turrets fill the sky with bolts (nothing flies
   * between the two). A ship a shot kills stays listed, passed over as dead; one that joins (the enemies, the wing or the
   * freighters grow) or changes sides (see regroup) lists them afresh. The bolts start the step's lists.
   */
  const _foeLists = []; // { owner, side, index }
  let _foesFrom = -1, _wingFrom = -1, _freightersFrom = -1;
  function foesFor(owner, side) {
    if (sim.enemies.length !== _foesFrom || sim.wing.length !== _wingFrom || sim.freighters.length !== _freightersFrom) newFoes();
    const by = owner === 'enemy' || owner === 'cover' ? side ?? null : null; // only an enemy's and the cover's foes are their side's
    for (const l of _foeLists) if (l.owner === owner && l.side === by) return l.index;
    const ships = sim.enemies.filter((e) => enemyFoe(owner, by, e));
    const index = { before: [], ships, chunks: shotChunks(ships), after: [] };
    foesBefore(owner, by, index.before, 0);
    foesAfter(owner, index.after, 0);
    _foeLists.push({ owner, side: by, index });
    return index;
  }

  /** The step's foes, listed again from the start (see foesFor). */
  function newFoes() {
    _foeLists.length = 0;
    _foesFrom = sim.enemies.length;
    _wingFrom = sim.wing.length;
    _freightersFrom = sim.freighters.length;
  }

  // The bolt being collided, where it stops, and the ships it meets before that, nearest first (see metBolt).
  let _bolt = null, _boltStop = Infinity, _hitN = 0;
  /** A bolt meets `ship` at `t`: kept in order, nearest first, if before what stops it and not a body it has hit. */
  const metBolt = (ship, t) => {
    if (t >= _boltStop || hasMet(_bolt, ship) || (_bolt.burst > 0 && shelteredFrom(_bolt, _v.copy(_bolt.prev).lerp(_bolt.pos, t), ship))) return false;
    let i = _hitN++;
    for (; i > 0 && _hitTs[i - 1] > t; i--) { _hitTs[i] = _hitTs[i - 1]; _hitShips[i] = _hitShips[i - 1]; }
    _hitTs[i] = t; _hitShips[i] = ship;
    return false;
  };

  /** A striker's shot `b` goes off at `at`: a blast of its damage as wide as its rings showed. */
  function goesOffAt(b, at) {
    const centre = at.clone(), { near, damage, owner, damageKind, source, side } = b;
    emit({ type: 'burst', kind: 'strike', pos: centre.clone(), radius: near, by: source });
    blast(centre, near, damage, owner, damageKind, source, side);
  }
  /** Whether shot `b`, meant for a shutter of its own side's, went into it this step (its plates or its back: its own never hurts it). */
  function goesIn(b) {
    let e = null;
    for (const s of sim.enemies) if (s.id === b.feeds && s.alive) e = s;
    if (!e) return false;
    const along = _w.copy(b.pos).sub(b.prev), len = along.lengthSq(), t = len > 0 ? clamp(_v.copy(e.flight.position).sub(b.prev).dot(along) / len, 0, 1) : 0;
    if (_v.copy(b.prev).addScaledVector(along, t).distanceTo(e.flight.position) > e.radius) return false;
    fillShutter(e, b.fill, sim.time);
    emit({ type: 'shutterFed', id: e.id, by: b.source, pos: _v.clone(), load: e.ai.load });
    sim.projectiles.kill(b, _v);
    return true;
  }
  /** Whether a striker's shot `b` went off this step: it did if it passed its nearest to a foe of its within its reach of them. */
  function passesNear(b) {
    const along = _w.copy(b.pos).sub(b.prev), len = along.lengthSq();
    let first = 1;
    if (len > 0) for (const e of foesOf(b.owner, b.side)) {
      if (!e.alive || arriving(e)) continue;
      const t = Math.max(0, _v.copy(e.flight.position).sub(b.prev).dot(along) / len);
      if (t < first && _v.copy(b.prev).addScaledVector(along, t).distanceTo(e.flight.position) - e.radius * HIT_SCALE < b.near) first = t;
    }
    if (first >= 1) return false;
    _at.copy(b.prev).addScaledVector(along, first);
    if (hitsTerrain(b.prev, _at, _v, null, false, b.owner === 'enemy')) return false; // what is in its way stops it first
    sim.projectiles.kill(b, _at);
    goesOffAt(b, _at);
    return true;
  }

  function collideBolts() {
    newFoes();
    _hostile.length = 0;
    sim.ordnance.forEachActive((o) => { if (o.owner === 'enemy' && o.kind !== 'flak' && o.kind !== 'blade' && (!sim.groundFight || against(o.side))) _hostile.push(o); }); // a blade is steel: shots don't stop it; your side's own you do not shoot down
    _flung.length = 0;
    for (const p of debris.pieces) if (p.alive && p.mode === 'flung') _flung.push(p);
    sim.projectiles.forEachActive((b) => {
      if (b.near > 0 && passesNear(b)) return;
      if (b.feeds >= 0 && goesIn(b)) return;
      // What stops the bolt this step, if anything: the nearest rock, hulk, prop, structure or body its segment
      // reaches, or for a player bolt an enemy missile or mine it shoots, or a flung piece of debris (hurt as a rock).
      let stopT = Infinity, rock = null, shot = null, ground = false, dome = null;
      _v.copy(b.prev).add(b.pos).multiplyScalar(0.5);
      _near.length = 0;
      obstacleGrid.query(_v, b.prev.distanceTo(b.pos) * 0.5 + b.radius, _near);
      for (const a of _near) {
        if (!a.alive) continue;
        const t = obstacleHit(b.prev, b.pos, a, b.radius);
        if (t !== null && t < stopT) { stopT = t; rock = a; }
      }
      for (const body of bodies) {
        const t = segmentSphereHit(b.prev, b.pos, body.pos, body.radius);
        if (t !== null && t < stopT) { stopT = t; rock = null; }
      }
      if (terrain) {
        const t = groundHit(b.prev, b.pos, b.owner === 'enemy');
        if (t !== null && t < stopT) { stopT = t; rock = null; ground = true; }
      }
      const hull = capitalEntry(b.prev, b.pos, b.radius, b.clearOf, ofYourGuns(b.owner, b.side ?? null)), hullT = hull?.t ?? null, guard = hull?.cap.struck, worn = ourFire(b.owner) && hull && hull.cap === struckCruiser() ? hull.cap : null; // a cruiser's that leads a wave, which a shot of yours wears down as it stops there
      if (hullT !== null && hullT < stopT) { rouse(hull.cap, ourFire(b.owner)); stopT = hullT; rock = hull.cap.structure?.alive ? hull.cap : null; ground = !rock; } // a capital's hull: a puff where it struck, as the ground; what floats and can be shot down: hurt
      if (b.owner === 'player') {
        for (const o of _hostile) {
          if (!o.active) continue;
          const t = segmentSphereHit(b.prev, b.pos, o.pos, (o.soft ? SOFT_REACH : SHOOT_REACH[o.kind]) * o.size + b.radius);
          if (t !== null && t < stopT) { stopT = t; rock = null; shot = o; }
        }
        for (const p of _flung) {
          if (!p.alive) continue;
          const t = segmentSphereHit(b.prev, b.pos, p.pos, p.radius + b.radius);
          if (t !== null && t < stopT) { stopT = t; rock = p; shot = null; }
        }
      }
      const stop = fireStop(b.owner, b.side ?? null, b.prev, b.pos); // your side's bolts stop at a dome, and theirs at yours
      if (stop && stop.t < stopT) { stopT = stop.t; rock = null; shot = null; ground = false; dome = stop.by; }

      // Every ship in front of that, nearest first, while the bolt may still hit one (a rail slug pierces
      // several; each is hurt once). Kept sorted as found: a step crosses few ships.
      _bolt = b;
      _boltStop = stopT;
      _hitN = 0;
      if (!(b.near > 0)) eachMet(foesFor(b.owner, b.side), b.prev, b.pos, b.burst || b.radius, HIT_SCALE, metBolt); // a shell bursts short of a ship; a striker's goes on to where it is nearest
      if (worn && worn.alive && hullT === stopT && !hasMet(b, worn)) [_hitTs[_hitN], _hitShips[_hitN++]] = [hullT, worn];
      const n = _hitN;
      // the drones in front of all that (see droneswarm.js)
      if (b.owner !== 'enemy' && sim.swarm?.takeBolt(b, Math.min(1, stopT, n > 0 ? _hitTs[0] : 1))) return void _hitShips.fill(null, 0, n);
      if (sim.traffic?.takeBolt(b, Math.min(1, stopT, n > 0 ? _hitTs[0] : 1))) return void _hitShips.fill(null, 0, n); // a city's traffic, likewise
      if (sim.gangs && yourOwn(b) && sim.gangs.takeBolt(b, Math.min(1, stopT, n > 0 ? _hitTs[0] : 1))) { // and the rogues at work
        sim.projectiles.kill(b);
        return void _hitShips.fill(null, 0, n);
      }
      for (let i = 0; i < n; i++) {
        const ship = _hitShips[i];
        _v.copy(b.prev).lerp(b.pos, _hitTs[i]);
        _w.copy(b.prev).sub(ship.flight.position).normalize();
        if (hasMet(b, ship)) continue; // a nearer part of this body took the hit
        if (ship === player && b.bundle && b.bundle.left-- <= 0) { // so many of a breath have struck you: the others are spent
          _hitShips.fill(null, 0, n);
          return void sim.projectiles.kill(b);
        }
        const mirror = b.owner === 'enemy' ? null : ROLE_STATS[ship.role]?.reflect;
        if (mirror && b.vel.dot(_face.set(0, 1, 0).applyQuaternion(ship.flight.quaternion)) < 0) { // met on its face: turned back the way it came (see reflect.js), the mirror taking its share
          _at.copy(_v);
          spreadDirection(_bounce.copy(b.vel).normalize().negate(), mirror.spread, reflectRng, _bounce);
          struckGlowing(ship, b.damage * (1 - mirror.takes)); // what it turns back counts too
          hurt(ship, b.damage * mirror.takes, _at, _w, credit(b.owner), b.damageKind, b.source, 1, false, null, false, b.kind);
          sim.projectiles.mark(b, _at);
          reflectBolt(b, _at, _bounce, mirror, ship.id);
          _hitShips.fill(null, 0, n);
          return;
        }
        if (ship === player && b.owner === 'enemy' && refracts()) { // the shield takes it, and turns it back at its shooter
          _at.copy(_v);
          const had = layersOf(ship);
          hurt(ship, b.damage, _at, _w, credit(b.owner), b.damageKind, b.source, 1, false, null, false, b.kind);
          if (b.clings > 0 && ship.alive && layersOf(ship) < had) lightClings(ship, b.clings);
          const from = sim.enemies.find((e) => e.id === b.source && e.alive), speed = b.vel.length();
          if (from && leadTarget(_at, from.flight.position, from.flight.velocity, speed, _bounce)) _bounce.sub(_at).normalize(); // where it is going
          else _bounce.copy(b.vel).normalize().negate();
          sim.projectiles.mark(b, _at);
          reflectBolt(b, _at, _bounce, { damage: player.shield.returnShare, life: REFRACT_LIFE }, -1, 'player', kindOf('refractor'));
          emit({ type: 'refract', pos: _at.clone() });
          _hitShips.fill(null, 0, n);
          return;
        }
        if (b.burst > 0) emit({ type: 'burst', kind: 'flak', pos: _v.clone(), radius: b.burst, by: b.source });
        const yours = b.kind === 'spray' && b.owner === 'player'; // your droplets, not one a mirror plate turned back
        const burnt = shutInto(ship), was = yours || b.clings > 0 ? layersOf(burnt) : 0, met = oneBody(ship), leapt = b.leaps ? layersOf(met) : 0;
        b.hits.push(met.id);
        if (met !== ship) b.hits.push(ship.id);
        if (ship.seatedOn) { // (it takes the harm of the pod on it: a slug that goes on through is not to do it twice)
          hadHost = b.hits.includes(ship.seatedOn.id);
          b.hits.push(ship.seatedOn.id);
        }
        const body = ship.mount?.host ?? ship, stood = body.alive, kills = sim.kills;
        hurt(ship, b.damage, _v, _w, credit(b.owner), b.damageKind, b.source, 1, false, b.vel, false, b.kind);
        hadHost = false;
        if (b.twin >= 0) sim.twoGuns.struck(b.twin, met, _at.copy(b.prev).lerp(b.pos, _hitTs[i]));
        if (b.taper && stood && !body.alive && sim.kills > kills && b.flown < b.taper.full) refillBoost(b.taper.refillShare); // a close kill: a ship, not a part
        if (yours && burnt.alive && layersOf(burnt) < was) sprayBurn(burnt); // what a droplet hurt burns
        if (b.clings > 0 && burnt.alive && layersOf(burnt) < was) lightClings(burnt, b.clings);
        if (b.leaps && layersOf(met) < leapt) { arcLeap(b, ship); b.leaps = 0; } // an arc leaps on from the first ship it hurts
        if (--b.pierce <= 0 || ship === worn) {
          _at.copy(b.prev).lerp(b.pos, _hitTs[i]);
          if (b.bounces) ricochet(b, _at, _bounce.copy(_at).sub(ship.flight.position), false); // a Ricochet slug glances off
          else sim.projectiles.kill(b, _at);
          lands(b);
          _hitShips.fill(null, 0, n);
          return;
        }
      }
      _hitShips.fill(null, 0, n);
      if (stopT === Infinity) return;

      // A Ricochet slug glances off a rock, a hulk, a prop, flung debris or the ground; anything else spends it.
      const glances = b.bounces > 0 && !dome && !shot && (rock ? !rock.structure : ground && stopT !== hullT);
      _at.copy(b.prev).lerp(b.pos, stopT);
      if (!glances) { sim.projectiles.kill(b, _at); lands(b); }
      if (dome) {
        stopAt(dome, b.prev, b.pos, stopT, _v, b.damage, b.owner, b.source);
        return;
      }
      if (shot) {
        if (shot.kind === 'mine') burst(shot, shot.pos, 'mine');
        else if (shot.kind === 'glob') splashAcid(shot, shot.pos);
        else if (shot.skin > b.damage) { // a great rocket takes more than one
          shot.skin -= b.damage;
          emit({ type: 'ordnanceHit', targetId: null, pos: _at.clone(), salvo: true });
        } else {
          emit({ type: 'ordnanceHit', targetId: null, pos: shot.pos.clone(), ...fizzles(shot) });
          sim.ordnance.shootDown(shot);
        }
        return;
      }
      if (ground) emit({ type: 'hit', targetId: null, pos: b.prev.clone().lerp(b.pos, stopT), shield: false, effect: null }); // a puff of dust, or off a capital's hull
      if (stopT === hullT) guard?.(b);
      if (rock) hitObstacle(rock, b.damage, b.owner === 'player', b.damageKind, b.prev.clone().lerp(b.pos, stopT));
      if (!glances) return;
      _at.copy(b.prev).lerp(b.pos, stopT); // again: what it struck may have used it
      if (rock) _bounce.copy(_at).sub(rock.pos);
      else {
        terrain.normalAt(_at.x, _at.z, _bounce);
        _at.y = Math.max(_at.y, terrain.surfaceAt(_at.x, _at.z)); // groundHit finds a point just under it
      }
      ricochet(b, _at, _bounce, true);
    });
  }

  /** A close scatter kill, or a gun a Grafter with Rush eats, gives back `share` of your boost (the weapons design, §2), with a cue on the gauge. */
  function refillBoost(share) {
    const f = player.flight;
    if (!player.alive || f.boost >= playerParams.boostMax) return;
    f.boost = Math.min(playerParams.boostMax, f.boost + share * playerParams.boostMax);
    emit({ type: 'boostRefill' });
  }

  /**
   * A rammer that reaches a foe (see foesOf: you, a wingman, the freighter, a rival; or a decoy, which its blast leaves
   * unhurt) goes off: its blast, of its side's kind, hurts every foe near it.
   */
  function detonateRammers() {
    for (const r of sim.enemies) {
      if (r.role !== 'rammer' || !r.alive || arriving(r)) continue;
      const foes = foesOf('enemy', firesFor(r));
      const reaches = (s) => s?.alive && r.flight.position.distanceTo(s.flight.position) < RAMMER_TRIGGER;
      if (!foes.some(reaches) && (r.friendly || !reaches(sim.decoy))) continue; // your decoy sets off only a rammer of your foes
      const center = r.flight.position.clone();
      destroy(r, null);
      const hits = [];
      for (const ship of foes) {
        if (!ship.alive) continue;
        const d = ship.flight.position.distanceTo(center);
        if (d < RAMMER_BLAST_RADIUS) hits.push({ ship, amount: RAMMER_BLAST_DAMAGE * rammed(ship), at: null, from: center.clone().sub(ship.flight.position).normalize() });
      }
      strike(hits.filter((h) => !fireStop('enemy', firesFor(r), center, h.ship.flight.position)), null, fireOf(r), r.id);
      if (foes.includes(player)) pack.blast(center, RAMMER_BLAST_RADIUS);
    }
  }

  function startWave(index) {
    sim.phase = 'wave';
    sim.waveIndex = index;
    sim.spawnTimer = 0;
    queue = waves[index].map((g) => ({ ...g }));
    if (index === firstWave && sim.rivalSat?.silenced) queue = lighter(queue, sector.carry?.survivors?.length); // nobody called it
    if (sim.calls) { // a standing relay calls one more group
      queue.push(extraGroup(hostileRng, roleMix(curve, fieldOf(plan.environment)), queue)); // never a Bloom pilot's own creature
      flashCallers();
    }
    waveSize = queue.length;
    const ambush = index === 0 && twist === 'ambush';
    if (ambush || trapped) sim.firstContact = false;
    const last = index === waves.length - 1;
    emit({ type: 'waveStart', index, total: sim.waveTotal, ambush, elite: twist === 'elite' && last, finale: finale && last });
    waveSaid(queue);
    if (last && cruiserDue && cruiserDue !== 'crescent') callCruiser(cruiserDue, forwardOf(player.flight.quaternion, new Vector3()), index);
    if (last && cruiserDue === 'crescent') callCrescent(forwardOf(player.flight.quaternion, new Vector3()), index, queue.reduce((n, g) => n + (g.host || g.side === 'rogue' ? g.count : 0), 0));
    if (distress?.wave === index) arriveDistress(distress, index);
  }

  function clearWave() {
    if (sim.snare) return; // the trap's one wave: its gate is the claws' to open
    emit({ type: 'waveClear', index: sim.waveIndex, total: sim.waveTotal });
    if (duel) {
      duel.formUp();
      return;
    }
    if (sim.waveIndex + 1 === sim.waveTotal && sector.planet) {
      sim.phase = 'descend';
      emit({ type: 'descent' });
      return;
    }
    if (sim.waveIndex + 1 === sim.waveTotal && finale) { // a boss-less sector's final wave down: the sector is cleared, its supply drop delivered
      payClear(0, null);
      deliver(supplyKind(), 'boss');
      openGate();
      return;
    }
    if (sim.waveIndex + 1 === sim.waveTotal && !shows(sim.space)) {
      bossDue();
      return;
    }
    sim.phase = 'breather'; // after the last wave, till a space event still here has passed
    sim.phaseTimer = BREATHER;
  }

  /** The sector's boss is on its way: said now, here BOSS_DELAY later. */
  function bossDue() {
    sim.phase = 'boss';
    sim.phaseTimer = BOSS_DELAY;
    emit({ type: 'bossWarning', role: sector.boss, side: sideOfRole(sector.boss) });
  }

  /**
   * The sector is cleared, its boss of `role` down (null: a boss-less sector's final wave, or a fleet battle won) or its
   * objective settled: the sector-clear bonus (INCURSION_PAY times in a Bloom incursion), the flawless bonus when the hull took no damage, and `boss`, the boss
   * pay's clear share (see bosspay.js), the objective's bonus, or 0 with no boss; `objective`, an objective sector's
   * result (see directEscort), or null; `more`, what else the event says (a surface's clear: its `surface` bonus).
   */
  function payClear(boss, role, objective = null, more = null) {
    const n = sim.sector;
    const bonus = Math.round(incursionPay * CLEAR_BONUS * n) + (sim.flawless ? FLAWLESS_BONUS * n : 0);
    sim.score += bonus + boss;
    sim.cleared = true;
    const won = battle ? { battle: battle.over, finished: battle.theirs.cap.finishedBy === 'player' } : { battle: null }; // a fleet battle won, finished by you or not
    emit({ type: 'sectorClear', bonus, flawless: sim.flawless, boss, role, ...won, ...(objective ? { objective } : {}), ...more });
    if (!objective && !sim.enemies.some(flyingFoe)) callout('clear', voices()); // the last of them down: an objective's end, a capital's or a battle's may leave some
  }

  /**
   * A fleet battle over, you not aboard (a sector is never settled with you landed). Won, the sector clears, paying
   * the win (battlePay's clear share, and whatever of its parts' share the parts left unpaid as the capital broke up,
   * so the battle pays its whole however many were broken), the finishing bonus if you finished the rival's core
   * (FINISH_SHARE), and a boss sector's supply drop; the gate opens. Lost (your capital's bar down, the fleet battles
   * design, §6): a warp hole opens and the fight goes on. Through it the run moves on with what your kills earned;
   * staying, the rival capital crippled (it can no longer be destroyed) ends the fight with half a capital raid's clear
   * (see payCrippled), the hole kept. Either way the sector is not cleared: no clear credits, mastery or standing (see
   * the run's books; the war tallies the battle lost).
   */
  function directBattle() {
    if (battle.over === 'won') {
      const pay = battlePay(sim.sector), cap = battle.theirs.cap, finished = cap.finishedBy === 'player';
      const unpaid = Math.max(0, Math.round(10 * pay * (1 - BOSS_CLEAR_SHARE)) - cap.partsPaid);
      payClear(Math.round(10 * pay * BOSS_CLEAR_SHARE) + unpaid + (finished ? Math.round(10 * pay * FINISH_SHARE) : 0), null);
      deliver(supplyKind(), 'boss');
      openGate();
      return;
    }
    if (!sim.gate) openGate(true);
    if (!battle.theirs.cap.crippled) return;
    payCrippled(battle.theirs.cap);
    sim.phase = 'gate';
  }

  /**
   * The rival capital `cap` crippled after your capital fell: half of what a capital raid's crippled capital clears
   * for (its sector's clear bonus and the capital's clear share, see capitalPay), no flawless bonus and no supply drop.
   * Said as a clear (`crippled`), but the sector is not cleared (see directBattle).
   */
  function payCrippled(cap) {
    const n = sim.sector;
    const bonus = Math.round((CLEAR_BONUS * n) / 2), boss = Math.round((10 * capitalPay(n) * BOSS_CLEAR_SHARE) / 2);
    sim.score += bonus + boss;
    emit({ type: 'sectorClear', bonus, flawless: false, boss, role: cap.design, battle: 'lost', finished: false, crippled: true });
  }

  /**
   * The wave director: a quiet arrival, then each wave's groups in order every GROUP_GAP while the field has room
   * (at most fieldMax fly at once), a breather between waves, and after the last the boss, warned of
   * BOSS_DELAY ahead (the sector is cleared and the gate opens when it dies; a debug boss flying then holds it
   * back and clears nothing); in a boss-less sector (`finale`) the last wave down clears it. A wave is cleared once all
   * of it has spawned and died. It stops with the ship.
   */
  function direct(dt) {
    if (!player.alive) return;
    if (sim.phase === 'surface') {
      if (attack) { // its fliers and its end are its own
        if (sim.baseFight.over === 'won') clearBase();
        else if (climbsAway() && player.flight.position.y > terrain.ceiling) leaveLeg(false);
        return;
      }
      if (front) return void (sim.groundFight.over && frontOver());
      if (stage === 'surface' && endsOnSurface && (!sim.objective || sim.objective.done)) clearSurface();
      else if (stage === 'surface' && !endsOnSurface && player.flight.position.y > terrain.ceiling) leaveLeg(false);
      else directSurface(dt);
      return;
    }
    if (overhead) { // your base's, over it: its own waves, and its end
      if (sim.phase === 'wave' && sim.baseFight.over === 'won') clearBase();
      else if (sim.phase === 'wave' && climbsAway() && divesHome()) leaveLeg(true);
      return;
    }
    if (sim.phase === 'descend') {
      if (divingIn()) leaveLeg(true);
      return;
    }
    if (escort) {
      directEscort(dt);
      return;
    }
    if (defend) {
      directDefend(dt);
      return;
    }
    if (standoff) {
      directStandoff(dt);
      return;
    }
    if (lastWatch) {
      directWatch(dt);
      return;
    }
    if (starFight) {
      directStarwake(dt);
      return;
    }
    if (interception) {
      directIntercept(dt);
      return;
    }
    if (raidDesign && sim.phase === 'arrive') { // a capital raid jumps in as the sector opens, flown by the side holding it
      if (openRaid(raidDesign, territory?.kind === 'rival' ? territory.sides[0] : CAPITAL_PLANS[raidDesign].side)) sim.phase = 'raid';
      return;
    }
    if (battleRival && sim.phase === 'arrive') { // a fleet battle opens as the sector does
      if (openBattle(battleRival)) sim.phase = 'battle';
      return;
    }
    if (sim.phase === 'battle') {
      if (battle.over && !player.landing) directBattle();
      return;
    }
    if (sim.phase === 'formup' || sim.phase === 'duel') {
      duel.step(dt);
      return;
    }
    if (sim.phase === 'raid') { // cleared once its capital is crippled, then its finisher; its fighters fight on
      if (!raid.cap.crippled || player.landing) return;
      if (!raid.finisher) {
        payClear(Math.round(10 * capitalPay(sim.sector) * incursionPay * BOSS_CLEAR_SHARE), raid.cap.design, null, { finisher: true });
        deliver(supplyKind(), 'boss');
        openRaidFinisher();
      } else if (!raid.finisher.step(dt)) openGate(); // the gate once it has broken up or jumped
      return;
    }
    if (sim.phase === 'breather' && sim.waveIndex + 1 === sim.waveTotal) {
      if (!shows(sim.space)) bossDue();
      return;
    }
    if (sim.phase === 'arrive' || sim.phase === 'breather') {
      sim.phaseTimer -= sim.phase === 'breather' && (sim.calls || sim.rivalSat?.calls) ? (dt * BREATHER) / RELAY_BREATHER : dt; // a relay hurries the breather, or a satellite whose dish stands
      if (sim.phaseTimer <= 0) startWave(sim.phase === 'arrive' ? firstWave : sim.waveIndex + 1);
      return;
    }
    if (sim.phase === 'boss') {
      sim.phaseTimer -= dt;
      if (sim.calls) callPack(dt);
      if (stageBoss) {
        if (stageBoss.alive || player.landing) return; // a sector is never cleared with you aboard (see landing.js)
        payClear(Math.round(10 * bossPay(stageBoss.role, sim.sector) * BOSS_CLEAR_SHARE), stageBoss.role);
        deliver(supplyKind(), 'boss');
        openGate();
      } else if (sim.phaseTimer <= 0) stageBoss = sim.spawnBoss(undefined, sector.boss); // null while another boss flies or there is no room: it tries again next step
      return;
    }
    if (sim.phase !== 'wave') return;
    if (sim.snare && holdSnare()) return;
    sim.spawnTimer -= dt;
    const next = queue[0], due = next && sim.spawnTimer <= 0 && fieldMax - freeEnemies() >= roomFor(next.role, next.count) + (next.flight?.length ?? 0);
    const late = due ? capitalOwn.falseOrder(queue.length, waveSize, waves.slice(sim.waveIndex + 1)) : 0;
    if (late > 0) sim.spawnTimer = late;
    else if (due) {
      const ambush = sim.waveIndex === 0 && (twist === 'ambush' || trapped); // a trap's wave comes as an ambush does
      sim.spawnTimer = ambush ? AMBUSH_GAP : rng.range(...(sim.calls ? RELAY_GAP : GROUP_GAP));
      if (sim.calls) flashCallers();
      const perches = next.role === 'barbshell'; // it finds its own perch, and leaves first contact to the next group
      const ahead = perches ? null : plan.litter ? findBehind() : ambush ? findFlank(ambushSide *= -1) : sim.firstContact ? findSpawnAhead() : null;
      if (!perches) sim.firstContact = false;
      spawnPlanned(next, ahead, sim.waveIndex);
      if (next.count <= 0) queue.shift();
      if (queue[0] !== next && queue[0]?.clump) sim.spawnTimer = Math.min(sim.spawnTimer, CLUMP_GAP); // a clump comes on its heels
    }
    // A claim noted on the wave's last kill is of the wave too (see noteClaim): it begins next step, in it.
    const open = sim.enemies.some((e) => waitsOn(e, sim.waveIndex)) || claims.some((c) => c.wave === sim.waveIndex);
    stirCruiser();
    const held = rogueCruisers.holds() || finale && sim.waveIndex + 1 === sim.waveTotal && player.landing; // the rogues' cruiser is of the wave it came in; and a sector is never cleared with you aboard (see landing.js): its finale waits
    if (queue.length === 0 && !open && !held) clearWave();
  }

  /** How many ships that a wave waits on group `g` of its plan brings: none, of one on your side. */
  const shipsIn = (g) => (hostile(g.host ? 'bloom' : sideOfRole(g.role, g.side), flies) ? g.count + (g.flight?.length ?? 0) : 0);
  /** Whether wave `index` waits on enemy `e`: a ship on your side is never yours to clear; one your rider holds is still its own side. */
  const waitsOn = (e, index) => e.alive && e.wave === index && hostile(e.taken?.from ?? e.side, flies);
  /** How many of wave `index`'s ships are still to be downed: those it waits on in the field, and those to come. */
  const waveLeft = (index) => {
    let n = 0;
    for (const g of index === sim.waveIndex ? queue : waves[index]) n += shipsIn(g);
    for (const e of sim.enemies) if (!e.mount && waitsOn(e, index)) n++;
    return n;
  };
  /** Whether half the ships planned for the waves from `from` on are down. */
  function halfDown(from) {
    let left = 0, all = 0;
    for (let i = from; i < waves.length; i++) {
      if (i >= sim.waveIndex) left += waveLeft(i);
      for (const g of waves[i]) all += shipsIn(g);
    }
    return left <= all / 2;
  }
  /** The rogues' cruiser dark on the edge wakes once both sides are worn: half the planned ships down, and you hurt or a mate of yours down; with half the last wave down it does in any case. */
  function stirCruiser() {
    if (!sim.darkCruiser) return;
    let worn = player.dmg.hull < STIR_HULL * player.dmg.hullMax;
    for (const mate of sim.wing) worn ||= !mate.alive;
    if ((worn && halfDown(0)) || (sim.waveIndex === waves.length - 1 && halfDown(sim.waveIndex))) rogueCruisers.wake();
  }

  /** Whether flyer `role` of the Bloom's may come now: there is never more than one of each at once (any other role may). */
  const mayCome = (role) => !FLYERS.has(role) || !sim.enemies.some((e) => e.alive && e.role === role);

  /**
   * A planned group `next` (one of a wave's, see planWaves) spawns at `ahead` (`{ position, quaternion }`, or round
   * the player when null), its ships marked as of wave `wave`: its elite or lone elite, its ace, its kit and its rogue
   * raid made so. As much of it as finds room is spawned, the rest left in `next.count` to wait for the next try.
   * Returns the ships spawned. A navy's destroyer jumps in where there is room for it, `ahead` or not, its nose to you.
   */
  function spawnPlanned(next, ahead, wave) {
    if (!mayCome(next.role)) Object.assign(next, { role: 'skimmer', count: SKIMMER_SHOAL[0] }); // a shoal in its place
    const rank = (elite) => (next.ace ? ROGUE_RINGS.ace : elite ? ROGUE_RINGS.elite : ROGUE_RINGS.plain); // a rogue's rings
    const group = isDestroyer(next.role) ? comeDestroyer(next.side, ahead?.position) : sim.spawnGroup(next.role, ahead?.position, next.count, ahead?.quaternion, undefined, {
      side: next.side, rings: rank(next.elite === true || next.lead === true), mates: rank(next.elite === true), host: next.host,
    });
    const lead = next.lead && group.length > 0 ? group[0] : null; // a lone elite, the first of its group to spawn
    for (const e of group) {
      e.wave = wave;
      if (e === lead && next.finale) e.finaleLead = true; // a boss-less sector's final wave's lead (see pointsOf)
      if (next.elite === true || e === lead) makeElite(e);
      else e.elite = false;
      if (next.ace) makeAce(e);
      if (next.kit && (!next.lead || e === lead)) armKit(e, next.kit);
      if (next.raid) e.raid = true;
      if ((e.kit || e.raid || isDestroyer(e.role)) && !plan.litter) warpIn(e); // a kitted elite, an ace, a destroyer or a rogue raid jumps in; a creature or a plain mate appears, and at home every rogue comes out of the wrecks
    }
    if (next.raid && group.length > 0 && !raided) {
      raided = true;
      emit({ type: 'rogueRaid' });
      if (next.sheath && sim.rogueCruiserDue === 'raid') callRogueCruiser(sector.number, { from: group[0].flight.position });
    }
    if (next.watch && group.length > 0 && !sim.said.includes('watch')) {
      sim.said.push('watch');
      saySpace('A pack of gunboats is coming, from the wrecks all round.');
    }
    if (next.role === 'reaver' && group.length > 0) emit({ type: 'reaverArrive', id: group[0].id, credits: Math.round(ROGUE_BOUNTY.reaver * onTheirGround(group[0])), ...(next.huntsFor && { hunts: true }) });
    if (lead) emit({ type: 'eliteArrive', role: next.role });
    for (const e of group) if (e.ace) emit({ type: 'aceArrive', id: e.id, name: e.ace, role: e.role });
    if (next.flight && group.length > 0) { // its rival flight arrives with it (the rival flights design, §3)
      const head = group[0].flight, ahead = forwardOf(head.quaternion, new Vector3()), right = rightOf(head.quaternion, new Vector3());
      const off = (v, d) => head.position.clone().addScaledVector(v, d);
      const spots = next.flight.length === 1 ? [off(ahead, FLIGHT_AHEAD), off(right, FLIGHT_AHEAD)] // one alone at its head, else beside
        : [off(right, FLIGHT_BESIDE), off(right, -FLIGHT_BESIDE), off(ahead, FLIGHT_BESIDE)]; // a squad beside it
      spawnFlight(next.flight, spots.find((p) => isClearSpawn(p)) ?? head.position.clone(), head.quaternion, wave); // else where the group spawned
      next.flight = null;
    }
    if (lead) next.lead = false; // the rest of the group, if it waits for room, flies plain
    next.count -= group.length; // a group with no clear spot to spawn in waits for the next try
    return group;
  }

  /**
   * The escort director (see escort.js): a quiet arrival, then, once the convoy has been under way FAIR_START (its fair
   * start), each attack's groups come once the convoy is its `at` along (the beacon's by beacon.js `along`), every GROUP_GAP while the field has room (fieldMax), each at a clear spot ahead of the convoy or off a
   * flank, facing it, and jumping in. Once the convoy is gone (through or lost) no more come, and the sector is cleared
   * when the last attacker on the field is down: the objective's bonus in place of a boss's, or its deduction (see
   * objectives.js).
   */
  function directEscort(dt) {
    const m = sim.mission;
    m.underway += dt; // the convoy is under way from the sector's first step, the arrival's quiet included
    if (sim.phase === 'arrive') {
      sim.phaseTimer -= dt;
      if (sim.phaseTimer <= 0) sim.phase = 'escort';
      return;
    }
    if (sim.phase !== 'escort') return;
    beacon?.step(dt);
    if (m.done) queue.length = 0;
    while (!m.done && m.underway >= FAIR_START && sim.waveIndex < m.attacks.length && m.attacks[sim.waveIndex].at <= (beacon ? beacon.along() : m.progress)) {
      const a = m.attacks[sim.waveIndex];
      for (const g of a.groups) queue.push({ from: a.from, ahead: a.ahead, ...g, wave: sim.waveIndex });
      emit({ type: 'waveStart', index: sim.waveIndex, total: sim.waveTotal, ambush: false, elite: false, from: a.from });
      waveSaid(a.groups);
      sim.waveIndex++;
    }
    sim.spawnTimer -= dt;
    const next = queue[0];
    if (next && sim.spawnTimer <= 0 && fieldMax - freeEnemies() >= roomFor(next.role, next.count)) {
      sim.spawnTimer = rng.range(...GROUP_GAP);
      const back = next.behind ? behindYou(next) : null, ways = beacon ? new Set([next.from ?? 'left', 'left', 'right', 'ahead']) : [next.from]; // the beacon's stands still at the end, so a world on that side would be in the way for good
      let spot = back;
      for (const from of ways) spot ??= attackSpot(from, next.ahead);
      if (spot) {
        const came = spawnPlanned(next, spot, next.wave);
        for (const e of came) {
          e.attacker = true;
          if (!e.kit && !e.raid) warpIn(e); // the holder's attackers jump in on the convoy
        }
        if (back) saidBehind(next, came);
        beacon?.sent(next, came);
        if (next.count <= 0) queue.shift();
      }
    }
    if (!m.done || queue.length > 0 || player.landing || sim.enemies.some((e) => e.alive && e.attacker)) return;
    if (beacon && !beacon.settles()) return;
    const { pay, deduction } = settleObjective({ sector: sim.sector, saved: m.saved, total: m.total, kills: lighting ? 0 : sim.killScore }); // the story's costs nothing to lose
    sim.score -= deduction; // at most half of what this sector's kills earned (see settleObjective)
    payClear(pay, 'escort', { kind: m.kind, saved: m.saved, total: m.total, won: m.won, deduction });
    if (m.won) deliver(supplyKind(), 'boss');
    openGate(false, m.place?.gate);
  }

  /**
   * Where an attack from `from` (ahead, left or right) comes in: `ahead` ahead of the convoy's lead, or
   * ATTACK_FLANK off its middle's side and FLANK_AHEAD ahead, stepped out by ATTACK_STEP a try until clear, facing the
   * convoy's middle. Null when nowhere tried is clear (the group waits for the next try).
   */
  function attackSpot(from, ahead) {
    const r = sim.mission.route, live = sim.freighters.filter((f) => f.alive && isConvoy(f));
    if (live.length === 0) return null;
    const middle = new Vector3();
    for (const f of live) middle.add(f.flight.position);
    middle.divideScalar(live.length);
    const lead = live.reduce((a, b) => (progressOf(r, b.convoy, b.flight.position) > progressOf(r, a.convoy, a.flight.position) ? b : a));
    for (let i = 0; i < ATTACK_TRIES; i++) {
      const out = i * ATTACK_STEP, swing = rng.range(-ATTACK_SPREAD, ATTACK_SPREAD);
      const position = from === 'ahead'
        ? lead.flight.position.clone().addScaledVector(r.dir, ahead + out).addScaledVector(r.across, swing)
        : middle.clone().addScaledVector(r.across, (from === 'left' ? -1 : 1) * (ATTACK_FLANK + out)).addScaledVector(r.dir, FLANK_AHEAD + swing);
      if (isClearSpawn(position)) return { position, quaternion: lookRotation(position, middle, new Quaternion()) };
    }
    return null;
  }

  /**
   * The defend director (see defend.js): the timer runs from the sector's first step; after a quiet arrival each
   * attack's groups are queued once the sector is its `at` in, and come every GROUP_GAP while the field has room
   * (fieldMax), each at a clear spot its range out from the station on its bearing, facing it, and jumping in. The
   * station warns as its health falls past each of STATION_WARNS. Once it is decided (held as the timer runs out, or
   * lost) no more come, and the sector is cleared when the last attacker on the field is down: the objective's bonus
   * for what of the station stands in place of a boss's, or its deduction (see objectives.js).
   */
  function directDefend(dt) {
    const m = sim.mission;
    if (!m.done) {
      m.elapsed += dt;
      m.left = Math.max(0, m.left - dt);
      const health = stationHealth(sim.station);
      for (const share of STATION_WARNS) {
        if (share >= m.warned || health > share) continue;
        m.warned = share;
        emit({ type: 'stationWarn', share });
      }
      if (m.left === 0) holdStation();
    }
    if (sim.phase === 'arrive') {
      sim.phaseTimer -= dt;
      if (sim.phaseTimer <= 0) sim.phase = 'defend';
      return;
    }
    if (sim.phase !== 'defend') return;
    wound?.step(dt);
    while (!m.done && sim.waveIndex < m.attacks.length && m.attacks[sim.waveIndex].at <= m.elapsed) {
      const a = m.attacks[sim.waveIndex];
      for (const g of a.groups) queue.push({ bearing: a.bearing, range: a.range, ...g, wave: sim.waveIndex });
      emit({ type: 'waveStart', index: sim.waveIndex, total: sim.waveTotal, ambush: false, elite: false, from: 'station' });
      waveSaid(a.groups);
      sim.waveIndex++;
    }
    sim.spawnTimer -= dt;
    const next = queue[0];
    if (next && sim.spawnTimer <= 0 && fieldMax - freeEnemies() >= roomFor(next.role, next.count)) {
      sim.spawnTimer = rng.range(...GROUP_GAP);
      const back = next.behind ? behindYou(next) : null, spot = back ?? stationAttackSpot(next.bearing, next.range);
      if (spot) {
        const came = spawnPlanned(next, spot, next.wave);
        for (const e of came) {
          e.attacker = true;
          if (!e.kit && !e.raid) warpIn(e); // the holder's attackers jump in on the station
        }
        if (back) saidBehind(next, came);
        wound?.sent(next, came);
        if (next.count <= 0) queue.shift();
      }
    }
    if (!m.done || queue.length > 0 || player.landing || sim.enemies.some((e) => e.alive && e.attacker)) return;
    if (wound && !wound.settles()) return;
    const { pay, deduction } = settleObjective({ sector: sim.sector, saved: m.saved, total: m.total, kills: wounded ? 0 : sim.killScore }); // the story's costs nothing to lose
    sim.score -= deduction; // at most half of what this sector's kills earned (see settleObjective)
    payClear(pay, 'defend', { kind: m.kind, saved: m.saved, total: m.total, won: m.won, deduction });
    if (m.won) deliver(supplyKind(), 'boss');
    openGate();
  }

  /**
   * A defend's timer has run out with its station standing: held, in its steps of what stands (see defend.js
   * stationSaved), and final: the attackers still out may yet sink it, which changes nothing. No more attacks come.
   */
  function holdStation() {
    const m = sim.mission;
    Object.assign(m, { done: true, saved: stationSaved(stationHealth(sim.station)), left: 0 });
    m.won = m.saved > 0;
    queue.length = 0;
    emit({ type: 'stationHeld', saved: m.saved, total: m.total });
  }

  /** A defend's station is destroyed: lost, nothing of it saved. No more attacks come; those out stay to be fought. */
  function stationLost() {
    const m = sim.mission;
    Object.assign(m, { done: true, won: false, saved: 0 });
    queue.length = 0;
    emit({ type: 'stationLost', id: sim.station.id });
  }

  /** The standoff's two ships, there as the sector opens, and its own part of the sim (see standoff.js). */
  function standStandoff() {
    const caps = lay.ships.map(({ design, side, position, quaternion }) => sim.warpCapital(position, quaternion, design, { side, arrived: true }));
    return createStandoff(sim, { lay, caps, emit, flee, spawn: strikers });
  }

  /** `count` rogues of `role`, or as many as there is room for, jump in at the first clear place out from `at`, facing `mark`. */
  function strikers(role, count, at, mark) {
    const out = _v.copy(at).sub(mark).normalize();
    for (let i = 0; i < ATTACK_TRIES; i++) {
      const position = at.clone().addScaledVector(out, i * ATTACK_STEP);
      if (!isClearSpawn(position)) continue;
      const group = sim.spawnGroup(role, position, count, lookRotation(position, mark, new Quaternion()), undefined, { side: 'rogue', rings: ROGUE_RINGS.plain });
      for (const e of group) warpIn(e);
      return group;
    }
    return [];
  }

  /** The old guard at his post before the last beacon, half grown over, and the last watch's own part of the sim (see lastwatch.js, oldguard.js). */
  function standWatch() {
    const { route } = sim.mission, level = WATCH_LEVEL;
    const at = route.end.clone().addScaledVector(route.dir, -STANDS), way = lookRotation(at, route.start, new Quaternion());
    const foe = seatRival({ ...OLD_GUARD, kit: { ...kitAt(level), lays: LAYS, harm: SLUG } }, { shipId: GUARD_SHIP, look: 0, ...guardShip(true) }, WATCH_TOUGH, at, way);
    foe.dmg.regenRate = 0; // it stays shot away: whatever you fly and fire, what you have done to him is done
    foe.flying.dodge = null; // lined up he does not jink, as other pilots do: his star is his answer (jinking too, a slow ship or a gun to be held on him could not beat him)
    Object.assign(foe, { guarding: createPost(), nature: { asks: false, calls: false } }); // he asks for no quarter and calls nobody out
    return createLastWatch(sim, foe, { emit, light: (left) => lightRails(foe, left), thorns: () => throwThorns(foe), free: () => {
      const pos = foe.flight.position.clone(), facing = foe.flight.quaternion.clone();
      foe.alive = false;
      emit({ type: 'despawn', id: foe.id });
      const w = addGuard(pos, level);
      w.flight.quaternion.copy(facing);
      w.flight.velocity.set(0, 0, 0);
      emit({ type: 'guardFree', id: w.id, pos });
    } });
  }

  /** The Starwake ahead of you in an empty sector, its nose on you, and the last duel's own part of the sim (see starwakefight.js). */
  function standStarwake() {
    const at = forwardOf(player.flight.quaternion, new Vector3()).multiplyScalar(STAR_AHEAD).add(player.flight.position);
    const look = 11, plan = (primary, second) => planShip(createRng(look).fork('ship'), 'starwake', ROLE_RADIUS.starwake[0] * STAR_SIZE, kitLoadout({ ...STAR_PILOT.kit, primary, secondaries: [second] }));
    const foe = seatRival(STAR_PILOT, { shipId: 'starwake', look, plan: plan('pulse', 'seeker'), palette: starwakeFoePalette() }, 1, at, lookRotation(at, player.flight.position, new Quaternion()), { waits: sector.mix.gate === true });
    Object.assign(foe.dmg, { hull: STAR_HULL, hullMax: STAR_HULL, shield: 0, shieldMax: 0, regenRate: 0 });
    scaledParams(tuning, STAR_FLIES, foe.params);
    Object.assign(foe, { hitRadius: STAR_HIT, nature: { asks: false, calls: false }, cloaked: false, dim: false, line: null, tow: 0, lifts: 0, shuts: 0, hatch: 0 });
    foe.flying.dodge = null;
    const strike = strikePattern(STRIKE.shells, STRIKE.radius).map((off, k) => ({ range: 900, speed: 1, damage: STRIKE.harm, blast: STRIKE.blast, flies: STRIKE.flies + k * STRIKE.gap, off }));
    const near = (o) => 1.6 * o.speed, flares = statsFor('flares', STAR_PILOT.kit.level);
    let away = null; // the bodies while Communion's sky hides them, and where you were as it shut
    /** All that flies, by `by`, and the picture with it. */
    const moves = (by) => {
      for (const ship of [player, foe, ...sim.wing]) ship.flight.position.add(by);
      sim.lastSeen.add(by);
      player.ability?.anchor?.add(by); // (where a siege lock holds you)
      for (const pool of [sim.projectiles, sim.ordnance]) pool.forEachActive((b) => { b.pos.add(by); b.prev.add(by); });
      emit({ type: 'starwakeHome', by });
    };
    const clears = () => {
      sim.projectiles.forEachActive((b) => { if (b.owner === 'enemy') sim.projectiles.kill(b); });
      sim.ordnance.forEachActive((o) => { if (o.owner === 'enemy') sim.ordnance.kill(o); });
    };
    const fight = createStarwakeFight(sim, foe, {
      emit, rng: createRng(seed).fork('the last duel'), answers: sector.starwakeAnswers, before: sector.communed, inside: sector.mix.jump === true, plan, waits: sector.mix.gate === true, goesOn: sector.mix.story === true, again: sector.mix.again === true,
      burn: (share) => drain(player, share * tuning.playerHull, foe.id),
      sears: (ship, share) => drain(ship, share * tuning.playerHull, foe.id),
      hunted: () => missileOn(foe, near),
      clears,
      empties() { // (the round of bodies and rocks is asked every step: nothing of it is kept elsewhere)
        away = { bodies: bodies.splice(0), at: player.flight.position.clone() };
        for (const a of asteroids) a.alive = false;
      },
      returns() { // the bodies stay where they are and all that flies goes back to them, for the sector's edge is round them too
        moves(away.at.sub(player.flight.position));
        bodies.push(...away.bodies);
        away = null;
      },
      spend() {
        clears();
        endModules(); // and nothing of yours goes on firing
        if (player.ability) player.ability.strike = null;
      },
      flares: () => throwFlares(foe, flares, FLARE_COUNT) > 0,
      leap: (to) => leap(foe, to),
      clear: (from, to) => landsClear(from, to, foe.radius) && fight.jump?.holds(to) !== false,
      second: (stats, shot) => fireSecondary(foe, stats, shot),
      arc() {
        emit({ type: 'arcBurst', pos: foe.flight.position.clone(), radius: ARC.radius });
        blast(foe.flight.position, ARC.radius, ARC.harm, 'enemy', ITEMS.arcburst.damageKind, foe.id, foe.side);
      },
      lightFires: (shade, shot) => fireEnemy(shade, shot),
      takes: () => holdBar(player) === null,
      strike: (k) => lobShell(foe, strike[k], ITEMS.mortarstrike.damageKind),
      dart: (pos, vel, life, bundle) => sim.projectiles.spawn({ pos, vel, life, bundle, damage: BREATH.harm, owner: 'enemy', radius: BOLT_RADIUS, kind: 'dart', source: foe.id, side: firesFor(foe) }),
      bursts(at) {
        emit({ type: 'burst', kind: 'star', pos: at.clone(), radius: STAR_BURSTS.wide, by: foe.id });
        blast(at, STAR_BURSTS.wide, STAR_BURSTS.harm, 'enemy', null, foe.id, foe.side);
      },
      star: (at) => sim.ordnance.spawn({ kind: 'star', pos: at, vel: STILL, life: 60, damage: CHARGES.harm, blast: CHARGES.wide, fuse: 2, size: CHARGES.size, owner: 'enemy', source: foe.id, side: firesFor(foe) }),
      twin: standTwin,
      unmakes(twin) {
        twin.alive = false;
        emit({ type: 'starwakeAgain', id: twin.id, what: 'goes', pos: twin.flight.position.clone() });
        emit({ type: 'despawn', id: twin.id });
      },
      board: () => boardStarwake(foe),
      pieces() {
        if (sector.mix.dark || sector.mix.jump) return null;
        const ids = { newId: () => nextId++ };
        sim.gateWreck ??= deadGate(forwardOf(player.flight.quaternion, new Vector3()).multiplyScalar(HEART_AHEAD).add(player.flight.position), player.flight.quaternion, ROLE_RADIUS.greatgate[0], ids);
        foe.flight.position.copy(sim.gateWreck.flight.position);
        lookRotation(foe.flight.position, player.flight.position, foe.flight.quaternion);
        scatter(sim.gateWreck, ids);
        return sim.gateWreck;
      },
      touch: (from, to, pad) => capitalEntry(from, to, pad)?.t ?? null,
      room: (at) => bodies.reduce((least, b) => Math.min(least, b.pos.distanceTo(at) - b.radius), Infinity),
      knot: (pos) => sim.ordnance.spawn({ kind: 'star', pos, vel: STILL, life: 60, damage: 0, blast: 1, fuse: 0, size: KNOT, owner: 'enemy', source: foe.id, side: firesFor(foe) }),
      undo: (knot) => sim.ordnance.kill(knot),
      crush(wait) {
        if (!player.alive || unhit()) return;
        player.dmg.shield = 0;
        player.dmg.regenTimer = Math.max(player.dmg.regenTimer, wait);
      },
      shies(out) { for (const cap of sim.solidHulls) hullAvoidance(foe, cap, 0.9, 20, 1.6, out); return out; },
      slides: () => slideOff(foe),
      through() {
        sim.gateWreck = null;
        for (const a of asteroids) a.alive = false;
        bodies.length = 0;
        moves(player.flight.position.clone().negate()); // the road lies in the sector's middle, far from its edge
        player.outside = foe.outside = false; // (nor is anybody still turned for home from past it)
      },
    });
    fight.road.plan = planShip(createRng(ship.seed ?? 0).fork('ship'), ship.id, null, kitLoadout(twinPilot(player.primary.id, player.secondaries[player.selected]?.id ?? null).kit)); // your violet self's
    sim.starwake = foe.star = fight;
    return fight;
  }

  /** Ship `ship` goes along the hull it is about to touch, never into it: the nearer, the less of its speed is left that way. */
  function slideOff(ship) {
    const { position: p, velocity: v } = ship.flight, least = ship.radius * COLLIDE_SCALE + 5;
    for (const cap of sim.solidHulls) {
      if (!nearHull(cap, p, SLIDES)) continue;
      for (const solid of cap.hull.solids) {
        const gap = solidContact(cap, solid, p, _n, SLIDES);
        if (gap >= SLIDES) continue;
        const into = -_n.dot(_v.copy(v).sub(cap.flight.velocity)), most = 3 * (gap - least);
        if (into > most) v.addScaledVector(_n, into - most);
      }
    }
  }

  /** You, made real by the Starwake (see starwakeagain.js), at `at`: your ship and your two guns, violet; your whole shield, which comes back as yours does, a share of your hull, and as much of your harm. It fights to the end, and asks for nothing. `was`: the same one come back, as hurt and as armed as it was. */
  function standTwin(at, facing, was = null) {
    const { primary, dmg } = player, second = player.secondaries[player.selected] ?? null, pilot = twinPilot(primary.id, second?.id ?? null);
    const e = seatRival(pilot, { shipId: ship.id, look: ship.seed ?? 0, plan: starFight.road.plan, palette: violetPalette() }, 1, at.clone(), facing.clone());
    Object.assign(e.dmg, { hull: TWIN.hull * dmg.hullMax, hullMax: TWIN.hull * dmg.hullMax, shield: dmg.shieldMax, shieldMax: dmg.shieldMax, regenRate: dmg.regenRate, regenDelay: dmg.regenDelay });
    Object.assign(e, { violet: true, nature: { asks: false, calls: false } });
    e.kit.primary = createPrimary(primary.id, primary.level ?? sim.loadout.primary.level);
    if (second) e.kit.secondaries = [createSecondary(second.id, second.level ?? 1, 0, { ...second.stats, damage: (second.stats.damage ?? 0) * TWIN.harm })];
    if (was) {
      const { hull, hullMax, shield } = was.dmg;
      Object.assign(e, { kit: was.kit, plan: was.plan });
      Object.assign(e.dmg, { hull, hullMax, shield });
    }
    return e;
  }

  /** The Starwake `foe`, stopped, is yours: you fly it from where it lies, whole, the way you look, and there is no other. Flying it already, you are there in your own, as it is. */
  function boardStarwake(foe) {
    const f = player.flight, sets = 0.6; // (of its speed, as you take it over)
    endModules();
    if (ship.id !== 'starwake') armAboard(shipStats({ ...startingProgress(ship.seed), side: ship.side }, 'starwake'), sim.loadout, player.consumables, null);
    f.position.copy(foe.flight.position);
    f.throttle = sets;
    forwardOf(f.quaternion, f.velocity).multiplyScalar(sets * playerParams.maxSpeed);
    f.boost = playerParams.boostMax;
    foe.alive = false;
    emit({ type: 'despawn', id: foe.id });
    if (lastSector) emit({ type: 'starwakeAboard', id: player.id });
  }

  /** The story's last sector's own part (see voyageend.js): the Gate there, not arriving, and the warp gate at the road's end. */
  function standLastSector() {
    return createLastSector(sim, {
      emit, leaves: warpOut, parts() { for (const e of sim.enemies) if (e.alive && allies.has(e.id)) dismiss(e); },
      stands: () => sim.spawnBoss(forwardOf(player.flight.quaternion, new Vector3()).multiplyScalar(THE_GATE_AHEAD).add(player.flight.position), 'greatgate', undefined, true),
      opens(gate, pay) {
        const { kind, saved, total, won } = sim.mission;
        payClear(pay, kind, { kind, saved, total, won, deduction: 0, ...(sim.mix.again && { again: true }) });
        deliver(supplyKind(), 'boss');
        openGate(false, gate);
      },
    });
  }

  /** The last duel's director (see starwakefight.js): from the first step, till it says it is over ('starwakeOver'), or the run goes on (voyageend.js). */
  function directStarwake(dt) {
    if (sim.phase === 'arrive' && (sim.phaseTimer -= dt) <= 0) sim.phase = STARWAKE;
    if (!starFight.waits) starFight.step(dt);
    lastSector?.step();
  }

  /** The living hull on old guard `foe` throws its thorns at where you will be, from his grown side (see lastwatch.js THORNS). */
  function throwThorns(foe) {
    const { position, quaternion, velocity } = foe.flight, t = player.flight, { count, fan, speed, harm } = THORNS;
    const from = rightOf(quaternion, new Vector3()).multiplyScalar(-foe.radius * 0.6).add(position);
    const aim = (leadTarget(from, t.position, t.velocity, speed, new Vector3()) ?? t.position.clone()).sub(from).normalize();
    const across = upOf(quaternion, new Vector3()).cross(aim).normalize(), dir = new Vector3();
    for (let i = 0; i < count; i++) {
      dir.copy(aim).applyAxisAngle(_v.copy(across).cross(aim), (i - (count - 1) / 2) * fan).multiplyScalar(speed);
      sim.projectiles.spawn({ pos: from, vel: dir, damage: harm * damageScale(foe), owner: 'enemy', life: BARB_LIFE, radius: BARB_RADIUS, kind: 'barb', damageKind: 'acid', source: foe.id, side: firesFor(foe) });
    }
    emit({ type: 'shot', owner: 'enemy', id: foe.id, kind: 'barb', pos: from, dir: aim });
  }

  /** The old guard, come in, at `at` and yours: beside your wing and none of it (`guard`), his kit at `level`. */
  function addGuard(at, level) {
    return addWingman({ ship: GUARD_SHIP, look: 0, callsign: GUARD.known.toUpperCase(), temper: { spot: 'above', roam: Infinity, repick: 0, linger: 0 }, kit: kitAt(level), guard: true }, at);
  }

  /** The last watch's director (see lastwatch.js): it runs from the first step, and the gate opens beside the lit beacon. It is won or you are lost. */
  function directWatch(dt) {
    if (sim.phase === 'arrive' && (sim.phaseTimer -= dt) <= 0) sim.phase = 'lastwatch';
    lastWatch.step(dt);
    const m = sim.mission;
    if (sim.gate || !lastWatch.settles() || player.landing) return;
    const { pay } = settleObjective({ sector: sim.sector, saved: m.saved, total: m.total, kills: 0 });
    payClear(pay, m.kind, { kind: m.kind, saved: m.saved, total: m.total, won: m.won, deduction: 0 });
    deliver(supplyKind(), 'boss');
    openGate(false, m.place.gate);
  }

  /** The standoff's director (see standoff.js): it runs from the first step, and settles as a defend does; losing it costs only the try. */
  function directStandoff(dt) {
    if (sim.phase === 'arrive' && (sim.phaseTimer -= dt) <= 0) sim.phase = 'standoff';
    standoff.step(dt);
    const m = sim.mission;
    sim.waveIndex = m.next;
    if (sim.gate || !standoff.settles() || player.landing || sim.enemies.some((e) => e.alive && e.attacker)) return;
    const { pay } = settleObjective({ sector: sim.sector, saved: m.saved, total: m.total, kills: 0 });
    payClear(pay, 'standoff', { kind: m.kind, saved: m.saved, total: m.total, won: m.won, deduction: 0 });
    if (m.won) deliver(supplyKind(), 'boss');
    openGate();
  }

  /**
   * Where a defend's attack on `bearing` (as escort.js routeAt's heading) comes in: `range` out from the station that
   * way, swung up to ATTACK_SPREAD across it, stepped out by ATTACK_STEP a try until clear, facing the station. Null
   * when nowhere tried is clear (the group waits for the next try).
   */
  function stationAttackSpot(bearing, range) {
    const at = sim.station.flight.position, { dir, across } = routeAt(bearing);
    for (let i = 0; i < ATTACK_TRIES; i++) {
      const position = at.clone().addScaledVector(dir, range + i * ATTACK_STEP).addScaledVector(across, rng.range(-ATTACK_SPREAD, ATTACK_SPREAD));
      if (isClearSpawn(position)) return { position, quaternion: lookRotation(position, at, new Quaternion()) };
    }
    return null;
  }

  /**
   * An intercept's courier warps in as the sector opens (see intercept.js), at the start of its route, or the first clear
   * spot on from there along it, facing along it and bound for its end, its warp point. It is the holder's (`raiders`:
   * the rogues' in open space) and fenced: only your side hurts it, it hurts only yours, and no other side takes it as a
   * quarry, so no rival catches it for you; it carries no bounty (see addEnemy).
   */
  function arriveCourier() {
    const r = courierRoute;
    let at = r.start.clone();
    for (let k = 0; k < ROUTE_TRIES; k++) {
      const p = r.start.clone().addScaledVector(r.dir, k * ATTACK_STEP);
      if (isClearSpawn(p, ROLE_RADIUS.courier[1])) {
        at = p;
        break;
      }
    }
    const c = addEnemy('courier', at, lookRotation(at, r.end, new Quaternion()), interception.look, { fenced: true });
    c.bound = r.end;
    c.flight.throttle = 1;
    c.escorts = []; // its escort's darts, once out (see directIntercept)
    sim.courier = c;
    warpIn(c);
    emit({ type: 'courierArrive', id: c.id, pos: at.clone() });
  }

  /**
   * The intercept director (see intercept.js): its clock runs from the sector's first step, and the courier jumps when
   * it runs out, wherever it is (charging once it holds at its warp point). There is no quiet arrival: its escort comes
   * out with it, and each later attack (its rearguard) is queued once the sector is its `at` in; each group comes every
   * GROUP_GAP while the field has room (fieldMax), at a clear spot by the courier (see interceptSpot), jumping in. Once
   * it is decided (the courier down, or away) no more come, and the sector is cleared when the last attacker on the
   * field is down: the objective's bonus in place of a boss's, or its deduction (see objectives.js).
   */
  function directIntercept(dt) {
    const m = sim.mission, c = sim.courier;
    if (!m.done) {
      m.elapsed += dt;
      m.left = Math.max(0, m.left - dt);
      if (!m.charging && c.flight.position.distanceTo(m.route.end) <= WARP_HOLD) {
        m.charging = true;
        emit({ type: 'courierCharge', id: c.id, pos: c.flight.position.clone() });
      }
      if (m.left === 0) courierJump(c);
    }
    if (sim.phase === 'arrive') {
      sim.phaseTimer -= dt;
      if (sim.phaseTimer <= 0) sim.phase = 'intercept';
    } else if (sim.phase !== 'intercept') return; // cleared: the gate is open
    while (!m.done && sim.waveIndex < m.attacks.length && m.attacks[sim.waveIndex].at <= m.elapsed) {
      const a = m.attacks[sim.waveIndex];
      for (const g of a.groups) queue.push({ ...g, wave: sim.waveIndex, from: a.from });
      emit({ type: 'waveStart', index: sim.waveIndex, total: sim.waveTotal, ambush: false, elite: false, from: a.from });
      waveSaid(a.groups);
      sim.waveIndex++;
    }
    sim.spawnTimer -= dt;
    const next = queue[0];
    if (next && sim.spawnTimer <= 0 && fieldMax - freeEnemies() >= roomFor(next.role, next.count)) {
      sim.spawnTimer = rng.range(...GROUP_GAP);
      const spot = interceptSpot(next.from);
      if (spot) {
        let flank = 1;
        for (const e of spawnPlanned(next, spot, next.wave)) {
          e.attacker = true;
          if (next.from === 'escort' && e.ai?.guard === null) { // its escort's darts fly guard on it, as a Reaver's do (see ai.js escort)
            e.ai.guard = c;
            e.ai.flank = flank;
            flank = -flank;
            c.escorts.push(e); // a hit on it breaks them off (see breakOff)
          }
          if (!e.kit && !e.raid) warpIn(e); // the holder's attackers jump in by the courier
        }
        if (next.count <= 0) queue.shift();
      }
    }
    if (!m.done || queue.length > 0 || player.landing || sim.enemies.some((e) => e.alive && e.attacker)) return;
    const { pay, deduction } = settleObjective({ sector: sim.sector, saved: m.saved, total: m.total, kills: sim.killScore });
    sim.score -= deduction; // at most half of what this sector's kills earned (see settleObjective)
    payClear(pay, 'intercept', { kind: m.kind, saved: m.saved, total: m.total, won: m.won, deduction });
    if (m.won) deliver(supplyKind(), 'boss');
    openGate();
  }

  /**
   * Where an intercept's attack from `from` comes in: its escort ESCORT_SPAWN × 2 behind the courier on its line, its
   * rearguard REAR_BEHIND behind it, each swung up to ATTACK_SPREAD across. Each try steps
   * ATTACK_STEP in toward the courier (so a spot never lies further out of the arena than the courier is), facing
   * along its route. Null when nowhere tried is clear, or the courier is gone (the group waits for the next try).
   */
  function interceptSpot(from) {
    const c = sim.courier, r = sim.mission.route;
    if (!c?.alive) return null;
    const at = c.flight.position, back = from === 'escort' ? ESCORT_SPAWN * 2 : REAR_BEHIND;
    for (let i = 0; i < ATTACK_TRIES; i++) {
      const position = at.clone().addScaledVector(r.dir, -Math.max(0, back - i * ATTACK_STEP)).addScaledVector(r.across, rng.range(-ATTACK_SPREAD, ATTACK_SPREAD));
      if (isClearSpawn(position)) return { position, quaternion: lookRotation(position, position.clone().add(r.dir), new Quaternion()) };
    }
    return null;
  }

  /** An intercept's courier is destroyed: won, and final. No more attacks come; those out stay to be fought. */
  function courierDown(c) {
    const m = sim.mission;
    sim.courier = null;
    if (m.done) return; // decided already (see courierJump)
    Object.assign(m, { done: true, won: true, saved: 1, charging: false });
    queue.length = 0;
    emit({ type: 'courierDown', id: c.id, pos: c.flight.position.clone() });
  }

  /**
   * An intercept's clock has run out with its courier alive: it jumps, gone with a flash, and the intercept is lost, for
   * good. No more attacks come; its escort and rearguard out stay to be fought.
   */
  function courierJump(c) {
    const m = sim.mission;
    Object.assign(m, { done: true, won: false, saved: 0, left: 0 });
    queue.length = 0;
    c.alive = false;
    sim.courier = null;
    forget(c);
    compactEnemies();
    emit({ type: 'courierJump', id: c.id, pos: c.flight.position.clone(), radius: c.radius });
    emit({ type: 'despawn', id: c.id });
  }

  /** In the boss stage, a standing caller's dart pack every RELAY_PACK_EVERY, waiting for room under fieldMax. */
  function callPack(dt) {
    sim.callTimer -= dt;
    if (sim.callTimer > 0 || fieldMax - freeEnemies() < DART_PACK) return;
    if (sim.spawnGroup('dart', undefined, Infinity, undefined, undefined, { fenced: true }).length === 0) return; // no clear spot this step; a caller's pack fights only you
    sim.callTimer = RELAY_PACK_EVERY;
    flashCallers();
  }

  /** Over your base in an attack fought in both places, till it has ended: its sky and the planet under it let you through. */
  const climbsAway = () => attack?.kind === 'both' && sim.phase !== 'gate' && sim.baseFight.over === null;

  /** …the player low over the planet and flying at it. */
  function divesHome() {
    const { pos, radius } = plan.planets[plan.descent], f = player.flight, far = _v.set(...pos).sub(f.position).length();
    return far < radius + DOWN_TO.under && f.velocity.dot(_v) > DOWN_TO.steep * far * f.velocity.length();
  }

  /** The player is inside the descent planet's atmosphere, closing on the planet. */
  function divingIn() {
    const planet = plan.planets[plan.descent], f = player.flight;
    _v.set(...planet.pos).sub(f.position); // to the planet's centre
    return _v.length() < shellOf(planet) && f.velocity.dot(_v) > 0;
  }

  /**
   * A boss-less planet sector's surface (the boss odds design, §4) is cleared, its last ground target down after the
   * surface bonus, or none planned: the clear with no boss pay, the supply drop and a gate in the air over the ground
   * (see findGateSpot), as a boss-less sector's final wave clears (see clearWave). There is no orbit to climb to.
   */
  function clearSurface() {
    payClear(0, null, null, { surface: sim.objective?.bonus ?? 0, ...(sim.objective?.deduction ? { surfaceCost: sim.objective.deduction } : {}), ...(sim.landing ? { groundHeld: !sim.objective.lost } : {}) }); // the bonus said again (less what escaped): the clear's line replaces the targets' (see objectiveDone)
    deliver(supplyKind(), 'boss');
    openGate();
  }

  /** The attack on your base beaten: half of what it pays for the win, the supply drop and the gate. */
  function clearBase() {
    payClear(Math.round(10 * attackPay(sim.sector, attack.size) * ATTACK_WIN), null, null, { held: (sim.baseFight.before ?? 0) + sim.baseFight.broken.length });
    deliver(supplyKind(), 'boss');
    openGate();
  }

  /** The battle on the ground is over: won, the clear with the half of its pay that is for winning, and the supply drop; lost, nothing but the gate, which opens over your end of the strip either way. */
  function frontOver() {
    const { over, wayOut } = sim.groundFight;
    if (over === 'won') {
      payClear(Math.round(10 * frontPay(sim.sector) * FRONT_WIN), null, null, { front: true });
      deliver(supplyKind(), 'boss');
    }
    openGate(false, { pos: wayOut, normal: null });
  }

  /** A hit on a dropship over your base may bring something off it; its deck takes its load down with it. */
  function tearLander(ship, pos, amount, by, source) {
    const part = tear(ship, pos, amount);
    if (!part) return;
    emit({ type: 'landerTorn', id: ship.id, part, ...tornFrom(ship, part) });
    const share = part === 'deck' ? sim.groundFight.spill(ship, by, source) : 0;
    if (front || by === 'player' || by === 'wing') payShare(share);
  }

  /** The other half, shared over what you or your wing destroy of their force; what your base's guns or your army do pays nothing. */
  function payForce(ship) {
    payShare(sim.groundFight.worth(ship));
  }
  function payShare(share) { if (share > 0) sim.score += Math.round(10 * share * (attack ? attackPay(sim.sector, attack.size) * (1 - ATTACK_WIN) : frontPay(sim.sector) * (1 - FRONT_WIN))); }

  /** This leg of a planet sector is over: down into the atmosphere (`entering`) or up out of it. */
  function leaveLeg(entering) {
    sim.phase = 'leaving';
    emit({ type: 'atmosphere', entering });
  }

  /**
   * The surface director: while the objective stands, a group from the sector's mix (or a pair of grazers for a strafer) every SURFACE_GAP, once it fits
   * under fieldMax, at a clear spot round the player (see findSpawnPoint). Without an objective, or while its mini-boss fights you, nothing.
   */
  function directSurface(dt) {
    if (!sim.objective || sim.objective.done || mini()?.mode === 'fight') return;
    sim.spawnTimer -= dt;
    if (sim.spawnTimer > 0) return;
    if (sim.worksGuard && !nextFlier && fieldMax - freeEnemies() >= WORKS_GUARDS && sim.worksGuard.due()) { // (with room for one, another goes before them)
      sim.worksGuard.send();
      sim.spawnTimer = rng.range(...SURFACE_GAP);
      return;
    }
    if (sim.shoreWaves && sim.shoreWaves.owed !== 0 && sim.objective.left === 1 && sim.objective.total > 1) { // the shore's last wave: nothing else comes till all of it has
      if (sim.shoreWaves.sendLast()) directNext(1);
      return;
    }
    nextFlier ??= asGrazers(pickRole(rng, fliers), grazerRng);
    if (sim.shoreWaves && nextFlier in SHORE_CAP && fliersUp(nextFlier) >= SHORE_CAP[nextFlier]) nextFlier = 'dart'; // no more of the heavy ones up than that (the last wave aside), or they gather over whoever fells none
    if (!mayCome(nextFlier)) nextFlier = 'skimmer';
    const turns = nextFlier === 'grazer' ? 2 : 1; // a pair stands for two groups of one
    const field = sim.airfield;
    if (field?.owed > 0) { // a turn a scramble has had before its time
      field.owed = Math.max(0, field.owed - turns);
      return void directNext(turns);
    }
    if (nextFlier === 'gunboat' && sentried) return void directNext(1); // its turn passes empty
    if (fieldMax - freeEnemies() - ((field ?? sim.shoreWaves)?.coming ?? 0) < roomFor(nextFlier, packOf(nextFlier))) return;
    if (field && FIELD_ROLES.includes(nextFlier)) { // from its strip or, with none left there, not at all
      field.send(nextFlier, packOf(nextFlier));
      return void directNext(turns);
    }
    if (sim.shoreWaves) return void (sim.shoreWaves.send(nextFlier, packOf(nextFlier)) && directNext(turns));
    if (sim.spawnGroup(nextFlier).length === 0) { // no clear spot this step; no ground for a pair of grazers: a strafer, as the draw said
      if (nextFlier === 'grazer') nextFlier = 'strafer';
      return;
    }
    directNext(turns);
  }
  /** How many `role`s are up, those on their way in too. */
  function fliersUp(role) {
    let n = 0;
    for (const e of sim.enemies) if (e.alive && !e.grounded && e.role === role) n++;
    return n;
  }
  /** The surface director's next group, once `turns` groups' time is up. */
  function directNext(turns) {
    nextFlier = null;
    sim.worksGuard?.passed();
    sim.spawnTimer = (turns * rng.range(...(sim.landing ? FLIER_GAP : SURFACE_GAP)) * (sim.calls ? RADAR_GAP : 1)) / (sim.landing ? broodShare : 1);
  }

  /**
   * How much room a gate at `p` has: the smallest margin by which it stays inside the boundary with room to spare,
   * clear of a mini-boss's beat, of rocks, hulks (a wreck's too: they barely drift, see wreck.js HULK_DRAG), a standing moored enemy (a
   * hostile satellite), every capital's hull, the dead ship's and the sections of one broken up by GATE_CLEAR, and away from the
   * bodies' heat. A capital or a section is measured with as far as it may yet drift, so none drifts into the gate
   * after it opens: a capital downed spreads as it breaks up or drifts crippled (see capital.js capitalDrift), and a
   * section, tumbling, is the sphere of its reach (see capitalbreak.js sectionDrift). It fits where this is 0 or more.
   */
  function gateRoom(p) {
    const reach = GATE_RADIUS + GATE_CLEAR;
    // On a surface: inside the square by GATE_EDGE, and its ring clear of the ground and under the ceiling by its margin.
    let room = terrain
      ? Math.min(SURFACE.half - GATE_EDGE - Math.max(Math.abs(p.x), Math.abs(p.z)), p.y - terrain.surfaceAt(p.x, p.z) - reach, terrain.ceiling - reach - p.y)
      : plan.arena - GATE_EDGE - p.length();
    _near.length = 0;
    obstacleGrid.query(p, reach, _near);
    for (const a of _near) if (a.alive) room = Math.min(room, a.pos.distanceTo(p) - a.radius - reach);
    for (const cap of sim.capitals) room = Math.min(room, hullGap(cap, p) - capitalDrift(cap) - reach);
    for (const c of sim.cruisers) if (!c.apart) room = Math.min(room, hullGap(c, p) - reach); // it lies where it is once the fight is done
    if (sim.crescent && !sim.crescent.apart) room = Math.min(room, hullGap(sim.crescent, p) - reach);
    if (mini()) for (const b of mini().beat.places) room = Math.min(room, Math.hypot(p.x - b.x, p.z - b.z) - mini().body.radius - reach); // it walks on after the gate opens
    if (sim.works) for (const w of sim.works) room = Math.min(room, hullGap(w, p) - WORKS_SWAY - reach);
    for (const o of sim.afloat) if (o.alive) room = Math.min(room, floatRoom(o, p) - reach); // a barge will be anywhere on its way
    if (deadShip) room = Math.min(room, hullGap(deadShip, p) - reach); // which puts it outside: no hall is that wide
    for (const s of sim.capitalWrecks) room = Math.min(room, s.flight.position.distanceTo(p) - s.radius - sectionDrift(s) - reach);
    for (const e of sim.enemies) {
      if (e.alive && ROLE_STATS[e.role].moored === true) room = Math.min(room, e.flight.position.distanceTo(p) - e.radius - reach);
    }
    for (const b of bodies) room = Math.min(room, b.pos.distanceTo(p) - (b.clear + GATE_BODY));
    return room;
  }

  /**
   * A clear spot for the gate: ahead of the player if it can be, else the nose turned further and further away, then
   * random spots nearby, then the nearest of random spots anywhere the gate may stand (out past the edge against a
   * star, nothing near is clear). If none of those fits, the roomiest spot tried.
   */
  function findGateSpot() {
    const f = player.flight;
    let best = null;
    let bestRoom = -Infinity;
    const fits = (p) => {
      const room = gateRoom(p);
      if (room > bestRoom) {
        bestRoom = room;
        best = p.clone();
      }
      return room >= 0;
    };
    forwardOf(f.quaternion, _fwd);
    upOf(f.quaternion, _up);
    rightOf(f.quaternion, _right);
    for (const d of GATE_DISTANCES) {
      for (const [turn, deg] of GATE_TURNS) {
        _dir.copy(_fwd).applyAxisAngle(turn === 'yaw' ? _up : _right, deg * DEG);
        if (fits(_c.copy(f.position).addScaledVector(_dir, d))) return best;
      }
    }
    for (let i = 0; i < GATE_TRIES; i++) {
      if (fits(randomUnit(rng, _c).multiplyScalar(rng.range(SPAWN_MIN / 2, SPAWN_MAX)).add(f.position))) return best;
    }
    let nearest = null;
    for (let i = 0; i < GATE_TRIES; i++) {
      if (terrain) { // over the square, from the ground to the ceiling
        const x = rng.range(-1, 1) * (SURFACE.half - GATE_EDGE), z = rng.range(-1, 1) * (SURFACE.half - GATE_EDGE);
        _c.set(x, rng.range(terrain.surfaceAt(x, z), terrain.ceiling), z);
      } else randomUnit(rng, _c).multiplyScalar((plan.arena - GATE_EDGE) * Math.cbrt(rng.next())); // even over the zone's volume
      if (fits(_c) && (nearest === null || _c.distanceToSquared(f.position) < nearest.distanceToSquared(f.position))) {
        nearest = _c.clone();
      }
    }
    return nearest ?? best;
  }

  /**
   * The last wave is cleared: the warp gate opens, facing the player, and the sector is calm (`gate`). A warp hole
   * (`hole`: a fleet battle lost, see directBattle) opens the same way but leaves the phase alone: the fight goes on. One that stands
   * already (`pos` and its `normal`: the first beacon's) opens where it is.
   */
  function openGate(hole = false, { pos, normal } = { pos: findGateSpot(), normal: null }) {
    normal = normal?.clone() ?? player.flight.position.clone().sub(pos);
    if (normal.lengthSq() < 1e-6) forwardOf(player.flight.quaternion, normal).negate();
    const lit = sim.lit && !hole, mends = lit && player.dmg.hull < player.dmg.hullMax && !sim.said.includes('gate');
    sim.gate = { pos, normal: normal.normalize(), radius: GATE_RADIUS, hole, lit, given: 0 };
    if (!hole) sim.phase = 'gate';
    if (mends) sim.said.push('gate');
    emit({ type: 'gateOpen', pos: pos.clone(), hole, ...(mends && { mends }) });
  }

  /** The step from `from` to `to` passes through the gate's ring (either way). */
  function crossesGate(from, to) {
    const { pos, normal, radius } = sim.gate;
    const a = _v.copy(from).sub(pos).dot(normal), b = _w.copy(to).sub(pos).dot(normal);
    if ((a > 0) === (b > 0)) return false;
    return _c.copy(from).lerp(to, a / (a - b)).distanceTo(pos) <= radius;
  }

  /**
   * The foes `shooter` may go for (yours: every targetable enemy; a wingman's: those it may hunt, see huntable) inside
   * `coneDeg` of `aimDir` from it and within targeting range, nearest the aim first (the swarm paints these).
   */
  function swarmCandidates(shooter, aimDir, coneDeg) {
    const pos = shooter.flight.position, cone = coneDeg * DEG;
    const found = [];
    if (stormy(pos)) return found;
    for (const e of foesOf(ownerOf(shooter), firesFor(shooter))) {
      if (!(shooter === player ? hurtable(sim, e) : huntable(shooter, e, sim)) || stormy(e.flight.position)) continue;
      _v.copy(e.flight.position).sub(pos);
      const d = _v.length();
      if (d > TARGET_RANGE || d < 1e-6) continue;
      const angle = aimDir.angleTo(_v);
      if (angle <= cone) found.push({ e, angle });
    }
    return found.sort((a, b) => a.angle - b.angle).map((f) => f.e);
  }

  /** A secondary's numbers as fired now: its damage times a Nightjar's strike's while it holds, and a Switchblade's wings'. */
  function shaded(st) {
    const mul = strikeMul(player.dark) * wingsMul(player.wings, 'damage');
    return mul === 1 || st.damage === undefined ? st : { ...st, damage: st.damage * mul };
  }

  /** Step every secondary (all recharge; only the selected one sees the trigger), and carry out what they fire. */
  function stepSecondaries(controls, dt) {
    const list = player.secondaries;
    const pick = controls.select;
    if (Number.isInteger(pick) && pick >= 0 && pick < list.length && pick !== player.selected) {
      resetSecondary(list[player.selected]);
      resetSecondary(list[pick]); // a trigger still down for the old weapon must be let go before the new one fires
      player.selected = pick;
    }
    const stormedNow = stormy(player.flight.position); // where the player is now, as the aim and the swarm ask
    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      const down = player.alive && i === player.selected && controls.secondary === true, held = down && !starFight?.silenced;
      for (let k = s.painted.length - 1; k >= 0; k--) { // a storm wipes a paint, as it drops a lock (aimAtTarget)
        if (stormedNow || stormy(s.painted[k].flight.position)) s.painted.splice(k, 1);
      }
      const lockedBefore = s.phase === 'locked', paintedBefore = s.painted.length, fullBefore = fullyOvercharged(s);
      let candidates = held && s.use === 'paint' ? targeting.paintable(swarmCandidates(player, controls.aimDir, s.stats.cone), s.painted) : NONE;
      // with no ship to paint, your swarm takes the drones nearest your nose (see droneswarm.js)
      if (held && s.use === 'paint' && candidates.length === 0 && sim.swarm && !stormedNow) candidates = sim.swarm.paintable(player.flight.position, controls.aimDir, s.stats.cone, s.painted);
      const shot = stepSecondary(s, { held, target: player.target, candidates }, dt);
      if (down && !held) s.wasHeld = true; // held through the silence: to be let go before it fires
      if (s.phase === 'locked' && !lockedBefore) emit({ type: 'lock', targetId: s.lockTarget.id });
      if (fullyOvercharged(s) && !fullBefore) emit({ type: 'overcharged' });
      if (s.painted.length > paintedBefore) emit({ type: 'paint', targetId: s.painted[s.painted.length - 1].id });
      if (shot && fireSecondary(player, shaded(s.stats), shot)) {
        spendCharge(s);
        attacked();
      }
    }
  }

  /** Does the player's shield turn an enemy bolt back now: a refractor (see arsenal.js), up, on a ship that can be hurt. */
  const refracts = () => player.alive && !untouchable() && player.shield.returnShare > 0 && player.dmg.shield > 0;

  /** Is secondary `s` (the lance) charging at full overcharge? */
  const fullyOvercharged = (s) => s.phase === 'charging' && overcharge(s) >= 1;

  /** Whose a shot `shooter` fires is: the player's, a wingman's (the wing's), or the enemies' (a turned wingman's too, see turnedWing). */
  function ownerOf(shooter) {
    return shooter === player ? 'player' : shooter.wing && shooter.side === player.side ? 'wing' : 'enemy';
  }

  /** Are owners `a` and `b` on opposite sides: the enemies against you and the wing. */
  const rivals = (a, b) => (a === 'enemy') !== (b === 'enemy');

  /**
   * `shooter` (the player, or a kitted enemy or wingman) carries out a secondary's shot; false when it couldn't (no room in
   * the ordnance pool), so no charge is spent.
   */
  function fireSecondary(shooter, st, shot) {
    const kind = kindOf(shot.fire);
    switch (shot.fire) {
      case 'seeker': case 'penetrator': return launchMissiles(shooter, st, [shot.target], st.pair ?? 1, st.pair ? SWARM_SPREAD : 0, kind, shot.fire);
      case 'swarm': return launchMissiles(shooter, st, shot.targets, st.perTarget, SWARM_SPREAD, kind, shot.fire);
      case 'lance': fireLance(shooter, st, kind, shot.over, shooter.line ?? null); return true; // the Starwake's along the line it has shown
      case 'flak': return launchFlak(shooter, st, kind);
      case 'mines': return dropMine(shooter, st, kind);
      case 'siegemortar': return lobShell(shooter, st, kind);
      case 'sporepod': return launchPod(shooter, st, kind);
      case 'emp': pulse(shooter, st); return true;
      default: return false;
    }
  }

  /**
   * `per` missiles at each of `targets` (null: fly straight), from `shooter`'s nose, fanned out by `spread` degrees,
   * dealing `kind`; a penetration missile's (`st.breachFactor`) breach what they hit. `st.aside`: they leave so far off the
   * nose (radians), by turns to the one side and the other, and come round (the Starwake's, see starwakeguns.js).
   */
  function launchMissiles(shooter, st, targets, per, spread, kind, weapon) {
    const each = (t) => (t?.drone === undefined ? per : 1); // one dart to a drone
    const n = targets.reduce((sum, t) => sum + each(t), 0);
    if (sim.ordnance.max - sim.ordnance.activeCount < n) return false;
    const f = shooter.flight, owner = ownerOf(shooter);
    forwardOf(f.quaternion, _fwd);
    _from.copy(_fwd).multiplyScalar(shooter.radius * LAUNCH_AHEAD).add(f.position);
    for (const t of targets) {
      for (let k = 0; k < each(t); k++) {
        const dir = spread > 0 ? spreadDirection(_fwd, spread, rng, _w) : _w.copy(_fwd);
        if (st.aside) dir.applyAxisAngle(upOf(f.quaternion, _rackUp), (shooter.asides = ((shooter.asides ?? 0) + 1) % 2) ? st.aside : -st.aside);
        sim.ordnance.spawn({
          kind: 'missile', pos: _from, vel: dir.multiplyScalar(st.speed), damage: st.damage, life: st.life,
          turnRate: st.turnRate, speed: st.speed, target: t, targetId: t ? t.id : -1, owner, damageKind: kind,
          breachFactor: st.breachFactor ?? 0, breachTime: st.breachTime ?? 0, chain: owner === 'player' && st.chain ? st : null, source: shooter.id, side: firesFor(shooter),
        });
      }
    }
    emit({ type: 'missile', pos: _from.clone(), mouths: [_from.clone()], count: n, homing: targets[0] !== null, owner, weapon });
    return true;
  }

  /**
   * The lance: an instant beam from `shooter`'s nose, or along `dir`, dealing its damage at overcharge `over` (see
   * lanceDamage; only the player's overcharges). The player's runs straight at its target when it
   * sits inside the aim-assist cone, to its full range or to a hulk, prop, cover, planet or star,
   * hurting every ship, rock and structure it crosses (each once). An enemy's hurts the player and the wing, and a
   * wingman's runs at its enemy in the same cone and hurts the enemies off the ground; like a sniper's beam, both stop
   * at the first rock too, cutting nothing.
   */
  function fireLance(shooter, st, kind, over, dir = null) {
    const f = shooter.flight, owner = ownerOf(shooter), mine = owner === 'player', damage = lanceDamage(st, over);
    if (dir) _fwd.copy(dir);
    else forwardOf(f.quaternion, _fwd);
    const t = mine ? player.target : shooter.wing ? foeOf(shooter) : null; // the aim assist: your target, or a wingman's enemy
    if (t) {
      _v.copy(t.flight.position).sub(f.position);
      const d = _v.length();
      if (d > 1e-6 && _fwd.angleTo(_v) <= Math.max(tuning.aimAssist * DEG, Math.atan2(t.radius * HIT_SCALE, d))) _fwd.copy(_v).divideScalar(d);
    }
    _from.copy(_fwd).multiplyScalar(shooter.radius * LAUNCH_AHEAD).add(f.position);
    _to.copy(_fwd).multiplyScalar(st.range).add(_from);
    let reach = 1;
    for (const b of bodies) {
      const h = segmentSphereHit(_from, _to, b.pos, b.radius);
      if (h !== null) reach = Math.min(reach, h);
    }
    _mid.copy(_from).add(_to).multiplyScalar(0.5);
    _near.length = 0;
    obstacleGrid.query(_mid, st.range * 0.5, _near);
    for (const s of _near) {
      if (mine && s.hp !== Infinity) continue; // the player's burns through rocks and structures (below), and stops at what never breaks: hulks, props and cover
      const h = obstacleHit(_from, _to, s, 0);
      if (h !== null) reach = Math.min(reach, h);
    }
    if (terrain) {
      const h = groundHit(_from, _to, owner === 'enemy');
      if (h !== null) reach = Math.min(reach, h);
    }
    const hull = capitalEntry(_from, _to, st.beamRadius);
    let worn = null, met = null; // the hull it stops on, if that is one it wears down (a wave's cruiser's); and whichever it is
    if (hull && hull.t < reach) {
      reach = hull.t;
      worn = met = hull.cap;
    }
    const foes = foesOf(owner, firesFor(shooter));
    const stop = fireStop(owner, firesFor(shooter), _from, _to);
    if (stop && stop.t < reach) {
      stopAt(stop.by, _from, _to, stop.t, _to, damage, owner, shooter.id);
      worn = met = null;
    } else _to.lerp(_from, 1 - reach);
    rouse(met, owner !== 'enemy');
    if (owner !== 'enemy' && sim.works?.includes(met)) hurtOn(met, shooter.id, sim.time);
    if (owner !== 'enemy' && (met?.kind === 'plate' || met?.kind === 'platform')) met.struck({ owner, damage }); // one of a capital's (capitalguard.js)
    if (owner !== 'enemy') old?.ship.meets(_from, _to, st.beamRadius, { owner, damage });
    if (owner !== 'enemy') sim.swarm?.beam(_from, _to, damage, shooter.id);
    sim.traffic?.beam(_from, _to, st.beamRadius, damage);
    const hits = [];
    for (const e of foes) {
      if (!e.alive || e.under) continue; // (it stops at the ground, wide as it is: a digger under that is out of its reach)
      const h = e === worn ? 1 : shipHit(e, _from, _to, st.beamRadius, HIT_SCALE);
      if (h !== null) hits.push({ ship: e, amount: damage, at: _from.clone().lerp(_to, h), from: _fwd.clone().negate() });
    }
    heavily(() => strike(hits, credit(owner), kind, shooter.id));
    const beam = { type: 'beam', from: _from.clone(), to: _to.clone(), owner, over }; // before a tank going up reuses the scratch vectors
    if (mine) sim.gangs?.beam(beam.from, beam.to, st.beamRadius, damage); // after the enemies: whom it stirs is one of them, and hurt already
    if (mine) {
      const rocks = [...asteroids, ...debris.pieces, ...fittings].filter((a) => a.alive && !inBall(a) && obstacleHit(_from, _to, a, st.beamRadius) !== null);
      for (const a of rocks) hurtRock(a, damage, true, kind);
      const burnt = sim.structures.filter((s) => s.alive && s.hp !== Infinity && (s === met?.structure || s.spheres.some((e) => segmentSphereHit(beam.from, beam.to, e.pos, e.radius + st.beamRadius) !== null)));
      for (const s of burnt) markStructure(s, hurtStructure(s, damage, kind));
    }
    emit(beam);
  }

  /** A flak shell from `shooter`'s nose, bursting at the end of its range. */
  function launchFlak(shooter, st, kind) {
    const f = shooter.flight;
    forwardOf(f.quaternion, _fwd);
    _from.copy(_fwd).multiplyScalar(shooter.radius * LAUNCH_AHEAD).add(f.position);
    return sendFlak(shooter, _from, _fwd, st, st.range / st.speed, kind);
  }

  /**
   * A flak shell of `shooter`'s from `from` along `dir` at `st.speed` (plus the shooter's own velocity), bursting
   * `life` seconds out if it meets nothing first (`quiet`: one of several fired as one); false when the ordnance pool has no room.
   */
  function sendFlak(shooter, from, dir, st, life, kind, quiet = false) {
    const owner = ownerOf(shooter);
    _w.copy(dir).multiplyScalar(st.speed).add(shooter.flight.velocity);
    const shell = sim.ordnance.spawn({ kind: 'flak', pos: from, vel: _w, fall: st.fall, damage: st.damage, blast: st.blast, fuse: st.fuse, life, owner, damageKind: kind, source: shooter.id, side: firesFor(shooter), size: st.size, wall: st.wall, quiet, sap: st.sap });
    if (!shell) return false;
    if (!quiet) emit({ type: 'flakFire', pos: from.clone(), owner, ...(st.sap && { sap: true }) });
    return true;
  }

  /**
   * The siege mortar: a heavy shell from `shooter`'s nose, lobbed at where the player's target will be (see
   * leadTarget), or straight ahead with none. It flies over every ship (see collideOrdnance) and bursts at that point,
   * or at its full range when the point lies farther; it still stops at a dome or the ground. False when the ordnance
   * pool has no room.
   */
  function lobShell(shooter, st, kind) {
    const f = shooter.flight, t = shooter === player ? player.target : null;
    forwardOf(f.quaternion, _fwd);
    _from.copy(_fwd).multiplyScalar(shooter.radius * LAUNCH_AHEAD).add(f.position);
    let life = st.range / st.speed, { speed } = st;
    if (st.flies) { // the Starwake's: there in so long, wherever you will be if you fly on, a ring drawn where it falls
      const at = player.flight.velocity.clone().multiplyScalar(life = st.flies).add(player.flight.position);
      if (st.off) at.add(_w.set(st.off[0], 0, st.off[1])); // one of a strike's
      speed = _fwd.copy(at).sub(_from).length() / life;
      _fwd.normalize();
      emit({ type: 'flakMark', id: shooter.id, pos: at, radius: st.blast, life });
    } else if (t && leadTarget(_from, t.flight.position, t.flight.velocity, st.speed, _to)) {
      _fwd.copy(_to).sub(_from);
      life = Math.min(life, _fwd.length() / st.speed);
      _fwd.normalize();
    }
    _w.copy(_fwd).multiplyScalar(speed);
    const shell = sim.ordnance.spawn({ kind: 'shell', pos: _from, vel: _w, damage: st.damage, blast: st.blast, life, owner: ownerOf(shooter), damageKind: kind, source: shooter.id });
    if (!shell) return false;
    emit({ type: 'mortarFire', pos: _from.clone(), owner: ownerOf(shooter) });
    return true;
  }

  /**
   * A spore pod: a sac from `shooter`'s nose at its speed (plus the shooter's own velocity), fused as a flak shell is, so
   * it bursts beside the first foe it passes, or where it stops, or at its range (see goesOff), into a cloud (see
   * sporeBurst). False when the ordnance pool has no room.
   */
  function launchPod(shooter, st, kind) {
    const f = shooter.flight, owner = ownerOf(shooter);
    forwardOf(f.quaternion, _fwd);
    _from.copy(_fwd).multiplyScalar(shooter.radius * LAUNCH_AHEAD).add(f.position);
    _w.copy(_fwd).multiplyScalar(st.speed).add(f.velocity);
    const pod = sim.ordnance.spawn({
      kind: 'pod', pos: _from, vel: _w, damage: st.damage, blast: st.blast, fuse: st.fuse, linger: st.linger, life: st.range / st.speed,
      owner, damageKind: kind, source: shooter.id, side: firesFor(shooter),
    });
    if (!pod) return false;
    emit({ type: 'podFire', pos: _from.clone(), owner });
    return true;
  }

  /**
   * A spore pod bursts at `at` into its cloud: SPORE_PUFFS puffs of its `blast`, one on the point and one `blast` out
   * along each of the six ways of its own flight's frame (as a lone ovarch glob lays its acid), each living its `linger`
   * and eating its `damage` a second (see stepSpores).
   */
  function sporeBurst(o, at) {
    const center = at.clone(), f = o.vel.clone(), { blast: radius, damage, linger } = o;
    if (f.lengthSq() < 1e-12) f.set(0, 0, -1);
    f.normalize();
    const r = new Vector3().crossVectors(f, UP);
    if (r.lengthSq() < 1e-6) r.crossVectors(f, new Vector3(1, 0, 0));
    r.normalize();
    const u = new Vector3().crossVectors(r, f);
    sim.ordnance.kill(o);
    const lay = (pos) => Object.assign(sim.spores.lay(pos, radius, linger), { damage, theirs: o.owner === 'enemy' });
    lay(center);
    for (const way of [f, r, u]) for (const sign of [1, -1]) lay(way.clone().multiplyScalar(sign * radius).add(center));
    emit({ type: 'spores', pos: center, radius: radius * 2 });
  }

  /**
   * A Dreadnought's great gun `ship` fires its broadside's last shell, a flak shell (see dreadnought.js), from `from`
   * along `dir` at its shells' own speed, its `blast` and `fuse` as given (see takeShell): it bursts beside what it
   * passes, else where it was laid, `life` out, and the ring it would burst in there is drawn as it flies. Returns whether it left.
   */
  function fireBroadsideFlak(ship, from, dir, { life, blast, fuse }) {
    const speed = ROLE_STATS[ship.role].boltSpeed;
    const st = { blast, fuse, damage: BROADSIDE_FLAK.damage * damageScale(ship), speed, size: BROADSIDE_FLAK_SIZE };
    const mark = dir.clone().multiplyScalar(speed).add(ship.flight.velocity).multiplyScalar(life).add(from);
    if (!sendFlak(ship, from, dir, st, life, fireOf(ship))) return false;
    emit({ type: 'flakMark', id: ship.id, pos: mark, radius: st.blast, life });
    return true;
  }

  /**
   * A carrier's hull flak fires a shell for its mark (see hullFlak in ai.js), there HULL_FLAK.tell later whatever its
   * distance and the carrier's own way, and the ring it will burst in is drawn from now till then.
   */
  function fireHullFlak(ship) {
    const { gun, mark } = ship.ai, from = gunPoint(ship, gun, new Vector3());
    const way = mark.clone().sub(from).divideScalar(HULL_FLAK.tell).sub(ship.flight.velocity), speed = way.length();
    const st = { damage: HULL_FLAK.damage * damageScale(ship), blast: HULL_FLAK.blast, fuse: 0, speed };
    if (!sendFlak(ship, from, way.divideScalar(speed), st, HULL_FLAK.tell, fireOf(ship))) return;
    ship.pivots[gun].fired = sim.time;
    emit({ type: 'flakMark', id: ship.id, pos: mark.clone(), radius: HULL_FLAK.blast, life: HULL_FLAK.tell });
  }

  /** How hard a shot of gun `ship`'s falls that leaves `from` along `way`: onto a mark of your base's guns' on the ground, else not at all. */
  function overWall(ship, from, way, speed) {
    const q = ship.ai.quarry;
    return q?.grounded ? fallTo(from, way, speed, _to.copy(q.flight.velocity).multiplyScalar(from.distanceTo(q.flight.position) / speed).add(q.flight.position)) : 0;
  }

  /** A siege mortar of your base's lobs its shell (see baseguns.js): over every ship, onto the ground where its mark will be. */
  function lobSiege(ship) {
    const from = muzzle(ship, 0, new Vector3()), at = new Vector3(), { flies, high } = siegeSpot(ship, from, at, sim.baseFight.stands.tower), vel = at.sub(from).divideScalar(flies);
    vel.y += (4 * high) / flies;
    if (!sim.ordnance.spawn({
      kind: 'shell', pos: from, vel, fall: (8 * high) / flies ** 2, life: flies, damage: SIEGE.damage * damageScale(ship), blast: SIEGE.blast, owner: 'enemy', source: ship.id, damageKind: fireOf(ship), side: firesFor(ship),
    })) return;
    ship.ai.flash = MORTAR_FLASH;
    ship.pivots[0].fired = sim.time;
    emit({ type: 'mortarFire', pos: from, owner: 'enemy' });
  }

  /** A pop-up gun fires its shell along its barrel (see groundguns.js). */
  function firePopup(ship) {
    const from = gunPoint(ship, 0, new Vector3()), way = barrel(ship, 0, new Vector3());
    const st = { damage: POPUP.damage * damageScale(ship), blast: POPUP.blast, fuse: POPUP.fuse, speed: POPUP.speed, size: 2, fall: overWall(ship, from, way, POPUP.speed) };
    if (sendFlak(ship, from, way, st, (POPUP.reach * 1.2) / POPUP.speed, fireOf(ship))) ship.pivots[0].fired = sim.time;
  }

  /** A flak gun of your base's sends a shell from the next of its barrels at its mark on the ground (see baseguns.js flakLow). */
  function fireFlakLow(ship) {
    const gun = ship.gunIndex++ % ship.plan.guns.length, from = gunPoint(ship, gun, new Vector3()), way = barrel(ship, 0, new Vector3()), { damage, blast, fuse, speed } = FLAK_GROUND;
    const st = { damage: damage * damageScale(ship), blast, fuse, speed, fall: overWall(ship, from, way, speed) }, flat = Math.max(0.1, Math.hypot(way.x, way.z));
    if (sendFlak(ship, from, way, st, FLAK_GROUND.reach / (speed * flat) + 0.5, fireOf(ship))) ship.pivots[0].fired = sim.time;
  }

  /** A smoke gun lobs its bomb at the place it has marked (see smoke.js): it flies over every ship, and bursts there. */
  function lobSmoke(ship) {
    const { place } = ship.ai, pos = gunPoint(ship, 0, new Vector3()), { lob, blast, damage } = SMOKE_BOMB, t = place.flies;
    const vel = place.at.clone().sub(pos).divideScalar(t);
    vel.y += (4 * lob) / t;
    ship.pivots[0].fired = sim.time;
    const bomb = sim.ordnance.spawn({ kind: 'smoke', pos, vel, fall: (8 * lob) / t ** 2, life: t, damage: damage * damageScale(ship), blast, owner: 'enemy', source: ship.id, damageKind: fireOf(ship), side: firesFor(ship), for: place.by });
    if (!bomb) { // (no room for it: its spark goes out)
      ship.ai.place = null;
      return;
    }
    place.bomb = { slot: bomb, serial: bomb.serial };
    emit({ type: 'smokeFire', id: ship.id, pos, way: barrel(ship, 0, new Vector3()) });
  }

  /** A rocket carrier fires the next of its rockets: straight down its tube, hunting nobody (see groundcrew.js). */
  function fireRocket(ship) {
    const pos = new Vector3(), way = rocketOf(ship, ship.ai.sent, pos, new Vector3());
    ship.pivots[0].fired = sim.time;
    if (!sim.ordnance.spawn({
      kind: 'missile', pos, fall: overWall(ship, pos, way, ROCKETS.speed), vel: way.multiplyScalar(ROCKETS.speed), damage: ROCKETS.damage * damageScale(ship), life: (ROCKETS.reach * 1.2) / ROCKETS.speed,
      turnRate: 0, speed: ROCKETS.speed, target: null, owner: 'enemy', source: ship.id, damageKind: fireOf(ship), side: firesFor(ship),
    })) return;
    emit({ type: 'missile', pos, mouths: [pos], count: 1, homing: false, owner: 'enemy', friendly: ship.friendly, quiet: ship.ai.sent % 3 !== 1 });
  }

  /** A flak battery fires its wall (see groundguns.js): a shell to each of its marks, there FLAK_WALL.fly later whatever its distance, heard as one shot. */
  function fireWall(ship) {
    const { marks } = ship.ai.laid, damage = FLAK_WALL.damage * damageScale(ship);
    marks.forEach((mark, i) => {
      const from = gunPoint(ship, i, new Vector3()), way = mark.clone().sub(from).divideScalar(FLAK_WALL.fly), speed = way.length();
      sendFlak(ship, from, way.divideScalar(speed), { damage, blast: FLAK_WALL.blast, fuse: 0, speed, wall: true }, FLAK_WALL.fly, fireOf(ship), i > 0);
    });
    ship.pivots[0].fired = sim.time;
  }

  /**
   * Room for one more of `owner`'s dropped mines: at `max` live the oldest fizzles out. The enemies' dropped mines
   * (a minelayer's and a kit's, not a mortar's lobbed ones) share one limit, ENEMY_MINES.
   */
  function roomForMine(owner, max) {
    let laid = 0, oldest = null;
    sim.ordnance.forEachActive((o) => {
      if (o.kind !== 'mine' || o.owner !== owner || !o.dropped) return;
      laid++;
      if (!oldest || o.life < oldest.life) oldest = o;
    });
    if (laid >= max) sim.ordnance.kill(oldest);
  }

  /** Drop a mine behind `shooter`. At the live limit the oldest one fizzles out to make room. */
  function dropMine(shooter, st, kind) {
    const owner = ownerOf(shooter);
    roomForMine(owner, owner === 'enemy' ? ENEMY_MINES : st.maxLive);
    const f = shooter.flight;
    forwardOf(f.quaternion, _fwd);
    _from.copy(_fwd).multiplyScalar(-shooter.radius * LAUNCH_AHEAD).add(f.position);
    _w.copy(f.velocity).multiplyScalar(MINE_DROP_SPEED);
    const mine = sim.ordnance.spawn({
      kind: 'mine', ...hunting(owner === 'enemy' ? ENEMY_MINE : st), pos: _from, vel: _w, damage: st.damage, blast: st.blast, fuse: st.fuse, arm: st.armTime, life: st.mineLife, owner, damageKind: kind,
      side: firesFor(shooter), dropped: true, source: duel && shooter.role === 'rival' ? shooter.id : -1, // in a duel a rival's is theirs: DUEL.fire
    });
    if (!mine) return false;
    emit({ type: 'mineDrop', pos: _from.clone(), owner });
    return true;
  }

  /**
   * EMP from `shooter`. Yours, or an elite wingman's: enemies in the radius (any part of a boss's hull) lose their
   * shields (back a regen delay after the stun) and drift, except the boss, which is too big to; their bolts vanish.
   * An enemy's: the player in it loses the shield (back a regen delay on), and its lock, paint or charge, and your
   * side's shots in the radius (yours and the wing's) vanish; it never stuns the player's controls, nor touches a
   * wingman, but for a rival's (the owner's of 2026-12-08: their kit fights your wing): the ships of your wing in it lose
   * their shields as you do.
   */
  function pulse(shooter, st) {
    const c = shooter.flight.position, owner = ownerOf(shooter);
    if (owner === 'enemy') {
      const held = (at) => fireStop(owner, firesFor(shooter), c, at) !== null; // a dome of your base's keeps it out
      if (player.alive && !sheltered() && shipGap(player, c, 0) <= st.radius && !held(player.flight.position)) {
        player.dmg.shield = 0;
        player.dmg.regenTimer = Math.max(player.dmg.regenTimer, player.dmg.regenDelay);
        cancelHolds();
        shooter.star?.silence(st.stun);
      }
      if (shooter.role === 'rival') {
        for (const w of sim.wing) {
          if (!w.alive || w.side !== player.side || shipGap(w, c, 0) > st.radius || held(w.flight.position)) continue;
          w.dmg.shield = 0;
          w.dmg.regenTimer = Math.max(w.dmg.regenTimer, w.dmg.regenDelay);
        }
      }
      sim.projectiles.forEachActive((b) => { if (b.owner !== 'enemy' && b.pos.distanceTo(c) <= st.radius && !held(b.pos)) sim.projectiles.kill(b); });
      sim.ordnance.forEachActive((o) => { if (o.owner !== 'enemy' && o.pos.distanceTo(c) <= st.radius && !held(o.pos)) sim.ordnance.kill(o); });
      emit({ type: 'emp', pos: c.clone(), radius: st.radius, owner: 'enemy' });
      return;
    }
    for (const e of foesOf(owner)) {
      if (!e.alive || isShut(e) || shipGap(e, c, 0) > st.radius || fireStop(owner, null, c, e.flight.position)) continue; // nor does it reach under a dome, nor a part shut away
      if (e.falseOf) { // torn, as by any hit
        falseIo.gone(e, 'torn');
        continue;
      }
      REVEALS[e.role]?.(e, owner);
      if (e.role === 'ghost') breakVeil(e);
      e.dmg.shield = 0;
      e.dmg.regenTimer = Math.max(e.dmg.regenTimer, st.stun + e.dmg.regenDelay);
      if (e !== sim.boss) e.stun = Math.max(e.stun, st.stun);
    }
    sim.projectiles.forEachActive((b) => {
      if (b.owner === 'enemy' && b.pos.distanceTo(c) <= st.radius) sim.projectiles.kill(b);
    });
    sim.ordnance.forEachActive((o) => {
      if (o.owner === 'enemy' && o.pos.distanceTo(c) <= st.radius) sim.ordnance.kill(o);
    });
    sim.flares.forEachAlive((fl) => { if (fl.owner === 'enemy' && fl.flight.position.distanceTo(c) <= st.radius) flareOut(fl, true); });
    if (owner !== 'enemy') sim.swarm?.stun(c, st.radius); // every drone in it is loose: no shape, no fire
    emit({ type: 'emp', pos: c.clone(), radius: st.radius, owner });
  }

  /**
   * Blast damage (of `kind`, fired by ship `source`, for `side`: see foesOf) to `owner`'s foes, falling off linearly from full at the centre to
   * half at the edge. The player's blasts burst the acid globs in them too.
   */
  function blast(center, radius, damage, owner, kind = null, source = -1, side = null) {
    if (owner !== 'enemy') sim.swarm?.blast(center, radius, damage, source);
    sim.traffic?.blast(center, radius, damage);
    const foes = foesOf(owner, side);
    blastShips(owner === 'enemy' && (sim.domes.length || sim.walls.length) ? foes.filter((e) => !fireStop(owner, side, center, e.flight.position)) : foes, center, radius, damage, credit(owner), kind, source); // (nor does an enemy's reach under yours)
    if (owner === 'enemy' && sim.standing.length && against(side)) blastShips(sim.standing.filter((s) => !fireStop(owner, side, center, s.flight.position)), center, radius, damage, null, kind, source);
    if (owner !== 'player' && foes.includes(player)) pack.blast(center, radius);
    if (owner !== 'player') return;
    sim.ordnance.forEachActive((o) => {
      if (o.kind === 'glob' && o.pos.distanceTo(center) < radius + GLOB_RADIUS) splashAcid(o, o.pos);
    });
    if (!BY_ITSELF.has(source)) sim.gangs?.blast(center, radius, damage); // last: whom it stirs is one of the enemies, and it has hurt them already
  }

  /**
   * A blast's damage to `ships` in its radius, falling off linearly from full at the centre to half at the edge, each
   * hit landing where the blast met the ship: its gap from the centre, toward the ship's own. `by` and `source` as for hurt.
   */
  function blastShips(ships, center, radius, damage, by, kind = null, source = -1) {
    if (sim.darkCruiser && hullGap(sim.darkCruiser, center, radius) < radius) rouse(sim.darkCruiser, ourFire(by));
    const hits = [];
    for (const e of ships) {
      if (!e.alive) continue;
      const d = Math.max(0, shipGap(e, center, HIT_SCALE));
      if (d >= radius || (by && fireStop(by, null, center, e.flight.position))) continue; // the player's side's splash stops at a dome or a wall
      const toward = e.flight.position.clone().sub(center), far = toward.length();
      const at = far > 1e-9 ? center.clone().addScaledVector(toward, Math.min(d, far) / far) : center.clone();
      hits.push({ ship: e, amount: damage * (1 - (0.5 * d) / radius), at, from: toward.negate().normalize() });
    }
    const was = bursts;
    bursts = true;
    strike(hits, by, kind, source);
    bursts = was;
  }

  /** A tank adrift goes up at `center`: whoever is near is hurt, on your side and theirs alike, and so is what else drifts loose there. What it destroys is yours if you set it off. */
  function tankBlast(center, { radius, damage }, byPlayer) {
    const at = center.clone();
    emit({ type: 'burst', kind: 'fuel', pos: at.clone(), radius });
    blastShips([player, ...sim.wing, ...sim.freighters, ...sim.enemies], at, radius, damage, byPlayer ? 'player' : null, 'explosive');
    if (byPlayer) sim.gangs?.blast(at, radius, damage);
    for (const a of asteroids) {
      if (!a.alive || !a.litter) continue;
      const d = Math.max(0, solidGap(a.box, at));
      if (d < radius) hurtRock(a, damage * (1 - (0.5 * d) / radius), byPlayer, null);
    }
  }

  /** What keeps `e` closed and takes the hits on it, a battle capital's closed part (see hurt); null for any other. */
  const keeperIn = (e) => (e.mount?.host.battle ? keeperOf(e) : null);
  /** The ship a hit on `e` lands on: a Carrier's bridge is its hull, a shut part its boss's, a covered gland its plate, and a battle capital's closed part what keeps it so. */
  const bodyOf = (e) => (ROLE_STATS[e.role]?.relay || isShut(e) ? e.mount.host : covered(e) ? e.mount.under : keeperIn(e) ?? e);
  /**
   * The body one shot meets at most once: a boss for its shut parts and those that never break, a battle capital's emitter or
   * battery for what it keeps closed, and a gland's plate for the gland,
   * standing or not (a slug that breaks a plate does not go on into the gland it bares).
   */
  const oneBody = (e) => (ROLE_STATS[e.role]?.relay || isShut(e) ? e.mount.host : e.mount?.under ?? keeperIn(e) ?? e);
  /** Whether `shot` has hit `e` or its body already: both, as a part whose keeper that shot broke is a body of its own from then. */
  const hasMet = (shot, e) => Boolean(shot.hits) && (shot.hits.includes(e.id) || shot.hits.includes(oneBody(e).id));
  const passes = createPasses(sim, { fireStop, hasMet, unhit });
  const arcLeap = createArc(sim, { foesFor, hurt, oneBody, passes, credit, emit });
  /** Bolt `b` has come down at `_at`: a tank's shell between two armies is seen to (render/groundwar.js). */
  function lands(b) {
    if (b.near > 0) goesOffAt(b, _at);
    if (b.kind === 'cannon compact' || b.kind === 'cannon hegemony') emit({ type: 'shellLands', pos: _at.clone() });
  }
  const ricochet = createRicochet(sim, { foesFor, passes, emit });

  /**
   * Hurt the ships one sweep reached (a blast, a beam: `{ ship, amount, at, from }` each), each body once: a
   * boss and its parts that never break are one body, hurt by the hit that lands hardest on it. `by`, `kind` and `source` as for hurt; `kind` may be a
   * function of the ship hurt (a spore cloud's, see stepSpores).
   */
  let bursts = false; // whether it is a blast
  let weighty = false; // whether what is hurting them now came of a second slot's weapon: ordnance, or a lance
  /** `lands()`, the hits of a heavy weapon. */
  const heavily = (lands) => { const was = weighty; weighty = true; lands(); weighty = was; };
  let sweeps = 0, sweep = 0; // how many there have been, and which one is hurting them now (0: none)
  function strike(hits, by, kind = null, source = -1) {
    const best = new Map();
    for (const h of hits) {
      const weight = h.amount * (ROLE_STATS[h.ship.role]?.relay ?? 1) * (ROLE_STATS[h.ship.role]?.weak ?? 1), body = h.ship.sat ? rivalSat.struck(h.at) : oneBody(h.ship); // (a hit on a satellite's hull is on the part of it nearest)
      if (!(best.get(body)?.weight >= weight)) best.set(body, { ...h, weight });
      const host = h.ship.seatedOn; // …and on the ship it is seated on, once however many of its pods it reaches
      if (host && !(best.get(host)?.weight >= h.amount)) best.set(host, { ...h, ship: host, weight: h.amount });
    }
    sweep = ++sweeps;
    for (const h of best.values()) hurt(h.ship, h.amount, h.at, h.from, by, typeof kind === 'function' ? kind(h.ship) : kind, source);
    sweep = 0;
  }

  /**
   * A flak shell or mine goes off at `at`. The player's reach the structures too, being fired by the player, where
   * a nova goes off when an enemy breaks the shield: an enemy must never set off a tank beside the player.
   */
  function burst(o, at, kind) {
    const radius = o.blast, damage = o.damage, owner = o.owner, damageKind = o.damageKind, source = o.source, side = o.side, center = at.clone(), { wall, quiet, bomb, air, quake, sap, great } = o;
    sim.ordnance.kill(o);
    emit({ type: 'burst', kind, pos: center.clone(), radius, by: source, ...(wall && { wall, quiet }), ...(bomb && { bomb }), ...(quake && { quake }), ...(sap && { sap }), ...(great && { great }) });
    if (air > 0) return greatBlast(foesOf(owner, side).filter((e) => !fireStop(owner, side, center, e.flight.position)), center, radius, damage, air, credit(owner), damageKind, source);
    heavily(() => blast(center, radius, damage, owner, damageKind, source, side));
    if (owner === 'enemy' && kind === 'shell') sim.baseFight?.posts.burst(center, source); // (what is dropped on it, not what a raider fires at whoever flies there)
    if (owner === 'player') {
      blastStructures(center, radius, damage, damageKind);
      blastDerelicts(center, radius, damage, damageKind);
      blastDebris(center, radius, damage, damageKind);
    }
  }

  /** A great rocket's blast on `ships`: `damage` to those on the ground, `air` to whoever flies, which that would undo. */
  function greatBlast(ships, center, radius, damage, air, by, kind, source) {
    blastShips(ships.filter((e) => e.grounded), center, radius, damage, by, kind, source);
    blastShips(ships.filter((e) => !e.grounded), center, radius, air, by, kind, source);
    if (ships.includes(player)) pack.blast(center, radius);
  }

  /** A blast's damage to the debris in its radius, held or flung, falling off as it does for a rock (to its surface). */
  function blastDebris(center, radius, damage, kind = null) {
    for (const p of debris.pieces) {
      if (!p.alive || inBall(p)) continue;
      const d = Math.max(0, p.pos.distanceTo(center) - p.radius);
      if (d < radius) hurtRock(p, damage * (1 - (0.5 * d) / radius), true, kind);
    }
  }

  /** A blast's damage to the derelict satellites (and the dead ship's guns and crates) in its radius, falling off as it does for a ship (to its surface). */
  function blastDerelicts(center, radius, damage, kind = null) {
    for (const a of [...asteroids, ...fittings]) {
      if (!a.alive || !a.satellite) continue;
      const d = Math.max(0, a.pos.distanceTo(center) - a.radius);
      if (d < radius) hurtRock(a, damage * (1 - (0.5 * d) / radius), true, kind);
    }
  }

  /**
   * Ordnance that goes off wherever it stops, at `at`: a flak or mortar shell bursts, and a rocket rack's rocket on the ground it was laid on; an acid glob splashes (see splashAcid).
   * Returns whether `o` is such ordnance; the rest a caller stops itself.
   */
  function goesOff(o, at) {
    if (o.kind === 'flak' || o.kind === 'shell' || o.kind === 'star') burst(o, at, o.kind);
    else if (o.rack && o.blast > 0) burst(o, at, o.skin > 0 ? 'great' : 'rocket');
    else if (o.kind === 'pod') sporeBurst(o, at);
    else if (o.kind === 'glob') splashAcid(o, at);
    else return false;
    return true;
  }

  /** What an `ordnanceHit` says of a smoke bomb stopped on its way: it makes a puff and harms nobody. */
  const fizzles = (o) => o.kind === 'smoke' && { smoke: true };

  const expireOrdnance = (o) => {
    if (o.kind === 'egg') hatchEgg(o);
    else if (o.kind === 'smoke') {
      const at = o.pos.clone(), by = o.for;
      burst(o, at, 'smoke');
      openCloud(sim.smoke, at, by);
    }
    else goesOff(o, o.pos); // a shell that met nothing bursts at the end of its range, and an acid glob where it was led
  };

  /**
   * Where the fire of `owner`'s for `side` from `a` to `b` first meets a dome or a wall of light that stops it: `{ t, by }` (t 0–1, `by` the stop: see
   * stops.js), or null. They are one-way by whose fire it is, whoever flies or drives what fired it: your side's stops at theirs, and all else at yours.
   */
  function fireStop(owner, side, a, b) {
    if (sim.domes.length === 0 && sim.walls.length === 0) return null;
    const atYours = owner === 'enemy' && against(side);
    let first = Infinity, by = null;
    for (let k = 0; k < 2; k++) {
      const stops = k ? sim.walls : sim.domes;
      for (let i = 0; i < stops.length; i++) {
        const t = stops[i].yours === atYours ? meets(stops[i], a, b) : null;
        if (t !== null && t < first) [first, by] = [t, stops[i]];
      }
    }
    return by && { t: first, by };
  }

  /** `out`, on or in `stop`, moved just outside it. */
  const offSkin = (stop, out) => (stop.sheet ? ontoSheet(stop.sheet, out, DOME_SKIN) : out.sub(stop.center).setLength(stop.radius + DOME_SKIN).add(stop.center));
  const DOME_SAYS = Object.freeze({ hit: 'domeHit', breaks: 'domeBreak' }), WALL_SAYS = Object.freeze({ hit: 'wallHit', breaks: 'wallBreak' });
  /** What `stop` says of itself, `what` of the two above, at `pos`, `owner`'s doing. */
  function stopSays(stop, what, pos, owner) {
    if (stop.sheet) emit({ type: WALL_SAYS[what], id: stop.id, pos: pos.clone(), owner, yours: stop.yours });
    else emit({ type: DOME_SAYS[what], center: stop.center.clone(), radius: stop.radius, pos: pos.clone(), owner, yours: stop.yours, sources: liveSources(stop) });
  }
  /**
   * The point just outside `stop` over where the segment from `a` to `b` crosses it at `t`, in `out`; a ripple there.
   * What stopped there, `damage` of `owner`'s (gun or ship `source` of theirs), strains it: a burst breaks it (see stops.js).
   */
  function stopAt(stop, a, b, t, out, damage, owner, source = -1) {
    offSkin(stop, out.copy(a).lerp(b, t));
    stopSays(stop, 'hit', out, owner);
    if (stop.sheet && !stop.yours && sim.baseFight) damage *= sim.baseFight.strains(stop.id, owner, source);
    if (strainStop(stop, damage)) stopSays(stop, 'breaks', out, owner);
    return out;
  }

  /** Whether `at` is under a standing dome of your base's. */
  const underYours = (at) => sim.domes.some((d) => d.up && d.yours && at.distanceTo(d.center) < d.radius);

  /** Under `dome`: the player or a wingman (under one of yours, a flier against you), alive, near enough that a standing dome would push it out. */
  function underDome(dome) {
    if (dome.yours) return sim.enemies.some((e) => e.alive && !e.grounded && !e.friendly && e.flight.position.distanceTo(dome.center) < dome.radius + e.radius * COLLIDE_SCALE);
    if (player.alive && !player.landing && player.flight.position.distanceTo(dome.center) < dome.radius + player.radius * COLLIDE_SCALE) return true;
    return sim.wing.some((w) => w.alive && w.flight.position.distanceTo(dome.center) < dome.radius + w.radius * COLLIDE_SCALE);
  }

  /** The domes over `dt`: their strain leaks, a broken one comes back once clear, a lost one falls (see domes.js). */
  function stepDomes(dt) {
    for (const dome of sim.domes) {
      const was = dome.up, change = stepDome(dome, dt, !dome.up && !dome.lost && dome.down <= dt && underDome(dome));
      if (!change) continue;
      const guarding = sim.enemies.some((e) => dome.targets.includes(e.id) && e.alive); // a target of it still stands (the HUD says so only then)
      if (change === 'back') {
        emit({ type: 'domeBack', center: dome.center.clone(), radius: dome.radius, yours: dome.yours, sources: liveSources(dome), guarding });
        fizzleUnder(dome);
      }
      if (change === 'down') emit({ type: 'domeDown', center: dome.center.clone(), radius: dome.radius, yours: dome.yours, sources: dome.sources.map((s) => s.id), broken: !was, guarding });
    }
  }

  /**
   * A dome just back puts out the fire left under it that it stops (its bolts, and its ordnance with a puff where each
   * was): none of that lives under a standing dome, and a mine there would otherwise be lifted onto its skin.
   */
  function fizzleUnder(dome) {
    const under = (o) => (dome.yours ? o.owner === 'enemy' && against(o.side ?? null) : o.owner !== 'enemy') && o.pos.distanceTo(dome.center) < dome.radius + DOME_SKIN;
    sim.projectiles.forEachActive((b) => { if (under(b)) sim.projectiles.kill(b); });
    sim.ordnance.forEachActive((o) => {
      if (!under(o)) return;
      emit({ type: 'ordnanceHit', targetId: null, pos: o.pos.clone() });
      sim.ordnance.kill(o);
    });
  }

  /**
   * The segment's first contact (the nearest to p0) with a live rock, a hulk, a prop, a structure, a big body, a
   * capital ship's hull (or a broken one's section) or the ground, written to `out`: what it met in the obstacle grid,
   * the capital or section, or BODY_OR_GROUND; null if none. `own` and `clearOf` as for capitalEntry, `theirs` as for groundHit.
   */
  function hitsTerrain(p0, p1, out, passes = null, own = false, theirs = false, clearOf = null) {
    _mid.copy(p0).add(p1).multiplyScalar(0.5);
    _near.length = 0;
    obstacleGrid.query(_mid, p0.distanceTo(p1) * 0.5, _near);
    return firstMet(p0, p1, out, passes, own, theirs, clearOf);
  }
  /** Where a long line from p0 to p1 stops, into `out`, as hitsTerrain has it; whether it does. (Not by what: of two rocks it starts inside at once the grid gives it either first.) */
  function lineStops(p0, p1, out, passes, clearOf) {
    _near.length = 0;
    obstacleGrid.queryLine(p0, p1, _near);
    return firstMet(p0, p1, out, passes, false, false, clearOf) !== null;
  }
  /** hitsTerrain's answer, of what the grid has in `_near`. */
  function firstMet(p0, p1, out, passes, own, theirs, clearOf) {
    let first = Infinity, met = null;
    for (const a of _near) {
      if (!a.alive || passes?.(a)) continue;
      const t = obstacleHit(p0, p1, a, 0);
      if (t !== null && t < first) { first = t; met = a; }
    }
    for (const b of bodies) {
      const t = segmentSphereHit(p0, p1, b.pos, b.radius);
      if (t !== null && t < first) { first = t; met = BODY_OR_GROUND; }
    }
    if (terrain) {
      const t = groundHit(p0, p1, theirs);
      if (t !== null && t < first) { first = t; met = BODY_OR_GROUND; }
    }
    const hull = capitalEntry(p0, p1, 0, clearOf, own);
    if (hull && hull.t < first) { first = hull.t; met = hull.cap; }
    if (met) out.copy(p0).lerp(p1, first);
    return met;
  }

  /**
   * Ordnance that breaches (`factor` over 0: a penetration missile's) hit `t`, an enemy's body or a structure: it
   * is breached if it is still alive, can break (cover never can), and takes one.
   */
  function breachTarget(t, factor, time, at) {
    if (factor <= 0 || !t.alive || t.hp === Infinity) return;
    const structure = t.spheres !== undefined, big = structure ? structureBig(t.kind) : t === player || isBig(t.role); // (on you, the Starwake's: for its time)
    if (applyBreach(t.breach, factor, time, big)) emit({ type: 'breach', targetId: structure ? null : t.id, pos: at, big });
  }

  /** The player's penetration missile strips the shield of the ship it hits, before its own hit lands: not a closed one's. */
  function stripShield(t) {
    if (!t.alive || arriving(t) || t.dmg.shield <= 0 || !hurtable(sim, t)) return;
    t.dmg.shield = 0;
    t.dmg.regenTimer = Math.max(t.dmg.regenTimer, t.dmg.regenDelay);
    if (t.kit?.novaArmed) kitNova(t);
  }

  /**
   * The player's breach on `first` chains on (see breach.js chainLinks), to the numbers of its missile `st`: a link is
   * an enemy your weapons may take, with hull of its own (a part that passes its damage on is none), not left to your own
   * hand (see parley.js), and neither breached nor shrugging a breach off.
   */
  function chainBreach(first, st) {
    const open = sim.enemies.filter((e) => !passedBy(e) && hurtable(sim, e) && bodyOf(e) === e && ROLE_STATS[e.role].relay === undefined
      && !yoursToAnswer(sim, e) && e.breach.left <= 0 && e.breach.shrug <= 0);
    let from = first;
    chainLinks(first, open, st.chain - 1, st.chainReach).forEach((e, i) => {
      const big = isBig(e.role);
      applyBreach(e.breach, st.linkFactor, st.breachTime, big, true);
      emit({ type: 'breach', targetId: e.id, pos: e.flight.position.clone(), big, link: i + 1, fromId: from.id, from: from.flight.position.clone() });
      from = e;
    });
  }

  /** Whether `e` is behind a dome or a wall of light from `at`, for `shot`: then it sets no fuse off, and the shot goes on to that. */
  const shelteredFrom = (shot, at, e) => fireStop(shot.owner, shot.side ?? null, at, e.flight.position) !== null;
  const meetMine = createMineHunt(sim, { foesFor, passes, sheltered: shelteredFrom, hitsTerrain, burst, emit, scale: HIT_SCALE });

  // The ordnance being collided, where a dome stops it (or null), and whether it has met its end (see metOrdnance).
  let _shot = null, _shotStop = null, _shotDone = false;
  /** Ordnance meets foe `e` at `t`, before any dome: it goes off there, or (a goesOff kind) its fuse says. */
  const metOrdnance = (e, t) => {
    const o = _shot;
    if (_shotStop !== null && t >= _shotStop) return false;
    _v.copy(o.prev).lerp(o.pos, t);
    if (shelteredFrom(o, _v, e)) return false;
    _shotDone = true;
    if (e === player) closeCalls.touched(o);
    if (goesOff(o, _v)) return true;
    emit({ type: 'ordnanceHit', targetId: e.id, pos: _v.clone(), ...(o.salvo && { salvo: true }) });
    sim.ordnance.kill(o);
    const at = _v.clone(), factor = o.breachFactor, time = o.breachTime, chain = o.chain, keeper = keeperIn(e); // its own hit lands first, unboosted by its breach
    const stopped = e.role === 'warden' && ploughStops(e, o.vel); // a plough takes the breach and the stripping too
    if ((chain && !stopped) || (starFight && e === player && factor > 0)) stripShield(bodyOf(e)); // (the Starwake's, on you)
    heavily(() => hurt(e, o.damage, at, _w.copy(o.prev).sub(e.flight.position).normalize(), credit(o.owner), o.damageKind, o.source, 1, o.pierce, o.vel));
    if (o.owner !== 'player' && (!o.side || hostile(o.side, player.side))) pack.blast(at, DRONE.splash); // its own blast, small
    if (stopped) return true;
    breachTarget(keeper ?? bodyOf(e), factor, time, at); // a segment's hit breaches its head, a closed part's what kept it so
    if (chain) chainBreach(keeper ?? bodyOf(e), chain);
    return true;
  };

  /**
   * Ordnance hunts the other side from its owner (see foesOf: the player's hunts enemies, the wing's those off the
   * ground, an enemy's the player, the wing and the freighter). Missiles hit the first foe they pass within its radius
   * plus MISSILE_FUSE (and its own fuse, if it has one); flak shells burst beside the first foe they pass within their fuse; armed mines blow for a foe
   * within their fuse and go after one within their reach (see minehunt.js). Rocks, hulks, props, structures and big bodies stop missiles and shells without being hurt by
   * them, but for the player's missile on a structure or a derelict satellite (the scenery is yours to break). Your
   * side's (yours and the wing's) stops at a standing dome, as its bolts do.
   * An acid glob, flying straight, bursts on the first foe it passes within its fuse (see splashAcid); no flare takes
   * one. A siege mortar's shell passes every ship and
   * bursts where its life ends, at the point it was lobbed for (see lobShell). A shell of either kind or a lob goes
   * off wherever it stops, on a foe, a dome or the scenery (see goesOff).
   */
  function collideOrdnance() {
    sim.ordnance.forEachActive((o) => {
      if (o.kind === 'egg') return; // an ovarch's egg drifts until it hatches or is shot
      if (o.kind === 'blade') return flyBlade(o); // nothing stops a blade
      const stop = fireStop(o.owner, o.side, o.prev, o.pos); // as their bolts do
      if (o.owner !== 'enemy' && (o.kind === 'missile' || o.kind === 'flak' || (o.kind === 'mine' && !(o.arm > 0))) && sim.swarm?.takeShot(o, o.kind === 'missile' ? MISSILE_FUSE : o.fuse)) return;
      if (o.owner !== 'enemy' && o.kind === 'missile' && meetsPiercer(o)) return;
      if (o.kind === 'mine') {
        if (stop) { // it comes to rest on what stops it
          offSkin(stop.by, o.pos.copy(o.prev).lerp(o.pos, stop.t));
          o.vel.set(0, 0, 0);
        }
        meetMine(o);
        return;
      }
      const td = stop ? stop.t : null;
      const d = sim.decoy;
      const meet = d && o.target === d ? segmentSphereHit(o.prev, o.pos, d.flight.position, DECOY_RADIUS + MISSILE_FUSE) : null;
      if (meet !== null) {
        emit({ type: 'ordnanceHit', targetId: null, pos: o.prev.clone().lerp(o.pos, meet) }); // it goes off on the decoy, which nothing hurts
        sim.ordnance.kill(o);
        return;
      }
      if (o.kind !== 'shell' && o.kind !== 'smoke') { // a mortar's shell and a smoke bomb fly over every ship
        _shot = o;
        _shotStop = td;
        _shotDone = false;
        if (o.kind === 'missile') eachMet(foesFor(o.owner, o.side), o.prev, o.pos, MISSILE_FUSE + o.fuse, 1, metOrdnance);
        else eachMet(foesFor(o.owner, o.side), o.prev, o.pos, o.fuse, HIT_SCALE, metOrdnance);
        if (_shotDone) return;
        const at = sim.traffic?.takeShot(o) ?? (sim.gangs && yourOwn(o) ? sim.gangs.takeShot(o, BURSTS.has(o.kind) || (o.rack && o.blast > 0)) : null); // a city's traffic, the rogues at work
        if (at) {
          _v.copy(at);
          if (goesOff(o, _v)) return;
          emit({ type: 'ordnanceHit', targetId: null, pos: _v.clone() });
          sim.ordnance.kill(o);
          return;
        }
      }
      const met = hitsTerrain(o.prev, o.pos, _v, null, ofYourGuns(o.owner, o.side ?? null), o.owner === 'enemy', o.clearOf);
      rouse(met, o.owner !== 'enemy');
      if (td !== null && (!met || o.prev.distanceTo(_v) > td * o.prev.distanceTo(o.pos))) {
        stopAt(stop.by, o.prev, o.pos, td, _v, o.damage, o.owner, o.source); // it goes off at the dome
        if (!goesOff(o, _v)) {
          emit({ type: 'ordnanceHit', targetId: null, pos: _v.clone() });
          sim.ordnance.kill(o);
        }
        return;
      }
      met?.struck?.(o); // a capital's plate or platform (see capitalguard.js)
      if (!met || goesOff(o, _v)) return;
      emit({ type: 'ordnanceHit', targetId: null, pos: _v.clone(), ...fizzles(o) });
      sim.ordnance.kill(o);
      const at = _v.clone(); // before a tank going up reuses the scratch vectors
      if (met.structure && o.owner === 'player') {
        const s = met.structure;
        markStructure(s, hurtStructure(s, o.damage, o.damageKind), at);
        breachTarget(s, o.breachFactor, o.breachTime, at);
      } else if ((met.satellite && o.owner === 'player') || met.litter) hurtRock(met, o.damage, o.owner === 'player', o.damageKind);
      if (o.kind === 'missile' && o.owner !== 'enemy') for (const e of sim.enemies) { // (one that strikes the ground over a digger reaches it)
        if (e.alive && e.under && e.flight.position.distanceTo(at) < DIGGER.shaken) heavily(() => hurt(e, o.damage, e.flight.position.clone(), _w.set(0, 1, 0), credit(o.owner), o.damageKind, o.source));
      }
    });
  }

  /** Whether a missile `o` of your side's met a destroyer's penetrating one in the air this step: it goes off on it, and both are gone. */
  function meetsPiercer(o) {
    for (const q of _hostile) {
      if (!q.active || !q.pierce || !against(q.side) || segmentSphereHit(o.prev, o.pos, q.pos, MISSILE_FUSE + SHOOT_REACH.missile) === null) continue;
      const at = q.pos.clone();
      sim.ordnance.shootDown(q);
      if (goesOff(o, at)) return true;
      emit({ type: 'ordnanceHit', targetId: null, pos: at });
      sim.ordnance.kill(o);
      return true;
    }
    return false;
  }

  /** Whether `p` is inside a wall of dust. */
  const stormy = (p) => inStorm(sim.hazards, terrain, p.x, p.y, p.z);

  /**
   * What the surface's hazard does to ships this step: a vent's fire burns every ship in it; a spout (or a tornado)
   * throws up and hurts a ship touching it, once a touch (SPOUT_AGAIN); a falling boulder hurts and knocks the first
   * ship it meets, and breaks; a gust shoves the player; a gas giant's bolt hurts every ship in it once. All untyped.
   */
  function weather(dt) {
    const h = sim.hazards;
    weatherOn(player, h, dt);
    for (const e of sim.enemies) weatherOn(e, h, dt);
    for (const w of sim.wing) weatherOn(w, h, dt);
    if (h.gust?.phase === 'blow' && player.alive) {
      player.flight.velocity.x += h.gust.dir[0] * GUST_PUSH * dt;
      player.flight.velocity.z += h.gust.dir[1] * GUST_PUSH * dt;
    }
  }

  /** What the hazard `h` does to `ship` this step (see weather). */
  function weatherOn(ship, h, dt) {
    if (!ship.alive || arriving(ship)) return; // a ship still jumping in is out of the weather
    const p = ship.flight.position, pad = ship.radius * COLLIDE_SCALE;
    if (inFire(h, p.x, p.y, p.z, pad)) burn(ship, GEYSER.dps * dt, _w.set(0, -1, 0));
    const spout = inSpout(h, p.x, p.y, p.z, pad);
    if (spout && sim.time >= ship.spoutAgain) {
      ship.spoutAgain = sim.time + SPOUT_AGAIN;
      const v = ship.flight.velocity, [lx, lz] = funnelLean(spout, Math.min(1, Math.max(0, (p.y - spout.y) / spout.funnel.height)));
      const ax = p.x - spout.x - lx, az = p.z - spout.z - lz, d = Math.hypot(ax, az) || 1;
      v.y = Math.max(v.y, 0) + SPOUT_LIFT;
      v.x += (-az / d) * SPOUT_LIFT / 2; // spun round the funnel
      v.z += (ax / d) * SPOUT_LIFT / 2;
      hurt(ship, SPOUT_HURT, p, _w.set(0, -1, 0), null); // heard as a hit
      emit({ type: 'spout', pos: p.clone() });
    }
    if (inBolt(h, p.x, p.z, pad) && !h.bolt.met.has(ship.id)) {
      h.bolt.met.add(ship.id);
      hurt(ship, BOLT.hurt, p, _w.set(0, -1, 0), null);
    }
    for (let i = h.boulders.length - 1; i >= 0; i--) {
      const b = h.boulders[i];
      if (b.pos.distanceTo(p) >= boulderRadius(b.life) + pad) continue;
      _w.copy(b.vel).normalize();
      ship.flight.velocity.addScaledVector(_w, BOULDER.knock);
      hurt(ship, BOULDER.hurt, b.pos.clone(), _w.negate(), null); // shown from where it came
      emit({ type: 'rockLand', pos: b.pos.clone() });
      h.boulders.splice(i, 1);
    }
  }

  /**
   * Rival `e`'s controls this step (see addRival): limp while stunned, else they think as a turned wingman hunts
   * (wing.js rivalThink) and fly as a wingman fights (wing.js wingControls), a fused one erratically.
   */
  function rivalControls(e, dt) {
    if (e.stun > 0) return STUNNED;
    if (e.dock) return dockControls(e, sim);
    const clock = e.erratic ? dt * e.erratic.pace : dt; // a fusion's mind at its pace, as aiControls runs one
    if (lastWatch?.foe === e && sim.mission.done) return STUNNED; // beaten, he lies to
    if (starFight?.foe === e) return starFight.controls(dt);
    rivalThink(e, sim, clock);
    const c = e.guarding ? postTurns(e, wingControls(e, sim, clock), sim.time) : wingControls(e, sim, clock);
    return e.erratic ? erraticControls(e.erratic, c, dt) : c;
  }

  /** A Switchblade's wings, once it has flown (see swing.js): folded in a bay from its mouth on, open in a siege lock, else as it is flown. */
  function swingWings(braking, dt) {
    const w = player.wings, f = player.flight;
    const held = player.landing ? 'folded' : running(player.ability, 'siegelock') ? 'open' : null;
    const cruise = playerParams.minSpeed + (tuning.maxSpeed * ship.speed * w.stats.open.speed - playerParams.minSpeed) * f.throttle;
    const move = stepWings(w, { held, boosting: f.boosting, braking, throttle: f.throttle, speed: f.velocity.length(), cruise }, dt);
    player.hitRadius = player.radius * wingsMul(w, 'size');
    if (move) emit({ type: 'wings', move, open: w.open });
  }

  function step(dt, controls) {
    if (sim.phase === 'warped') return; // the run has moved on to the next sector
    sim.time += dt;
    player.guard = Math.max(0, player.guard - dt);
    capitalOwn.step(dt);
    if (player.landing && !holdsAboard(player.landing.cap, sim.ship.side)) flingOut(true); // a capital fallen (its bar down) throws you out
    const opening = sim.opening !== null;
    if (opening) stepOpening(controls, dt);
    if (player.landing || opening) controls = stick(controls); // from the mouth on, the stick is the game's (and a press that skips the opening only skips it)
    else if (starFight) controls = starFight.eased(controls);
    refreshPlayerParams(player.cloaked, player.wings);
    if (sim.comboTimer > 0) {
      sim.comboTimer = Math.max(0, sim.comboTimer - dt);
      if (sim.comboTimer === 0) sim.combo = 1;
    }

    stepArrivals(dt); // first, so a ship takes its part on the step its arrival is up
    gasWorks?.step(sim.time);
    if (sim.worksGuard) stepWorksGuard(dt);
    floats?.step(sim.time, dt);
    crescents.step(dt);
    waveCruisers.step(dt);
    rogueCruisers.step(dt);
    rivalSat?.step(dt);
    sim.satBelow?.step(dt);
    stepCapitals(dt);
    guards?.step(dt);
    smallCraft?.step(dt);
    old?.guards.step(dt);
    old?.craft.step(dt);
    old?.ship.step(dt);
    stepFleets(dt); // before the enemies' controls, so a fighter breaking off for its bay flies for it this step
    stepBattle(dt); // so does a bomber on its run
    stepHome(dt); // and an ally of your capital's for its bay
    orders.step(); // what you sent out lifts off
    repairs?.step(dt);
    rescue.step(dt);
    stepStation(dt);
    openForYou(); // before you fly, so the door of the bay you are heading for is open as you reach it
    stepWells();
    if (sim.boss) countFighters(sim.boss);
    if (sim.hazards) for (const ev of stepHazards(sim.hazards, terrain, hazardRng, dt, player.alive ? player.flight.position : null, player.flight.velocity)) emit(ev);
    player.stormed = stormy(player.flight.position);
    if (cloud !== null && player.stormed) for (const o of sim.ordnance.homingOn(player, _lost)) o.target = null; // a missile already on its way loses you in a gas giant's cloud, for good (in a desert's dust it does not)
    if (sim.smoke) stepClouds(dt);
    if (sim.trail) stepWake(dt);
    sim.wreckCrews?.step(dt);
    sim.gangs?.step(dt);
    const ridden = hostsOf(sim.enemies, 'leech'); // a ship a leech rides (see latch.js) boosts to shake it off, and one a Tether holds to break free, unless stunned (a rider's host is limp, then the Bloom's)
    const reeled = new Set();
    for (const e of sim.enemies) if (e.ai?.held) reeled.add(e.ai.held);
    if (sim.boss?.ai?.grip?.held) reeled.add(sim.boss.ai.grip.held); // a prison barge's beam (bargefight.js)
    const shaking = (s, c) => ((ridden.has(s) || reeled.has(s)) && !(s.stun > 0) ? { ...c, boost: true } : c);
    stepSquads(dt);
    const crew = sim.capitals.length > 0 || sim.boss?.deck || sim.waveCruiser || sim.airfield || sim.shoreWaves || sim.fort ? sim.enemies.filter((e) => !e.idle) : sim.enemies; // who thinks, flies and fires this step (a list of its own over a fortress too: it launches in mid-step)
    const enemyControls = crew.map((e) => (arriving(e) ? holdCourse(e) : e.satBerth && !(e.stun > 0) ? rivalSat.controls(e) : e.lift ? liftControls(e) : (e.gang && sim.gangs.controls(e)) || shaking(e, e.role === 'rival' ? rivalControls(e, dt) : aiControls(e, sim, dt * (e.ai?.haste ?? 1), e.flying?.dodge ? dodgeControls : null))));
    if (sim.lead) stepTurns(sim, dt, hasPrey);
    const wingmenControls = sim.wing.map((w) => {
      if (arriving(w) || w.taxi) return holdCourse(w); // (taxi: one of the base's ships, on its way to its strip or from it)
      if (w.stun > 0) return STUNNED; // limp, a rider on it (see take)
      if (w.lift) return liftControls(w);
      if (w.dock) return dockControls(w, sim);
      const breakT = w.pilot?.breakT ?? 0, foe = w.mind.foe;
      (w.ofBase ? baseThink : think)(w, sim, wingRng, dt);
      if (w.mate && w.pilot) mateMoves(w, breakT, foe);
      const c = shaking(w, wingControls(w, sim, dt));
      return w.erratic ? erraticControls(w.erratic, c, dt) : c; // a fused one flies as a fusion
    });
    if (guide) for (const [ships, theirs] of [[crew, enemyControls], [sim.wing, wingmenControls]]) ships.forEach((s, i) => { if (!arriving(s)) theirs[i] = guide.lead(s, after(s, sim), sim, theirs[i]); });
    if (round) for (const [ships, theirs] of [[crew, enemyControls], [sim.wing, wingmenControls]]) ships.forEach((s, i) => { if (!arriving(s) && !s.taxi) theirs[i] = round.lead(s, sim, theirs[i]); });
    ward();
    waveCruisers.cover();

    if (player.alive && player.landing) stepLanding(dt);
    else if (player.alive) {
      // The player steers by aim direction; past the boundary the autopilot is pointed home.
      const f = player.flight;
      const rider = riderOnYou();
      if (rider) controls = drifted(controls, rider); // a rider on you pulls your aim off (and your guns' with it)
      const climbing = sim.dive?.turning === true, turned = climbing || player.outside;
      if (climbing) { // up out of a gas giant's depths, by itself; no siege lock holds it there
        controls = { ...controls, throttle: 1, brake: false };
        if (running(player.ability, 'siegelock')) endAbility();
      }
      const aimDir = climbing ? upward(f, _home) : player.outside ? homeward(f.position, _home) : controls.aimDir;
      const aimUp = turned ? upOf(f.quaternion, _homeUp) : controls.aimUp;
      _prevPos.copy(f.position);
      const fly = terrain ? stepAtmosphere : stepFlight, road = starFight?.jump; // (road: inside the jump, it carries you)
      road?.before();
      const held = siegeHolds(controls), brake = controls.brake === true; // a siege lock holds it where it stopped
      fly(f, { ...steerTo(f, aimDir, aimUp, undefined, terrain ? ATMOSPHERE.bank : undefined), throttle: held ? 0 : controls.throttle, boost: controls.boost && (!held || brake || f.boostLatch), brake }, dragged(player, playerParams), dt);
      road?.carries(_prevPos, brake, dt);
      pull(player, dt);
      keepInside(player, dt);
      if (held) pinAnchor();
      boardBay();
    }
    if (player.alive && player.wings) swingWings(controls.brake === true, dt);
    crew.forEach((e, i) => {
      if (anchored(e)) return;
      if (e.small && e.stun <= 0 && !arriving(e)) stepSmallGuns(e, smallMarks, dt, smallShot, OWN_SIDE[e.role]);
      const fly = terrain && !e.stats.creature && !e.stats.hovers ? stepAtmosphere : stepFlight; // creatures float, a warden hovers
      if (e.role === 'devilfish' && !arriving(e)) flyRay(e, dt); // by a rule of its own
      else if (e.role === 'greatgate' && !arriving(e)) flyGate(e, e.ai.at, dt); // …and so does this
      else fly(e.flight, enemyControls[i], flightOf(e), dt);
      pull(e, dt);
      keepInside(e, dt);
    });
    sim.wing.forEach((w, i) => {
      if (w.taxi) return sim.baseFight.ships.lead(w, dt);
      (terrain ? stepAtmosphere : stepFlight)(w.flight, wingmenControls[i], dragged(w, w.params), dt);
      w.flight.boost = w.params.boostMax; // a wingman's boost never runs out, so it can always catch up
      pull(w, dt);
      keepInside(w, dt);
    });
    stepFreighters(dt);
    mini()?.step(dt);
    sim.airfield?.step(dt);
    sim.yards?.step(dt);
    sim.shoreWaves?.step(dt);
    if (sim.convoy) driveConvoy(dt); // before the shots, so they meet the vehicles where they are now
    for (const e of sim.enemies) if (e.grounded && e.alive && e.ai.drive) stepDrive(e, sim, GROUND_SINK, dt);
    stepDecoy(dt);
    stepCloud(dt);
    stepSpores(dt);
    for (const e of sim.enemies) if (e.parts) turnParts(e, dt);
    if (sim.boss?.role === 'ghost') stepFalses(sim.boss, dt, falseIo);
    if (sim.boss?.role === 'devilfish') standRay(sim.boss);
    if (sim.boss?.role === 'greatgate') layGate(sim.boss);
    for (const e of sim.enemies) if (riding(e)) pin(e);
    if (sim.boss?.deck) stepDeck(sim.boss, sim, dt, deckIo);
    pinRiders();

    stepVeils(dt);
    stepConsumables(controls, dt); // before the guns, so an overcharge used now drives this step's shot
    const firing = player.alive && (controls.fire || filling(player)); // a Starfall's gun fires by itself
    stepPrimary(player.primary, firing, dt); // a ramped gun's spin or warmth, before its shot
    const shot = primaryShot(player.primary, tuning, primaryBoost(), ship);
    shot.pierce += surgePierce(player.ability, shot.damageKind); // a beam surge's energy shots go on through
    aimAtTarget(controls.aimDir, shot);
    if (trigger(player, firing && !starFight?.silenced, shot.period, dt)) {
      if (riderOnYou() && misfireRng.chance(RIDER_MISFIRE)) emit({ type: 'misfire', id: player.id }); // the rider jams the shot
      else firePrimary(shot);
    }
    crew.forEach((e, i) => {
      const c = enemyControls[i], kit = e.kit, gun = kitGun(e), fire = !e.disarmed && !(e.gang && sim.gangs.shuns(e)) && (aiGuns(e, sim, dt) ?? c.fire);
      if (kit?.glint > 0 && (e.stun > 0 || !(visible(sim, e) || e.star?.guess))) kit.glint = 0; // called off: stunned, or what it flies at unseen (see ai.js visible), unless it is the Starwake, which fires on where you were bound
      if (kit?.glint > 0 && (kit.glint -= dt) <= 0 && e.alive) fireEnemy(e, gun); // a rail slug, its glint over
      if (trigger(e, fire && e.plan.guns.length > 0 && !(kit?.glint > 0), gun ? gun.period : fireInterval(e), dt * (e.ai?.haste ?? 1))) { // a rail's next glint waits for its slug
        if (kit?.primary?.id === 'rail' && !gunGone(e, e.gunIndex % e.plan.guns.length)) {
          lightRails(e, kit.plan.glint ?? RAIL_GLINT);
        } else {
          fireEnemy(e, gun);
          if (e.stats.twin) fireEnemy(e, gun); // and its other barrel with it
        }
      }
      if (c.act && e.alive && !(e.disarmed && GUN_ACTS.has(c.act))) ACTS[c.act](e, dt);
      if (e.stats.lance && e.ai.mode === 'aim') traceAim(e);
      if (e.role === 'striker' && e.ai.mode === 'line') traceStrike(e);
      if (e.ai?.beam && e.ai.beam.mode !== 'idle' && e.alive) traceBeam(e);
      if (e.role === 'ovarch' && e.alive) {
        if (!(e.stun > 0)) stepAcid(e, dt, acidIo);
        stepSac(e, dt);
      }
      if (e.alive && ofPrism(e)) stepPrism(e, dt, prismIo);
      if (e.role === 'maelstrom' && e.alive && !arriving(e) && !(e.stun > 0)) stepMaelstrom(e, dt, maelstromIo);
      if (e.role === 'warden' && e.alive) tellOfWarden(e);
      if (e.role === 'gunner' && e.alive) tellOfGunner(e);
      if (e.role === 'grazer' && e.alive && e.ai.told !== (e.ai.mode === 'rise') && (e.ai.told = e.ai.mode === 'rise')) emit({ type: 'grazerRise', id: e.id, pos: e.flight.position.clone(), delay: GRAZER.lamps });
      if (e.role === 'beamtower' && e.ai.mode !== 'idle' && e.alive) traceTower(e);
    });
    wingmenControls.forEach((c, i) => { // the wing as it stood at the step's start (a wing called since flies next step)
      const w = sim.wing[i], gun = kitGun(w);
      if (w.guard) return fireGuard(w, c, gun, dt);
      if (trigger(w, c.fire, gun ? gun.period : 1 / (w.gun?.rate ?? WING_GUN.rate), dt) && w.alive) fireWing(w, c.aim, gun);
    });
    stepScreens(dt);
    stepSecondaries(controls, dt);
    stepEnemyKits(dt);
    stepWingKits(dt);
    stepCreatures(dt);
    stepRings(dt);
    if (player.alive && !player.unseen) sim.lastSeen.copy(player.flight.position); // before a cloak can start this step
    stepModules(controls, dt);
    stepAbility(controls, dt); // after the modules, so an attack pressed with the cloak breaks it
    stepBurns(dt);
    stepDrone(dt);
    sim.twoGuns?.step(dt, controls, player.primary.shot);
    pack.step(dt, controls.fire);
    batteries.step(dt);
    rack.step(dt);
    stepFlares(dt);

    stepDebrisField(dt); // these move rocks, hulks and debris before the shots move, so they meet them where they are now
    stepIntakes(dt);
    stepStrips(dt);
    stepWrecks(dt);
    stepClaims(dt); // the Bloom's growth rides the hulks as they drifted, and what rises is among the shots' foes this step
    for (const e of sim.enemies) if (e.alive && clamped(e)) e.flight.position.addVectors(e.ai.perch.pos, e.ai.seat); // a barbshell rides its perch where these moved it
    holdClamped(dt); // and a tractor clamp's ship hangs before the nose
    stepTethers(dt); // and a Tether's tractor reels in what it holds
    if (cranes) moveCranes(sim.time);
    if (gridMoved) {
      rebuildObstacleGrid();
      gridMoved = false;
    }
    stepFalling(dt);
    sim.projectiles.step(dt);
    sim.falseShots?.step(dt);
    stepBarrier(sim.projectiles); // a barrier stops what met it, before it can land
    pack.soakBolts();
    soakBolts();
    collideBolts();
    pullMissiles(); // before the pool homes, so a missile turns the step it comes in range
    capitalOwn.veil(); // …and one near your ark turns for nobody of yours
    sim.ordnance.step(dt, expireOrdnance);
    stepBarrier(sim.ordnance);
    soakOrdnance();
    collideOrdnance();
    if (sim.capitals.length) stepShellfire();
    detonateRammers();
    if (sim.domes.length) stepDomes(dt); // before the push off them: one back this step stands round no one of yours
    if (player.alive && !player.landing) collideTerrain(player, dt);
    sim.traffic?.step(player.alive && !player.landing && !arriving(player) ? player : null);
    stepContact();
    stepRam();
    if (terrain && cloud === null) stepLowFlight(dt); // (no ground to fly low over)
    for (const e of sim.enemies) if (e.alive && !anchored(e) && e !== sim.gangs?.bulk) collideTerrain(e, dt); // (the hauler flies a way laid clear)
    for (const w of sim.wing) if (w.alive && !w.taxi) collideTerrain(w, dt); // (one of the base's on its strip is let be: its way is laid clear of what stands)
    for (const f of sim.freighters) if (f.alive) collideTerrain(f, dt);
    if (sim.hazards) weather(dt);
    if (sim.dive) stepDepth(dt);
    if (sim.space) spaceEvents.step(dt);
    wreckInside?.step(dt);
    closeCalls.step();
    hatch();
    sim.groundFight?.step(dt);
    sim.landing?.step(dt); // after the enemies' loops, which what it brings would upset
    if (sim.boss) stepStay(sim.boss, dt);
    if (sim.boss?.split) for (const b of sim.boss.split.bodies) if (b.alive && b.dmg.staying) stepStay(b, dt);
    if (sim.boss?.role === 'stormfort') stepStorm(sim.boss, dt, stormIo);
    if (sim.boss?.role === 'devilfish') stepRay(sim.boss, dt, rayIo);
    if (sim.boss?.role === 'greatgate' && !arriving(sim.boss)) {
      stepGateBody(sim.boss, sim, dt, BOSS_PHASES.greatgate, gateIo);
      burnGate(sim.boss, dt, gateFightIo);
      if (sim.boss) stepGuns(sim.boss, sim, dt, attacking(sim.boss), gateFightIo);
    }
    if (sim.gateWreck) stepThrown(sim.gateWreck, dt, gateFightIo); // (one of its warships still on her way as it broke)
    if (sim.gateWreck && !sim.starwake?.wreck && stepWreck(sim.gateWreck, dt)) {
      emit({ type: 'greatgate', what: 'open', id: sim.gateWreck.id, pos: sim.gateWreck.flight.position.clone() });
      if (starFight?.waits) {
        entersFight(starFight.foe);
        starFight.begins();
      }
    }
    if (sim.boss?.role === 'organ') stepSound(sim.boss, dt, soundIo);
    if (sim.boss?.role === 'barge' && !arriving(sim.boss)) stepBarge(sim.boss, sim, dt, bargeIo);
    if (orphans.length > 0) stepOrphans();
    stepLines(sim.lines, dt, lineIo);
    stepRails(dt);
    if (sim.boss) stepSplit(sim.boss, dt); // after the enemies' loops, which its ships (and its own, leaving or back) would upset
    if (sim.swarm) { // after it: the boss's place is its drones' middle. Its drones drift on after it falls, till the last breaks up
      sim.swarm.step(dt);
      if (sim.swarm.spent) sim.swarm = null;
    }
    if (sim.boss) rebuildSockets(sim.boss);
    compactEnemies();
    stepBeacon(dt);
    for (const w of sim.wing) {
      if (!w.alive) continue;
      stepDamageable(w.dmg, dt);
      if (w.stun > 0) w.stun = Math.max(0, w.stun - dt);
    }
    for (const f of sim.freighters) if (f.alive) stepDamageable(f.dmg, dt);
    compactWing();

    if (player.alive) {
      stepDamageable(player.dmg, dt);
      if (player.dmg.shield >= player.dmg.shieldMax) player.novaArmed = true;
    }
    if (starFight) stepBreach(player.breach, dt);
    for (const e of sim.enemies) {
      stepDamageable(e.dmg, dt);
      if (e.dmg.staying?.part) stepStaying(e.dmg.staying, dt);
      stepBreach(e.breach, dt);
      if (e.stun > 0) e.stun = Math.max(0, e.stun - dt);
      if (e.jam > 0) e.jam = Math.max(0, e.jam - dt);
    }
    for (const s of sim.structures) if (s.alive) stepBreach(s.breach, dt);

    if (twist === 'salvage') driftSalvage(dt);
    stepPickups(dt);
    // Only a ship still alive at the end of its step warps: one that died crossing the ring stays dead.
    const through = sim.gate !== null && player.alive && !player.landing && crossesGate(_prevPos, player.flight.position);
    if (sim.gate?.lit && player.alive && !player.landing) gateMends(sim.gate, player.dmg, through ? 0 : player.flight.position.distanceTo(sim.gate.pos));
    if (through) {
      rescue.warped();
      for (const f of sim.freighters) if (f.alive && isCall(f)) freighterSafe(f); // a warp before its jump counts as safe (a convoy is through before the gate opens)
      if (sim.duel && !sim.duel.over) sim.duel.over = 'left'; // through the way out, the duel not decided
      sim.phase = 'warped';
      emit({ type: 'warp' });
      return;
    }
    direct(dt);
    aid.step();
    parley.step(dt);
    onAir.step(); // the other side answers what this step brought
    voyage?.step();
    sim.guardHelp?.step(dt);
  }

  // A city's traffic is planned round what stands by now (see citytraffic.js).
  if (terrain?.plan.biome === 'city' && !terrain.plan.land) {
    sim.traffic = createCityTraffic(sim, { emit, ram: (amount, dir) => hurt(player, amount * rammed(player), null, _w.copy(dir), null) });
  }
  if (sim.rogueCruiserDue === 'edge') {
    const dark = itsMemory.escapes ? null : edgeSpot();
    if (dark) callRogueCruiser(sector.number, { dark });
    else sim.rogueCruiserDue = 'raid'; // it comes back, or there is no clear place for it to lie: it comes with the raid instead
  }
  if (trapped) standSnare(); // last: its fighters come as any wave does, with the whole sim standing
  sim.ordnance.onOpen = (o) => emit({ type: 'missileOpens', pos: o.pos.clone(), dir: o.vel.clone().normalize(), friendly: !against(o.side) });
  sim.ordnance.onLeap = (o) => emit({ type: 'missileLeaps', pos: o.pos.clone() });
  sim.ordnance.onDown = (o, chained) => {
    if (chained) emit({ type: 'ordnanceHit', targetId: null, pos: o.pos.clone() });
    const boss = sim.boss, share = o.torpedo && boss?.alive && boss.id === o.source ? torpedoTears(boss, o) : 0;
    if (share > 0) tearHull(boss, 'player', o.pos, share);
  };
  return sim;
}
