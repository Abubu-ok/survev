// Server-side bot AI for offline mode.
// Bots are real players in the server Game (with a no-op socket); every tick we
// build an InputMsg for them and feed it through player.handleInput, the same path
// a human's inputs take, so they obey all the normal game rules.
//
// Bot level (1-10) scales reaction time, aim accuracy, target leading, aim turn speed,
// bullet dodging, healing discipline, looting priorities and tactical decisions.

import type { Client } from "../../../server/src/game/client.ts";
import type { Game } from "../../../server/src/game/game.ts";
import type { Group } from "../../../server/src/game/group.ts";
import type { Building } from "../../../server/src/game/objects/building.ts";
import type { Loot } from "../../../server/src/game/objects/loot.ts";
import type { Obstacle } from "../../../server/src/game/objects/obstacle.ts";
import type { Player } from "../../../server/src/game/objects/player.ts";
import type { Structure } from "../../../server/src/game/objects/structure.ts";
import { NoOpSocket } from "../../../server/src/game/socket.ts";
import type { BulletDef } from "../../../shared/defs/gameObjects/bulletDefs.ts";
import type { ExplosionDef } from "../../../shared/defs/gameObjects/explosionsDefs.ts";
import type { GunDef } from "../../../shared/defs/gameObjects/gunDefs.ts";
import type { MeleeDef } from "../../../shared/defs/gameObjects/meleeDefs.ts";
import { PerkProperties } from "../../../shared/defs/gameObjects/perkDefs.ts";
import type { ObstacleDef } from "../../../shared/defs/mapObjects/obstacles/obstacleDefs.ts";
import { WeaponTypeToDefs } from "../../../shared/defs/gameObjectDefs.ts";
import { Puzzles } from "../../../shared/defs/puzzles.ts";
import { GameObjectDefs, MapObjectDefs } from "../../../shared/defs/register.ts";
import { GameConfig, GasMode } from "../../../shared/gameConfig.ts";
import * as net from "../../../shared/net/net.ts";
import { ObjectType } from "../../../shared/net/objectSerializeFns.ts";
import { coldet } from "../../../shared/utils/coldet.ts";
import { collider } from "../../../shared/utils/collider.ts";
import { customizableItems } from "../../../shared/utils/loadout.ts";
import { math } from "../../../shared/utils/math.ts";
import { util } from "../../../shared/utils/util.ts";
import { v2, type Vec2 } from "../../../shared/utils/v2.ts";
import { CALM_MOOD_UNTIL, probAt, ProbBrain, type ProbRule } from "./probabilityBots.ts";
import { CUSTOM_TEAM } from "./workerConnection.ts";

const BOT_NAMES = [
    "Ace",
    "Blaze",
    "Bolt",
    "Cobra",
    "Comet",
    "Dash",
    "Echo",
    "Falcon",
    "Frost",
    "Ghost",
    "Hawk",
    "Jinx",
    "Kilo",
    "Lynx",
    "Mako",
    "Nova",
    "Onyx",
    "Pike",
    "Quill",
    "Raven",
    "Rex",
    "Rogue",
    "Sable",
    "Scout",
    "Shade",
    "Slate",
    "Spike",
    "Storm",
    "Talon",
    "Viper",
    "Volt",
    "Wolf",
    "Wren",
    "Zed",
    "Zephyr",
    "Jade",
    "Ember",
    "Flint",
    "Gale",
    "Ivy",
    "Dess",
    "FBI agent",
    // the odder ones
    "Gerald",
    "Toaster",
    "Mothman",
    "Grandma",
    "Kevin from HR",
    "Tax Evader",
    "Goose",
    "Crouton",
    "Lil Timmy",
    "Pickle",
    "Waffles",
    "Sock",
    "Barnacle",
    "Doug",
    "Sir Loots-a-lot",
    "Tofu",
    "Wet Sock",
    "Unpaid Intern",
    "Gravy",
    "Mr. Whiskers",
    "Bush Camper",
    "Lag",
    "404",
    "AFK",
    "Noodle",
    "Clippy",
    "Bean",
    "Dave",
    "Shrek Fan",
    "Pigeon",
    "Professor",
    "Mayo",
    "Swamp Thing",
    "Bigfoot",
    "Nugget",
    "Gremlin",
];

/** Turns up about once in 5000 bots (in roughly 1 full game in 60). */
const RARE_BOT_NAME = "poop";

/** Odd picks for a random bot: staff and award outfits, and a leader outfit with no faction to lead. */
const BOT_SKIP_OUTFITS = new Set(["outfitDev", "outfitMaintainer", "outfitEvent", "outfitPurpleLeader"]);

/** Every cosmetic a player can pick, by kind: each bot rolls a whole random loadout from these. */
const LOADOUT_POOL = (() => {
    const pool: Record<string, string[]> = { outfit: [], melee: [], heal_effect: [], boost_effect: [], emote: [] };
    for (const type of customizableItems()) {
        const def = GameObjectDefs.typeToDefSafe(type) as { type: string; teamId?: number } | undefined;
        // faction outfits only fit one team and the server swaps them for the plain outfit on any other
        if (!def || !pool[def.type] || (def.type === "outfit" && def.teamId)) continue;
        if (BOT_SKIP_OUTFITS.has(type)) continue;
        pool[def.type].push(type);
    }
    return pool;
})();

const { WeaponSlot, Input } = GameConfig;
const GUN_SLOTS = [WeaponSlot.Primary, WeaponSlot.Secondary];
const SCOPES = ["1xscope", "2xscope", "4xscope", "8xscope", "15xscope"];

/**
 * Bot mastery per level. Each row has one value per level, 1 → 10.
 *
 * The level only changes how well a bot fights; looting, exploring and staying out of the gas are the same
 * (the best) at every level.
 *
 * Rough intent:
 *   1-2  beginner: trigger-happy, fires fast but sprays all over the place, panics under fire, walks straight at you
 *   3-4  casual: heals, starts dodging and backing off when hurt, throws the odd grenade
 *   5-6  average: leads targets, swaps guns, uses cover, follows squad calls, flanks
 *   7-8  skilled: quick and accurate, dodges most shots, reads opponents, fights smart when outnumbered
 *   9-10 expert: near-instant reactions, tight aim, never flinches, full teamwork; 10 is meant to be hard
 *
 * The rows are spaced so each level beats the one below about 80% of the time in 1v1s with the same gear.
 * Levels 7-9 were then eased back a little towards level 6 (7 keeps 75% of its edge over 6, 8 keeps 80%,
 * 9 keeps 85%), so they're still a step up from 6 and from each other, just not as steep.
 * Levels 1-5 fire almost as fast as the rest and are held back by their aim (aimError, aimShake) instead. Levels 1-2
 * barely hit anything: two of them often can't finish each other in 45 seconds, but when one does, 2 beats 1 about
 * 3 times in 4 and 3 beats 2 about 4 times in 5 (measured with all the eases below, from 5 units apart: they don't
 * see much further).
 */
const LEVEL_TABLE = {
    // --- reflexes & aim ------------------------------------------------------
    /** seconds before reacting to a newly spotted enemy */
    reaction: [0.8, 0.7, 0.62, 0.56, 0.5, 0.45, 0.42, 0.36, 0.3, 0.18],
    /** seconds between decisions */
    thinkInterval: [1.2, 0.89, 0.7, 0.58, 0.47, 0.37, 0.33, 0.26, 0.21, 0.11],
    /** aim error radius (world units) at 10 units of distance */
    aimError: [34, 16, 12.5, 9.5, 7, 4.7, 3.2, 2.36, 1.76, 0.72],
    /**
     * shaky hands (radians): every shot goes off up to this far either side of where the bot means to aim. Beginners
     * spray fast but all over the place, experts put each shot where they want it
     */
    aimShake: [0.85, 0.5, 0.34, 0.22, 0.16, 0.09, 0.055, 0.035, 0.015, 0],
    /** 0..1, how well the bot leads moving targets */
    lead: [0, 0.012, 0.066, 0.14, 0.23, 0.32, 0.387, 0.496, 0.618, 0.83],
    /**
     * how far off (radians) its aim can still be when it pulls the trigger: beginners fire the moment the gun swings
     * their way, experts wait until it's on target
     */
    fireCone: [0.75, 0.68, 0.56, 0.44, 0.37, 0.32, 0.29, 0.27, 0.26, 0.25],
    /**
     * seconds of keeping a target in view for the aim to settle: the first shots at someone go wider, then it
     * tightens the longer the bot stays on them (breaking line of sight starts it over)
     */
    settleTime: [3, 2.7, 2.4, 2.1, 1.8, 1.5, 1.25, 1, 0.8, 0.6],
    /** max aim rotation speed (radians/sec) */
    turnSpeed: [3, 3.2, 3.5, 3.8, 4.2, 4.8, 5.5, 7.02, 10, 16],
    /** extra random delay between taps with semi-auto guns */
    tapDelay: [0.2, 0.19, 0.18, 0.17, 0.16, 0.15, 0.14, 0.12, 0.09, 0.046],
    /** 0..1 chance of standing still for the instant of a semi-auto shot at range (moving adds spread) */
    plantToShoot: [0, 0, 0, 0, 0, 0.021, 0.065, 0.188, 0.36, 0.67],
    /** 0..1 chance per decision of standing still while firing an automatic at range (tighter spread) */
    burstPlant: [0, 0, 0, 0, 0, 0.021, 0.053, 0.116, 0.207, 0.4],
    /** extra aim error (fraction) for a moment after getting hit: beginners panic, experts don't flinch */
    panic: [1.5, 1.25, 1.05, 0.94, 0.72, 0.53, 0.43, 0.33, 0.23, 0.09],
    /**
     * 0..1 chance of quickswitching after a shot from a slow gun (pump shotgun, bolt-action), from level 5 on
     * (see UNLOCK_LEVEL.quickSwap): level 5 often forgets, 10 never does
     */
    quickSwitch: [0, 0, 0, 0, 0.3, 0.44, 0.55, 0.67, 0.79, 0.95],
    /** seconds after the shot before the quickswitch: the later it comes, the less of the pump it skips */
    quickSwitchDelay: [0, 0, 0, 0, 0.34, 0.28, 0.228, 0.168, 0.117, 0.043],
    /** 0..1 chance per decision of freezing up in a fight and not shooting until the next decision */
    hesitation: [0.07, 0.055, 0.045, 0.035, 0.028, 0.02, 0.015, 0.01, 0.006, 0],
    /**
     * 0..1, how much the bot adapts its priorities to how things are going: its gear, how far into the game
     * it is, and whether it's been winning or losing its fights
     */
    adapt: [0, 0, 0.016, 0.089, 0.19, 0.31, 0.392, 0.518, 0.65, 0.85],
    /**
     * how far the bot notices enemies, as a share of what its scope shows (1 = the edge of a player's screen with
     * that scope; see viewRange). The same for every bot of a level (not one of QUIRK_STATS).
     */
    sight: [0.7, 0.8, 0.9, 1, 1, 1, 1, 1, 1, 1],
    /**
     * without a gun, how close an unarmed enemy has to be before the bot goes over and punches it out. Further off
     * it keeps looting (a gun from the next crate wins that fight outright) unless they come closer or hit it
     */
    brawlRange: [40, 26, 18, 14, 12, 11, 10, 9, 9, 8],

    // --- movement in fights --------------------------------------------------------
    /** 0..1 chance per check of noticing and sidestepping a bullet */
    dodge: [0, 0, 0, 0, 0.038, 0.09, 0.143, 0.242, 0.379, 0.67],
    /** 0..1 chance of noticing an enemy grenade and running */
    grenadeSense: [0, 0.012, 0.066, 0.14, 0.24, 0.34, 0.407, 0.516, 0.637, 0.84],
    /** how hard the bot strafes while shooting (0..1) */
    strafe: [0, 0.03, 0.14, 0.23, 0.34, 0.44, 0.5, 0.6, 0.7, 0.87],
    /** multiplier on time between strafe direction changes (lower = jukier) */
    strafePeriod: [2.8, 2.4, 2, 1.7, 1.5, 1.4, 1.25, 1.16, 0.98, 0.75],
    /** 0..1, how well the bot keeps its gun's ideal fighting distance */
    spacing: [0, 0.012, 0.066, 0.14, 0.23, 0.33, 0.412, 0.522, 0.628, 0.82],
    /** sideways zig-zag when rushing with melee */
    meleeZig: [0, 0, 0.008, 0.044, 0.095, 0.16, 0.205, 0.256, 0.304, 0.4],
    /**
     * 0..1, how well the bot keeps a melee swing on someone moving around it: how fast it turns to follow them
     * up close, how far ahead it aims for where they'll be when the hit lands, how quickly it corrects its aim,
     * and how much it swings at where they are rather than where it last had them (see meleeFollowLag).
     * Beginners swing where you were; experts stay glued to you.
     */
    meleeTrack: [0.02, 0.06, 0.13, 0.24, 0.38, 0.52, 0.65, 0.78, 0.9, 1],
    /**
     * seconds behind that a bot going in with melee is in following someone: it runs at where they were this long
     * ago, not where they are. Straight chases are the same at every level, but a sidestep, a juke or circling
     * round a beginner leaves it running past where you were; an expert turns with you.
     */
    meleeFollowLag: [1, 0.85, 0.7, 0.55, 0.4, 0.27, 0.17, 0.1, 0.05, 0.02],
    /** melee aim error (radians), drifting like the gun aim */
    meleeAimError: [2.2, 1.7, 1.3, 1, 0.79, 0.59, 0.47, 0.358, 0.259, 0.095],
    /** how far past its real reach the bot starts swinging (~1.1 is ideal: the hit lands a moment later) */
    meleeRangeJudge: [2.9, 2.5, 2.1, 1.9, 1.7, 1.6, 1.52, 1.44, 1.35, 1.2],
    /** extra random wait (seconds) before swinging again once the weapon is ready */
    swingDelay: [1, 0.94, 0.73, 0.58, 0.45, 0.31, 0.235, 0.174, 0.121, 0.044],
    /** where a throw lands, off by this fraction of the throw distance */
    throwError: [0.83, 0.66, 0.53, 0.44, 0.35, 0.27, 0.233, 0.19, 0.151, 0.078],
    /** 0..1, how well the bot cooks grenades so they blow up as they land instead of rolling around */
    cookSkill: [0, 0, 0, 0, 0.018, 0.12, 0.278, 0.44, 0.588, 0.83],
    /** 0..1 chance per decision of throwing when there's a good grenade opportunity */
    throwChance: [0, 0, 0, 0.016, 0.087, 0.17, 0.2, 0.234, 0.28, 0.37],
    /** 0..1 chance per decision of ducking behind nearby cover to reload or heal mid-fight */
    coverUse: [0, 0.012, 0.066, 0.14, 0.24, 0.34, 0.407, 0.508, 0.629, 0.83],
    /** 0..1, how readily the bot closes in on a hurt enemy when it's in better shape */
    rush: [0, 0, 0.008, 0.047, 0.11, 0.2, 0.275, 0.4, 0.523, 0.77],
    /** 0..1 chance of stepping back out of reach while its own swing recovers */
    meleeFootwork: [0, 0, 0, 0, 0.033, 0.08, 0.125, 0.192, 0.275, 0.44],

    // --- targeting -----------------------------------------------------------------
    /** how strongly the bot prefers weakened enemies */
    finisher: [0, 0.0024, 0.012, 0.019, 0.029, 0.041, 0.05, 0.0618, 0.0741, 0.096],
    /** how much the bot avoids wasting time on downed enemies when others are around */
    downedPenalty: [17, 16, 15, 14, 14, 13, 12, 11, 10, 8],
    /**
     * 0..1, how much the bot reads its opponents: their real armor and guns, picking the distance where its
     * own guns beat theirs, punishing reloads and heals, how many are in their squad, and grenades
     */
    counterplay: [0, 0, 0.008, 0.047, 0.11, 0.19, 0.258, 0.374, 0.505, 0.75],

    // --- survival --------------------------------------------------------------------
    /** health below which the bot heals when safe */
    healAt: [11, 17, 23, 30, 39, 49, 55, 61, 67, 76],
    /** health below which the bot disengages to heal (0 = fights to the death) */
    retreatAt: [0, 0, 0, 12, 18, 22, 24, 27, 29, 32],
    /** boost level the bot tops up to with soda/pills (0 = never uses boosts) */
    boostTarget: [0, 0, 0, 19, 31, 39, 44, 53, 59, 69],
    /** backs off below this health when outnumbered by one (0 = never) */
    outnumberedAt: [0, 0, 0, 10, 18, 32, 35, 38, 42, 48],
    /** backs off below this health when outnumbered by two or more (0 = never) */
    swarmedAt: [0, 0, 0, 16, 26, 47, 50, 53, 57, 63],
    /**
     * 0..1 chance of reacting to a hit from someone it can't see (a sniper out of view, a shooter in a bush):
     * gets out of their line of fire first instead of carrying on in the open
     */
    instinct: [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1],

    // --- looting (the same at every level: the level only sets how well a bot fights) --------
    /** how far the bot looks for loot */
    lootRange: [40, 40, 40, 40, 40, 40, 40, 40, 40, 40],
    /** how far the bot goes to break open crates */
    crateRange: [28, 28, 28, 28, 28, 28, 28, 28, 28, 28],

    // --- strategy ------------------------------------------------------------------------
    /**
     * 0..1, how well the bot carries out strategy, 10 perfect and 1 hopeless: how often it actually uses each of
     * its fight habits (see BATTLE, rolled each decision), how well its squad sizes up a fight before choosing
     * to push or hold, how quickly the squad re-plans, how well it hands out the squad roles, how patiently the
     * entry waits for the flankers, and how closely each bot sticks to its part of the plan. Not eased back by
     * SKILL_NERF, so level 10 really is perfect.
     */
    strategy: [0.05, 0.15, 0.25, 0.36, 0.47, 0.58, 0.68, 0.79, 0.9, 1],

    // --- teamwork ------------------------------------------------------------------------
    /** score bonus per teammate already shooting an enemy (focus fire) */
    focusFire: [0, 0, 0, 0, 0, 1, 2, 3, 4, 7],
    /** how far the bot goes to help a teammate's fight (0 = doesn't) */
    assistRange: [0, 0, 0, 19, 28, 32, 35, 38, 42, 48],
} as const;

/** How a bot sizes up the fight it's in, refreshed every decision (see readBattle). */
interface BattleRead {
    /** extra distance to keep (negative: get closer) */
    range: number;
    /** strafing harder (1 = normal) */
    strafe: number;
    /** added to the chance of using cover this decision */
    cover: number;
    /** added to how much it wants to chase someone out of sight */
    chase: number;
    /** come at a hidden enemy from the side instead of straight along their last position */
    flank: boolean;
    /** why, for debugging */
    why: string[];
}
const NO_READ: BattleRead = { range: 0, strafe: 1, cover: 0, chase: 0, flank: false, why: [] };

/**
 * Habits only the classic bots have (the probability bots' fights go by the rolls in probabilityBots.ts instead).
 * Backing off to reload and not being caught healing used to be here too, but without them probability bots walked
 * at people with an empty gun and finished their heals while being shot
 */
const CLASSIC_ONLY = new Set<string>(["hurtPass"]);

/** Fight habits (switches, for testing each one against the bots without it). */
const BATTLE = {
    /** aim settles while staying on one target (see settleTime) */
    settleAim: true,
    /** clearly losing the exchange right now, hurt and able to heal: back off before it's critical */
    loseTrade: true,
    /** no one in view but someone was a moment ago: keep the gun pointed where they were */
    watchDanger: true,
    preAim: true,
    lullReload: true,
    /** reloading close in: back off sideways until it's loaded instead of walking at them with an empty gun */
    reloadBackOff: true,
    /** caught mid heal by someone shooting us: put it away and fight back */
    healCancel: true,
    /** a fight likely: bandages (3s) over a medkit (6s) unless badly hurt, so we're not stuck healing when it starts */
    quickHeal: true,
    /** nothing happening: top up the other gun too, so a dry mag in the next fight has a loaded gun to swap to */
    reloadBoth: true,
    /** badly hurt, a fresh enemy who hasn't noticed us: leave them be and heal first (see fightToPass) */
    hurtPass: true,
    stutter: false,
    dryFeet: true,
    noPlantUnderFire: false,
    weave: true,
    finishSafe: true,
    shootRevivers: true,
    trade: false,
    /** keep an enemy with only a melee weapon (or no ammo) at gun range */
    kiteMelee: true,
    /** bolt-action: duck behind cover between shots, out again once it's ready */
    peekShoot: true,
    /** retreat away from every enemy we know about, not just the one we were fighting */
    retreatAll: true,
    /** someone running out of sight: head for where they're going, not where they were */
    intercept: true,
    /** pick the strafe direction that leans towards the nearest cover */
    strafeToCover: true,
    /**
     * top the gun up further in a lull right before pushing or chasing (off: tested worse at level 8, 4v4 squads,
     * the extra reloads got caught out when the enemy came back round the corner)
     */
    topUpPush: false,
    /** a shotgun against a rifle at range: wait at the corner instead of crossing open ground */
    shotgunCorner: true,
    /** a second enemy squad turned up: back off and use cover rather than fight both */
    thirdParty: true,
    /** a knocked enemy with friends close by: shoot it from range and the reviver, don't walk in */
    baitKnock: true,
    /**
     * hurt mid fight, before it's bad enough to retreat: get behind cover first, then heal there (off: tested worse
     * in 4v4 squads at levels 5 and 8, ducking out early took a gun out of the fight; badly hurt bots already
     * retreat to cover and only heal once out of sight)
     */
    coverHeal: false,
    /** empty, or low with cover a step away: reload on the way into cover and hold fire until it's done */
    coverReload: true,
};

/** Abilities that switch on from a given level. */
const UNLOCK_LEVEL = {
    /** picks up a downed teammate */
    revives: 1,
    /** sends pings and team emotes, answers teammates' "danger" pings */
    pings: 2,
    /** values loot by usefulness instead of just grabbing the closest item */
    smartLoot: 1,
    /** heads into the next safe zone before the gas starts closing */
    zoneAware: 1,
    /** tops up magazines whenever nothing is happening */
    topOffReload: 4,
    /** swaps to the other gun instead of reloading mid fight, and quickswitches between slow guns */
    quickSwap: 5,
    /** spreads around a target teammates are shooting */
    flanks: 5,
    /** runs with melee out when nobody's around (it's faster), drawing the gun when a threat shows up */
    holsters: 1,
    /** follows the squad's plan: push, hold, rotate together (see SquadStrategy); how well: the strategy stat */
    tactics: 1,
    /** lets other squads fight it out and pushes the weakened winner */
    ambush: 6,
    /** stays in to finish a nearly dead enemy instead of retreating */
    finishesKills: 7,
    /** throws frags and MIRVs at enemies hiding behind cover, camping or healing */
    throwsGrenades: 4,
    /** pops smoke to cover a retreat or a revive */
    throwsSmoke: 5,
    /** without a gun, facing someone who has one: drops the fist fight to dash for a gun on the ground */
    avoidsGunsUnarmed: 2,
} as const;

export const MIN_BOT_LEVEL = 1;
export const MAX_BOT_LEVEL = 10;

/** Aim error (radians) used to judge guns when looting: an expert's, since looting skill doesn't vary by level. */
const EXPERT_AIM_ERR = 0.28 / 20;

type LevelStats = { -readonly [K in keyof typeof LEVEL_TABLE]: number };
type Unlocks = { -readonly [K in keyof typeof UNLOCK_LEVEL]: boolean };

/** Everything a bot's level controls, read from the tables above. */
export type BotSkill = LevelStats & Unlocks & { level: number };

/**
 * Playstyles: how a bot likes to play, on top of how well it plays (its level). Each bot gets one at random, so a
 * lobby has a mix: some come straight at you, some pick you off from range, some keep their heads down and play
 * for the win, some go wherever the shooting is.
 */
export type PlayStyle = "balanced" | "rusher" | "marksman" | "survivor" | "hunter";

interface StyleDef {
    /** how common it is, relative to the others */
    weight: number;
    /** how much it values a gun at close, mid and long range (FIGHT_RANGES) when looting */
    ranges: [close: number, mid: number, long: number];
    /**
     * how much it likes close range guns (shotguns, SMGs) and long guns (DMRs, snipers) on top of what they do, in
     * percent of the loadout: what a gun does per second undersells a sniper's one big hit, for one
     */
    gunBias?: { close: number; long: number };
    /** extra distance it keeps in a gunfight (negative: gets closer); a third of it with a shotgun */
    range: number;
    /**
     * how readily it lets a fight it doesn't have to take go by (an enemy far off who hasn't noticed it), 0..1;
     * negative: keener on those than anyone
     */
    caution: number;
    /** added to how much it wants to chase someone out of sight */
    chase: number;
    /** added to how much it wants to go and find where the shooting is */
    hunt: number;
    /** added to how much it wants loot and crates */
    loot: number;
    /** added to how much it wants airdrops (where everyone goes) */
    airdrop: number;
    /** seconds earlier than anyone else it heads for the next safe zone */
    zoneEarly: number;
    /** how far off it hears gunfire, as a multiple */
    hearing: number;
    /** the squad job it's made for: more likely to get it */
    role?: SquadRole;
    /** what it changes about the level's stats */
    tweak?: (s: BotSkill) => void;
}

export const PLAY_STYLES: Record<PlayStyle, StyleDef> = {
    balanced: {
        weight: 3,
        ranges: [0.3, 0.4, 0.3],
        range: 0,
        caution: 0.3,
        chase: 0,
        hunt: 0,
        loot: 0,
        airdrop: 0,
        zoneEarly: 0,
        hearing: 1,
    },
    /** close range guns, goes in, chases, hardly ever backs off */
    rusher: {
        weight: 2,
        ranges: [0.55, 0.35, 0.1],
        gunBias: { close: 15, long: -15 },
        range: -4,
        caution: -0.4,
        chase: 12,
        hunt: 12,
        loot: -5,
        airdrop: 5,
        zoneEarly: 0,
        hearing: 1.2,
        role: "entry",
        tweak: (s) => {
            s.rush = Math.min(1, s.rush + 0.25);
            s.retreatAt *= 0.6;
            s.outnumberedAt *= 0.6;
            s.swarmedAt *= 0.75;
            s.brawlRange *= 1.5;
            s.meleeZig = Math.min(1, s.meleeZig + 0.1);
        },
    },
    /** long guns, keeps its distance, stands still for the shot, uses cover */
    marksman: {
        weight: 2,
        ranges: [0.1, 0.35, 0.55],
        gunBias: { close: -12, long: 20 },
        range: 6,
        caution: 0.4,
        chase: -8,
        hunt: 0,
        loot: 0,
        airdrop: 0,
        zoneEarly: 5,
        hearing: 1,
        role: "overwatch",
        tweak: (s) => {
            s.plantToShoot = Math.min(1, s.plantToShoot + 0.2);
            s.burstPlant = Math.min(1, s.burstPlant + 0.15);
            s.coverUse = Math.min(1, s.coverUse + 0.12);
            s.spacing = Math.min(1, s.spacing + 0.15);
            s.brawlRange *= 0.8;
        },
    },
    /** plays for the win: loots, picks its fights, backs off early, heals up, makes for the zone early */
    survivor: {
        weight: 2,
        ranges: [0.3, 0.4, 0.3],
        range: 3,
        caution: 1,
        chase: -15,
        hunt: -15,
        loot: 6,
        airdrop: -10,
        zoneEarly: 15,
        hearing: 1,
        role: "support",
        tweak: (s) => {
            s.retreatAt = s.retreatAt * 1.3 + 8;
            s.outnumberedAt += 8;
            s.swarmedAt += 8;
            s.healAt = Math.min(90, s.healAt + 8);
            if (s.boostTarget > 0) s.boostTarget = Math.min(100, s.boostTarget + 10);
            s.coverUse = Math.min(1, s.coverUse + 0.1);
            s.brawlRange *= 0.7;
        },
    },
    /** goes where the shooting is and finishes off whoever's left standing */
    hunter: {
        weight: 1,
        ranges: [0.3, 0.45, 0.25],
        range: 0,
        caution: 0,
        chase: 8,
        hunt: 20,
        loot: -3,
        airdrop: 8,
        zoneEarly: 0,
        hearing: 1.6,
        role: "flank",
        tweak: (s) => {
            s.finisher *= 1.8;
            s.rush = Math.min(1, s.rush + 0.1);
        },
    },
};

/** A playstyle at random, by how common each one is. */
export function randomPlayStyle(): PlayStyle {
    const styles = Object.keys(PLAY_STYLES) as PlayStyle[];
    let roll = Math.random() * styles.reduce((sum, s) => sum + PLAY_STYLES[s].weight, 0);
    for (const s of styles) {
        roll -= PLAY_STYLES[s].weight;
        if (roll < 0) return s;
    }
    return "balanced";
}

/**
 * Overall difficulty trim: every level plays this fraction of the way towards the level below it (level 1, already
 * the floor, is left alone). Keeps the levels in order while making all of them a little easier.
 */
const SKILL_NERF = 0.45;

/**
 * Stats that differ a little from bot to bot, so no two play quite alike even at the same level and style: each
 * bot gets its own multiplier on each of them (see randomQuirks). Probabilities stay within 0..1.
 */
const QUIRK_STATS = [
    "reaction",
    "aimError",
    "turnSpeed",
    "strafe",
    "healAt",
    "retreatAt",
    "coverUse",
    "throwChance",
    "finisher",
] as const;
type Quirks = Partial<Record<(typeof QUIRK_STATS)[number], number>>;
const PROBABILITY_STATS = new Set<string>(["strafe", "coverUse", "throwChance"]);

/** A bot's own quirks: up to 12% either way on each of QUIRK_STATS. */
export function randomQuirks(): Quirks {
    const q: Quirks = {};
    for (const key of QUIRK_STATS) q[key] = util.random(0.88, 1.12);
    return q;
}

function makeSkill(level: number, style: PlayStyle = "balanced", quirks?: Quirks): BotSkill {
    const lvl = math.clamp(Math.round(level), MIN_BOT_LEVEL, MAX_BOT_LEVEL);
    const skill = { level: lvl } as BotSkill;
    for (const key of Object.keys(LEVEL_TABLE) as Array<keyof typeof LEVEL_TABLE>) {
        const row = LEVEL_TABLE[key];
        const v = row[lvl - 1];
        skill[key] = lvl > 1 && key !== "strategy" ? v + (row[lvl - 2] - v) * SKILL_NERF : v;
    }
    for (const key of Object.keys(UNLOCK_LEVEL) as Array<keyof typeof UNLOCK_LEVEL>) {
        skill[key] = lvl >= UNLOCK_LEVEL[key];
    }
    PLAY_STYLES[style].tweak?.(skill);
    if (quirks) {
        for (const key of QUIRK_STATS) {
            const v = skill[key] * (quirks[key] ?? 1);
            skill[key] = PROBABILITY_STATS.has(key) ? Math.min(1, v) : v;
        }
    }
    return skill;
}

/** Has a loaded gun to hand (in a gun slot, so a weapon switch away). */
function isArmed(pl: Player): boolean {
    return GUN_SLOTS.some((slot) => !!gunDef(pl.weapons[slot].type) && readyAmmo(pl, slot) > 0);
}

/**
 * Rounds a gun can fire before it has to stop and reload: its mag, plus the backpack for an automatic with the
 * Lone Survivr's hidden Belt Fed perk (which keeps firing out of the backpack once the mag is dry).
 */
function readyAmmo(pl: Player, slot: number): number {
    const w = pl.weapons[slot];
    if (w.ammo > 0 || !pl.hasPerk("belt_fed")) return w.ammo;
    const def = gunDef(w.type);
    if (!def || def.fireMode !== "auto" || !pl.invManager.isValid(def.ammo)) return w.ammo;
    return pl.invManager.get(def.ammo);
}

function gunDef(type: string): GunDef | undefined {
    const def = GameObjectDefs.typeToDefSafe(type);
    return def?.type === "gun" ? (def as GunDef) : undefined;
}

/** Any gun that calls in an airdrop (flare gun, No.2 Mk.5, and their dual versions). */
function isFlareGun(type: string): boolean {
    return gunDef(type)?.ammo === "flare";
}

/** A Flag Man's flag (flag_red, flag_blue...): their melee, which never leaves their hands. */
function isFlag(type: string): boolean {
    return type.startsWith("flag_");
}

/**
 * How long a Flag Man bot takes to see that teammates nearby could use a rally: 2.5 seconds at level 1, 0.8 at
 * 4.5, 0.2 at 10.
 */
export function rallyDelayAt(level: number): number {
    return level <= 4.5 ? math.lerp((level - 1) / 3.5, 2.5, 0.8) : math.lerp((level - 4.5) / 5.5, 0.8, 0.2);
}

/** Guns that don't hurt anyone (the bugle, flare guns): never something to fight with. */
function isUtilityGun(type: string): boolean {
    return type === "bugle" || isFlareGun(type);
}

/** The player whose pings the whole team follows in faction modes. */
function isCommander(pl: Player): boolean {
    return pl.role === "leader" || pl.role === "captain";
}

/** Carries something a medic's healing aura can share. */
function hasMedicine(pl: Player): boolean {
    return (["healthkit", "bandage", "painkiller", "soda"] as const).some((i) => pl.invManager.has(i));
}

/** How a promoted bot plays its part of a squad plan, whatever guns it carries. */
const PROMOTED_SQUAD_ROLE: Record<string, SquadRole> = {
    leader: "support",
    captain: "support",
    medic: "support",
    bugler: "support",
    flag_man: "support",
    // hangs back behind the squad, ready to pick people up (a P30L isn't for leading the push)
    paramedic: "support",
    lieutenant: "overwatch",
    marksman: "overwatch",
    recon: "flank",
};

/** Roles marksmen go for first. */
const HIGH_VALUE_ROLES = new Set(["leader", "captain", "medic", "last_man", "lone_nukr"]);

/** The last two standing on a side: one Lone Survivr (armor and a machine gun), one Lone Nukr (explosives). */
const LONE_ROLES = new Set(["last_man", "lone_nukr"]);

/**
 * Cobalt: the order a squad fills its classes in (a gun to lead, someone to heal, someone to soak, then range,
 * explosives, speed), and how much a bot on its own likes each.
 */
const CLASS_ORDER = ["assault", "healer", "tank", "sniper", "demo", "scout"];
const SOLO_CLASS_WEIGHT: Record<string, number> = { assault: 3, tank: 3, sniper: 2, scout: 2, demo: 2, healer: 1 };

/** How far from a strobe its airstrike lands (three parallel bombing runs, 5 apart, about 40 long). */
const STROBE_RAD = 20;

/** An order from the commander to everyone on the team close enough to carry it out. */
interface TeamOrder {
    type: "attack" | "move" | "defend";
    pos: Vec2;
    from: Player;
    time: number;
    /** who's carrying it out (limited, so the whole team doesn't pile onto one spot) */
    takers: Set<Player>;
}

/** Somewhere a bot's role (or an order, or needing a medic) wants it to be. */
interface Duty {
    kind: "order" | "patient" | "medic" | "position";
    pos: Vec2;
    /** keeps heading for this player as they move */
    follow?: Player;
    /** close enough */
    near: number;
    /** once there, wait around instead of wandering off */
    stay: boolean;
    score: number;
}

function bulletDef(gun: GunDef): BulletDef | undefined {
    return GameObjectDefs.typeToDefSafe(gun.bulletType) as BulletDef | undefined;
}

/**
 * Expected damage per second a gun deals to a player `dist` away, worked out from its stats: bullet damage
 * and falloff, pellets, fire rate, reload downtime, and how much of its spread (plus the shooter's own aim
 * error, in radians) still lands on a player-sized target.
 */
export function gunDps(def: GunDef, dist: number, aimErr = 0.1, moving = true): number {
    return rawGunDps(def, dist, aimErr, moving) * gunCalibration(def);
}

/**
 * `gunDps` for a gun in this player's hands. Only differs for explosive rounds (USAS) with Hyperfragmentation, the
 * Lone Nukr's gun: there the blast and its shrapnel do nearly all the damage, and land without a direct hit.
 */
function gunDpsOf(pl: Player, def: GunDef, dist: number, aimErr = 0.1, moving = true): number {
    const bullet = def.toMouseHit && pl.hasPerk("amped_explosives") ? bulletDef(def) : undefined;
    const blast = GameObjectDefs.typeToDefSafe(bullet?.onHit ?? "") as ExplosionDef | undefined;
    if (!bullet || !blast) return gunDps(def, dist, aimErr, moving);
    if (dist > bullet.distance) return 0;
    const { shrapnelCountMult, shrapnelDamageMult } = PerkProperties.amped_explosives;
    const shrapnel = (GameObjectDefs.typeToDefSafe(blast.shrapnelType) as BulletDef | undefined)?.damage ?? 0;
    // (about a quarter of the shrapnel flies their way)
    const dmg = blast.damage + 0.25 * blast.shrapnelCount * shrapnelCountMult * shrapnel * shrapnelDamageMult;
    // how far off the shots land, against how far the blast reaches
    const off = dist * (math.deg2rad(def.shotSpread + (moving ? def.moveSpread : 0)) / 2 + aimErr) * 0.5;
    const hit = math.clamp(1 - off / blast.rad.max, 0.1, 1);
    const magTime = def.maxClip * def.fireDelay;
    return ((dmg * hit) / def.fireDelay) * (magTime / (magTime + def.reloadTime));
}

/**
 * How often each gun won in bot-vs-bot 1v1s (percent; ~3200 fights at level 7, random gun pairs, same armor,
 * 10-45 units apart on the real map). The stats-only estimate gets most guns right, but misses what bots
 * actually manage with them: bolt-action snipers are much worse than their numbers say (a missed shot is a
 * second and a half of nothing), and a few guns hit harder than their bullet stats suggest.
 */
const GUN_FIELD_WIN: Record<string, number> = {
    aek972: 88,
    scarssr: 86,
    m1014: 79,
    an94: 79,
    m249: 78,
    spas16: 75,
    m4a1: 74,
    garand: 73,
    l86: 66,
    barrett: 65,
    m39: 63,
    scorpion: 63,
    svd: 63,
    pkp: 63,
    imbel: 61,
    bar: 60,
    grozas: 60,
    qbb97: 60,
    mk12: 60,
    ash12: 59,
    vss: 59,
    scar: 58,
    famas: 57,
    ump9: 56,
    sw500: 54,
    dp28: 53,
    ak47: 49,
    deagle: 49,
    spas12: 48,
    mp5: 46,
    groza: 45,
    saiga: 44,
    hk416: 39,
    vector: 38,
    awc: 38,
    usas: 37,
    mac10: 33,
    m93r: 28,
    mp220: 28,
    m870: 28,
    scout_elite: 26,
    sv98: 25,
    blr: 21,
    m9: 19,
    glock: 18,
    mosin: 12,
    m1100: 11,
    ot38: 9,
};

let gunCalib: Map<GunDef, number> | undefined;

/**
 * Multiplier that brings a gun's stats-only estimate in line with how it actually did in bot fights: the
 * estimate is fitted to the measured win rates across all guns, and each gun is scaled to where its win
 * rate puts it. Guns that weren't measured (event guns, dual pistols) keep their stats-only estimate.
 */
function gunCalibration(gun: GunDef): number {
    if (!gunCalib) {
        gunCalib = new Map();
        const rows: Array<{ def: GunDef; raw: number; wr: number }> = [];
        for (const [t, wr] of Object.entries(GUN_FIELD_WIN)) {
            const def = gunDef(t);
            if (!def) continue;
            let raw = 0;
            for (const [d, w] of FIGHT_RANGES) raw += w * rawGunDps(def, d, 0.0625);
            rows.push({ def, raw, wr });
        }
        // least squares: raw ~ a + b * winRate
        const n = rows.length;
        const mx = rows.reduce((a, r) => a + r.wr, 0) / n;
        const my = rows.reduce((a, r) => a + r.raw, 0) / n;
        const b = rows.reduce((a, r) => a + (r.wr - mx) * (r.raw - my), 0)
            / Math.max(rows.reduce((a, r) => a + (r.wr - mx) ** 2, 0), 1e-6);
        const a = my - b * mx;
        for (const r of rows) {
            const target = Math.max(a + b * r.wr, 5);
            const k = math.clamp(target / Math.max(r.raw, 1), 0.3, 8);
            gunCalib.set(r.def, k);
            // dual pistols: same correction as the single one
            const dual = r.def.dualWieldType ? gunDef(r.def.dualWieldType) : undefined;
            if (dual) gunCalib.set(dual, k);
        }
    }
    return gunCalib.get(gun) ?? 1;
}

/** gunDps from the gun's stats alone (see gunDps). */
function rawGunDps(def: GunDef, dist: number, aimErr = 0.1, moving = true): number {
    const bullet = bulletDef(def);
    // launchers and novelty guns: bots can't make good use of them
    if (!bullet || def.projType || def.isLauncher || bullet.damage <= 0) return 0;
    if (dist > bullet.distance) return 0;
    const t = math.clamp(dist / bullet.distance, 0, 1);
    const dmg = bullet.damage * math.lerp(t, 1, bullet.falloff) * def.bulletCount;
    const burst = def.fireMode === "burst" ? (def.burstCount ?? 1) : 1;
    const cycle = def.fireDelay + (burst - 1) * (def.burstDelay ?? 0);
    const rate = burst / Math.max(cycle, 0.05);
    // slow enough guns have no spread at all (the recoil resets between shots)
    const spreadDeg = def.fireDelay >= def.recoilTime ? 0 : def.shotSpread + (moving ? def.moveSpread : 0);
    const half = math.deg2rad(spreadDeg) / 2 + aimErr;
    const hit = half <= 0 ? 1 : Math.min(1, Math.atan(1 / Math.max(dist, 1)) / half);
    const magTime = def.maxClip / rate;
    // guns that load a round at a time usually have a faster full reload when empty (the "alt" reload)
    const alt = def as GunDef & { maxReloadAlt?: number; reloadTimeAlt?: number };
    const reload = alt.maxReloadAlt && alt.reloadTimeAlt
        ? alt.reloadTimeAlt
        : def.maxReload < def.maxClip
        ? def.reloadTime * Math.ceil(def.maxClip / Math.max(def.maxReload, 1))
        : def.reloadTime;
    const sustained = dmg * hit * rate * (magTime / (magTime + reload));
    // fights are mostly won in the first moments, so hard-hitting single shots count for more than raw dps
    const opening = (dmg * hit * Math.min(def.maxClip, 1 + Math.floor(2 * rate))) / 2;
    return (sustained + opening) / 2;
}

/** Typical fighting distances and how often fights happen at each. */
/** How far (across most of the map) a bot will head for unopened loot when everything closer is done. */
const EXPLORE_FAR = 700;
/** exploring: a bunker or cellar container's extra pull, flat and per container left down there (up to 24) */
const BUNKER_BONUS = 15;
const BUNKER_SITE_MULT = 1.5;
/** a bunker this close (the walk there and across it) with at least this much left: go down before the crates up top */
const BUNKER_NEAR = 130;
const BUNKER_MIN_LEFT = 3;
/** the most that can add up to, for pruning */
const BUNKER_PULL = BUNKER_BONUS + 24 * BUNKER_SITE_MULT;
/** most a surface building's loot adds to a container's explore score (see buildingPull) */
const BUILDING_PULL_MAX = 6 + 6 * 2 + 4 * 4;
/** How long a change of plan takes to sink in, in seconds: 0.7 at level 1 down to 0.1 at level 10 (see chooseIntent) */
export function switchDelayAt(level: number): number {
    return math.lerp((math.clamp(level, 1, 10) - 1) / 9, 0.7, 0.1);
}
/** Shorter moves than this (out of 1) are standing still near enemies: see act */
const MOVE_DEADZONE = 0.2;

/** Buildings people go to look round whether or not anything is left in them: clubs, teahouses, mansions, banks. */
const LANDMARK_RE = /^(club|teahouse|teapavilion|mansion|bank)_\d/;
/** How far off a bot goes out of its way to one (see pickLandmark). */
const LANDMARK_RANGE = 110;
/** An enemy this close to us or a downed teammate (or being shot at all): no kneeling down to revive. */
const REVIVE_DANGER = 20;
/** Size of the squares players are sorted into, and how many players it takes to bother (see playersNear) */
const PLAYER_CELL = 32;
const PLAYER_GRID_MIN = 64;
/** how much further than crateRange we go for a container in a building that draws us at least BUILDING_DRAW */
const BUILDING_REACH = 1.45;
const BUILDING_DRAW = 14;

const FIGHT_RANGES: Array<[dist: number, weight: number]> = [[5, 0.3], [14, 0.4], [28, 0.3]];

const expertDpsCache = new WeakMap<GunDef, number[]>();
/** A gun's dps at each of FIGHT_RANGES in an expert's hands. Only depends on the gun, so worked out once. */
function expertDps(def: GunDef): number[] {
    let dps = expertDpsCache.get(def);
    if (!dps) {
        dps = FIGHT_RANGES.map(([d]) => gunDps(def, d, EXPERT_AIM_ERR));
        expertDpsCache.set(def, dps);
    }
    return dps;
}

/** How good a gun is overall (expected dps over typical fighting distances). */
export function gunRating(def: GunDef, aimErr = 0.1): number {
    let sum = 0;
    for (const [d, w] of FIGHT_RANGES) sum += w * gunDps(def, d, aimErr);
    return sum;
}

/**
 * Potato mode (the weapon that lands a kill turns into a random one of its kind): the overall rating a gun needs
 * to be worth keeping rather than trading in on the next kill. The top third of the guns a swap can give.
 */
let potatoKeep: number | undefined;
function potatoKeepRating(): number {
    if (potatoKeep === undefined) {
        const ratings = Object.entries(WeaponTypeToDefs.gun as Record<string, GunDef>)
            .filter(([type, def]) => !def.noPotatoSwap && !isUtilityGun(type))
            .map(([, def]) => gunRating(def))
            .sort((a, b) => a - b);
        potatoKeep = ratings[Math.floor(ratings.length * 0.67)] ?? Infinity;
    }
    return potatoKeep;
}

/**
 * How good a melee weapon is: damage per second, longer reach (hits from further away, a big deal in melee),
 * and a pan's bonus of blocking bullets on our back while a gun is out.
 */
export function meleeRating(type: string): number {
    const def = GameObjectDefs.typeToDefSafe(type) as MeleeDef | undefined;
    if (!def || def.type !== "melee" || !def.attack) return 0;
    const hits = def.attack.damageTimes.length || 1;
    const dps = (def.damage * hits) / Math.max(def.attack.cooldownTime, 0.1);
    const reach = def.attack.offset.x + def.attack.rad;
    const reflect = (def as MeleeDef & { reflectSurface?: unknown }).reflectSurface ? 25 : 0;
    return dps * Math.sqrt(reach / 2.25) + reflect;
}

/**
 * What each perk is worth to a bot (loot perks share one slot, so a new one replaces the old).
 * Some depend on what we carry, those are adjusted in `perkValue`.
 */
const PERK_VALUE: Record<string, number> = {
    steelskin: 35, // 45% less damage
    endless_ammo: 30,
    targeting: 25, // +25% damage
    gotw: 25, // health regen
    self_revive: 25,
    ap_rounds: 22, // armour piercing
    fabricate: 22, // free grenades
    splinter: 20,
    explosive: 20,
    firepower: 18,
    windwalk: 18,
    takedown: 18,
    combat_stims: 18,
    flak_jacket: 16,
    chambered: 15,
    high_velocity: 15,
    field_medic: 15,
    scavenger_adv: 15,
    scavenger: 12,
    lifeline: 12,
    martyrdom: 10,
    broken_arrow: 10,
    treat_9mm: 10,
    treat_12g: 10,
    treat_556: 10,
    treat_762: 10,
    treat_super: 14,
    halloween_mystery: 6, // could be anything
    rare_potato: 5,
    pirate: 5,
    inspiration: 5,
    final_bugle: 5,
    turkey_shoot: 5,
    tree_climbing: 3,
    trick_nothing: 0,
    trick_m9: 2,
    trick_size: -10, // bigger target
    trick_chatty: -5,
    trick_drain: -15,
    hunted: -30, // everyone can see us
};

/** Rotates `from` towards `to` by at most `maxAngle` radians. */
/** an angle difference brought into -PI..PI */
function wrapAngle(a: number): number {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
}

function obstacleDef(o: Obstacle): ObstacleDef | undefined {
    return MapObjectDefs.typeToDefSafe(o.type) as ObstacleDef | undefined;
}

/** Obstacles a bot can reasonably smash with its melee weapon (crates, wood, furniture...), never explosives. */
function isBreakable(o: Obstacle): boolean {
    if (o.dead || !o.destructible || o.isDoor || o.isButton) return false;
    const def = obstacleDef(o);
    if (!def || def.explosion || def.armorPlated || def.stonePlated) return false;
    // trees and walls take ages to punch through; walking around is faster. Thin glass is the exception
    // (a bunker's glass partition goes in a few swings, and is often the only way through)
    if (o.isTree || (o.isWall && o.health > 100)) return false;
    // breaks into something that still blocks the way (a window leaves its frame): no point smashing through
    if (def.destroyType) {
        const after = MapObjectDefs.typeToDefSafe(def.destroyType) as ObstacleDef | undefined;
        if (after?.type === "obstacle" && after.collidable) return false;
    }
    return o.health <= 200;
}

/**
 * Loot containers for someone carrying `melee`: armored crates (military crates) need an axe-like melee that
 * pierces armor, stone-plated ones a hammer; trees with loot are worth chopping too.
 */
function isLootContainerFor(o: Obstacle, melee: MeleeDef | undefined): boolean {
    if (isLootContainer(o)) return true;
    if (o.dead || !o.destructible || o.isDoor || o.isButton || o.isWall) return false;
    const def = obstacleDef(o);
    if (!def?.loot.length || def.explosion) return false;
    if (def.armorPlated && !melee?.armorPiercing) return false;
    if (def.stonePlated && !melee?.stonePiercing) return false;
    if (!def.armorPlated && !def.stonePlated && !o.isTree) return false;
    return o.health <= 260;
}

/** Breakable obstacles that drop loot when destroyed. */
/** What a loot drop counts as, for weighing up containers. */
type LootKind = "guns" | "ammo" | "scopes" | "armor" | "packs" | "medical" | "throwables" | "melee" | "other";

const ITEM_KIND: Record<string, LootKind> = {
    gun: "guns",
    ammo: "ammo",
    scope: "scopes",
    helmet: "armor",
    chest: "armor",
    backpack: "packs",
    heal: "medical",
    boost: "medical",
    throwable: "throwables",
    melee: "melee",
};

const containerProfiles = new WeakMap<object, Map<string, Partial<Record<LootKind, number>>>>();

/**
 * What a container usually drops, worked out from the map's loot tables: the expected number of guns,
 * armor pieces, heals... (a crate is one random item, a chest three or four, a gun locker mostly guns).
 */
function containerProfile(
    lootTable: Record<string, Array<{ name: string; count: number; weight: number }>>,
    type: string,
): Partial<Record<LootKind, number>> {
    let cache = containerProfiles.get(lootTable);
    if (!cache) {
        cache = new Map();
        containerProfiles.set(lootTable, cache);
    }
    const hit = cache.get(type);
    if (hit) return hit;
    const out: Partial<Record<LootKind, number>> = {};
    const add = (kind: LootKind, n: number) => (out[kind] = (out[kind] ?? 0) + n);
    // spreads `n` expected drops from a tier over what that tier holds
    const spread = (tier: string, n: number, depth: number) => {
        const rows = lootTable[tier];
        if (!rows || depth > 4) return;
        const total = rows.reduce((a, r) => a + r.weight, 0);
        if (total <= 0) return;
        for (const r of rows) {
            const share = (n * r.weight) / total;
            if (lootTable[r.name]) spread(r.name, share * Math.max(r.count, 1), depth + 1);
            else if (r.name) add(ITEM_KIND[GameObjectDefs.typeToDefSafe(r.name)?.type ?? ""] ?? "other", share);
        }
    };
    const def = MapObjectDefs.typeToDefSafe(type) as
        | { loot?: Array<{ tier?: string; min?: number; max?: number; type?: string; count?: number }> }
        | undefined;
    for (const l of def?.loot ?? []) {
        if (l.tier) spread(l.tier, ((l.min ?? 1) + (l.max ?? 1)) / 2, 0);
        else if (l.type) add(ITEM_KIND[GameObjectDefs.typeToDefSafe(l.type)?.type ?? ""] ?? "other", l.count ?? 1);
    }
    cache.set(type, out);
    return out;
}

export function isLootContainer(o: Obstacle): boolean {
    if (!isBreakable(o) && !isAirdropLoot(o)) return false;
    return (obstacleDef(o)?.loot.length ?? 0) > 0;
}

/** What each airdrop crate turns into once unlocked: tough crates packed with the best loot on the map. */
let openedAirdropTypes: Set<string> | undefined;

/** An unlocked airdrop: worth breaking open even though it takes a while. */
function isAirdropLoot(o: Obstacle): boolean {
    if (!openedAirdropTypes) {
        openedAirdropTypes = new Set();
        for (const type of MapObjectDefs.getAllTypes()) {
            const def = MapObjectDefs.typeToDefSafe(type) as (ObstacleDef & { airdropCrate?: boolean }) | undefined;
            if (def?.airdropCrate && def.destroyType) openedAirdropTypes.add(def.destroyType);
        }
    }
    return !o.dead && o.destructible && openedAirdropTypes.has(o.type);
}

// ----------------------------------------------------------------------
// Local grid pathfinding (A*) around the bot
// ----------------------------------------------------------------------

/** A fixed 0..1 number for this player and key: the same every time it's asked, different per player. */
function hash01(id: number, key: string): number {
    let h = 2166136261 ^ id;
    for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

/** Roughly normal (mean 0, spread about 1). */
function wobble(): number {
    return (Math.random() + Math.random() + Math.random() + Math.random() - 2) * 1.7;
}

function centroid(points: Vec2[]): Vec2 {
    const c = v2.create(0, 0);
    for (const pt of points) {
        c.x += pt.x;
        c.y += pt.y;
    }
    return points.length ? v2.div(c, points.length) : c;
}

function gearTier(item: string): number {
    const m = /(\d+)/.exec(item);
    return item && m ? Number(m[1]) : 0;
}

/**
 * Share of incoming damage a player actually takes, worked out the way the game applies it: chest armor on
 * body shots, the helmet fully on headshots and partly on body shots, damage perks on top.
 */
function damageTaken(pl: Player, explosion = false): number {
    const reduction = (type: string) =>
        (GameObjectDefs.typeToDefSafe(type) as { damageReduction?: number } | undefined)?.damageReduction ?? 0;
    const chest = reduction(pl.chest);
    const helmet = reduction(pl.helmet);
    let perks = 1;
    if (pl.hasPerk("steelskin")) perks *= 0.55;
    if (pl.hasPerk("flak_jacket")) perks *= explosion ? 0.1 : 0.9;
    if (explosion) return perks * (1 - chest) * (1 - helmet * 0.3);
    // headshots: chance from the game config, typical gun multiplier of 2
    const head = GameConfig.player.headshotChance;
    const taken = (1 - head) * (1 - chest) * (1 - helmet * 0.3) + head * 2 * (1 - helmet);
    return (perks * taken) / (1 - head + head * 2);
}

/** Health counting armor: how much raw damage it takes to knock this player down. */
function effectiveHp(pl: Player): number {
    return pl.health / Math.max(damageTaken(pl), 0.05);
}

/** Damage per second a player's best loaded gun deals at a distance (melee if they're on top of us). */
function threatAt(pl: Player, dist: number, aimErr: number): number {
    let best = 0;
    for (const slot of GUN_SLOTS) {
        const w = pl.weapons[slot];
        const def = gunDef(w.type);
        if (!def) continue;
        const reserve = pl.invManager.isValid(def.ammo) ? pl.invManager.get(def.ammo) : 0;
        if (w.ammo <= 0 && reserve <= 0 && !def.ammoInfinite) continue;
        best = Math.max(best, gunDpsOf(pl, def, dist, aimErr));
    }
    if (dist < 3.5) best = Math.max(best, 30); // a melee hit lands every half second or so
    return best;
}

/** Typical fighting strength of a gun-holding player (for scaling power, a decent AR's worth). */
const REF_RATING = 55;

/**
 * Fighting strength of a player, for sizing up fights. `knowledge` (0..1, the bot's counterplay) blends a
 * rough read (health, a bit for armor, armed or not) into a real one: effective health through their actual
 * armor and perks, times how hard their guns hit.
 */
function playerPower(pl: Player, knowledge = 0): number {
    if (pl.downed) return 0.15;
    const armed = GUN_SLOTS.some((s) => gunDef(pl.weapons[s].type) && readyAmmo(pl, s) > 0);
    const armor = 1 + 0.12 * (gearTier(pl.helmet) + gearTier(pl.chest));
    const rough = (pl.health / 100) * armor * (armed ? 1 : 0.35);
    if (knowledge <= 0) return rough;
    let rating = 0;
    for (const slot of GUN_SLOTS) {
        const def = gunDef(pl.weapons[slot].type);
        if (def && readyAmmo(pl, slot) > 0) rating = Math.max(rating, gunRating(def));
    }
    const guns = rating > 0 ? math.clamp(Math.sqrt(rating / REF_RATING), 0.6, 1.4) : 0.35;
    // armor counted at its square root: the ratios this feeds were set with the rough read's scale
    const real = (pl.health / 100) / Math.sqrt(damageTaken(pl)) * guns;
    return math.lerp(knowledge, rough, real);
}

/** The squad role a loadout suits best. */
function roleFor(pl: Player): SquadRole {
    let role: SquadRole = "entry";
    for (const slot of GUN_SLOTS) {
        const def = gunDef(pl.weapons[slot].type);
        if (!def) continue;
        if (def.bulletCount > 1) return "entry"; // shotgun: always the one going in
        const range = bulletDef(def)?.distance ?? 100;
        if (def.fireMode === "single" && range >= 300) role = "overwatch";
        else if (range > 100 && role === "entry") role = "flank";
    }
    return role;
}

const NAV_CELL = 1.25;
const NAV_HALF = 26;
const NAV_SIZE = NAV_HALF * 2 + 1;
const NAV_CELLS = NAV_SIZE * NAV_SIZE;
const NAV_MAX_EXPANSIONS = 2600;
/** extra path cost of walking through a breakable obstacle (we have to smash it first) */
const NAV_BREAK_COST = 6;
/** the 8 steps to a neighbouring cell: x, y and length (separate lists: unpacking [x, y, cost] each step was slow) */
const NAV_DX = [1, -1, 0, 0, 1, 1, -1, -1];
const NAV_DY = [0, 0, 1, -1, 1, -1, 1, -1];
const NAV_COST = [1, 1, 1, 1, Math.SQRT2, Math.SQRT2, Math.SQRT2, Math.SQRT2];

// shared scratch buffers: planning is synchronous so every bot can reuse them
/** cells per side of a planner bucket, and buckets per side of the grid */
const NAV_BUCKET = 4;
const NAV_BUCKETS = Math.ceil(NAV_SIZE / NAV_BUCKET);
const navBuckets: Obstacle[][] = Array.from({ length: NAV_BUCKETS * NAV_BUCKETS }, () => []);
const navState = new Uint8Array(NAV_CELLS); // 0 unknown, 1 free, 2 blocked, 3 breakable, 4 water
/** extra cost per step through water (players are 25% slower there) */
const NAV_WATER_COST = 0.35;
const navG = new Float32Array(NAV_CELLS);
const navFrom = new Int32Array(NAV_CELLS);
const navClosed = new Uint8Array(NAV_CELLS);
const heapIds: number[] = [];
const heapKeys: number[] = [];

function heapPush(id: number, key: number) {
    let i = heapIds.length;
    heapIds.push(id);
    heapKeys.push(key);
    while (i > 0) {
        const parent = (i - 1) >> 1;
        if (heapKeys[parent] <= key) break;
        heapIds[i] = heapIds[parent];
        heapKeys[i] = heapKeys[parent];
        i = parent;
    }
    heapIds[i] = id;
    heapKeys[i] = key;
}

function heapPop(): number {
    const top = heapIds[0];
    const lastId = heapIds.pop()!;
    const lastKey = heapKeys.pop()!;
    const n = heapIds.length;
    if (n > 0) {
        let i = 0;
        while (true) {
            let child = i * 2 + 1;
            if (child >= n) break;
            if (child + 1 < n && heapKeys[child + 1] < heapKeys[child]) child++;
            if (heapKeys[child] >= lastKey) break;
            heapIds[i] = heapIds[child];
            heapKeys[i] = heapKeys[child];
            i = child;
        }
        heapIds[i] = lastId;
        heapKeys[i] = lastKey;
    }
    return top;
}

// ----------------------------------------------------------------------
// Loot ownership: who a piece of loot "belongs" to, so bots don't steal it
// ----------------------------------------------------------------------

interface LootClaim {
    owner: Player;
    until: number;
}

/**
 * Tracks who each newly spawned piece of loot belongs to:
 *  - items a player dropped, or that came out of something they broke, belong to them
 *  - a dead player's items belong to whoever killed them
 * Claims last a minute and end early when the owner dies or walks away.
 */
export class LootClaims {
    time = 0;
    private scanTimer = 0;
    private seen = new WeakSet<Loot>();
    private claims = new WeakMap<Loot, LootClaim>();
    private deadSeen = new WeakSet<Player>();
    private deaths: Array<{ pos: Vec2; layer: number; killer?: Player; time: number }> = [];
    /** spots where a bot is about to drop something for a teammate */
    private reservations: Array<{ pos: Vec2; layer: number; owner: Player; until: number }> = [];
    private initialized = false;

    /** Loot appearing at `pos` in the next moment belongs to `owner` (used when bots hand items over). */
    reserve(pos: Vec2, layer: number, owner: Player) {
        this.reservations.push({ pos: v2.copy(pos), layer, owner, until: this.time + 1 });
    }

    constructor(readonly game: Game) {}

    private lootCells?: { at: number; cols: number; rows: number; cells: Loot[][]; used: number[] };
    /**
     * The loot lying in the 16-unit squares around a circle, like game.grid.intersectCollider but without every wall
     * and tree in between (check the distance yourself). Sorted out again every tenth of a second, since loot gets pushed about.
     */
    lootNear(pos: Vec2, range: number): Loot[] {
        let g = this.lootCells;
        if (!g) {
            const cols = Math.ceil(this.game.map.width / 16) + 1;
            const rows = Math.ceil(this.game.map.height / 16) + 1;
            g = this.lootCells = { at: -1, cols, rows, cells: Array.from({ length: cols * rows }, () => []), used: [] };
        }
        // (loot hardly moves: a tenth of a second out of date is fine, and new drops are in by the next look)
        if (this.time - g.at >= 0.1 || this.time < g.at) {
            g.at = this.time;
            // (only the squares that had loot need emptying: most of the map has none)
            for (const i of g.used) g.cells[i].length = 0;
            g.used.length = 0;
            for (const loot of this.game.lootBarn.loots) {
                if (loot.destroyed) continue;
                const x = math.clamp(Math.floor(loot.pos.x / 16), 0, g.cols - 1);
                const y = math.clamp(Math.floor(loot.pos.y / 16), 0, g.rows - 1);
                const cell = g.cells[y * g.cols + x];
                if (!cell.length) g.used.push(y * g.cols + x);
                cell.push(loot);
            }
        }
        const out: Loot[] = [];
        const x0 = math.clamp(Math.floor((pos.x - range) / 16), 0, g.cols - 1);
        const x1 = math.clamp(Math.floor((pos.x + range) / 16), 0, g.cols - 1);
        const y0 = math.clamp(Math.floor((pos.y - range) / 16), 0, g.rows - 1);
        const y1 = math.clamp(Math.floor((pos.y + range) / 16), 0, g.rows - 1);
        for (let y = y0; y <= y1; y++) {
            for (let x = x0; x <= x1; x++) {
                for (const loot of g.cells[y * g.cols + x]) out.push(loot);
            }
        }
        return out;
    }

    update(dt: number) {
        this.time += dt;
        this.scanTimer -= dt;
        if (this.scanTimer > 0 && !this.reservations.length) return;
        this.scanTimer = 0.05;

        for (const p of this.game.playerBarn.players) {
            if (!p.dead || this.deadSeen.has(p)) continue;
            this.deadSeen.add(p);
            const killer = p.killedBy && p.killedBy !== p ? p.killedBy : p.downedBy;
            this.deaths.push({ pos: v2.copy(p.pos), layer: p.layer, killer, time: this.time });
        }
        this.deaths = this.deaths.filter((d) => this.time - d.time < 3);

        for (const loot of this.game.lootBarn.loots) {
            if (this.seen.has(loot)) continue;
            this.seen.add(loot);
            // loot that was on the map from the start belongs to nobody
            if (!this.initialized || loot.destroyed) continue;
            const owner = this.findOwner(loot);
            if (owner) this.claims.set(loot, { owner, until: this.time + 60 });
        }
        this.initialized = true;
    }

    private findOwner(loot: Loot): Player | undefined {
        this.reservations = this.reservations.filter((r) => r.until > this.time);
        for (const r of this.reservations) {
            if (util.sameLayer(r.layer, loot.layer) && v2.distance(r.pos, loot.pos) < 5) return r.owner;
        }
        if (loot.ownerId) {
            const obj = this.game.objectRegister.getById(loot.ownerId);
            if (obj?.__type === ObjectType.Player) return obj;
        }
        // a dead player's stuff goes to their killer
        for (const d of this.deaths) {
            if (util.sameLayer(d.layer, loot.layer) && v2.distance(d.pos, loot.pos) < 6) {
                return d.killer && !d.killer.dead ? d.killer : undefined;
            }
        }
        // whoever is standing right there dropped it or broke open the crate it came from
        let best: Player | undefined;
        let bestDist = 7;
        for (const p of this.game.playerBarn.livingPlayers) {
            if (!util.sameLayer(p.layer, loot.layer)) continue;
            const d = v2.distance(p.pos, loot.pos);
            if (d < bestDist) {
                bestDist = d;
                best = p;
            }
        }
        return best;
    }

    ownerOf(loot: Loot): Player | undefined {
        const claim = this.claims.get(loot);
        if (!claim) return undefined;
        const owner = claim.owner;
        if (this.time > claim.until || owner.dead || owner.disconnected || v2.distance(owner.pos, loot.pos) > 35) {
            this.claims.delete(loot);
            return undefined;
        }
        return owner;
    }
}

// ----------------------------------------------------------------------
// Squad communication: pings, emotes, shared enemy sightings, focus fire
// ----------------------------------------------------------------------

type CallType = "danger" | "coming" | "help" | "medical" | "ammo";

interface SquadCall {
    id: number;
    type: CallType;
    pos: Vec2;
    from: Player;
    time: number;
    /** the bot that answered it (for requests only one teammate should handle) */
    handledBy?: Player;
}

interface Sighting {
    enemy: Player;
    pos: Vec2;
    time: number;
    by: Player;
}

/**
 * What a squad is doing as a team. One bot per squad (the planner) re-decides about once a second and
 * the others read it, so the squad commits to the same plan instead of every bot doing its own thing.
 *   loot   - nothing going on: gear up near each other
 *   rotate - the gas will close on us before long: move into the next zone together, no detours
 *   engage - an even fight: everyone fights as usual but focuses the same enemy
 *   push   - we're stronger (more people, more health, one of them is knocked): converge on one
 *            enemy from several sides at once
 *   hold   - we're clearly weaker, or a teammate is down: stay together around the anchor (beside and
 *            behind it, not out in front) and don't chase, so the downed one can be picked up
 *   ambush - an enemy squad is busy fighting someone else: wait just out of their way, then push
 *            whoever comes out of it weakened
 */
export type SquadStrategy = "loot" | "rotate" | "engage" | "push" | "hold" | "ambush";

/**
 * How a bot plays a push: entry goes straight in, flankers swing around the side, overwatch hangs back,
 * support stays behind the fight to pick up whoever goes down (and covers it with smoke).
 */
export type SquadRole = "entry" | "flank" | "overwatch" | "support";

export interface SquadPlan {
    strategy: SquadStrategy;
    /** when the squad switched to this strategy */
    since: number;
    /** when the planner last refreshed it */
    updated: number;
    planner: Player;
    /** where it's happening: the enemy, the hold anchor or the rotation spot */
    pos: Vec2;
    /** the enemy we're pushing / waiting on */
    target?: Player;
    /** hold: the teammate we're grouping around */
    anchor?: Player;
    /** hold: where the threat is */
    threat?: Vec2;
    roles: Map<Player, SquadRole>;
    /** which side each flanker swings around: -1 or 1 (0 for everyone else) */
    sides: Map<Player, number>;
}

const PING_TO_CALL: Record<string, CallType> = {
    ping_danger: "danger",
    ping_coming: "coming",
    ping_help: "help",
    emote_medical: "medical",
};

/**
 * Everything squads share: pings and team emotes (from humans and bots alike), where
 * teammates have seen enemies, and who each bot is shooting at.
 */
/** Ids given up on for a while: each repeat failure waits longer before trying again. */
class IgnoreList {
    private until = new Map<number, number>();
    private fails = new Map<number, number>();
    constructor(private clock: () => number) {}
    add(id: number) {
        const n = (this.fails.get(id) ?? 0) + 1;
        this.fails.set(id, n);
        this.until.set(id, this.clock() + 25 * 2 ** (n - 1));
    }
    has(id: number) {
        const t = this.until.get(id);
        if (t === undefined) return false;
        if (t > this.clock()) return true;
        this.until.delete(id);
        return false;
    }
}

/** A structure's underground level as a grid of cells: walls, and one-way doors only crossable one way. */
interface UnderGrid {
    min: Vec2;
    max: Vec2;
    cell: number;
    w: number;
    h: number;
    blocked: Uint8Array;
    /** index into `doors` for cells a one-way door covers, -1 elsewhere */
    door: Int16Array;
    /** one-way doors: crossable from the side where dot(pos - from, dir) has the sign `way` */
    doors: Array<{ pos: Vec2; dir: Vec2; way: number }>;
    /** index into `gates` for cells a locked door covers (passable once something opens it), -1 elsewhere */
    gate: Int16Array;
    gates: Obstacle[];
    /** the structure this grid covers (none for a building's grid on the surface) */
    st?: Structure;
}

/** A search of an underground grid from one cell: which cells were reached and from where. */
interface UnderSearch {
    g: UnderGrid;
    start: number;
    seen: Uint8Array;
    from: Int32Array;
    at: number;
    /** (searches outward from a goal) how many steps each cell is from it */
    steps?: Int32Array;
}

/** A flight of stairs: walk from `top` (surface) along `dir` through `box` to reach `bottom` (underground). */
interface Stairway {
    top: Vec2;
    bottom: Vec2;
    dir: Vec2;
    box: { min: Vec2; max: Vec2 };
    structure: Structure;
}

export class SquadComms {
    time = 0;
    /** what every bot is currently fighting, for focus fire */
    targets = new Map<Player, Player | undefined>();
    /** who has each enemy as their target (targets the other way round) */
    private targetedBy = new Map<Player, Set<Player>>();

    setTarget(p: Player, target: Player | undefined) {
        const old = this.targets.get(p);
        if (old === target && this.targets.has(p)) return;
        if (old) this.targetedBy.get(old)?.delete(p);
        this.targets.set(p, target);
        if (target) {
            let by = this.targetedBy.get(target);
            if (!by) this.targetedBy.set(target, (by = new Set()));
            by.add(p);
        }
    }
    /** each bot's playstyle, for handing out squad roles */
    styles = new Map<Player, PlayStyle>();
    private calls = new Map<number, SquadCall[]>();
    private sightings = new Map<number, Map<Player, Sighting>>();
    private lastGroupPing = new Map<string, number>();
    private seenEmotes = new WeakSet<object>();
    /** what a bot meant by an emote it had to say as a potato or tomato (see botEmote) */
    private meant = new WeakMap<object, string>();
    private leaders = new Map<number, { leader?: Player; time: number }>();
    private planners = new Map<number, { planner?: Player; time: number }>();
    /** the current plan of each squad, by group id */
    plans = new Map<number, SquadPlan>();
    /** loot containers bots are heading over to explore, so they spread out instead of converging */
    exploring = new Map<number, Player>();
    private _landmarks?: Array<{ bld: Building; pos: Vec2 }>;
    /** The clubs, teahouses, mansions and banks, and a spot inside each (see pickLandmark). */
    landmarks(game: Game): Array<{ bld: Building; pos: Vec2 }> {
        if (!this._landmarks) {
            this._landmarks = [];
            for (const b of game.map.buildings) {
                if (b.layer !== 0 || !LANDMARK_RE.test(b.type)) continue;
                let biggest = 0;
                let pos: Vec2 | undefined;
                for (const z of b.zoomRegions) {
                    const r = z.zoomIn;
                    if (!r) continue;
                    const area = (r.max.x - r.min.x) * (r.max.y - r.min.y);
                    if (area > biggest) {
                        biggest = area;
                        pos = v2.mul(v2.add(r.min, r.max), 0.5);
                    }
                }
                if (pos) this._landmarks.push({ bld: b, pos });
            }
        }
        return this._landmarks;
    }
    /** The building closest to `pos` that can be walked into, within `range`. */
    buildingNear(game: Game, pos: Vec2, range: number): Vec2 | undefined {
        this.buildingAt(game, pos); // (fills the list)
        let best: Vec2 | undefined;
        let bestDist = range;
        for (const b of this._surfaceBlds ?? []) {
            for (const z of b.zoomRegions) {
                if (!z.zoomIn || b.ceilingDead) continue;
                const c = v2.mul(v2.add(z.zoomIn.min, z.zoomIn.max), 0.5);
                const d = v2.distance(c, pos);
                if (d < bestDist) {
                    bestDist = d;
                    best = c;
                }
            }
        }
        return best;
    }

    /** building -> the bot sweeping it (looting it out room by room), so bots spread over more buildings */
    sweeps = new Map<Building, Player>();
    private _stairs?: Stairway[];
    /** every flight of stairs between the surface and the cellars/bunkers below */
    stairways(game: Game) {
        if (!this._stairs) {
            this._stairs = [];
            for (const st of game.map.structures) {
                for (const s of st.stairs) {
                    if (s.lootOnly) continue;
                    const half = v2.mul(v2.sub(s.collision.max, s.collision.min), 0.5);
                    const len = Math.abs(s.downDir.x) * half.x + Math.abs(s.downDir.y) * half.y + 1.4;
                    this._stairs.push({
                        top: v2.sub(s.center, v2.mul(s.downDir, len)),
                        bottom: v2.add(s.center, v2.mul(s.downDir, len)),
                        dir: s.downDir,
                        box: s.collision,
                        structure: st,
                    });
                }
            }
        }
        return this._stairs;
    }
    private _under = new Map<Structure, UnderGrid | null>();
    /**
     * A coarse walkability grid of a structure's underground level, with one-way doors (the hydra bunker's lab
     * doors) only crossable the way they open. Built once, the first time someone needs it.
     */
    underGrid(game: Game, st: Structure): UnderGrid | undefined {
        if (this._under.has(st)) return this._under.get(st) ?? undefined;
        let min: Vec2 | undefined;
        let max: Vec2 | undefined;
        for (const id of st.layerObjIds) {
            const b = game.objectRegister.getById(id);
            if (b?.__type !== ObjectType.Building || (b.layer & 1) !== 1) continue;
            const bmin = v2.add(b.bounds.min, b.pos);
            const bmax = v2.add(b.bounds.max, b.pos);
            min = min ? v2.minElems(min, bmin) : bmin;
            max = max ? v2.maxElems(max, bmax) : bmax;
        }
        if (!min || !max) {
            this._under.set(st, null);
            return undefined;
        }
        const g = this.buildGrid(game, v2.sub(min, v2.create(4, 4)), v2.add(max, v2.create(4, 4)), 1, 1.25, st);
        this._under.set(st, g);
        return g;
    }

    private _water?: { cols: number; rows: number; cells: Array<Uint8Array | undefined> };
    /**
     * map.isOnWater on the surface, remembered on a half-unit grid (rivers, lakes and bridges never move): path
     * planning asks about the same spots over and over. Other floors are asked directly
     */
    onWater(game: Game, pos: Vec2, layer: number): boolean {
        if (layer !== 0) return game.map.isOnWater(pos, layer);
        let c = this._water;
        if (!c) {
            const cols = Math.ceil(game.map.width * 2) + 1;
            const rows = Math.ceil(game.map.height * 2) + 1;
            // (a row at a time, as they're needed: the whole map at once is several MB to clear in one go)
            c = this._water = { cols, rows, cells: new Array(rows) };
        }
        const x = Math.round(pos.x * 2);
        const y = Math.round(pos.y * 2);
        if (x < 0 || y < 0 || x >= c.cols || y >= c.rows) return game.map.isOnWater(pos, layer);
        const row = (c.cells[y] ??= new Uint8Array(c.cols));
        let v = row[x];
        if (!v) v = row[x] = game.map.isOnWater(v2.create(x / 2, y / 2), 0) ? 2 : 1;
        return v === 2;
    }

    private _lootObstacles = { at: 0, scanned: 0, list: [] as Obstacle[] };
    private _lootObstacleCells?: { list: Obstacle[]; cells: Map<number, Obstacle[]> };
    /** The loot obstacles in the 32-unit squares around a spot (check the distance yourself); all of them if far. */
    lootObstaclesNear(game: Game, pos: Vec2, range: number): Obstacle[] {
        const list = this.lootObstacles(game);
        if (range > 160) return list;
        let c = this._lootObstacleCells;
        if (c?.list !== list) {
            const cells = new Map<number, Obstacle[]>();
            for (const o of list) {
                const k = Math.floor(o.pos.x / 32) * 4096 + Math.floor(o.pos.y / 32);
                const cell = cells.get(k);
                if (cell) cell.push(o);
                else cells.set(k, [o]);
            }
            c = this._lootObstacleCells = { list, cells };
        }
        const out: Obstacle[] = [];
        const x1 = Math.floor((pos.x + range) / 32);
        const y1 = Math.floor((pos.y + range) / 32);
        for (let x = Math.floor((pos.x - range) / 32); x <= x1; x++) {
            for (let y = Math.floor((pos.y - range) / 32); y <= y1; y++) {
                const cell = c.cells.get(x * 4096 + y);
                if (cell) for (const o of cell) out.push(o);
            }
        }
        return out;
    }
    /** Everything on the map that breaks open for loot. */
    lootObstacles(game: Game): Obstacle[] {
        const c = this._lootObstacles;
        const all = game.map.obstacles;
        // the map has thousands of obstacles and new ones only get added at the end, so each is looked at once
        for (; c.scanned < all.length; c.scanned++) {
            if (!obstacleDef(all[c.scanned])?.loot.length) continue;
            c.list.push(all[c.scanned]);
            this._lootObstacleCells = undefined;
        }
        if (this.time - c.at > 5) {
            c.at = this.time;
            c.list = c.list.filter((o) => !o.dead || obstacleDef(o)?.regrow);
        }
        return c.list;
    }

    private _lootNeighbors = new Map<Obstacle, Obstacle[]>();
    /** The other loot obstacles right around one (they don't move, so looked up once). */
    lootNeighbors(game: Game, o: Obstacle): Obstacle[] {
        let near = this._lootNeighbors.get(o);
        if (!near) {
            near = game.grid.intersectCollider(collider.createCircle(o.pos, 10)).filter((x): x is Obstacle =>
                x.__type === ObjectType.Obstacle && x !== o && !x.dead && x.layer === o.layer
                && !!obstacleDef(x)?.loot.length && v2.distance(x.pos, o.pos) < 10
            );
            this._lootNeighbors.set(o, near);
        }
        return near;
    }

    /** searches of the whole map left this tick (see pickExplore) */
    farSearches = 0;
    /**
     * path plans left this tick (see moveTo): a plan can take a few ms, and when lots of bots need one at once (the
     * start of a match, everyone running from the gas) the rest wait a tick or two on the way they were going
     */
    plansLeft = 0;

    private _siteLeft = new Map<Structure, { at: number; worth: number }>();
    /** How much is left to open down in a bunker (refreshed every few seconds): 2 per container, up to 24. */
    siteLeft(game: Game, st: Structure, isContainer: (o: Obstacle) => boolean): number {
        const c = this._siteLeft.get(st);
        if (c && this.time - c.at < 3) return c.worth;
        let n = 0;
        const min = v2.add(st.pos, st.bounds.min);
        const max = v2.add(st.pos, st.bounds.max);
        for (const o of game.grid.intersectCollider(collider.createAabb(min, max))) {
            if (o.__type === ObjectType.Obstacle && !o.dead && (o.layer & 1) === 1 && isContainer(o)) n++;
        }
        const worth = Math.min(n * 2, 24);
        this._siteLeft.set(st, { at: this.time, worth });
        return worth;
    }

    /** A wall came down (we broke into a sealed room): rebuild the grids it was part of. */
    forgetGridsAt(pos: Vec2) {
        const inside = (g: UnderGrid) => pos.x > g.min.x && pos.y > g.min.y && pos.x < g.max.x && pos.y < g.max.y;
        for (const [st, g] of this._under) if (g && inside(g)) this._under.delete(st);
        for (const [b, g] of this._bldGrids) if (inside(g)) this._bldGrids.delete(b);
    }

    private _bldGrids = new Map<Building, UnderGrid>();
    /** The same kind of grid over a building up on the surface and a few steps around it. */
    bldGrid(game: Game, b: Building): UnderGrid {
        let g = this._bldGrids.get(b);
        if (!g) {
            const m = v2.create(6, 6);
            // (finer cells: a doorway leaves about one unit for a player's middle to pass, less than a coarse cell)
            g = this.buildGrid(
                game,
                v2.sub(v2.add(b.bounds.min, b.pos), m),
                v2.add(v2.add(b.bounds.max, b.pos), m),
                0,
                0.625,
            );
            this._bldGrids.set(b, g);
        }
        return g;
    }
    private _surfaceBlds?: Building[];
    private _bldCells?: Map<number, Building[]>;
    /** The surface building whose walls are around a spot, if any. */
    buildingAt(game: Game, pos: Vec2): Building | undefined {
        this._surfaceBlds ??= game.map.buildings.filter((b) => b.layer === 0 && b.zoomRegions.some((z) => z.zoomIn));
        // (sorted into 32-unit squares once: asked several times a step, and there are hundreds of buildings)
        if (!this._bldCells) {
            this._bldCells = new Map();
            for (const b of this._surfaceBlds) {
                for (const z of b.zoomRegions) {
                    const r = z.zoomIn;
                    if (!r) continue;
                    for (let x = Math.floor(r.min.x / 32); x <= Math.floor(r.max.x / 32); x++) {
                        for (let y = Math.floor(r.min.y / 32); y <= Math.floor(r.max.y / 32); y++) {
                            const k = x * 4096 + y;
                            const cell = this._bldCells.get(k);
                            if (!cell) this._bldCells.set(k, [b]);
                            else if (cell[cell.length - 1] !== b) cell.push(b);
                        }
                    }
                }
            }
        }
        const cell = this._bldCells.get(Math.floor(pos.x / 32) * 4096 + Math.floor(pos.y / 32));
        if (!cell) return undefined;
        for (const b of cell) {
            for (const z of b.zoomRegions) {
                const r = z.zoomIn;
                if (r && pos.x > r.min.x && pos.x < r.max.x && pos.y > r.min.y && pos.y < r.max.y) return b;
            }
        }
        return undefined;
    }

    /** Walls, doors and one-way doors in a box, on one floor (0 the surface, 1 underground). */
    private buildGrid(game: Game, min: Vec2, max: Vec2, floor: number, cell = 1.25, st?: Structure): UnderGrid {
        const w = Math.ceil((max.x - min.x) / cell);
        const h = Math.ceil((max.y - min.y) / cell);
        const blocked = new Uint8Array(w * h);
        const door = new Int16Array(w * h).fill(-1);
        const doors: UnderGrid["doors"] = [];
        const gate = new Int16Array(w * h).fill(-1);
        const gates: Obstacle[] = [];
        const center = (i: number) =>
            v2.create(min.x + ((i % w) + 0.5) * cell, min.y + (Math.floor(i / w) + 0.5) * cell);
        for (const o of game.grid.intersectCollider(collider.createAabb(min, max))) {
            if (o.__type !== ObjectType.Obstacle || (o.layer & 1) !== floor || !o.collidable || o.dead) continue;
            let mark = 1;
            // a player's radius is 1: a cell is only open if a player fits there
            let rad = 1;
            if (o.isDoor && o.door) {
                const d = o.door;
                if (d.locked || !d.canUse) {
                    // a vault door: shut until a puzzle or button opens it
                    gates.push(o);
                    mark = 3;
                } else if (d.openOneWay && d.autoOpen && !d.locked) {
                    // crossable only from its opening side
                    doors.push({
                        pos: d.closedPos,
                        dir: v2.rotate(v2.create(1, 0), math.oriToRad(d.closedOri)),
                        way: d.openOneWay,
                    });
                    mark = 2;
                    rad = 0.3;
                } else if (d.canUse && !d.locked) {
                    continue;
                }
            } else if (isBreakable(o)) {
                // smashed on the way through (a stone wall or an explosive barrel blocks the way, though)
                continue;
            }
            const box = collider.toAabb(o.collider);
            const x0 = Math.max(0, Math.floor((box.min.x - rad - min.x) / cell));
            const x1 = Math.min(w - 1, Math.floor((box.max.x + rad - min.x) / cell));
            const y0 = Math.max(0, Math.floor((box.min.y - rad - min.y) / cell));
            const y1 = Math.min(h - 1, Math.floor((box.max.y + rad - min.y) / cell));
            for (let y = y0; y <= y1; y++) {
                for (let x = x0; x <= x1; x++) {
                    const i = y * w + x;
                    if (!collider.intersectCircle(o.collider, center(i), rad)) continue;
                    if (mark === 1) blocked[i] = 1;
                    else if (mark === 3) gate[i] = gates.length - 1;
                    else if (!blocked[i]) door[i] = doors.length - 1;
                }
            }
        }
        return { min, max, cell, w, h, blocked, door, doors, gate, gates, st };
    }

    /** The underground grid a spot is in, if it's down in a cellar or bunker. */
    underAt(game: Game, pos: Vec2): UnderGrid | undefined {
        this._sites ??= [...new Set(this.stairways(game).map((s) => s.structure))];
        for (const st of this._sites) {
            const g = this.underGrid(game, st);
            if (g && pos.x >= g.min.x && pos.y >= g.min.y && pos.x <= g.max.x && pos.y <= g.max.y) return g;
        }
        return undefined;
    }
    private _sites?: Structure[];

    private underIdx(g: UnderGrid, v: Vec2) {
        const x = Math.floor((v.x - g.min.x) / g.cell);
        const y = Math.floor((v.y - g.min.y) / g.cell);
        return x < 0 || y < 0 || x >= g.w || y >= g.h ? -1 : y * g.w + x;
    }
    underCenter(g: UnderGrid, i: number) {
        return v2.create(g.min.x + ((i % g.w) + 0.5) * g.cell, g.min.y + (Math.floor(i / g.w) + 0.5) * g.cell);
    }
    /** walkable: no wall, and any vault door over it has been opened since */
    private underOpen(g: UnderGrid, i: number) {
        if (g.blocked[i]) return false;
        const k = g.gate[i];
        if (k < 0) return true;
        const o = g.gates[k];
        return o.dead || !o.collidable || !!o.door?.open;
    }
    /** The closest cell to `i` (up to `r` cells off) that passes `ok`, or -1. */
    private underNear(g: UnderGrid, i: number, r: number, ok: (j: number) => boolean) {
        if (i < 0) return -1;
        if (ok(i)) return i;
        const sx = i % g.w;
        const sy = Math.floor(i / g.w);
        for (let d = 1; d <= r; d++) {
            for (let dy = -d; dy <= d; dy++) {
                for (let dx = -d; dx <= d; dx++) {
                    if (Math.max(Math.abs(dx), Math.abs(dy)) !== d) continue;
                    const x = sx + dx;
                    const y = sy + dy;
                    if (x >= 0 && y >= 0 && x < g.w && y < g.h && ok(y * g.w + x)) return y * g.w + x;
                }
            }
        }
        return -1;
    }

    private searches = new Map<UnderGrid, Map<number, UnderSearch>>();
    /** Everywhere we can walk to underground from `pos` (one-way doors only the way they open). */
    underSearch(game: Game, pos: Vec2): UnderSearch | undefined {
        const g = this.underAt(game, pos);
        if (!g) return undefined;
        // start from the nearest open cell (we may be pressed against a wall)
        const start = this.underNear(g, this.underIdx(g, pos), 2, (j) => this.underOpen(g, j));
        if (start < 0) return undefined;
        let cache = this.searches.get(g);
        if (!cache) this.searches.set(g, cache = new Map());
        const hit = cache.get(start);
        if (hit && this.time - hit.at < 1) return hit;
        for (const [k, v] of cache) if (this.time - v.at >= 1) cache.delete(k);
        const { w, h, door, doors } = g;
        const seen = new Uint8Array(w * h);
        const from = new Int32Array(w * h).fill(-1);
        const queue = [start];
        seen[start] = 1;
        for (let q = 0; q < queue.length; q++) {
            const a = queue[q];
            for (let k = 0; k < 4; k++) {
                const b = k === 0 ? a - 1 : k === 1 ? a + 1 : k === 2 ? a - w : a + w;
                if (b < 0 || b >= w * h || seen[b] || !this.underOpen(g, b)) continue;
                if ((b === a - 1 || b === a + 1) && Math.floor(b / w) !== Math.floor(a / w)) continue;
                const d = door[b];
                if (d >= 0 && door[a] !== d) {
                    const dd = doors[d];
                    const side = v2.dot(v2.sub(dd.pos, this.underCenter(g, a)), dd.dir) < 0 ? -1 : 1;
                    if (side !== dd.way) continue;
                }
                seen[b] = 1;
                from[b] = a;
                queue.push(b);
            }
        }
        const s: UnderSearch = { g, start, seen, from, at: this.time };
        cache.set(start, s);
        return s;
    }

    private bldSearches = new Map<UnderGrid, Map<number, UnderSearch>>();
    private bfsQueue = new Int32Array(0);
    /**
     * How long a search of a building's floor plan stays good: only vault doors change it (opening), so without any
     * it's kept a while: bots ask again every second or two on the way to the same spot, and most of those were
     * whole new searches
     */
    private bldSearchLife(g: UnderGrid) {
        return g.gates.length ? 1 : 10;
    }
    /** Drops searches that have run out (also those of grids since rebuilt, see forgetGridsAt). */
    private pruneBldSearches() {
        for (const [g, cache] of this.bldSearches) {
            const keep = this.bldSearchLife(g);
            for (const [k, v] of cache) if (this.time - v.at >= keep) cache.delete(k);
            if (!cache.size) this.bldSearches.delete(g);
        }
    }
    /**
     * A walk into (or across) a surface building to `to`, from `from` inside the grid or from the edge of the grid
     * nearest to it: corners only. Undefined if `to` is off the grid or there's no way in.
     */
    bldPath(game: Game, b: Building, from: Vec2, to: Vec2): Vec2[] | undefined {
        const g = this.bldGrid(game, b);
        const goal = this.underNear(g, this.underIdx(g, to), 2, (j) => this.underOpen(g, j));
        if (goal < 0) return undefined;
        // everywhere the goal can be walked to from (searched outward from it, so `from` leads towards it)
        let cache = this.bldSearches.get(g);
        if (!cache) this.bldSearches.set(g, cache = new Map());
        let s = cache.get(goal);
        const keep = this.bldSearchLife(g);
        if (!s || this.time - s.at >= keep) {
            for (const [k, v] of cache) if (this.time - v.at >= keep) cache.delete(k);
            const { w, h } = g;
            const n = w * h;
            const seen = new Uint8Array(n);
            const next = new Int32Array(n).fill(-1);
            const steps = new Int32Array(n);
            // (one of these per grid: every cell goes in at most once. The same cells in the same order as
            // underOpen and a plain array, which made this a good part of all the time bots spend finding their way)
            const queue = this.bfsQueue.length >= n ? this.bfsQueue : (this.bfsQueue = new Int32Array(n));
            const { blocked, gate, gates } = g;
            let tail = 0;
            queue[tail++] = goal;
            seen[goal] = 1;
            for (let q = 0; q < tail; q++) {
                const a = queue[q];
                const ax = a % w;
                for (let k = 0; k < 4; k++) {
                    let c: number;
                    if (k === 0) {
                        if (ax === 0) continue;
                        c = a - 1;
                    } else if (k === 1) {
                        if (ax === w - 1) continue;
                        c = a + 1;
                    } else {
                        c = k === 2 ? a - w : a + w;
                        if (c < 0 || c >= n) continue;
                    }
                    if (seen[c] || blocked[c]) continue;
                    const gk = gate[c];
                    if (gk >= 0) {
                        const o = gates[gk];
                        if (!(o.dead || !o.collidable || !!o.door?.open)) continue;
                    }
                    seen[c] = 1;
                    next[c] = a;
                    steps[c] = steps[a] + 1;
                    queue[tail++] = c;
                }
            }
            s = { g, start: goal, seen, from: next, at: this.time, steps };
            cache.set(goal, s);
        }
        // where we join the route: our own cell, or else the edge cell that makes the shortest walk overall
        let start = this.underNear(g, this.underIdx(g, from), 2, (j) => !!s.seen[j]);
        if (start < 0) {
            let bestCost = Infinity;
            const { w, h } = g;
            const tryCell = (i: number) => {
                if (!s.seen[i]) return;
                const cost = v2.distance(from, this.underCenter(g, i))
                    + (s.steps?.[i] ?? this.pathSteps(s, i)) * g.cell;
                if (cost < bestCost) {
                    bestCost = cost;
                    start = i;
                }
            };
            // only the cells round the edge, in the same order as a scan of the whole grid would meet them
            // (going through every cell for those was a good part of all the time bots spend finding their way)
            for (let y = 0; y < h; y++) {
                if (y === 0 || y === h - 1) {
                    for (let x = 0; x < w; x++) tryCell(y * w + x);
                } else {
                    tryCell(y * w);
                    if (w > 1) tryCell(y * w + w - 1);
                }
            }
            if (start < 0) return undefined;
        }
        const cells: number[] = [];
        for (let i = start; i >= 0 && i !== goal; i = s.from[i]) cells.push(i);
        cells.push(goal);
        const out: Vec2[] = [];
        for (let k = 0; k < cells.length; k++) {
            const prev = k > 0 ? cells[k - 1] : -1;
            const nxt = cells[k + 1];
            if (k === 0 || nxt === undefined || nxt - cells[k] !== cells[k] - prev) {
                out.push(this.underCenter(g, cells[k]));
            }
        }
        return out;
    }
    /** steps from a cell to the goal of a search outward from the goal */
    private pathSteps(s: UnderSearch, i: number) {
        let n = 0;
        for (let j = i; j >= 0 && j !== s.start && n < 10000; j = s.from[j]) n++;
        return n;
    }

    /** The stairs we can walk to from an underground spot (one-way doors only the way they open). */
    exitsFrom(game: Game, pos: Vec2): Set<Stairway> | undefined {
        const s = this.underSearch(game, pos);
        if (!s) return undefined;
        const exits = new Set<Stairway>();
        for (const st of this.stairways(game)) {
            if (st.structure !== s.g.st) continue;
            // the cell at the foot of the stairs, or one beside it
            if (this.underNear(s.g, this.underIdx(s.g, st.bottom), 1, (j) => !!s.seen[j]) >= 0) exits.add(st);
        }
        return exits;
    }

    /**
     * A walk underground from `from` to `to` over the whole cellar/bunker, as cell centres (corners only).
     * Undefined if either end isn't underground in the same place; null if there's no way through.
     */
    underPath(game: Game, from: Vec2, to: Vec2): Vec2[] | null | undefined {
        const s = this.underSearch(game, from);
        if (!s) return undefined;
        const g = s.g;
        const goal = this.underNear(g, this.underIdx(g, to), 2, (j) => !!s.seen[j]);
        if (goal < 0) return this.underIdx(g, to) < 0 ? undefined : null;
        const cells: number[] = [];
        for (let i = goal; i >= 0 && i !== s.start; i = s.from[i]) cells.push(i);
        cells.reverse();
        // keep only the turns
        const out: Vec2[] = [];
        for (let k = 0; k < cells.length; k++) {
            const prev = k > 0 ? cells[k - 1] : s.start;
            const next = cells[k + 1];
            if (next === undefined || next - cells[k] !== cells[k] - prev) out.push(this.underCenter(g, cells[k]));
        }
        return out;
    }

    private _locks?: Building[];
    /** buildings with a vault/cell behind a door opened by a switch puzzle or a button (club, bathhouse, police) */
    lockBuildings(game: Game) {
        this._locks ??= game.map.buildings.filter((b) =>
            b.hasPuzzle
            || b.childObjects.some((o) => o.__type === ObjectType.Obstacle && !!o.button?.useType)
        );
        return this._locks;
    }
    /** recent gunshots: shooter -> where and when they last fired */
    gunfire = new Map<Player, { pos: Vec2; time: number }>();
    /** most players alive at once this game (for how far into the game we are) */
    peakPlayers = 0;
    /** downed teammate -> the bot that's on its way to pick them up, so only one goes */
    revivers = new Map<Player, Player>();
    /** the commander's latest order, by team */
    orders = new Map<number, TeamOrder>();
    /** players who asked their team for healing, and until when a medic should look for them */
    wantsMedic = new Map<Player, number>();
    private teams = new Map<number, { mates: Player[]; time: number }>();
    private crowds = new Map<number, { list: Array<{ mate: Player; size: number }>; time: number }>();

    /** Everyone alive on a team. */
    teamOf(teamId: number): Player[] {
        let t = this.teams.get(teamId);
        if (!t || this.time - t.time > 0.5) {
            t = { mates: this.game.playerBarn.livingPlayers.filter((o) => o.teamId === teamId), time: this.time };
            this.teams.set(teamId, t);
        }
        return t.mates;
    }

    /** The teammate in the middle of the biggest crowd that isn't too far from `me`. */
    crowdNear(me: Player, range: number): { mate: Player; size: number } | undefined {
        let c = this.crowds.get(me.teamId);
        if (!c || this.time - c.time > 1) {
            const up = this.teamOf(me.teamId).filter((o) => !o.dead && !o.downed);
            const size = (a: Player) =>
                up.filter((b) => b !== a && util.sameLayer(a.layer, b.layer) && v2.distance(a.pos, b.pos) < 14).length;
            c = { list: up.map((mate) => ({ mate, size: size(mate) })), time: this.time };
            this.crowds.set(me.teamId, c);
        }
        let best: { mate: Player; size: number } | undefined;
        let bestScore = 0;
        for (const e of c.list) {
            if (e.mate === me || e.mate.dead || e.mate.downed) continue;
            const d = v2.distance(e.mate.pos, me.pos);
            // we don't count towards the crowd we're looking for
            const size = e.size + (d < 14 ? 0 : 1);
            const score = size + 1 - d * 0.08;
            if (d < range && size > 0 && score > bestScore) {
                bestScore = score;
                best = { mate: e.mate, size };
            }
        }
        return best;
    }

    giveOrder(from: Player, type: TeamOrder["type"], pos: Vec2) {
        this.orders.set(from.teamId, { type, pos: v2.copy(pos), from, time: this.time, takers: new Set() });
    }

    /** airdrops falling or on the ground (locked or opened), the best loot on the map */
    drops: Array<{ pos: Vec2; landed: boolean; since: number }> = [];
    private seenDrops = new WeakSet<object>();
    private nextId = 1;
    private pruneTimer = 0;

    /** leftover gear far off that a bot is already on its way to */
    fetching = new Map<Loot, { by: Player; until: number }>();
    /** which emote of a real player each bot is about to answer, and when */
    replies = new Map<Player, { type: string; at: number }>();

    constructor(readonly game: Game) {
        // emotes are wiped after every network sync, which can come before our next update: read them first
        const barn = game.playerBarn;
        const flush = barn.flush.bind(barn);
        barn.flush = () => {
            this.hearEmotes();
            flush();
        };
    }

    /** A real player emoted: the two closest bots on their team answer after a moment. */
    private planReplies(from: Player, type: string) {
        if (from.bot || !this.game.isTeamMode || !LOADOUT_POOL.emote.includes(type)) return;
        this.game.playerBarn.livingPlayers
            .filter((o) =>
                o.bot && !o.downed && o.teamId === from.teamId && util.sameLayer(o.layer, from.layer)
                && v2.distance(o.pos, from.pos) < 22
            )
            .sort((a, b) => v2.distance(a.pos, from.pos) - v2.distance(b.pos, from.pos))
            .slice(0, 2)
            .forEach((o) => this.replies.set(o, { type, at: this.time + util.random(0.6, 1.8) }));
    }

    /** The airdrop crate at a drop spot: still locked, or opened and waiting to be broken. */
    dropCrate(pos: Vec2): Obstacle | undefined {
        for (const o of this.game.grid.intersectCollider(collider.createCircle(pos, 3))) {
            if (o.__type !== ObjectType.Obstacle || o.dead) continue;
            const def = obstacleDef(o) as (ObstacleDef & { airdropCrate?: boolean }) | undefined;
            if (def?.airdropCrate || isAirdropLoot(o)) return o;
        }
        return undefined;
    }

    updateDrops() {
        for (const a of this.game.airdropBarn.airdrops) {
            if (this.seenDrops.has(a)) continue;
            this.seenDrops.add(a);
            this.drops.push({ pos: v2.copy(a.pos), landed: false, since: this.time });
        }
        for (const d of this.drops) {
            if (!d.landed && !this.game.airdropBarn.airdrops.some((a) => !a.landed && v2.distance(a.pos, d.pos) < 1)) {
                d.landed = true;
                d.since = this.time;
            }
        }
        // gone once the crate is broken open (give it a moment to appear after landing)
        this.drops = this.drops.filter((d) => !d.landed || this.time - d.since < 2 || !!this.dropCrate(d.pos));
    }

    update(dt: number) {
        this.time += dt;
        this.farSearches = 2;
        this.plansLeft = 3;

        // gunfire anyone could hear: who fired, where, when (a shot only marks its shooter for one fire delay,
        // so it's sampled every tick here rather than on each bot's slower decisions)
        for (const pl of this.game.playerBarn.livingPlayers) {
            if (pl.shotSlowdownTimer > 0) this.gunfire.set(pl, { pos: v2.copy(pl.pos), time: this.time });
        }
        for (const [pl, shot] of this.gunfire) {
            if (pl.dead || this.time - shot.time > 8) this.gunfire.delete(pl);
        }

        this.hearEmotes();

        this.pruneTimer -= dt;
        if (this.pruneTimer <= 0) {
            this.pruneTimer = 1;
            this.updateDrops();
            this.pruneBldSearches();
            for (const [group, list] of this.calls) {
                const kept = list.filter((c) => this.time - c.time < 15);
                if (kept.length) this.calls.set(group, kept);
                else this.calls.delete(group);
            }
            for (const map of this.sightings.values()) {
                for (const [enemy, s] of map) {
                    if (enemy.dead || this.time - s.time > 6) map.delete(enemy);
                }
            }
            for (const [p] of this.targets) {
                if (!p.dead) continue;
                this.setTarget(p, undefined);
                this.targets.delete(p);
            }
            for (const [enemy, by] of this.targetedBy) {
                if (enemy.dead || !by.size) this.targetedBy.delete(enemy);
            }
            for (const [down, p] of this.revivers) {
                if (!down.downed || down.dead || p.dead || p.downed) this.revivers.delete(down);
            }
            for (const [id, p] of this.exploring) {
                if (p.dead) this.exploring.delete(id);
            }
            for (const [loot, f] of this.fetching) {
                if (loot.destroyed || f.until < this.time) this.fetching.delete(loot);
            }
            for (const [p] of this.replies) {
                if (p.dead) this.replies.delete(p);
            }
            for (const [p, until] of this.wantsMedic) {
                if (p.dead || until < this.time) this.wantsMedic.delete(p);
            }
        }
    }

    /** Turns new pings / team emotes into calls the bots of that group can react to. */
    private hearEmotes() {
        for (const e of this.game.playerBarn.emotes) {
            if (this.seenEmotes.has(e)) continue;
            this.seenEmotes.add(e);
            const said = this.meant.get(e) ?? e.type;
            const type = said.startsWith("emote_ammo") ? "ammo" : PING_TO_CALL[said];
            const from = this.game.objectRegister.getById(e.playerId);
            if (from?.__type !== ObjectType.Player || from.dead) continue;
            if (!type) {
                if (!e.isPing) this.planReplies(from, e.type);
                continue;
            }
            if (type === "medical") this.wantsMedic.set(from, this.time + 15);
            // a real commander's pings are orders for the whole team (a bot commander gives its own, see command())
            if (e.isPing && !from.bot && this.game.map.factionMode && isCommander(from)) {
                this.giveOrder(from, type === "danger" ? "attack" : type === "help" ? "defend" : "move", e.pos);
            }
            const list = this.calls.get(from.groupId) ?? [];
            list.push({
                id: this.nextId++,
                type,
                pos: e.isPing ? v2.copy(e.pos) : v2.copy(from.pos),
                from,
                time: this.time,
            });
            this.calls.set(from.groupId, list);
        }
    }

    callsFor(groupId: number, afterId: number): SquadCall[] {
        const list = this.calls.get(groupId);
        return list ? list.filter((c) => c.id > afterId) : [];
    }

    /** Sends a map ping (or team emote) from a bot, rate limited per group and kind so squads don't spam. */
    ping(from: Player, type: string, pos: Vec2, minGap: number): boolean {
        if (!this.game.isTeamMode || from.dead) return false;
        const key = `${from.groupId}:${type}`;
        const last = this.lastGroupPing.get(key);
        if (last !== undefined && this.time - last < minGap) return false;
        this.lastGroupPing.set(key, this.time);
        const msg = new net.EmoteMsg();
        msg.type = this.botEmote(type);
        msg.isPing = type.startsWith("ping_");
        msg.pos = v2.create(math.clamp(pos.x, 0, 1024), math.clamp(pos.y, 0, 1024));
        if (msg.type === type) {
            from.emoteFromMsg(msg);
            return true;
        }
        // said as a potato or tomato (which needn't be on the bot's emote wheel, like its feelings: see express),
        // and teammates still get what was meant
        const emotes = this.game.playerBarn.emotes;
        this.game.playerBarn.addEmote(msg.type, from.__id);
        this.meant.set(emotes[emotes.length - 1], type);
        return true;
    }

    /** The emote a bot says: in potato modes only ever a potato or a tomato (map pings are left alone). */
    botEmote(type: string): string {
        if (!this.game.map.potatoMode || !type.startsWith("emote_")) return type;
        return Math.random() < 0.5 ? "emote_potato" : "emote_tomato";
    }

    report(by: Player, enemy: Player) {
        let map = this.sightings.get(by.teamId);
        if (!map) {
            map = new Map();
            this.sightings.set(by.teamId, map);
        }
        map.set(enemy, { enemy, pos: v2.copy(enemy.pos), time: this.time, by });
    }

    /** True if someone on the team (other than `me`) already spotted this enemy recently. */
    knownByTeam(me: Player, enemy: Player, within: number) {
        const s = this.sightings.get(me.teamId)?.get(enemy);
        return !!s && s.by !== me && this.time - s.time < within;
    }

    sightingsFor(teamId: number): Iterable<Sighting> {
        return this.sightings.get(teamId)?.values() ?? [];
    }

    private playerCells?: {
        at: number;
        count: number;
        cols: number;
        rows: number;
        cells: Player[][];
        groups: Map<number, Player[]>;
    };

    /** Everyone alive by 32-unit square and by group, sorted out again each tick (or when someone joins or dies) */
    private playerIndex() {
        const living = this.game.playerBarn.livingPlayers;
        let g = this.playerCells;
        if (!g) {
            const cols = Math.ceil(this.game.map.width / PLAYER_CELL) + 1;
            const rows = Math.ceil(this.game.map.height / PLAYER_CELL) + 1;
            g = this.playerCells = {
                at: -1,
                count: -1,
                cols,
                rows,
                cells: Array.from({ length: cols * rows }, () => []),
                groups: new Map(),
            };
        }
        if (g.at !== this.time || g.count !== living.length) {
            g.at = this.time;
            g.count = living.length;
            for (const cell of g.cells) cell.length = 0;
            g.groups.clear();
            for (const pl of living) {
                const x = math.clamp(Math.floor(pl.pos.x / PLAYER_CELL), 0, g.cols - 1);
                const y = math.clamp(Math.floor(pl.pos.y / PLAYER_CELL), 0, g.rows - 1);
                g.cells[y * g.cols + x].push(pl);
                let group = g.groups.get(pl.groupId);
                if (!group) g.groups.set(pl.groupId, (group = []));
                group.push(pl);
            }
        }
        return g;
    }

    /**
     * The living players that may be within `range` of `pos` (check the distance yourself). In small matches simply
     * everyone; in big ones only those in the squares around it, so a thousand bots don't each look through everyone.
     */
    playersNear(pos: Vec2, range: number): readonly Player[] {
        const living = this.game.playerBarn.livingPlayers;
        if (living.length < PLAYER_GRID_MIN) return living;
        const g = this.playerIndex();
        // (a few units over: anyone moved since the squares were sorted out is still found)
        const r = range + 4;
        const x0 = math.clamp(Math.floor((pos.x - r) / PLAYER_CELL), 0, g.cols - 1);
        const x1 = math.clamp(Math.floor((pos.x + r) / PLAYER_CELL), 0, g.cols - 1);
        const y0 = math.clamp(Math.floor((pos.y - r) / PLAYER_CELL), 0, g.rows - 1);
        const y1 = math.clamp(Math.floor((pos.y + r) / PLAYER_CELL), 0, g.rows - 1);
        const out: Player[] = [];
        for (let y = y0; y <= y1; y++) {
            for (let x = x0; x <= x1; x++) {
                for (const pl of g.cells[y * g.cols + x]) if (!pl.dead) out.push(pl);
            }
        }
        return out;
    }

    /** Everyone alive in a group (downed included) */
    groupLiving(groupId: number): readonly Player[] {
        const living = this.game.playerBarn.livingPlayers;
        if (living.length < PLAYER_GRID_MIN) return living.filter((o) => o.groupId === groupId);
        return (this.playerIndex().groups.get(groupId) ?? []).filter((o) => !o.dead);
    }

    /** How many of my groupmates are shooting at `enemy`. */
    focusOn(me: Player, enemy: Player) {
        let n = 0;
        for (const mate of this.targetedBy.get(enemy) ?? []) {
            if (mate !== me && mate.groupId === me.groupId && !mate.dead) n++;
        }
        return n;
    }

    /** Where the team last saw an enemy, if recently. */
    sightingOf(teamId: number, enemy: Player): Sighting | undefined {
        return this.sightings.get(teamId)?.get(enemy);
    }

    /** The squad's current plan (dropped if the planner stopped refreshing it, e.g. it died). */
    planOf(groupId: number): SquadPlan | undefined {
        const plan = this.plans.get(groupId);
        if (plan && (this.time - plan.updated > 3 || plan.planner.dead)) {
            this.plans.delete(groupId);
            return undefined;
        }
        return plan;
    }

    /** The bot that decides the squad's plan: the bot leader, or the first bot when a human leads. */
    plannerOf(p: Player): Player | undefined {
        if (!this.game.isTeamMode) return undefined;
        const cached = this.planners.get(p.groupId);
        if (cached && this.time - cached.time < 0.5 && cached.planner && !cached.planner.dead) return cached.planner;
        let planner: Player | undefined;
        for (const other of this.groupLiving(p.groupId)) {
            if (other.groupId !== p.groupId || !other.bot || other.downed) continue;
            if (!planner || other.__id < planner.__id) planner = other;
        }
        this.planners.set(p.groupId, { planner, time: this.time });
        return planner;
    }

    /** The player a squad follows: a human in the squad if there is one, otherwise its first bot. */
    leaderOf(p: Player): Player | undefined {
        if (!this.game.isTeamMode) return undefined;
        const cached = this.leaders.get(p.groupId);
        if (cached && this.time - cached.time < 0.5 && cached.leader && !cached.leader.dead) return cached.leader;
        let leader: Player | undefined;
        for (const other of this.groupLiving(p.groupId)) {
            if (other.groupId !== p.groupId || other.downed) continue;
            if (!leader) leader = other;
            else if (!other.bot && leader.bot) leader = other;
            else if (other.bot === leader.bot && other.__id < leader.__id) leader = other;
        }
        this.leaders.set(p.groupId, { leader, time: this.time });
        return leader;
    }
}

/** The things a bot can be doing, one at a time; chooseIntent weighs them. */
type Intent =
    | "crawl"
    | "grabGun"
    | "fight"
    | "chase"
    | "retreat"
    | "zone"
    | "gift"
    | "support"
    | "clear"
    | "revive"
    | "rally"
    | "airdrop"
    | "plan"
    | "hunt"
    | "duty"
    | "loot"
    | "crate"
    | "cutFlag"
    | "hide"
    | "landmark"
    | "regroup"
    | "wander";

/** Length of a walk from `from` through `path`'s corners to `to` (straight if there's no path). */
function walkLength(from: Vec2, path: Vec2[] | null | undefined, to: Vec2): number {
    if (!path?.length) return v2.distance(from, to);
    let d = v2.distance(from, path[0]) + v2.distance(path[path.length - 1], to);
    for (let i = 1; i < path.length; i++) d += v2.distance(path[i - 1], path[i]);
    return d;
}

/** loot that only adds to what we carry, never swapping out something we hold */
const STACKING_LOOT = new Set(["ammo", "heal", "boost", "throwable", "scope"]);

/** what a bot might feel, and the emotes that show it */
const FEELINGS = {
    hello: ["emote_happyface", "emote_thumbsup", "emote_sunglassface"],
    proud: ["emote_happyface", "emote_flex", "emote_thumbsup", "emote_joyface", "emote_sunglassface", "emote_gg"],
    cocky: ["emote_teabag", "emote_dabface", "emote_headshotface"],
    grief: ["emote_sadface", "emote_sobface", "emote_tombstone"],
    angry: ["emote_angryface", "emote_sobface", "emote_disappointface"],
    thanks: ["emote_heart", "emote_thumbsup", "emote_heartface"],
    happy: ["emote_heartface", "emote_monocleface", "emote_happyface"],
    bored: ["emote_sleepy", "emote_upsidedownface", "emote_thinkingface"],
    confused: ["emote_question", "emote_thinkingface"],
    victory: ["emote_chickendinner", "emote_gg", "emote_dabface"],
    /** a teammate got a kill, or got picked back up */
    cheer: ["emote_thumbsup", "emote_flex", "emote_ok", "emote_salutingface", "emote_heart", "emote_joyface"],
    /** knocked someone down */
    knock: ["emote_headshotface", "emote_flex", "emote_sunglassface", "emote_teabag", "emote_joyface"],
    /** nearly died, or caught in the gas */
    panic: ["emote_screamingface", "emote_traumatizedface", "emote_bandagedface", "emote_sobface"],
    /** made it out of a fight on low health */
    relief: ["emote_bandagedface", "emote_upsidedownface", "emote_flatteredface", "emote_ok"],
    /** a quiet moment with the squad: just messing about */
    chill: [
        "emote_cake", "emote_donut", "emote_potato", "emote_pineapple", "emote_icecream", "emote_chick",
        "emote_ok", "emote_sunglassface", "emote_picassoface", "emote_bruh", "emote_campfire", "emote_egg",
    ],
} as const;
type Feeling = keyof typeof FEELINGS;

/** what we do up on the surface: from a cellar we head out the stairs first */
const SURFACE_INTENTS = new Set<Intent>([
    "zone",
    "gift",
    "support",
    "rally",
    "airdrop",
    "plan",
    "hunt",
    "duty",
    "landmark",
    "regroup",
]);

export class OfflineBot {
    skill: BotSkill;
    /** a probability bot: fights by the rolls in PROB_RULES (see probabilityBots.ts) */
    prob?: ProbBrain;

    target?: Player;
    targetVisible = false;
    lastSeenPos?: Vec2;
    lootTarget?: Loot;
    crateTarget?: Obstacle;
    crateTimer = 0;
    /** time already spent on each container: switching back and forth doesn't start the clock over */
    crateSpent = new Map<number, number>();
    /** a building whose switches/buttons we're working to get at its locked-up containers */
    lockBld?: Building;
    lockTime = 0;
    /** lock buildings we couldn't open, and until when we leave them be */
    lockBan = new Map<Building, number>();
    /** the stairs we're taking to get to the other floor */
    stairway?: Stairway;
    stairUsedAt = 0;
    /** which way the stairs trip is headed */
    stairDown = false;
    /** the stairs we came down: a known way back up */
    cameVia?: Stairway;
    /** stairs we couldn't get to from where we were */
    badStairs = new Map<Stairway, number>();
    /** closest we've got to the stairs we're heading for, and when that last improved */
    stairBest = Infinity;
    stairBestAt = 0;
    /** free spot next to the crate we're breaking, where a swing reaches it */
    crateStand?: Vec2;
    /** the building we're looting out: every container broken, everything we want picked up */
    sweep?: Building;
    /** a loot container further out we're heading for when there's nothing to grab nearby */
    exploreTarget?: Obstacle;
    exploreRetry = 0;
    /** next look for a bunker close by worth going down into (see pickExplore) */
    bunkerLookAt = 0;
    /** a breakable obstacle in our way that we're smashing through */
    clearTarget?: Obstacle;
    clearSince = 0;
    /** the clear target's health when we last saw it go down (or when we picked it), and when */
    clearHealth = 0;
    clearProgressAt = 0;
    reviveTarget?: Player;
    /** containers/loot we gave up on; retried later in case the way opened up (a door, a teammate moved) */
    ignored = new IgnoreList(() => this.comms.time);
    lootTimer = 0;
    /** grabbing a weapon mid fight because we have nothing to shoot with */
    urgentLoot = false;
    /** fists against fists with them still a way off: keep looting instead of walking over (see brawlRange) */
    skipsBrawl = false;

    path?: Vec2[];
    pathGoal?: Vec2;
    pathTimer = 0;
    planCooldown = 0;
    directClear = true;
    /**
     * Something was in the way to the current goal, so we're following planned paths to it until the whole
     * straight line to it is clear (a short look-ahead alone flip-flops: it can't see the building further on).
     */
    pathMode = false;
    directCheckTimer = 0;
    doorTimer = 0;

    wanderDir = v2.randomUnit();
    wanderTimer = 0;

    strafeSign = Math.random() < 0.5 ? 1 : -1;
    strafeTimer = 0;
    dodgeDir?: Vec2;
    dodgeTimer = 0;

    thinkTimer = Math.random() * 0.3;
    /** time since we last acted (bots nobody can see act less often, see OfflineBotManager.eco) */
    owedTime = Math.random() * 0.05;
    /** how much longer than usual between decisions */
    thinkSlow = 1;
    reactionTimer = 0;
    tapTimer = 0;
    tapWeapIdx = -1;
    /** how far off the aim is, for a target 10 units away (see aimMiss: it scales with the distance) */
    aimOffset = v2.create(0, 0);
    aimOffsetGoal = v2.create(0, 0);
    /** melee aim error (radians), drifts towards the goal re-rolled every decision */
    meleeAimAngle = 0;
    meleeAimGoal = 0;
    /** wait left before the next swing once the melee weapon is ready (undefined while recovering) */
    swingWait?: number;
    /** stepping back out of reach while this swing recovers */
    meleeBackOff = false;
    /** where the bot thinks the person it's going in on with melee is (behind them by meleeFollowLag) */
    meleeChasePos?: Vec2;
    meleeChaseFor?: Player;
    /** gun slot we're holding so a pickup replaces it with the better gun on the ground */
    swapSlot?: number;
    /** a grenade or smoke we're getting out, cooking and throwing */
    throwPlan?: {
        type: string;
        /** where it should end up */
        at: Vec2;
        /** seconds to hold it before letting go (cooking) */
        cook: number;
        held: number;
        /** gives up if it can't get the throwable out in time */
        until: number;
        /** Hyperfragmentation grenadier: cook it out of sight, then step out and let go once the lane is clear */
        fromCover?: boolean;
    };
    nextThrowAt = 0;
    /** what the bot is doing right now (see chooseIntent) */
    intent?: Intent;
    outsideZone = false;
    /** health last tick, to notice getting hit and re-think straight away */
    lastTickHealth = 100;
    /** game time we last took a real hit (for panic) */
    hurtAt = -Infinity;
    /** an airdrop we're going for (where it lands), and its crate once it's down */
    dropPos?: Vec2;
    dropCrate?: Obstacle;
    dropStand?: Vec2;
    nextInteractAt = 0;
    /** a one-off shot with a utility gun: flare gun (calls an airdrop) or bugle (speeds up teammates) */
    specialShot?: { slot: number; until: number; fired?: boolean };
    /** Flag Man: since when teammates nearby could use a rally, and a swing of the flag we're making (until when) */
    rallySince?: number;
    rallySwing?: number;
    /** an enemy Flag Man's planted flag we're going to cut down */
    flagTarget?: Obstacle;
    /** mouse distance to send while throwing (sets the throw strength) */
    throwLen?: number;
    equipThrowAt = 0;

    lastPos: Vec2;
    stuckTimer = 0;
    unstuckTimer = 0;
    unstuckDir = v2.create(1, 0);

    retreating = false;
    /** this fight's shooting habits, re-rolled every decision from the level's chances */
    plantsFeet = false;
    plantsBurst = false;
    // adaptability (see updateOutlook)
    /** -1..1: losing or winning its recent damage trades */
    form = 0;
    dealtEw = 0;
    takenEw = 0;
    /** the same, over the last few seconds: how the exchange going on right now is going */
    dealtNow = 0;
    takenNow = 0;
    /** who we've kept in view, and for how long (see settleTime) */
    trackTarget?: Player;
    trackTime = 0;
    /** its mood for now (see rollTemper): aggressive, its usual self, or playing it safe */
    temper: "aggressive" | "steady" | "passive" = "steady";
    temperUntil = 0;
    /** under 20 health: the cover we're getting into before healing, where the danger was, and until when */
    hide?: { pos: Vec2; from: Vec2; until: number; arrived: boolean; shoots: boolean };
    /** this low spell's lowCover roll (undefined: not low) */
    hideRoll?: boolean;
    /** this retreat's retreatShoot roll (undefined: not retreating) */
    retreatShoots?: boolean;
    /** the target ducked out of sight: what we do about it, and until when (see pickHidden) */
    hid?: { target: Player; choice: "push" | "back" | "wait"; until: number; spot?: Vec2 };
    /** just killed someone: where to keep shooting, and until when */
    afterKill?: { pos: Vec2; until: number };
    afterKillOf?: Player;
    /** a club, teahouse, mansion or bank we're off to look round, the ones we've been in, and when to roll next */
    landmark?: { bld: Building; pos: Vec2; until: number };
    /** probability bots: where to go to get back with the squad (see ProbBrain.regroupCheck) */
    regroup?: Vec2;
    landmarksSeen = new Set<Building>();
    landmarkAt = 0;
    /** walking round the crate we're breaking open: which crate, whether we do, which way, when we last turned */
    circle?: { id: number; on: boolean; side: number; flipAt: number };
    lastDealt = 0;
    lastTaken = 0;
    /** 0..1: how ready its gear is for a fight */
    readiness = 0;
    /** 0..1: how far into the game (share of players already gone) */
    lateness = 0;
    /** froze up this decision: holds fire (beginners) */
    hesitating = false;
    /** counterplay: how dangerous each visible enemy has looked lately (see threatBonus) */
    threatMem = new Map<Player, number>();
    /** when we last had each enemy in view (see pickTarget: switching to a known face is quicker) */
    spottedAt = new Map<Player, number>();
    /** counterplay: the distance our guns beat the target's by the most (undefined: no clear edge) */
    rangeGoal?: number;
    /** counterplay: how much faster we'd down the target than they'd down us, where we stand (1: even) */
    edgeHere?: number;
    /** the target hasn't noticed us and is far enough off to leave be, and our style would (see fightToPass) */
    mayPass = false;
    /** letting that fight go by this decision: carry on, and don't give ourselves away by shooting */
    passing = false;
    /** counterplay: the target is reloading, healing or reviving, close in on them */
    punish = false;
    /** visible enemies minus nearby allies, > 0 means outnumbered */
    pressure = 0;
    coverPos?: Vec2;
    /** cover close to us from the enemy we're shooting at: where we reload and heal */
    fightCover?: Vec2;
    fightCoverTimer = 0;
    /** this decision's roll of the level's coverUse chance */
    usesCover = false;
    /** committed to ducking behind fightCover to reload or heal, until done or duckUntil */
    duck?: "reload" | "heal";
    duckUntil = 0;
    /** after deciding not to duck (or finding no cover), when to think about it again */
    duckCheckAt = 0;
    coverTimer = 0;
    fleeDir?: Vec2;
    fleeTimer = 0;

    // teamwork
    lastCallId = 0;
    huntPos?: Vec2;
    huntUntil = 0;
    rallyPos?: Vec2;
    rallyUntil = 0;
    supportPlayer?: Player;
    supportUntil = 0;
    giftTo?: Player;
    giftItem = "";
    giftUntil = 0;
    pingedRevive = false;
    nextRequest = 0;

    // squad strategy
    /** the squad's plan, if we follow plans (tactics unlocked) */
    plan?: SquadPlan;
    role: SquadRole = "flank";
    planSide = 0;
    /** entry: the flankers are set (or the target is looking away), go in */
    pushGo = true;
    /** where the plan wants us when we're not busy fighting */
    planGoal?: Vec2;
    /** off doing our own thing instead of our part in the plan (lower strategy: more often), until when */
    freelancing = false;
    planCheckAt = 0;
    /** how far off the spot the plan gives us we actually stand (sloppier at lower strategy) */
    planSlop = v2.create(0, 0);
    /** planner: how far off our read of each enemy squad's strength is (lower strategy: further), by group */
    misreads = new Map<number, number>();
    /** Savannah: when to next think about going after The Hunted */
    huntCheckAt = 0;
    /** Cobalt: when we'll be done looking at the class menu */
    classAt?: number;
    /** potato mode: the enemy we last decided about, and whether we're playing the kill swap smartly on them */
    potatoFor?: Player;
    potatoSmart = false;
    /** this decision's roll for each fight habit (see uses) */
    habitRolls = new Map<string, boolean>();
    nextPlanAt = 0;

    // promoted roles (see pickDuty)
    duty?: Duty;
    /** the medic we'd go to when hurt */
    medic?: Player;
    /** how long we've been standing next to a medic who isn't treating us, and when to try one again */
    medicWait = 0;
    noMedicUntil = 0;
    nextCommandAt = 0;
    lastSeenAt = -Infinity;
    /** the target's velocity when we last saw it (to cut off a runner) */
    lastSeenVel = v2.create(0, 0);
    /** Lone Survivr: where only one enemy at a time can see us (see pickLoneSpot) */
    loneSpot?: Vec2;
    loneSpotTimer = 0;
    /** a short stop in the middle of strafing, which throws off anyone leading their shots (until this time) */
    stutterUntil = -Infinity;
    /** how this fight looks right now (see readBattle) */
    battle: BattleRead = NO_READ;
    /** enemies on their feet in view and close enough to matter */
    standing = 0;
    /** fighting with the melee weapon on purpose, guns or not */
    meleeMode = false;

    /** nearby obstacles that block movement, refreshed on think */
    nearObstacles: Obstacle[] = [];

    /** inputs queued for the next InputMsg */
    inputs: number[] = [];
    useItem = "";
    goalDir = v2.create(0, 0);
    /** distance to the point moveTo is heading for this tick; feelers never look past it */
    moveGoalDist = Infinity;
    /** game time we last saw an enemy or got hurt */
    lastThreatAt = -Infinity;
    lastHealth = 100;
    /** whoever last shot us from out of view, and when (see pickTarget) */
    shotBy?: Player;
    shotAt = -Infinity;
    /** found nothing left to open anywhere: no need to search the whole map again before this */
    pickedCleanUntil = 0;
    /** time spent pressing pickup on the loot target while in reach */
    lootReachTime = 0;
    /** time spent at the loot target's pile trying to get it out from under other items */
    pileTime = 0;
    /** heading into the safe zone (sticky until well inside) */
    zoneRun = false;
    /** last planPath couldn't reach a goal that was inside the search grid */
    goalWalledOff = false;
    /** how close we've got to the container we're heading for, and for how long we've got no closer */
    crateStall = { id: -1, closest: Infinity, time: 0 };
    private siteCache: { at: number; site: Structure | undefined } = { at: -1, site: undefined };
    /** how long we've been at the end of a path that doesn't reach the goal */
    deadEndTime = 0;
    /** which way steer() last slid around an obstacle, and when */
    steerSide = 1;
    steerSideAt = -Infinity;
    /** a different intent that's come out best, and when we act on it (see chooseIntent) */
    switchTo?: { intent: Intent; at: number };
    /** a sharp turn away from a wall, kept for a moment (see steer) */
    steerHeld?: { dir: Vec2; goal: Vec2; until: number };
    moveDir = v2.create(0, 0);
    aimDir = v2.create(1, 0);
    desiredAim = v2.create(1, 0);
    /** how fast the aim is turning right now (radians/sec, see turnAim) */
    aimTurnVel = 0;
    /** where the aim wanted to point last tick, and how fast that is moving (a target running across us) */
    aimGoalAngle?: number;
    aimGoalRate = 0;
    shoot = false;
    shootStart = false;
    /** last time we were breaking an obstacle (game time) */
    smashAt = -Infinity;
    /** testing switch: never quickswitch */
    noQuickSwitch = false;
    quickSwitchedAt = -Infinity;
    // when the gun in hand last fired (seen as its magazine going down), to tell a pump from a switch delay
    firedAt = -Infinity;
    ammoSeen = { slot: -1, ammo: 0 };
    /** when to quickswitch after the last shot (undefined: not this time) */
    quickSwitchAt: number | undefined;
    /** how much this bot cares about looks: some like to change clothes, most don't bother */
    fashion = Math.random() < 0.85 ? util.random(0.5, 1) : 0;
    /** what we were wearing when we first looked at the ground */
    spawnOutfit?: string;
    /** a stone or armoured wall sealing off the container we're after, and when we started on it */
    breach?: { wall: Obstacle; crate: Obstacle; since: number };
    /** when to next look for what's left to open in the bunker we're in */
    bunkerCheckAt = 0;
    /** the kind of melee we need to break into a sealed room (a sledgehammer for stone), while it lasts */
    breachNeed?: { stone: boolean; until: number };
    /** how much this bot shows its feelings with emotes (a few never do) */
    chatty = Math.random() < 0.02 ? 0 : util.random(0.6, 1);
    emoteAt = -Infinity;
    feelTimer = 0;
    /** what things looked like last tick, to notice what just happened */
    private mood?: {
        kills: number;
        downed: boolean;
        mates: Player[];
        readiness: number;
        won: boolean;
        health: number;
        mateKills: number;
        matesDowned: Player[];
        inGas: boolean;
    };
    /** the last enemy we knocked down (so it's only celebrated once) */
    private knocked?: Player;
    /** lowest health since the last fight started, to notice scraping through one */
    private lowSince = 100;
    /** when to next do something silly while nothing's going on */
    private chillAt?: number;
    /** when to say hello to a real player in our squad (once, shortly after we spawn) */
    private helloAt?: number;

    /** how this bot likes to play (see PLAY_STYLES) */
    style: PlayStyle = "balanced";
    /** its own small differences from others of its level and style (see QUIRK_STATS) */
    quirks: Quirks = randomQuirks();

    constructor(
        readonly player: Player,
        level: number,
        readonly claims: LootClaims,
        readonly comms: SquadComms,
        style: PlayStyle = randomPlayStyle(),
        probability = false,
    ) {
        this.skill = makeSkill(level);
        if (probability) this.prob = new ProbBrain(this, level);
        this.setStyle(style);
        this.lastPos = v2.copy(player.pos);
    }

    setStyle(style: PlayStyle) {
        this.style = style;
        this.skill = makeSkill(this.skill.level, style, this.quirks);
        this.prob?.tune(this.skill);
        this.comms.styles.set(this.player, style);
    }

    get styleDef(): StyleDef {
        return PLAY_STYLES[this.style];
    }

    /** A chance from PROB_RULES at our level (a probability bot's own: shifted by what it plays for). */
    chance(rule: ProbRule): number {
        return this.prob ? this.prob.p(rule) : probAt(rule, this.skill.level);
    }

    get game(): Game {
        return this.player.game;
    }

    /**
     * How well geared a player is, for sizing up a fight: their armor levels (0-6) plus their best loaded gun (about
     * 3 for a decent AR, under 2 for a pistol, 0 for none).
     */
    gearScore(pl: Player): number {
        let rating = 0;
        for (const slot of GUN_SLOTS) {
            const def = gunDef(pl.weapons[slot].type);
            if (def && readyAmmo(pl, slot) > 0) rating = Math.max(rating, gunRating(def));
        }
        return gearTier(pl.helmet) + gearTier(pl.chest) + 3 * Math.min(rating / REF_RATING, 1.6);
    }

    /** A player's fighting strength, as well as we can read it (see playerPower). */
    powerOf(pl: Player): number {
        return playerPower(pl, this.skill.counterplay);
    }

    update(dt: number) {
        const p = this.player;
        if (p.dead || p.disconnected) return;
        // Cobalt: everyone starts at the class menu, and nothing happens until a class is picked
        if (this.game.map.perkMode && !p.role) {
            this.pickClass();
            return;
        }
        if ((this.feelTimer -= dt) <= 0) {
            this.feelTimer = 0.25;
            this.feel();
        }

        // something just happened (we got hit, our target died): think again soon instead of waiting
        // for the next decision; how soon depends on the level's reaction time
        const gotHit = p.health < this.lastTickHealth - 4;
        const lostTarget = !!this.target && this.target.dead;
        if (gotHit) this.hurtAt = this.comms.time;
        if (gotHit || lostTarget) this.thinkTimer = Math.min(this.thinkTimer, this.skill.reaction * 0.5);
        // just dropped who we were shooting at: most people keep firing at the spot a moment longer (see act)
        if (lostTarget && this.target !== this.afterKillOf) {
            const t = this.target!;
            const now = this.comms.time;
            this.afterKillOf = t;
            if (now - this.lastSeenAt < 0.5 && now - this.firedAt < 1 && Math.random() < this.chance("shootDead")) {
                this.afterKill = { pos: v2.copy(t.pos), until: now + util.random(0.25, 0.6) };
            }
        }
        this.lastTickHealth = p.health;

        // (a probability bot confused by a shot from far off does nothing for a moment: see ProbBrain.confused)
        const confused = !!this.prob?.confused();
        this.thinkTimer -= dt;
        if (this.thinkTimer <= 0 && !confused) {
            this.thinkTimer = this.skill.thinkInterval * this.thinkSlow * util.random(0.8, 1.2);
            this.think();
        }

        if (!confused) this.quickSwitch();
        this.act(dt);
        this.sendInputs();
    }

    // ------------------------------------------------------------------
    // Perception / decisions (runs a few times per second)
    // ------------------------------------------------------------------

    think() {
        const p = this.player;
        const sk = this.skill;
        const dt = sk.thinkInterval * this.thinkSlow;

        this.updateStuck(dt);
        // only hold on to a gun for swapping while actually standing at the gun we want
        if (this.swapSlot !== undefined && (this.target || !this.lootTarget || this.lootTarget.destroyed)) {
            this.swapSlot = undefined;
        }
        this.habitRolls.clear();
        this.scanObstacles();
        this.pickTarget();
        this.comms.setTarget(p, this.target);
        this.pickHidden();
        // overwatch's whole job is accurate fire from range: it stands still to shoot far more often
        const watching = this.role === "overwatch" && !!this.plan
            && (this.plan.strategy === "push" || this.plan.strategy === "engage");
        this.plantsFeet = Math.random() < (watching ? Math.min(1, sk.plantToShoot + 0.4) : sk.plantToShoot);
        this.plantsBurst = Math.random() < sk.burstPlant;
        this.hesitating = Math.random() < sk.hesitation;
        this.updateOutlook(dt);
        this.rollTemper();
        this.hearGunfire();
        this.huntTheHunted();
        this.readCalls();
        if (sk.tactics && this.comms.plannerOf(p) === p && this.comms.time >= this.nextPlanAt) {
            // (lower strategy: slower to react to how things have changed)
            this.nextPlanAt = this.comms.time + 1 + (1 - sk.strategy) * 5;
            this.makePlan();
        }
        this.followPlan();
        this.pickAssist();
        this.command();
        this.pickDuty(dt);
        this.pickLoneSpot(dt);
        this.pickRange();
        this.readBattle();
        this.updateDuck();
        this.pickWeapon();
        this.pickHide();
        this.pickHeal();
        this.pickScope();
        this.checkBullets();
        this.checkGrenades();
        this.pickThrow();
        this.pickSpecialShot();
        this.pickRally();
        this.sendPings();

        // unarmed against a gun: fists don't win that. If there's a gun on the ground that isn't past them,
        // dash for it, unless they're close enough to punch first
        const unarmedVsGun = sk.avoidsGunsUnarmed && !!this.target && !this.target.downed
            && !this.hasUsableGun() && isArmed(this.target) && v2.distance(p.pos, this.target.pos) > 4;
        // neither of us has a gun and they're still a way off: whoever finds one first wins, so loot on and only
        // trade punches once they come close or start hitting us
        this.skipsBrawl = !!this.target && !this.target.downed && !this.hasUsableGun() && !isArmed(this.target)
            && v2.distance(p.pos, this.target.pos) > sk.brawlRange && this.comms.time - this.hurtAt > 2;
        // a fight we could leave be (they haven't noticed us): weigh up everything else too
        this.mayPass = this.fightToPass() > 0;
        // probability bots: roll what to do about it (going in without a gun, retreats, specials)
        this.prob?.think();
        // backing off: some shoot back the whole way, the rest only once cornered (a probability bot always does,
        // unless it's down under 20)
        if (!this.retreating) this.retreatShoots = undefined;
        else {
            this.retreatShoots ??= this.prob && p.health >= 20 ? true : Math.random() < this.chance("retreatShoot");
        }

        // find somewhere the enemy can't see us while we back off and heal
        this.coverTimer -= dt;
        if (this.retreating && this.target) {
            if (this.coverTimer <= 0 || !this.coverPos) {
                this.coverTimer = 1;
                this.coverPos = this.shelter() ?? this.findCover(this.target.pos);
            }
            // nowhere to hide and they're right on us: turning our back is worse than fighting
            if (!this.coverPos && this.targetVisible && v2.distance(p.pos, this.target.pos) < 12) {
                this.retreating = false;
            }
        } else {
            this.coverPos = undefined;
            this.shelterPos = undefined;
        }
        // in a gunfight: keep track of the nearest cover from them, to reload and heal behind
        this.fightCoverTimer -= dt;
        // (rolled each decision: lower levels often just stand there reloading)
        this.usesCover = Math.random() < sk.coverUse + (sk.coverUse > 0 ? this.battle.cover : 0);
        if (this.throwPlan?.fromCover || this.duck) this.usesCover = true;
        if (
            this.target && !this.retreating && this.usesCover
            && (this.hasUsableGun() || this.throwPlan?.fromCover || this.duck)
        ) {
            const d = v2.distance(p.pos, this.target.pos);
            if (d > 8 && (this.fightCoverTimer <= 0 || !this.fightCover)) {
                this.fightCoverTimer = 1;
                const c = this.findCover(this.target.pos, this.duck ? this.otherThreats() : []);
                this.fightCover = c && v2.distance(c, p.pos) <= this.duckReach() ? c : undefined;
            } else if (d <= 8) {
                this.fightCover = undefined;
            }
        } else {
            this.fightCover = undefined;
        }

        this.urgentLoot = false;
        // an enemy we can't see and isn't close doesn't stop us weighing up everything else
        const distracted = !!this.target && !this.targetVisible && v2.distance(p.pos, this.target.pos) > 15
            && this.hasUsableGun();
        // a downed teammate is always on our mind, fight or no fight (chooseIntent weighs the danger)
        this.pickReviveTarget();
        // kneeling over a teammate and it's getting dangerous: get up and deal with it (nearly done: finish). A
        // paramedic gets up to carry them out instead (see shouldCarry)
        const down = p.playerBeingRevived;
        if (
            p.actionType === GameConfig.Action.Revive && !p.carryTargets.length
            && p.action.duration - p.action.time > 0.7
            && (p.role === "paramedic" ? !!down && this.shouldCarry(down) : this.reviveDanger(down))
        ) {
            this.inputs.push(Input.Cancel);
        }
        if (unarmedVsGun && this.target) {
            this.pickLoot(true);
            const loot = this.lootTarget;
            this.urgentLoot = !!loot && this.armsUs(loot.type)
                && v2.distance(loot.pos, this.target.pos) > v2.distance(loot.pos, p.pos);
        } else if (!this.target || this.retreating || distracted || this.skipsBrawl || this.mayPass) {
            if (!this.reviveTarget) this.pickLoot();
            this.pickExplore();
            this.pickAirdrop();
            this.pickFlagTarget();
        } else if (!this.hasUsableGun() && v2.distance(p.pos, this.target.pos) > 7) {
            // unarmed in a fight: run for the nearest gun instead of punching
            this.pickLoot(true);
            this.urgentLoot = !!this.lootTarget && this.armsUs(this.lootTarget.type);
        } else {
            this.crateTarget = undefined;
        }
        this.pickLandmark();
        this.pickClearTarget();
        this.useDoors();
        this.skipPathPoints();

        // aim error drifts instead of jittering every tick, like a human hand
        // (kept for a target 10 units off: aimMiss scales it to wherever they are when we shoot)
        const panicking = this.comms.time - this.hurtAt < 1.5 ? 1 + sk.panic : 1;
        // (first shots at someone go wider, tightening the longer we stay on them)
        const settle = BATTLE.settleAim ? math.lerp(math.clamp(this.trackTime / sk.settleTime, 0, 1), 1.4, 0.7) : 1;
        const err = sk.aimError * (p.moveVel && v2.length(p.moveVel) > 1 ? 1.3 : 1) * panicking * settle;
        this.aimOffsetGoal = v2.mul(v2.randomUnit(), util.random(0, err));
        this.meleeAimGoal = util.random(-1, 1) * sk.meleeAimError;

        // with everything weighed up, decide what to do until the next think
        this.chooseIntent();
    }

    /** a building we're backing off into to heal (see shelter), or null: none this time */
    shelterPos?: Vec2 | null;
    /**
     * Backing off to heal: a building close by, away from them, is better than a rock (walls all round, and they have
     * to come in through a door to follow). Decided once per retreat (cover users more often), so we don't dither.
     */
    shelter(): Vec2 | undefined {
        const p = this.player;
        const t = this.target;
        if (this.shelterPos !== undefined) return this.shelterPos ?? undefined;
        this.shelterPos = null;
        if (!t || p.layer !== 0 || Math.random() > 0.35 + this.skill.coverUse) return undefined;
        const comms = this.comms;
        if (comms.buildingAt(this.game, p.pos)) return undefined;
        const spot = comms.buildingNear(this.game, p.pos, 24);
        if (!spot || this.zoneUnsafe(spot)) return undefined;
        // not towards them, and not the building they're in
        if (v2.distance(spot, t.pos) < v2.distance(p.pos, t.pos) - 2) return undefined;
        const theirs = comms.buildingAt(this.game, t.pos);
        if (theirs && theirs === comms.buildingAt(this.game, spot)) return undefined;
        this.shelterPos = spot;
        return spot;
    }

    updateStuck(dt: number) {
        const p = this.player;
        const moved = v2.distance(p.pos, this.lastPos);
        // (up against a door that's opening is waiting, not being stuck)
        if (v2.length(this.moveDir) > 0.1 && moved < 0.25 * (dt / 0.25) && !this.doorOpeningNear()) {
            this.stuckTimer += dt;
            if (this.stuckTimer > 0.8) {
                this.stuckTimer = 0;
                this.path = undefined;
                const blocker = this.breakableAhead(this.moveDir, 2.5);
                if (blocker && !this.target) {
                    this.setClearTarget(blocker);
                    this.lastPos = v2.copy(p.pos);
                    return;
                }
                // back off in a random sideways direction for a moment
                this.unstuckDir = v2.normalizeSafe(
                    v2.add(v2.mul(this.moveDir, -0.5), v2.mul(v2.perp(this.moveDir), Math.random() < 0.5 ? 1 : -1)),
                    v2.randomUnit(),
                );
                this.unstuckTimer = util.random(0.4, 0.9);
                this.wanderDir = v2.randomUnit();
                if (this.lootTarget) this.ignored.add(this.lootTarget.__id);
                this.lootTarget = undefined;
                if (this.crateTarget && !this.breakableAhead(this.moveDir, 2.5)) {
                    this.ignored.add(this.crateTarget.__id);
                    this.crateTarget = undefined;
                }
                // try opening doors in the way
                this.inputs.push(Input.Use);
            }
        } else {
            this.stuckTimer = 0;
        }
        this.lastPos = v2.copy(p.pos);
    }

    scanObstacles() {
        const p = this.player;
        const objs = this.game.grid.intersectCollider(collider.createCircle(p.pos, 7));
        this.nearObstacles.length = 0;
        for (const o of objs) {
            if (o.__type !== ObjectType.Obstacle) continue;
            if (o.dead || !o.collidable || !util.sameLayer(o.layer, p.layer)) continue;
            this.nearObstacles.push(o);
        }
    }

    isHostile(other: Player) {
        const p = this.player;
        if (other === p || other.dead) return false;
        if (this.game.isTeamMode && other.teamId === p.teamId) return false;
        return true;
    }

    /** True if no bullet-blocking obstacle is between the bot and `pos`. */
    hasLineOfSight(pos: Vec2) {
        const p = this.player;
        const objs = this.game.grid.intersectLineSegment(p.pos, pos);
        for (const o of objs) {
            if (o.__type !== ObjectType.Obstacle) continue;
            if (o.dead || !o.collidable || !util.sameLayer(o.layer, p.layer)) continue;
            if (o.height < GameConfig.bullet.height) continue;
            if (collider.intersectSegment(o.collider, p.pos, pos)) return false;
        }
        return true;
    }

    pickTarget() {
        const p = this.player;
        const sk = this.skill;
        let best: Player | undefined;
        let bestScore = Infinity;
        let bestVisible = false;
        let visibleCount = 0;
        let standing = 0;
        const seen = new Set<Player>();
        const inView: Player[] = [];
        const sight = this.viewRange();
        const lone = LONE_ROLES.has(p.role);
        // each is the other's best target: the Nukr has no Ironskin, the Survivr no Flak Jacket
        const rival = p.role === "last_man" ? "lone_nukr" : p.role === "lone_nukr" ? "last_man" : undefined;
        const knockers = new Set<Player>();
        for (const mate of this.groupmates()) if (mate.downed && mate.downedBy) knockers.add(mate.downedBy);
        const marksman = p.hasPerk("targeting");
        // hit by someone we can't see while on our own: we know roughly where that came from, so they count as a
        // hidden enemy for a few seconds even beyond our sight (gas damage doesn't name a shooter, and lastDamagedBy
        // may be stale then). Not with teammates close: tested worse in 4v4 squads, chasing or ducking a shooter out
        // of view pulled bots out of the squad's fight
        const now = this.comms.time;
        const shooter = p.lastDamagedBy;
        if (
            p.health < this.lastHealth - 0.5 && shooter && !shooter.dead && this.isHostile(shooter)
            && !this.game.gas.isInGas(p.pos) && Math.random() < sk.instinct
            && (v2.distance(p.pos, shooter.pos) > sight || !this.hasLineOfSight(shooter.pos))
        ) {
            this.shotBy = shooter;
            this.shotAt = now;
        }
        const company = this.groupmates().some((m) => !m.downed && v2.distance(m.pos, p.pos) < 20);
        const ambusher = this.shotBy && !this.shotBy.dead && now - this.shotAt < 3 && !company ? this.shotBy : undefined;
        // lieutenants back up the whole team: how many teammates are on each enemy
        const teamFocus = p.role === "lieutenant" || p.role === "captain" ? new Map<Player, number>() : undefined;
        if (teamFocus) {
            for (const [mate, t] of this.comms.targets) {
                if (t && mate !== p && !mate.dead && mate.teamId === p.teamId && v2.distance(mate.pos, p.pos) < 45) {
                    teamFocus.set(t, (teamFocus.get(t) ?? 0) + 1);
                }
            }
        }
        // (in big matches only those around us are looked at: see playersNear)
        const near = this.comms.playersNear(p.pos, sight);
        for (const other of ambusher && !near.includes(ambusher) ? [...near, ambusher] : near) {
            if (other.dead || !this.isHostile(other)) continue;
            if (!util.sameLayer(other.layer, p.layer) && !(other.layer & 2) && !(p.layer & 2)) continue;
            const d = v2.distance(p.pos, other.pos);
            if (d > sight && other !== ambusher) continue;
            const visible = d <= sight && this.hasLineOfSight(other.pos);
            if (visible) {
                inView.push(other);
                this.comms.report(p, other);
                // only enemies actually facing us count as a threat
                const facing = v2.dot(other.dir, v2.normalizeSafe(v2.sub(p.pos, other.pos), other.dir)) > 0.7;
                if (d < 30 && !other.downed && facing) visibleCount++;
                if (d < 32 && !other.downed) standing++;
            }
            // ambushing: leave that squad to their fight unless they come right at us
            // (the squad's target only steers where we go; whoever is actually closest still gets shot first)
            const plan = this.plan;
            if (plan?.strategy === "ambush" && plan.target?.groupId === other.groupId && d > 18) continue;
            // hidden enemies are only "felt" when very close
            if (!visible && d > 12 && other !== this.target && other !== ambusher) continue;
            let score = d;
            // focus fire: help teammates finish whoever they're already shooting
            score -= this.comms.focusOn(p, other) * sk.focusFire;
            if (!visible) score += 20;
            // smart bots finish off weak / downed enemies, but don't fixate on downed ones when others are around
            // (counterplay: weak means little health left once their armor is counted)
            const weakness = math.lerp(
                sk.counterplay,
                100 - other.health,
                100 - Math.min(effectiveHp(other), 200) / 2,
            );
            score -= sk.finisher * weakness;
            // the Lone Survivr gets health, adrenaline and speed for every kill: knocked players are a free refill
            // (with others still shooting at us, only the ones within a few steps)
            if (other.downed) {
                // squads: a knocked enemy left alone gets picked up again. With nobody standing in view to shoot at
                // us meanwhile, finishing them is the best use of the moment
                if (!lone && this.uses("finishSafe") && this.game.isTeamMode && this.standing === 0 && sk.counterplay > 0) {
                    score -= 6;
                } else if (!lone) score += sk.downedPenalty;
                else if (this.standing === 0) score -= 12;
                else score += d < 5 ? 0 : sk.downedPenalty;
            }
            // marksmen do extra damage to anyone with a perk, so they pick out enemies with roles
            if (marksman && !other.downed && other.perks.length) {
                score -= HIGH_VALUE_ROLES.has(other.role) ? 24 : 16;
            }
            if (rival && visible && !other.downed && other.role === rival) score -= 8;
            if (teamFocus) score -= 3 * Math.min(teamFocus.get(other) ?? 0, 3);
            if (sk.counterplay > 0 && !other.downed) {
                // someone picking up a teammate stands still and can't shoot back: the best target there is
                if (this.uses("shootRevivers") && visible && other.actionType === GameConfig.Action.Revive) score -= 8;
                // trade: whoever just knocked one of us is out in the open, mid fight
                if (this.uses("trade") && knockers.has(other)) score -= 6;
            }
            // counterplay: the most dangerous enemy we can drop quickly goes first
            if (sk.counterplay > 0 && visible && !other.downed) score -= this.threatBonus(other, d, seen);
            if (other === this.target) score -= 5; // target stickiness
            // one at a time: whoever is furthest from their friends, and see it through
            if (lone && !other.downed) {
                let friends = 0;
                for (const s of this.comms.sightingsFor(p.teamId)) {
                    const e = s.enemy;
                    if (e !== other && !e.dead && !e.downed && v2.distance(s.pos, other.pos) < 10) friends++;
                }
                score += 2.5 * Math.min(friends, 3) - (other === this.target ? 4 : 0);
            }
            if (score < bestScore) {
                bestScore = score;
                best = other;
                bestVisible = visible;
            }
        }
        // forget the threat read on enemies out of sight
        for (const enemy of this.threatMem.keys()) if (!seen.has(enemy)) this.threatMem.delete(enemy);
        if (best !== this.target) {
            // noticing someone new takes the full reaction time; swinging over to someone already in view (or back
            // to who we were just fighting) is only a flick of the aim
            const known = best && this.spottedAt.get(best);
            const quick = known !== undefined && now - known < 2.5;
            this.reactionTimer = sk.reaction * util.random(0.7, 1.3) * (quick ? 0.35 : 1);
            if (best && !this.target) this.aimOffset = v2.mul(v2.randomUnit(), sk.aimError * 2);
        }
        for (const e of inView) this.spottedAt.set(e, now);
        if (this.spottedAt.size > 12) {
            for (const [e, t] of this.spottedAt) if (e.dead || now - t > 10) this.spottedAt.delete(e);
        }
        this.target = best;
        this.targetVisible = bestVisible;
        this.standing = standing;
        if (best && bestVisible) {
            this.lastSeenPos = v2.copy(best.pos);
            this.lastSeenAt = this.comms.time;
            this.lastSeenVel = v2.copy(best.moveVel);
        }
        // anything hostile around, or losing health (shot from somewhere we can't see)
        if (best || p.health < this.lastHealth - 0.5) this.lastThreatAt = this.comms.time;
        this.lastHealth = p.health;

        // decide whether to disengage: hurt and able to heal, or outnumbered
        let allies = 1;
        for (const mate of this.groupmates()) {
            if (!mate.downed && v2.distance(mate.pos, p.pos) < 20) allies++;
        }
        this.pressure = visibleCount - allies;
        // adapts: losing its trades lately, it bails out sooner; winning them, it hangs in a bit longer
        const retreatAt = sk.retreatAt * (1 + sk.adapt * (this.form < 0 ? -0.5 * this.form : -0.2 * this.form));
        // recon is quick and hard to hit: it gets out early, heals and comes back
        const lowHp = p.health < retreatAt + (p.role === "recon" ? 15 : 0)
            + (this.temper === "passive" ? 10 : this.temper === "aggressive" ? -5 : 0);
        // (soda and pills count: adrenaline heals over time, see pickHeal)
        const inv = p.invManager;
        const canHeal = inv.has("healthkit") || inv.has("bandage") || inv.has("painkiller") || inv.has("soda");
        const outnumbered = (this.pressure >= 1 && p.health < sk.outnumberedAt)
            || (this.pressure >= 2 && p.health < sk.swarmedAt);
        // no point running from a fight we're clearly winning
        // (counterplay: health counted through armor and guns, theirs and ours)
        const cp = sk.counterplay;
        const strength = (pl: Player) => math.lerp(cp, pl.health, 100 * playerPower(pl, 1));
        const winning = !!best && strength(best) + 15 < strength(p) && this.pressure <= 0;
        this.retreating = !!best && !p.downed && !winning && ((lowHp && canHeal) || outnumbered);
        if (this.retreating && best && strength(best) < 25 && sk.finishesKills && this.pressure <= 0) {
            this.retreating = false; // go for the kill
        }
        // finishing someone knocked right next to us heals more than hiding would
        if (lone && best?.downed && bestVisible && standing === 0 && v2.distance(best.pos, p.pos) < 10) this.retreating = false;
        // losing the exchange going on right now (taking far more than we're dealing), already hurt and with
        // something to heal with: back off and reset now, rather than trade down to nothing first
        if (
            BATTLE.loseTrade && !this.retreating && best && !p.downed && canHeal && !winning && sk.adapt > 0.1
            && this.style !== "rusher" && p.health < 70 && this.takenNow > 30 && this.takenNow > this.dealtNow * 2 + 10
        ) {
            this.retreating = true;
        }
        // probability bots: low, they back off to heal only if this low spell's roll says so
        if (this.prob && best && !p.downed) this.retreating = this.prob.retreats(canHeal, best);
        // still being shot at by someone out of view (on our own, see above): get out of the open first (cover from
        // where it came from, or out of their range), and only then decide what to do about them. Not mid-revive:
        // finish getting them up
        if (
            ambusher && best === ambusher && !bestVisible && !p.downed
            && p.actionType !== GameConfig.Action.Revive
        ) {
            this.retreating = true;
        }
    }

    /**
     * Counterplay: how urgently an enemy needs shooting, as a targeting bonus (in distance units). Rates the
     * damage they'd do to us right now (their gun at this range through our armor, more if they're aiming at
     * us and firing) against how fast we'd drop them (our gun through their armor and health): the classic
     * "kill what hurts most and dies fastest" order. Smoothed over a few seconds so a glance away doesn't
     * flip our target (every switch costs a reaction delay). Higher levels weigh it more.
     */
    threatBonus(enemy: Player, dist: number, seen: Set<Player>): number {
        const p = this.player;
        const cp = this.skill.counterplay;
        const err = this.aimErrRad();
        const facing = v2.dot(enemy.dir, v2.normalizeSafe(v2.sub(p.pos, enemy.pos), enemy.dir));
        const aimed = facing > 0.95 ? 1 : facing > 0.8 ? 0.6 : 0.25;
        const firing = enemy.shotSlowdownTimer > 0 ? 1.3 : 1;
        const toUs = threatAt(enemy, dist, err) * damageTaken(p) * aimed * firing;
        let ours = 0;
        for (const slot of GUN_SLOTS) {
            const def = gunDef(p.weapons[slot].type);
            if (def && readyAmmo(p, slot) > 0) ours = Math.max(ours, gunDpsOf(p, def, dist, err));
        }
        const killRate = (ours * damageTaken(enemy)) / Math.max(enemy.health, 1);
        const urgency = toUs * killRate;
        const prev = this.threatMem.get(enemy) ?? urgency;
        const smooth = math.lerp(0.35, prev, urgency);
        this.threatMem.set(enemy, smooth);
        seen.add(enemy);
        return cp * 2 * math.clamp(smooth, 0, 8);
    }

    /**
     * Counterplay: works out from both loadouts and both players' armor at which distance we'd down them
     * fastest compared to how fast they'd down us (a shotgun gets kited, a sniper gets rushed), and whether
     * they're stuck in a reload or a heal and worth jumping on.
     */
    pickRange() {
        const p = this.player;
        const sk = this.skill;
        const t = this.target;
        this.rangeGoal = undefined;
        this.edgeHere = undefined;
        this.punish = false;
        if (sk.counterplay <= 0 || !t || t.dead || t.downed || !this.targetVisible) return;
        const err = this.aimErrRad();
        const inv = p.invManager;
        const ours = GUN_SLOTS.map((s) => {
            const def = gunDef(p.weapons[s].type);
            if (!def) return undefined;
            const reserve = inv.isValid(def.ammo) ? inv.get(def.ammo) : 0;
            return p.weapons[s].ammo > 0 || reserve > 0 || def.ammoInfinite ? def : undefined;
        });
        const toUs = damageTaken(p);
        const toThem = damageTaken(t);
        // how much faster we down them than they down us, at a distance
        const edge = (d: number) => {
            let dps = 0;
            for (const def of ours) if (def) dps = Math.max(dps, gunDpsOf(p, def, d, err));
            const ourRate = (dps * toThem) / Math.max(t.health, 1);
            const theirRate = (threatAt(t, d, err) * toUs) / Math.max(p.health, 1);
            return (ourRate + 0.02) / (theirRate + 0.02);
        };
        const dist = v2.distance(p.pos, t.pos);
        const here = edge(dist);
        this.edgeHere = here;
        let best = here;
        let at: number | undefined;
        for (const d of [5, 8, 11, 14, 18, 22, 27, 32]) {
            const e = edge(d);
            // only worth moving for a clear edge
            if (e > best * 1.2) {
                best = e;
                at = d;
            }
        }
        this.rangeGoal = at;
        // they can't shoot back for a moment: close in, if we're fit to and not outnumbered
        const A = GameConfig.Action;
        const busy = t.actionType === A.Reload || t.actionType === A.ReloadAlt || t.actionType === A.UseItem
            || t.actionType === A.Revive;
        const empty = !!gunDef(t.weapons[t.curWeapIdx].type) && readyAmmo(t, t.curWeapIdx) <= 0;
        this.punish = (busy || empty) && p.health > 45 && this.pressure <= 0 && Math.random() < sk.counterplay;
    }

    /** Took a real hit in the last moment (planting our feet now just makes us easier to hit). */
    underFire(): boolean {
        return this.uses("noPlantUnderFire") && this.comms.time - this.hurtAt < 0.6;
    }

    /**
     * Sizes up the fight from what's going on in it, and adjusts how the bot plays it: how many on each side,
     * health and ammo on both sides, what the enemy is holding and doing, how long they've been out of sight,
     * and the zone. Skill-scaled: beginners barely change how they play, higher levels adapt fully.
     */
    readBattle() {
        const p = this.player;
        const sk = this.skill;
        const t = this.target;
        const now = this.comms.time;
        if (!t || t.dead || p.downed) {
            this.battle = NO_READ;
            return;
        }
        // (how much the level adapts at all: 0 for beginners, 1 for experts)
        const k = math.clamp(sk.counterplay * 1.3 + sk.adapt * 0.3, 0, 1);
        const read: BattleRead = { range: 0, strafe: 1, cover: 0, chase: 0, flank: false, why: [] };
        const why = (s: string) => read.why.push(s);
        const dist = v2.distance(p.pos, t.pos);
        const hidden = !this.targetVisible;
        const unseenFor = now - this.lastSeenAt;

        // numbers: outnumbered, hang back and use cover; outnumbering them, close in
        if (this.pressure >= 1) {
            read.range += 5 * this.pressure;
            read.cover += 0.25;
            read.chase -= 12;
            why("outnumbered");
        } else if (this.pressure <= -2 && !t.downed) {
            read.range -= 4;
            read.chase += 8;
            why("outnumber them");
        }

        // health: well ahead of them, press; well behind, play safe and patient
        const lead = p.health - t.health;
        if (lead > 35 && this.pressure <= 0) {
            read.range -= 3;
            read.chase += 6;
            why("ahead on health");
        } else if (lead < -35) {
            read.range += 4;
            read.cover += 0.15;
            read.chase -= 10;
            why("behind on health");
        }

        // ammo: little left in total, don't go looking for a long fight
        const gun = gunDef(p.weapons[p.curWeapIdx].type);
        if (gun) {
            const inv = p.invManager;
            const total = p.weapons[p.curWeapIdx].ammo + (inv.isValid(gun.ammo) ? inv.get(gun.ammo) : 0);
            if (!gun.ammoInfinite && total < gun.maxClip) {
                read.chase -= 10;
                read.cover += 0.15;
                why("low on ammo");
            }
        }

        // what they're holding: a shotgun up close beats anything we've got unless ours is one too
        const theirs = gunDef(t.weapons[t.curWeapIdx].type);
        const ours = gun;
        if (theirs && theirs.bulletCount > 1 && !(ours && ours.bulletCount > 1) && dist < 12 && !t.downed) {
            read.range += 5;
            why("their shotgun");
        } else if (ours && ours.bulletCount > 1 && !(theirs && theirs.bulletCount > 1) && !hidden) {
            read.range -= 2;
            why("our shotgun");
        }

        // a shotgun against a rifle at range: crossing open ground to them is how shotguns lose. Out of sight, wait
        // at the corner for them to come close; in the open, make them miss on the way in
        if (
            this.uses("shotgunCorner") && ours && ours.bulletCount > 1 && theirs && theirs.bulletCount === 1
            && !t.downed && dist > 14
        ) {
            if (hidden) {
                read.chase -= 10;
                why("shotgun: wait at the corner");
            } else {
                read.strafe = Math.max(read.strafe, 1.4);
                read.cover += 0.2;
                why("shotgun at range");
            }
        }

        // a third party: a second enemy squad (another side, in modes with more than two) showed up while we're in
        // this. Whoever stays in the open fighting both loses, so back off and use cover
        const faction = this.game.map.factionMode;
        if (this.uses("thirdParty") && (this.game.isTeamMode || faction)) {
            const sides = new Set<number>();
            for (const s of this.comms.sightingsFor(p.teamId)) {
                const e = s.enemy;
                if (e.dead || e.downed || now - s.time > 4 || v2.distance(s.pos, p.pos) > 40) continue;
                sides.add(faction ? e.teamId : e.groupId);
            }
            if (sides.size >= 2) {
                read.range += 4;
                read.cover += 0.25;
                read.chase -= 10;
                why("third party");
            }
        }

        // nothing to shoot back with (a melee weapon, or guns but no ammo): they have to reach us, so don't let them
        if (this.uses("kiteMelee") && ours && !isArmed(t) && !t.downed && this.hasUsableGun()) {
            read.range += ours.bulletCount > 1 ? 2 : 6;
            read.chase += 4;
            why("kite their melee");
        }

        // their aim: looking right at us while we can't shoot back (reloading, healing), move a lot harder
        const facing = v2.dot(t.dir, v2.normalizeSafe(v2.sub(p.pos, t.pos), t.dir)) > 0.9;
        const A = GameConfig.Action;
        const busy = p.actionType === A.Reload || p.actionType === A.ReloadAlt || p.actionType === A.UseItem;
        if (facing && busy && !hidden) {
            read.strafe = 1.6;
            read.cover += 0.3;
            why("exposed while busy");
        }

        // out of sight: hurt, let them come to us; healthy and they've been hiding a while, go round the side
        if (hidden) {
            if (p.health < 55) {
                read.chase -= 15;
                why("hurt, holding");
            } else if (unseenFor > 3 && this.pressure <= 0 && dist < 40) {
                read.flank = true;
                why("flanking a camper");
            }
        }

        // the zone: they're outside the next safe zone and we're inside it, so the gas fights them for us
        const gas = this.game.gas;
        if (sk.zoneAware && gas.isOutSideSafeZone(t.pos) && !gas.isOutSideSafeZone(p.pos) && !t.downed) {
            read.chase -= 15;
            read.range += 3;
            why("let the zone have them");
        }

        // scaled by how well this level reads a fight
        read.range *= k;
        read.cover *= k;
        read.chase *= k;
        read.strafe = 1 + (read.strafe - 1) * k;
        read.flank = read.flank && Math.random() < k;
        this.battle = read;
    }

    /**
     * How empty the gun gets before a lull in the fight is used to reload it: half, or most of the way full when
     * we're about to go after them (a push or a chase is no time to run dry).
     */
    topUpAt(): number {
        const plan = this.plan;
        const going = (plan?.strategy === "push" || plan?.strategy === "engage") && plan.target === this.target
            || this.intent === "chase";
        return this.uses("topUpPush") && going && this.pressure <= 0 && this.skill.counterplay > 0 ? 0.8 : 0.5;
    }

    /** True if a knocked enemy has friends of theirs (still standing) close by, seen in the last few seconds. */
    friendsNear(downed: Player): boolean {
        const now = this.comms.time;
        for (const s of this.comms.sightingsFor(this.player.teamId)) {
            const e = s.enemy;
            if (e === downed || e.dead || e.downed || e.groupId !== downed.groupId || now - s.time > 5) continue;
            if (v2.distance(s.pos, downed.pos) < 15) return true;
        }
        return false;
    }

    /** Typical aim error in radians (half the level's worst case). */
    aimErrRad() {
        return this.skill.aimError / 20;
    }

    /** How much of a gun's power we can actually use, given the ammo for it. */
    ammoFactor(def: GunDef, loaded: number) {
        const inv = this.player.invManager;
        const reserve = inv.isValid(def.ammo) ? inv.get(def.ammo) : 0;
        if (def.ammoInfinite || this.player.hasPerk("endless_ammo")) return 1;
        return math.clamp((loaded + reserve) / Math.max(def.maxClip * 2, 1), 0.25, 1);
    }

    /**
     * Overall fighting power of a pair of guns: the better of the two at each typical distance, weighted by the
     * distances our playstyle likes to fight at (a rusher wants a shotgun, a marksman a long gun).
     */
    loadoutValue(guns: Array<{ def: GunDef; ammo: number } | undefined>) {
        // judged like an expert would at every level: looting doesn't depend on the level
        const weights = this.styleDef.ranges;
        let sum = 0;
        for (let i = 0; i < FIGHT_RANGES.length; i++) {
            let best = 0;
            for (const g of guns) {
                if (g) best = Math.max(best, expertDps(g.def)[i] * this.ammoFactor(g.def, g.ammo));
            }
            sum += weights[i] * best;
        }
        return sum;
    }

    /**
     * Both gun slots full: which slot a gun on the ground would best replace, and how much better
     * (in percent) the loadout gets. Undefined if it isn't an upgrade.
     */
    swapFor(type: string): { slot: number; gain: number } | undefined {
        const p = this.player;
        const def = gunDef(type);
        if (!def) return undefined;
        const mine = GUN_SLOTS.map((s) => {
            const d = gunDef(p.weapons[s].type);
            return d ? { def: d, ammo: p.weapons[s].ammo } : undefined;
        });
        const cur = this.loadoutValue(mine);
        let best: { slot: number; gain: number } | undefined;
        for (let i = 0; i < GUN_SLOTS.length; i++) {
            // can't be put down (the bugler's bugle)
            if (mine[i]?.def.noDrop) continue;
            // the Lone Nukr's perks double the USAS's shrapnel, which the gun's own stats don't show
            if (p.role === "lone_nukr" && p.weapons[GUN_SLOTS[i]].type === "usas") continue;
            const next = [...mine];
            // a gun off the ground comes empty: count it as loaded if we carry its ammo
            next[i] = { def, ammo: 0 };
            // (plus how much more our style likes it than the gun it replaces)
            const gain = ((this.loadoutValue(next) - cur) / Math.max(cur, 1)) * 100 + this.gunBias(def)
                - this.gunBias(mine[i]?.def);
            if (!best || gain > best.gain) best = { slot: GUN_SLOTS[i], gain };
        }
        return best && best.gain > 15 ? best : undefined;
    }

    /** How much our playstyle likes a gun on top of what it does (see StyleDef.gunBias), in percent. */
    gunBias(def: GunDef | undefined): number {
        const bias = this.styleDef.gunBias;
        if (!def || !bias) return 0;
        const reach = bulletDef(def)?.distance ?? 100;
        if (def.bulletCount > 1 || (reach <= 120 && !def.pistol && def.fireMode !== "single")) return bias.close;
        if (def.fireMode === "single" && def.bulletCount === 1 && reach >= 300) return bias.long;
        return 0;
    }

    gunScore(slot: number, dist: number) {
        const p = this.player;
        const w = p.weapons[slot];
        const def = gunDef(w.type);
        if (!def || isUtilityGun(w.type)) return -Infinity;
        const reserve = p.invManager.isValid(def.ammo) ? p.invManager.get(def.ammo) : 0;
        if (w.ammo <= 0 && reserve <= 0) return -Infinity;
        if (this.skill.smartLoot) {
            // knows its guns: expected damage at this distance, from the gun's real stats
            let dps = gunDpsOf(p, def, dist, this.aimErrRad(), !this.plantsBurst);
            if (readyAmmo(p, slot) <= 0) dps *= 0.4; // needs a reload first
            return dps;
        }
        // beginners go by rough rules of thumb
        const range = (bulletDef(def)?.distance ?? 100) * (def.bulletCount > 1 ? 0.5 : 1);
        let score = 10;
        if (readyAmmo(p, slot) <= 0) score -= 6; // needs a reload first
        if (def.bulletCount > 1) score += dist < 10 ? 8 : dist > 20 ? -8 : 0; // shotguns
        if (dist > range * 0.8) score -= 10;
        if (def.fireMode === "auto" && dist < 25) score += 2;
        if (def.fireMode === "single" && def.bulletCount === 1 && dist > 25) score += 3; // snipers / dmrs
        return score;
    }

    /**
     * Quickswitch (a reflex, checked every frame): just fired a slow gun (pump shotgun, bolt-action sniper) and
     * the other gun is a loaded slow gun too: swap now. The free switch has it ready in a quarter second instead
     * of waiting out the pump, nearly doubling what two slow guns put out. Lower levels forget to more often,
     * and are slower to do it.
     */
    quickSwitch() {
        const p = this.player;
        const sk = this.skill;
        const cur = p.curWeapIdx;
        const curWeap = p.weapons[cur];
        const now = this.comms.time;
        // a shot: the magazine went down
        if (this.ammoSeen.slot === cur && curWeap.ammo < this.ammoSeen.ammo) {
            this.firedAt = now;
            this.quickSwitchAt = Math.random() < sk.quickSwitch
                ? now + sk.quickSwitchDelay * util.random(0.7, 1.3)
                : undefined;
        }
        this.ammoSeen.slot = cur;
        this.ammoSeen.ammo = curWeap.ammo;

        if (!sk.quickSwap || this.noQuickSwitch || this.quickSwitchAt === undefined || now < this.quickSwitchAt) return;
        const curGun = gunDef(curWeap.type);
        const other = GUN_SLOTS.find((s) => s !== cur);
        const od = other !== undefined ? gunDef(p.weapons[other].type) : undefined;
        const dist = this.target ? v2.distance(p.pos, this.target.pos) : 0;
        // worth it only while a good part of the pump is still ahead (the swap itself takes a quarter second)
        if (
            !this.target || !this.targetVisible || !curGun || other === undefined || !od || p.downed
            || curWeap.cooldown <= 0.35 || p.weapons[other].ammo <= 0
            // not between guns of the same deploy group: the game makes that switch slow
            || (od.deployGroup !== undefined && od.deployGroup === curGun.deployGroup)
            // only between two slow guns: we switch back for free after the other's shot. (Onto a fast gun it
            // doesn't pay: getting the pump gun back out later costs its full switch delay)
            || od.fireDelay < 0.5
            || this.gunScore(other, dist) <= this.gunScore(cur, dist) * 0.45
        ) {
            this.quickSwitchAt = undefined;
            return;
        }
        // busy, or the free switch isn't back yet (we just quickswitched to this gun): keep it in mind
        if (p.freeSwitchTimer >= 0 || p.isReloading() || p.actionType === GameConfig.Action.UseItem) return;
        if (this.swapSlot !== undefined || this.throwPlan || this.specialShot || this.rallySwing) return;
        this.quickSwitchAt = undefined;
        this.inputs.push(other === WeaponSlot.Primary ? Input.EquipPrimary : Input.EquipSecondary);
        this.quickSwitchedAt = now;
    }

    pickWeapon() {
        const p = this.player;
        const sk = this.skill;
        if (p.downed || p.actionType === GameConfig.Action.UseItem) return;
        // (a probability bot running with its melee out keeps it out a moment)
        if (this.prob?.holdsWeapon()) return;
        // holding the gun we're about to swap out, or busy with a grenade (or waving the flag)
        if (this.swapSlot !== undefined || this.throwPlan || this.specialShot || this.rallySwing) return;
        // busy punching open a crate: every swap resets the swing cooldown, so leave the fists out
        if (!this.target && this.comms.time - this.smashAt < 0.6) return;
        const cur = p.curWeapIdx;
        const dist = this.target ? v2.distance(p.pos, this.target.pos) : 20;

        let bestSlot: number | undefined;
        let bestScore = -Infinity;
        for (const slot of GUN_SLOTS) {
            const score = this.gunScore(slot, dist);
            if (score > bestScore) {
                bestScore = score;
                bestSlot = slot;
            }
        }

        const curWeap = p.weapons[cur];
        // (a bugle or flare gun in hand is no use in a fight: put it away like we'd draw a gun from melee)
        const noFighting = curWeap.type === "bugle" || (!!this.target && isUtilityGun(curWeap.type));
        const curGun = noFighting ? undefined : gunDef(curWeap.type);

        this.meleeMode = this.prob ? this.prob.wantsMelee() : this.wantsMelee();
        // potato mode: pick which weapon gets the kill (and so gets swapped for a random one)
        const potato = this.target ? this.potatoPick(dist) : undefined;
        if (potato === "melee") this.meleeMode = true;
        if (bestSlot === undefined || this.meleeMode) {
            if (cur !== WeaponSlot.Melee) this.inputs.push(Input.EquipMelee);
            return;
        }

        if (this.target) {
            // just quickswitched: fire this one before going back (swapping again now wouldn't be free)
            if (this.comms.time - this.quickSwitchedAt < 0.8 && curGun && curWeap.ammo > 0 && curWeap.cooldown <= 0.3) {
                return;
            }
            if (typeof potato === "number") {
                if (cur !== potato) this.inputs.push(potato === WeaponSlot.Primary ? Input.EquipPrimary : Input.EquipSecondary);
                return;
            }
            // ducking into cover to reload: start now (reloading doesn't slow us), it's done by the time we're there
            if (this.duck === "reload") {
                if (!p.isReloading() && curGun && curWeap.ammo < curGun.maxClip) this.inputs.push(Input.Reload);
                return;
            }
            // a lull in the fight (they're out of sight for a moment): top up now rather than run dry later
            if (
                this.uses("lullReload") && curGun && sk.topOffReload && !this.targetVisible && !p.isReloading()
                && this.comms.time - this.lastSeenAt > 1.2 && curWeap.ammo < curGun.maxClip * this.topUpAt()
                && p.invManager.isValid(curGun.ammo) && p.invManager.get(curGun.ammo) > 0
                && v2.distance(p.pos, this.target.pos) > 6
            ) {
                this.inputs.push(Input.Reload);
                return;
            }
            // mid fight: if the current gun is empty, either swap to a loaded one or reload
            if (curGun && readyAmmo(p, cur) <= 0) {
                const other = GUN_SLOTS.find((s) =>
                    s !== cur && readyAmmo(p, s) > 0 && gunDef(p.weapons[s].type) && !isUtilityGun(p.weapons[s].type)
                );
                if (sk.quickSwap && other !== undefined) {
                    this.inputs.push(other === WeaponSlot.Primary ? Input.EquipPrimary : Input.EquipSecondary);
                } else if (!p.isReloading()) {
                    this.inputs.push(Input.Reload);
                }
                return;
            }
            const curScore = curGun ? this.gunScore(cur, dist) : -Infinity;
            // avoid flicking between guns: only switch for a clear improvement (or a lower level bot's whim). A
            // switch isn't free: the gun can't fire for its switch delay (a quarter second once a second), so
            // count that lost time against what the better gun does over the next couple of seconds
            const nextDef = gunDef(p.weapons[bestSlot].type);
            const delay = p.freeSwitchTimer < 0 ? GameConfig.player.baseSwitchDelay : (nextDef?.switchDelay ?? 0.5);
            const net = bestScore * Math.max(0, 1 - delay / 2.5);
            const better = sk.smartLoot ? net > curScore * 1.2 + 2 : bestScore > curScore + 3;
            if (bestSlot !== cur && better && !p.isReloading()) {
                this.inputs.push(bestSlot === WeaponSlot.Primary ? Input.EquipPrimary : Input.EquipSecondary);
            }
        } else {
            const reserve = curGun && p.invManager.isValid(curGun.ammo) ? p.invManager.get(curGun.ammo) : 0;
            const wantsReload = !!curGun && reserve > 0
                && curWeap.ammo < curGun.maxClip * (sk.topOffReload ? 0.9 : 0.01);
            // nobody around and on the move: melee out is faster (guns weigh you down)
            // (not with Small Arms: a gun in hand is just as fast)
            // (a Flag Man at any level: the flag is what makes them quick)
            const holsters = sk.holsters || isFlag(p.weapons[WeaponSlot.Melee].type);
            const travelling = holsters && !p.hasPerk("small_arms") && this.comms.time - this.lastThreatAt > 4 && v2.length(this.moveDir) > 0.1;
            // the other gun's mag still low from the last fight: get it out and top it up too
            const otherLow = !wantsReload && sk.topOffReload && sk.quickSwap && !p.isReloading()
                && this.uses("reloadBoth") && this.comms.time - this.lastThreatAt > 2
                ? GUN_SLOTS.find((s) => {
                    const def = gunDef(p.weapons[s].type);
                    return s !== cur && !!def && !isUtilityGun(p.weapons[s].type) && !def.ammoInfinite
                        && p.weapons[s].ammo < def.maxClip * 0.6 && p.invManager.isValid(def.ammo)
                        && p.invManager.get(def.ammo) > 0;
                })
                : undefined;
            if (wantsReload) {
                // top off magazines when nothing is happening (before holstering)
                if (!p.isReloading()) this.inputs.push(Input.Reload);
            } else if (otherLow !== undefined) {
                this.inputs.push(otherLow === WeaponSlot.Primary ? Input.EquipPrimary : Input.EquipSecondary);
            } else if (travelling) {
                if (cur !== WeaponSlot.Melee && !p.isReloading()) this.inputs.push(Input.EquipMelee);
            } else if (cur !== bestSlot && (!curGun || this.gunScore(cur, dist) < bestScore)) {
                this.inputs.push(bestSlot === WeaponSlot.Primary ? Input.EquipPrimary : Input.EquipSecondary);
            }
        }
    }

    /**
     * Lone Survivr and grenadier (who carries a katana): melee for finishing knocked players, and for anyone in
     * arm's reach while our gun is empty or reloading, or while they can't shoot back.
     */
    wantsMelee(): boolean {
        const p = this.player;
        const t = this.target;
        if (!LONE_ROLES.has(p.role) && p.role !== "grenadier") return false;
        if (!t || t.dead || !this.targetVisible || this.retreating) return false;
        const d = v2.distance(p.pos, t.pos);
        if (t.downed) {
            // walking up to someone with their friends around gets us killed: shoot them instead
            return d < 14 && this.coastClear();
        }
        // (a bit further once we've started, so we don't flick back and forth)
        if (d > (this.meleeMode ? 7 : 4.5)) return false;
        const gun = GUN_SLOTS.some((s) => readyAmmo(p, s) > 0 && this.gunScore(s, d) > 0);
        if (!gun || p.isReloading()) return true;
        // a fist fight against someone without a gun saves the ammo, and they can't punish it
        return !isArmed(t) && this.coastClear();
    }

    /**
     * Potato mode: whatever lands a kill turns into a random weapon of its kind. So with a kill coming up (they're
     * knocked, or nearly dead), take it with our worst gun to roll that one again, and keep a good gun out of it.
     * Holding nothing but good guns, a knocked enemy gets finished with the fists instead (if it's safe).
     * Returns the gun slot to finish with, "melee", or nothing (fight as normal). How reliably a bot thinks of
     * it depends on its strategy.
     */
    potatoPick(dist: number): number | "melee" | undefined {
        const p = this.player;
        const t = this.target;
        // (the Lone Survivr and Lone Nukr never get swapped)
        if (!this.game.map.potatoMode || LONE_ROLES.has(p.role) || !t || t.dead || !this.targetVisible) return undefined;
        if (this.potatoFor !== t) {
            this.potatoFor = t;
            this.potatoSmart = Math.random() < 0.3 + 0.7 * this.skill.strategy;
        }
        if (!this.potatoSmart) return undefined;
        const downed = t.downed;
        if (!downed && !(t.health < 30 && dist < 30)) return undefined;

        const guns: Array<{ slot: number; def: GunDef; rating: number }> = [];
        for (const slot of GUN_SLOTS) {
            const def = gunDef(p.weapons[slot].type);
            if (!def || isUtilityGun(p.weapons[slot].type) || readyAmmo(p, slot) <= 0) continue;
            guns.push({ slot, def, rating: gunRating(def) });
        }
        if (!guns.length) return undefined;
        guns.sort((a, b) => a.rating - b.rating);
        const worst = guns[0];
        const best = guns[guns.length - 1];
        if (worst.rating < potatoKeepRating()) {
            // a standing enemy: only if the worse gun can still finish them quickly from here (about a second;
            // a swap costs a moment too), or isn't much worse than the good one at this distance anyway
            if (!downed && worst !== best && worst.slot !== p.curWeapIdx) {
                const err = this.aimErrRad();
                const dps = gunDps(worst.def, dist, err);
                if (t.health / Math.max(dps, 1) > 1 && dps < gunDps(best.def, dist, err) * 0.45) return undefined;
            }
            return worst.slot;
        }
        // nothing but keepers: fists for a knocked enemy if nobody's about to punish the walk up
        if (downed && dist < 12 && this.coastClear()) return "melee";
        return undefined;
    }

    /** No enemy on their feet close by (other than our target), and nobody hit us in the last moments. */
    coastClear(): boolean {
        const p = this.player;
        const now = this.comms.time;
        if (now - this.hurtAt < 1.5) return false;
        for (const s of this.comms.sightingsFor(p.teamId)) {
            const e = s.enemy;
            if (e === this.target || e.dead || e.downed || now - s.time > 4) continue;
            if (v2.distance(s.pos, p.pos) < 35) return false;
        }
        return true;
    }

    pickHeal() {
        const p = this.player;
        const sk = this.skill;
        const inv = p.invManager;
        const enemyDist = this.target ? v2.distance(p.pos, this.target.pos) : Infinity;
        // caught mid heal or boost: someone is hitting us, seen or not. Seconds more at half speed with no gun up is
        // how that ends (one in seven deaths), so put it away and fight back or get out; it gets finished once
        // things are quiet again (better players do this more: see uses)
        const beingHit = this.comms.time - this.hurtAt < 0.5 && !this.game.gas.isInGas(p.pos);
        if (
            p.actionType === GameConfig.Action.UseItem && !p.downed && beingHit
            && p.action.duration - p.action.time > 0.6 && this.uses("healCancel")
        ) {
            this.inputs.push(Input.Cancel);
            return;
        }
        if (p.downed || p.actionType !== GameConfig.Action.None || this.throwPlan) return;
        // ducked in behind cover to heal: out of their sight is enough, even with them close
        const tucked = this.duck === "heal" && !this.targetVisible && !!this.fightCover
            && v2.distance(p.pos, this.fightCover) < 1.5 && enemyDist > 8;
        // hit a moment ago (even by someone we can't see): starting a heal now just gets it cut short, or us killed
        // halfway through it. Better players wait longer for it to go quiet (half a second at level 1, 3 at 10)
        const hurtLately = this.comms.time - this.hurtAt < 0.5 + 2.5 * sk.strategy;
        const safe = (!this.target
            || (!this.targetVisible && enemyDist > 15)
            || enemyDist > 35
            || (this.retreating && !this.targetVisible)
            || tucked)
            && (!hurtLately || tucked);
        const gas = this.game.gas;
        const inGas = gas.isInGas(p.pos);
        const count = (item: string) => (inv.isValid(item) ? inv.get(item) : 0);
        const use = (item: string) => {
            this.useItem = item;
        };

        if (!sk.smartLoot) {
            // beginners: heal when it looks bad, drink whatever they have
            if (safe) {
                if (p.health < sk.healAt) {
                    if ((p.health < 50 || !count("bandage")) && count("healthkit")) return use("healthkit");
                    if (p.health < 75 && count("bandage")) return use("bandage");
                }
                if (sk.boostTarget > 0 && !inGas && p.boost < sk.boostTarget) {
                    if (count("painkiller") && p.boost < sk.boostTarget - 30) return use("painkiller");
                    if (count("soda")) return use("soda");
                }
            } else if (inGas && p.health < 30 && count("healthkit") && enemyDist > 25) {
                use("healthkit");
            }
            return;
        }

        // --- knows its items: bandage +15 (3s), medkit to full (6s), soda +25 boost (3s), pills +50 boost (5s).
        // Boost heals over time and above half makes us faster, so it's worth keeping up, not just healing.
        const missing = 100 - p.health;

        if (inGas) {
            // will we make it out? gas hurts more the longer we stay in it
            const gasDps = (gas.damage / GameConfig.gas.damageTickRate) * 1.5;
            const outDist = Math.max(0, v2.distance(p.pos, gas.currentPos) - gas.currentRad + 3);
            const lost = gasDps * (outDist / 8);
            const shotAt = this.targetVisible && enemyDist < 25;
            if (p.health - lost < 25 && !shotAt) {
                // items can be used on the move; boost first since it keeps healing all the way out
                if (p.boost < 50 && count("painkiller")) return use("painkiller");
                if (p.health < 45 && count("healthkit")) return use("healthkit");
                if (count("bandage")) return use("bandage");
                if (p.boost < 75 && count("soda")) return use("soda");
            }
            return;
        }
        // under 20 health after a fight: into cover first, and heal once there (see pickHide)
        if (this.hide && !this.hide.arrived) return;

        // medic: every heal and boost also lands on teammates close by, so heal for the group, not just ourselves
        if (p.hasPerk("aoe_heal") && !(this.targetVisible && enemyDist < 20)) {
            let groupMissing = missing;
            let bandaged = Math.min(15, missing);
            let mates = 0;
            const boostGain = { soda: Math.min(25, 100 - p.boost), painkiller: Math.min(50, 100 - p.boost) };
            for (const m of this.comms.teamOf(p.teamId)) {
                if (m === p || m.dead || m.downed || !util.sameLayer(m.layer, p.layer)) continue;
                if (v2.distance(m.pos, p.pos) > GameConfig.player.medicHealRange - 1) continue;
                mates++;
                groupMissing += 100 - m.health;
                bandaged += Math.min(15, 100 - m.health);
                boostGain.soda += Math.min(25, 100 - m.boost);
                boostGain.painkiller += Math.min(50, 100 - m.boost);
            }
            if (groupMissing >= 90 && count("healthkit")) return use("healthkit");
            if (bandaged >= 20 && count("bandage")) return use("bandage");
            // adrenaline for a crowd: worth it once at least two more people get most of it
            if (mates >= 2) {
                if (boostGain.painkiller >= 110 && count("painkiller")) return use("painkiller");
                if (boostGain.soda >= 55 && count("soda")) return use("soda");
            } else if (mates === 1 && this.patientNear()) {
                // one person who came to us for it
                if (count("bandage") && bandaged >= 10) return use("bandage");
                if (count("soda") && boostGain.soda >= 25) return use("soda");
            }
        }

        // nearly at a medic, or being treated: save our own items (using them would slow us down, too)
        if (this.duty?.kind === "patient" && this.medic && p.health > 30) {
            if (v2.distance(p.pos, this.medic.pos) < 25) return;
        }

        if (safe) {
            if (p.health < sk.healAt) {
                // a big wound (or not enough bandages to cover it) takes the kit; scratches take bandages
                const bandages = count("bandage");
                // (with a fight likely, a medkit's six seconds is too long to be caught in: bandages unless it's bad)
                const hurry = this.uses("quickHeal") && bandages > 0 && missing < 60 && this.expectFight();
                if (count("healthkit") && !hurry && (missing >= 45 || bandages * 15 < missing - 15)) return use("healthkit");
                if (bandages && missing >= 12) return use("bandage");
                // out of real heals: adrenaline heals over time, so drink it right up
                if (!bandages && !count("healthkit") && p.boost < 75) {
                    if (count("painkiller") && p.boost < 50) return use("painkiller");
                    if (count("soda")) return use("soda");
                    if (count("painkiller")) return use("painkiller");
                }
            }
            // trouble's coming: top boost right up; otherwise keep it at the level's usual mark
            // (recon and the Lone Survivr live off their speed, which half a bar of adrenaline adds to)
            const usual = p.role === "recon" || LONE_ROLES.has(p.role) ? Math.max(sk.boostTarget, 65) : sk.boostTarget;
            const goal = this.expectFight() ? Math.max(usual, Math.min(100, sk.boostTarget + 30)) : usual;
            if (goal > 0 && p.boost < goal) {
                const need = goal - p.boost;
                if (count("painkiller") && (need >= 40 || !count("soda"))) return use("painkiller");
                if (count("soda")) return use("soda");
            }
        } else if (this.target && !this.targetVisible && enemyDist > 12 && p.boost < 40 && count("soda")) {
            // mid fight but out of their sight for a moment: a quick soda keeps healing through the fight
            use("soda");
        }
    }

    /**
     * Nobody plays flat out all match: every half minute to a minute and a quarter a bot's mood shifts between
     * aggressive, its usual self, and playing it safe (letting fights go, not chasing, backing off sooner). Its style,
     * and a probability bot's focus, tilt which it gets.
     */
    rollTemper() {
        const now = this.comms.time;
        if (now < this.temperUntil) return;
        // (not in the middle of a fight)
        if (this.target && this.targetVisible) {
            this.temperUntil = now + 5;
            return;
        }
        this.temperUntil = now + util.random(30, 75);
        let keen = this.chance("moodAggressive");
        let safe = this.chance("moodPassive");
        if (this.style === "rusher" || this.style === "hunter" || this.prob?.focus === "kills") {
            keen += 0.15;
            safe -= 0.1;
        }
        if (this.style === "survivor" || this.style === "marksman" || this.prob?.focus === "survival") {
            keen -= 0.1;
            safe += 0.15;
        }
        // probability bots at levels 1-7 don't get worked up in the first minute: they roll again soon after it
        if (this.prob?.calmMood()) {
            keen = 0;
            const calmLeft = CALM_MOOD_UNTIL - this.game.startedTime;
            this.temperUntil = Math.min(this.temperUntil, now + calmLeft + util.random(0, 15));
        }
        const r = Math.random();
        this.temper = r < keen ? "aggressive" : r < Math.max(keen, 0) + Math.max(safe, 0) ? "passive" : "steady";
    }

    /**
     * Under 20 health with a fight only just over (or still about, out of sight): get into cover from where it came
     * from first, and heal there, rather than stand in the open with a medkit (a retreat does this already).
     */
    pickHide() {
        const p = this.player;
        const now = this.comms.time;
        const inv = p.invManager;
        const canHeal = inv.has("healthkit") || inv.has("bandage");
        const seen = !!this.target && !this.target.dead && this.targetVisible;
        const h = this.hide;
        if (h && (p.downed || p.health >= 50 || !canHeal || now > h.until || this.retreating || seen)) this.hide = undefined;
        if (p.health >= 35 || p.downed) this.hideRoll = undefined;
        if (this.hide) {
            if (!this.hide.arrived && v2.distance(p.pos, this.hide.pos) < 1.2) {
                this.hide.arrived = true;
                // time to heal up there
                this.hide.until = now + 10;
            }
            return;
        }
        if (p.health >= 20 || p.downed || !canHeal || this.retreating || seen || this.outsideZone) return;
        if (now - this.lastThreatAt > 10) return;
        const t = this.target && !this.target.dead ? this.target : undefined;
        const from = t
            ? (this.lastSeenPos ?? t.pos)
            : this.shotBy && !this.shotBy.dead && now - this.shotAt < 10
            ? this.shotBy.pos
            : now - this.lastSeenAt < 10
            ? this.lastSeenPos
            : undefined;
        if (!from) return;
        this.hideRoll ??= Math.random() < this.chance("lowCover");
        if (!this.hideRoll) return;
        // (once per low spell: if it doesn't work out, heal where we are)
        this.hideRoll = false;
        const spot = this.findCover(from);
        if (!spot || v2.distance(spot, p.pos) > 18 || this.zoneUnsafe(spot)) return;
        this.hide = {
            pos: spot,
            from: v2.copy(from),
            until: now + 6,
            arrived: v2.distance(spot, p.pos) < 1.2,
            shoots: Math.random() < this.chance("retreatShoot"),
        };
    }

    /**
     * Over half health and the enemy has just ducked behind something: push them (most of the time), back off into
     * cover, or wait 3 seconds with the gun on where they went and then decide again (see hidPush).
     */
    pickHidden() {
        const p = this.player;
        const t = this.target;
        const now = this.comms.time;
        const seen = this.lastSeenPos;
        const hidden = !!t && !t.dead && !t.downed && !this.targetVisible && !!seen && now - this.lastSeenAt < 12
            && v2.distance(t.pos, p.pos) < this.viewRange() && p.health > 50 && !p.downed && !this.retreating
            && this.hasUsableGun();
        if (!hidden) {
            this.hid = undefined;
            return;
        }
        const h = this.hid?.target === t ? this.hid : undefined;
        if (h && (h.choice !== "wait" || now < h.until)) return;
        // (only someone who's only just gone: one long gone is a chase like any other)
        if (!h && now - this.lastSeenAt > 2) return;
        const shift = this.temper === "passive" ? -0.25 : this.temper === "aggressive" ? 0.12 : 0;
        const push = math.clamp(this.chance("hidPush") + shift, 0, 1);
        const r = Math.random();
        const choice = r < push ? "push" : r < push + (1 - push) * (2 / 3) ? "back" : "wait";
        this.hid = { target: t!, choice, until: now + 3 };
        if (choice === "back") {
            const away = v2.normalizeSafe(v2.sub(p.pos, seen!), v2.randomUnit());
            const run = v2.add(p.pos, v2.mul(away, 8));
            this.hid.spot = this.findCover(seen!) ?? (this.isPathClear(p.pos, run) ? run : undefined);
        }
    }

    /** Being shot at, or an enemy close to us or to `down`: too dangerous to kneel down for a revive. */
    reviveDanger(down: Player | undefined): boolean {
        // (a probability bot's own checks: cover and smoke count, an enemy a teammate is fighting doesn't, and the gas)
        if (this.prob) return this.prob.reviveDanger(down);
        const p = this.player;
        if (this.comms.time - this.hurtAt < 2.5) return true;
        if (this.threatsNear(p.pos, REVIVE_DANGER).length) return true;
        return !!down && this.threatsNear(down.pos, REVIVE_DANGER).length > 0;
    }

    /**
     * Some places draw people in whether or not anything is left in them: a club, a teahouse, a mansion, a bank. Now
     * and then, with nothing going on, a bot goes to look round one nearby it hasn't been in (see landmark).
     */
    pickLandmark() {
        const p = this.player;
        const now = this.comms.time;
        const here = this.comms.buildingAt(this.game, p.pos);
        if (here && LANDMARK_RE.test(here.type)) this.landmarksSeen.add(here);
        const l = this.landmark;
        if (
            l && (this.landmarksSeen.has(l.bld) || v2.distance(l.pos, p.pos) < 4 || now > l.until || this.target
                || this.zoneUnsafe(l.pos))
        ) {
            this.landmarksSeen.add(l.bld);
            this.landmark = undefined;
        }
        if (this.landmark || this.target || p.downed || p.layer !== 0 || now < this.landmarkAt) return;
        this.landmarkAt = now + util.random(15, 25);
        if (Math.random() >= this.chance("landmark")) return;
        let best: { bld: Building; pos: Vec2 } | undefined;
        let bestD = LANDMARK_RANGE;
        for (const m of this.comms.landmarks(this.game)) {
            if (this.landmarksSeen.has(m.bld) || this.zoneUnsafe(m.pos)) continue;
            const d = v2.distance(m.pos, p.pos);
            if (d < bestD) {
                bestD = d;
                best = m;
            }
        }
        if (best) this.landmark = { bld: best.bld, pos: best.pos, until: now + bestD / 8 + 15 };
    }

    /** What others already on their way to (or at) a container cost it: a second one is fine, a third isn't. */
    crateRivalCost(rivals: number): number {
        return rivals >= 2 ? 16 : rivals * 4;
    }

    /**
     * Walking round a crate while breaking it open (rolled once per crate, see circleCrate): the step to take, or
     * undefined to stand and swing.
     */
    circleStep(o: Obstacle, aim: Vec2): Vec2 | undefined {
        const p = this.player;
        const now = this.comms.time;
        let c = this.circle;
        if (!c || c.id !== o.__id) {
            const on = Math.random() < this.chance("circleCrate");
            c = this.circle = { id: o.__id, on, side: Math.random() < 0.5 ? 1 : -1, flipAt: -Infinity };
        }
        if (!c.on) return undefined;
        const round = v2.mul(v2.perp(aim), c.side);
        // (anything in the way but the crate itself: back round the other way, and stop if that's blocked too)
        const a = p.pos;
        const b = v2.add(p.pos, v2.mul(round, 1.6));
        for (const x of this.game.grid.intersectLineSegment(a, b)) {
            if (x === o || x.__type !== ObjectType.Obstacle || !this.isBlocking(x)) continue;
            if (!collider.intersectSegment(x.collider, a, b)) continue;
            if (now - c.flipAt < 1.5) c.on = false;
            c.side = -c.side;
            c.flipAt = now;
            return undefined;
        }
        // (leaning in a little to stay in reach)
        return v2.normalizeSafe(v2.add(round, v2.mul(aim, 0.35)), round);
    }

    /** Enemies were seen near us recently, or the squad is about to go in. */
    expectFight(): boolean {
        const p = this.player;
        const now = this.comms.time;
        if (now - this.lastThreatAt < 8) return true;
        const strat = this.plan?.strategy;
        if (strat === "push" || strat === "engage") return true;
        for (const s of this.comms.sightingsFor(p.teamId)) {
            if (now - s.time < 10 && v2.distance(s.pos, p.pos) < 60 && !s.enemy.dead) return true;
        }
        return false;
    }

    /** Looks for bullets about to hit us and picks a sidestep direction. */
    checkBullets() {
        const p = this.player;
        const sk = this.skill;
        if (sk.dodge <= 0 || p.downed || this.dodgeTimer > 0) return;
        if (Math.random() > sk.dodge) return;

        for (const b of this.game.bulletBarn.bullets) {
            if (!b.alive || b.playerId === p.__id) continue;
            if (this.game.isTeamMode && b.player && b.player.teamId === p.teamId) continue;
            if (!util.sameLayer(b.layer, p.layer)) continue;
            const toMe = v2.sub(p.pos, b.pos);
            const along = v2.dot(toMe, b.dir);
            // behind the bullet or too far ahead to matter this think cycle
            if (along < 0 || along > 30) continue;
            const closest = v2.add(b.pos, v2.mul(b.dir, along));
            const off = v2.sub(p.pos, closest);
            const miss = v2.length(off);
            if (miss > p.rad + 1.5) continue;
            // move perpendicular to the bullet, away from its line
            const side = miss > 0.05 ? v2.normalize(off) : v2.mul(v2.perp(b.dir), this.strafeSign);
            this.dodgeDir = side;
            this.dodgeTimer = util.random(0.25, 0.5);
            return;
        }
    }

    /**
     * Picks a downed teammate to pick up: the nearest one nobody else is already reviving or heading to
     * (unless we're much closer than whoever claimed them). Bleeding-out teammates come first.
     */
    pickReviveTarget() {
        const p = this.player;
        const revivers = this.comms.revivers;
        const prev = this.reviveTarget;
        this.reviveTarget = undefined;
        if (prev && revivers.get(prev) === p) revivers.delete(prev);
        if (!this.skill.revives || !this.game.isTeamMode || p.downed) return;
        const faction = this.game.map.factionMode;
        // picking people up is the support's job: it goes further for it and takes over from others
        // (and a medic's even more so: everyone around gets picked up at once)
        // a paramedic most of all: it can carry them out of a fight, so it goes a long way for them, into danger
        const paramedic = p.role === "paramedic";
        const medic = (this.role === "support" && !!this.plan) || p.hasPerk("aoe_heal") || paramedic;
        const range = (faction ? 32 : 26) + this.skill.level * 3 + (medic ? 12 : 0) + (paramedic ? 25 : 0);
        let best: Player | undefined;
        let bestScore = Infinity;
        for (const other of this.comms.playersNear(p.pos, range)) {
            if (other === p || !other.downed || other.dead || other.teamId !== p.teamId) continue;
            if (other.groupId !== p.groupId && !faction) continue;
            // someone (or they themselves) is already reviving them
            if (other.revivedBy && other.revivedBy !== p) continue;
            // in a paramedic's arms: they'll revive them (see carryMove)
            if (other.carriedBy) continue;
            // a probability bot rolls on its gear whether to go at all, and gives up after being driven off twice
            if (this.prob && !this.prob.mayRevive(other)) continue;
            const d = v2.distance(p.pos, other.pos);
            if (d > range) continue;
            // another bot already on its way: leave it to them unless we're a lot closer
            const claim = revivers.get(other);
            const coming = claim && claim !== p && !claim.dead && !claim.downed;
            // a paramedic coming for one lying under fire: theirs, they can carry them out of it
            if (coming && claim.role === "paramedic" && !paramedic && this.threatsNear(other.pos, 30).length) continue;
            if (
                claim && claim !== p && !claim.dead && !claim.downed
                && v2.distance(claim.pos, other.pos) < d + (medic ? -6 : 5)
            ) {
                continue;
            }
            // squadmates first in faction games, and whoever is bleeding out fastest
            let score = d - (other.health < 40 ? 8 : 0) - (other.groupId === p.groupId ? 6 : 0);
            // a paramedic goes first for the ones lying under fire: nobody else can get those out
            if (paramedic && this.threatsNear(other.pos, 30).length) score -= 12;
            if (other === prev) score -= 4; // don't dither between two
            if (score < bestScore) {
                bestScore = score;
                best = other;
            }
        }
        this.reviveTarget = best;
        if (best) revivers.set(best, p);
    }

    /** How much the bot wants a piece of loot (0 = not at all). */
    lootValue(loot: Loot): number {
        const p = this.player;
        const def = GameObjectDefs.typeToDefSafe(loot.type);
        if (!def) return 0;
        const inv = p.invManager;
        const hasRoom = (item: string) => inv.isValid(item) && inv.get(item) < inv.getMaxCapacity(item);

        switch (def.type) {
            case "gun": {
                // smart guns (iP1) locked to another team can't be picked up
                if ((def as GunDef).smartLock && loot.smartLockKey && loot.smartLockKey !== p.smartLockKey()) return 0;
                const hasGun = GUN_SLOTS.some((s) => gunDef(p.weapons[s].type));
                const freeSlot = GUN_SLOTS.some((s) => !p.weapons[s].type);
                const dual = GUN_SLOTS.some((s) => p.weapons[s].type === loot.type && (def as GunDef).dualWieldType);
                if (GUN_SLOTS.some((s) => p.weapons[s].type === loot.type) && !dual) return 0;
                if (!hasGun) return 100;
                if (!this.skill.smartLoot) return freeSlot || dual ? 55 : 0;
                // a flare gun calls in an airdrop, the best loot there is: worth a slot until it's fired
                if (isFlareGun(loot.type)) {
                    if (GUN_SLOTS.some((s) => isFlareGun(p.weapons[s].type))) return 0;
                    return freeSlot ? 50 : 0;
                }
                // knows its guns: launchers and pea-shooters aren't worth a slot
                const rating = gunRating(def as GunDef, EXPERT_AIM_ERR);
                if (freeSlot || dual) {
                    if (rating <= 20) return 12;
                    // how much it adds next to what we carry (a second AR adds less than a shotgun or a sniper)
                    const mine = GUN_SLOTS.map((s) => {
                        const d = gunDef(p.weapons[s].type);
                        return d ? { def: d, ammo: p.weapons[s].ammo } : undefined;
                    });
                    const cur = this.loadoutValue(mine);
                    const next = [...mine];
                    const free = next.findIndex((g) => !g);
                    if (free >= 0) next[free] = { def: def as GunDef, ammo: 0 };
                    const gain = ((this.loadoutValue(next) - cur) / Math.max(cur, 1)) * 100
                        + this.gunBias(def as GunDef);
                    // (levelling off rather than capped, so a bigger upgrade still comes first: a pistol makes
                    // nearly every gun a big one, and which one is our style's pick)
                    return 48 + 22 * (1 - Math.exp(-Math.max(gain, 0) / 40));
                }
                // both slots full: only worth it if it's a clear upgrade over one of them
                const swap = this.swapFor(loot.type);
                return swap ? Math.min(35 + swap.gain / 2, 75) : 0;
            }
            case "ammo": {
                if (!hasRoom(loot.type)) return 0;
                const guns = GUN_SLOTS.map((s) => gunDef(p.weapons[s].type)).filter((g) => g?.ammo === loot.type);
                // a flare for an empty flare gun: another airdrop
                if (loot.type === "flare") {
                    const empty = GUN_SLOTS.some((s) => isFlareGun(p.weapons[s].type) && p.weapons[s].ammo <= 0);
                    return empty && !inv.has("flare") ? 50 : guns.length ? 12 : 3;
                }
                if (!guns.length) return 3;
                // running low on it matters more
                const have = inv.isValid(loot.type) ? inv.get(loot.type) : 0;
                const clip = Math.max(...guns.map((g) => g!.maxClip));
                return have < clip * 2 ? 60 : have < clip * 4 ? 45 : 25;
            }
            case "helmet":
            case "chest":
            case "backpack": {
                const cur = p.getGearLevel(p[def.type]);
                const lvl = (def as { level: number }).level;
                return lvl > cur ? 40 + (lvl - cur) * 10 : 0;
            }
            case "heal":
            case "boost": {
                if (!hasRoom(loot.type)) return 0;
                const base: Record<string, number> = { healthkit: 35, bandage: 25, painkiller: 28, soda: 20 };
                if (!this.skill.smartLoot) return base[loot.type] ?? 15;
                // the first few matter most; a full stack is worth little more
                const fill = inv.get(loot.type as "bandage") / Math.max(inv.getMaxCapacity(loot.type as "bandage"), 1);
                // hurt right now: healing items jump up the list
                const urgent = def.type === "heal" && p.health < 60 ? 15 : 0;
                return (base[loot.type] ?? 15) * (1.2 - fill) + urgent;
            }
            case "scope": {
                const idx = SCOPES.indexOf(loot.type);
                const best = Math.max(...SCOPES.map((s, i) => (inv.isValid(s) && inv.has(s) ? i : -1)));
                if (idx <= best) return 0;
                // a long-range gun makes a big scope worth more
                const longGun = GUN_SLOTS.some((s) => {
                    const g = gunDef(p.weapons[s].type);
                    return !!g && g.fireMode === "single" && g.bulletCount === 1;
                });
                return 15 + idx * 3 + (longGun && idx >= 2 ? 10 : 0);
            }
            case "outfit": {
                // most outfits are cosmetic; a ghillie suit hides us in bushes and grass
                if (p.outfit === loot.type) return 0;
                if (loot.type.toLowerCase().includes("ghillie")) return 14;
                if (p.outfit.toLowerCase().includes("ghillie")) return 0;
                // each bot has its own taste: it changes into something it likes clearly better than what it
                // has on (so it never swaps back and forth)
                // (whatever we spawned in, we're a bit tired of)
                this.spawnOutfit ??= p.outfit;
                if (loot.type === this.spawnOutfit) return 0;
                const worn = this.liking(p.outfit) * (p.outfit === this.spawnOutfit ? 0.5 : 1);
                const gain = this.liking(loot.type) - worn;
                if (!this.fashion || gain < 0.05) return 0;
                // grabbed in passing (it's an instant swap), not worth a long detour
                const near = v2.distance(p.pos, loot.pos) < 11 && util.sameLayer(p.layer, loot.layer);
                return (near ? 14 : 4) + gain * this.fashion * 10;
            }
            case "throwable": {
                if (!hasRoom(loot.type)) return 0;
                if (!this.skill.throwsGrenades) return 6;
                const worth: Record<string, number> = { mirv: 24, frag: 20, smoke: this.skill.throwsSmoke ? 14 : 4 };
                return worth[loot.type] ?? 5;
            }
            case "melee": {
                const cur = p.weapons[WeaponSlot.Melee].type;
                // (a Flag Man's flag can't be swapped out)
                if (isFlag(cur)) return 0;
                if (!this.skill.smartLoot) return cur === "fists" ? 8 : 0;
                // also breaks crates faster, and a better one wins melee fights
                const gain = meleeRating(loot.type) - meleeRating(cur);
                // an axe-like melee also opens armored (military) crates
                const pierce = (t: string) =>
                    !!(GameObjectDefs.typeToDefSafe(t) as MeleeDef | undefined)?.armorPiercing;
                const opens = pierce(loot.type) && !pierce(cur) ? 14 : 0;
                // the tool for a sealed room we want into (the barn basement's stone wall)
                const need = this.breachNeed;
                if (
                    need && need.until > this.comms.time && this.pierces(loot.type, need.stone)
                    && !this.pierces(cur, need.stone)
                ) {
                    return 45;
                }
                if (gain > 8) return Math.min(10 + gain / 4, 35) + opens;
                return gain > -5 ? opens : 0;
            }
            case "perk": {
                if (!this.skill.smartLoot) return 12;
                if (p.hasPerk(loot.type) || p.perks.length >= GameConfig.player.maxPerks) return 0;
                // loot perks share one slot: only worth it if better than the one we'd drop
                const held = p.perks.find((x) => x.droppable);
                const gain = this.perkValue(loot.type) - (held ? this.perkValue(held.type) : 0);
                return gain > 3 ? 10 + gain : 0;
            }
            default:
                return 0;
        }
    }

    /** What a perk is worth to us, given the guns and items we carry. */
    perkValue(type: string): number {
        const p = this.player;
        const ammoUsed = new Set(GUN_SLOTS.map((s) => gunDef(p.weapons[s].type)?.ammo).filter(Boolean));
        const inv = p.invManager;
        const nades = ["frag", "mirv", "smoke"].reduce((n, t) => n + (inv.isValid(t) ? inv.get(t) : 0), 0);
        switch (type) {
            case "bonus_9mm":
                return ammoUsed.has("9mm") ? 20 : 3;
            case "bonus_45":
                return ammoUsed.has("45acp") ? 20 : 3;
            case "bonus_assault":
                return ammoUsed.has("556mm") || ammoUsed.has("762mm") ? 18 : 3;
            case "small_arms":
                return GUN_SLOTS.some((s) => gunDef(p.weapons[s].type)?.pistol) ? 14 : 4;
            case "amped_explosives":
                return Math.min(6 + nades * 3, 20);
            case "aoe_heal":
                return this.game.isTeamMode ? 15 : 2;
            default:
                return PERK_VALUE[type] ?? 8;
        }
    }

    hasUsableGun() {
        const p = this.player;
        return GUN_SLOTS.some((slot) => {
            const def = gunDef(p.weapons[slot].type);
            if (!def || isUtilityGun(p.weapons[slot].type)) return false;
            return p.weapons[slot].ammo > 0 || (p.invManager.isValid(def.ammo) && p.invManager.get(def.ammo) > 0);
        });
    }

    /** Would picking this up give us something to shoot with: a gun, or ammo for a gun we carry? */
    armsUs(type: string): boolean {
        const def = GameObjectDefs.typeToDefSafe(type);
        if (def?.type === "gun") return true;
        if (def?.type !== "ammo") return false;
        return GUN_SLOTS.some((slot) => gunDef(this.player.weapons[slot].type)?.ammo === type);
    }

    /** True if this loot is someone else's: they dropped it, earned it, or are about to pick it up. */
    isOthersLoot(loot: Loot) {
        const p = this.player;
        if (loot.ownerId !== 0 && loot.ownerId !== p.__id) return true;
        const owner = this.claims.ownerOf(loot);
        if (owner && owner !== p) return true;
        const myDist = v2.distance(p.pos, loot.pos);
        for (const other of this.comms.playersNear(loot.pos, 8)) {
            if (other === p || other.downed || !util.sameLayer(other.layer, loot.layer)) continue;
            const d = v2.distance(other.pos, loot.pos);
            // someone is standing on it
            if (d < 3 && d < myDist) return true;
            // humans and teammates get dibs on anything they're clearly closer to
            if (d < 8 && d + 2 < myDist && (!other.bot || (this.game.isTeamMode && other.teamId === p.teamId))) {
                return true;
            }
        }
        return false;
    }

    /** True if another player is already breaking this crate. */
    isOthersCrate(o: Obstacle) {
        const p = this.player;
        const myDist = v2.distance(p.pos, o.pos);
        let n = 0;
        for (const other of this.comms.playersNear(o.pos, 4)) {
            if (other === p || !util.sameLayer(other.layer, o.layer)) continue;
            const d = v2.distance(other.pos, o.pos);
            // (one other at it is fine: two can break one open together; a third leaves it to them)
            if (d < 4 && d < myDist && ++n >= 2) return true;
        }
        return false;
    }

    pickLoot(gunsOnly = false) {
        const p = this.player;
        const sk = this.skill;
        this.updateSweep();
        if (
            this.lootTarget
            && (this.lootTarget.destroyed || this.lootValue(this.lootTarget) <= 0 || this.isOthersLoot(this.lootTarget)
                || this.zoneUnsafe(this.lootTarget.pos))
        ) {
            this.lootTarget = undefined;
        }

        // bots loot on their own: nobody (human or bot) keeps them on a leash
        // without a gun, one is worth walking further for (and in a fight, a nearby one worth the dash)
        const noGunNow = !this.hasUsableGun();
        const gunRange = noGunNow && sk.smartLoot ? sk.lootRange * 1.8 : sk.lootRange;
        const range = gunsOnly ? (sk.smartLoot ? 22 : 15) : gunRange;
        let best: Loot | undefined;
        let bestScore = this.lootTarget ? Math.max(0, this.scoreLoot(this.lootTarget) + 5) : 0;
        const objs = this.claims.lootNear(p.pos, range);
        // on our way down to a bunker: only what's right on the way or really worth it, then down we go
        const ex = this.exploreTarget;
        const trip = !!ex && (ex.layer & 1) === 1 && (p.layer & 1) === 0;
        for (const o of objs) {
            if (o.destroyed || !util.sameLayer(o.layer, p.layer) || this.ignored.has(o.__id)) continue;
            if (gunsOnly && !this.armsUs(o.type)) continue;
            if (
                !gunsOnly && range > sk.lootRange && !this.armsUs(o.type)
                && v2.distance(p.pos, o.pos) > sk.lootRange
            ) continue;
            const score = this.scoreLoot(o);
            if (score <= bestScore) continue;
            if (trip && score < 45 && v2.distance(p.pos, o.pos) > 6) continue;
            if (this.isOthersLoot(o) || this.zoneUnsafe(o.pos)) continue;
            bestScore = score;
            best = o;
        }
        // nothing worth having close by: look further out for something really worth the walk (an armor or
        // backpack upgrade, a much better gun)
        if (!best && !this.lootTarget && !gunsOnly && sk.smartLoot && !this.target) {
            const far = sk.lootRange * 1.7;
            for (const o of this.claims.lootNear(p.pos, far)) {
                if (o.destroyed || !util.sameLayer(o.layer, p.layer) || this.ignored.has(o.__id)) continue;
                if (v2.distance(p.pos, o.pos) <= range || this.lootValue(o) < 40) continue;
                const score = this.scoreLoot(o) + 15;
                if (score <= bestScore || this.isOthersLoot(o) || this.zoneUnsafe(o.pos)) continue;
                bestScore = score;
                best = o;
            }
        }
        if (best && best !== this.lootTarget) {
            this.lootTarget = best;
            this.lootTimer = 0;
            this.lootReachTime = 0;
            this.pileTime = 0;
        }
        if (gunsOnly) return;

        // break open loot containers (crates, lockers, cabinets...) when there's nothing better to grab
        const crateRange = sk.crateRange;
        if (
            this.crateTarget
            && (this.crateTarget.dead
                || this.isOthersCrate(this.crateTarget)
                || this.zoneUnsafe(this.crateTarget.pos)
                || (v2.distance(p.pos, this.crateTarget.pos) > this.crateReach(this.crateTarget) + 8
                    && !this.isPrize(this.crateTarget)))
        ) {
            this.crateTarget = undefined;
        }
        const noGun = !this.hasUsableGun();
        // once we're at it (or already punching it), finish it rather than wander off to the next one
        const committed = this.crateCommitted();
        // the building we're sweeping first; one someone else is sweeping, only if it's really worth it; and
        // somebody right by it will open it before we get there: find our own. (Scored the same way for the
        // one we're already on, or two in the same building take turns being "better" and we never get to either)
        // (and one in a building with plenty left in it: once in, the rest is right there, see buildingPull)
        const pulls = new Map<Building, number>();
        const pullOf = (o: Obstacle) => {
            const b = o.parentBuilding;
            if (!b || (o.layer & 1) === 1) return 0;
            if (!pulls.has(b)) pulls.set(b, this.buildingPull(b));
            return pulls.get(b)!;
        };
        const placeScore = (o: Obstacle) => {
            const mine = !!this.sweep && o.parentBuilding === this.sweep;
            if (mine) return 18;
            return pullOf(o) * 0.6 + (this.sweptByOther(o) ? this.sharePenalty(o) : 0)
                - this.crateRivalCost(this.rivalsFor(o.pos, v2.distance(p.pos, o.pos), 10));
        };
        let bestCrate: Obstacle | undefined;
        let bestCrateScore = this.crateTarget
            ? this.scoreCrate(this.crateTarget, noGun) + placeScore(this.crateTarget) + (committed ? 25 : 5)
                + (this.isPrize(this.crateTarget) ? v2.distance(p.pos, this.crateTarget.pos) * 1.2 : 0)
            : -Infinity;
        // (every container drops loot, so the list of those is all we need to look through)
        for (const o of this.comms.lootObstaclesNear(this.game, p.pos, range)) {
            if (o === this.crateTarget || o.dead || v2.distance(p.pos, o.pos) > range + 8) continue;
            if (!util.sameLayer(o.layer, p.layer) || this.ignored.has(o.__id)) continue;
            const mine = !!this.sweep && o.parentBuilding === this.sweep;
            const d = v2.distance(p.pos, o.pos);
            // (a building with plenty still in it is worth a few more steps than a crate in the open)
            const reach = d > crateRange && d <= this.crateReach(o) && pullOf(o) >= BUILDING_DRAW;
            if ((d > crateRange && !mine && !reach) || !this.isContainer(o)) continue;
            if (trip && v2.distance(p.pos, o.pos) > 8) continue;
            let score = this.scoreCrate(o, noGun);
            // (cheap checks first: most candidates lose on the basics)
            if (score + 21 <= bestCrateScore || this.isOthersCrate(o) || this.zoneUnsafe(o.pos)) continue;
            score += placeScore(o);
            if (score <= bestCrateScore) continue;
            bestCrateScore = score;
            bestCrate = o;
        }
        // down in a bunker: its best container (the vault case, behind the puzzle doors) is worth the trek
        // through the whole bunker, so the walk counts for much less than usual
        const site = this.bunkerSite();
        if (site && !committed) {
            const min = v2.add(site.pos, site.bounds.min);
            const max = v2.add(site.pos, site.bounds.max);
            for (const o of this.game.grid.intersectCollider(collider.createAabb(min, max))) {
                if (o.__type !== ObjectType.Obstacle || o === this.crateTarget || o.dead) continue;
                if (!util.sameLayer(o.layer, p.layer) || this.ignored.has(o.__id) || !this.isPrize(o)) continue;
                if (this.isOthersCrate(o) || this.zoneUnsafe(o.pos)) continue;
                const score = this.scoreCrate(o, noGun) + v2.distance(p.pos, o.pos) * 1.2 + placeScore(o);
                if (score <= bestCrateScore) continue;
                bestCrateScore = score;
                bestCrate = o;
            }
        }
        if (bestCrate) {
            let stand = this.standPoint(bestCrate);
            // boxed in by other crates (a warehouse's middle stack): open one of those first to get at it
            if (!stand) {
                const key = this.crateInTheWay(bestCrate);
                if (key) {
                    bestCrate = key.o;
                    stand = key.stand;
                }
            }
            if (stand) {
                this.crateTarget = bestCrate;
                this.crateStand = stand;
                this.crateTimer = this.crateSpent.get(bestCrate.__id) ?? 0;
            } else {
                // nowhere to stand and hit it from (walled in, behind glass...): don't even try
                this.ignored.add(bestCrate.__id);
            }
        }
        // loose loot beats smashing a crate unless the crate is a lot more promising (or nearly open)
        if (
            this.crateTarget
            && this.lootTarget
            && this.scoreLoot(this.lootTarget) >= this.scoreCrate(this.crateTarget, noGun) + (committed ? 20 : 0)
        ) {
            this.crateTarget = undefined;
        }
    }

    /**
     * Nothing to grab or break nearby: head for the most promising loot container further out (somewhere
     * crates are clustered, nobody else is already heading), instead of wandering at random.
     */
    pickExplore() {
        const p = this.player;
        const sk = this.skill;
        const comms = this.comms;
        const now = comms.time;
        const cur = this.exploreTarget;
        const release = () => {
            if (cur && comms.exploring.get(cur.__id) === p) comms.exploring.delete(cur.__id);
            this.exploreTarget = undefined;
        };
        if (
            cur
            && (cur.dead || this.ignored.has(cur.__id) || this.zoneUnsafe(cur.pos)
                // close enough (and on our floor) for the normal loot/crate logic to take it from here
                || (util.sameLayer(cur.layer, p.layer) && v2.distance(cur.pos, p.pos) < sk.crateRange * 0.8))
        ) {
            release();
        }
        // a bunker or cellar close by with plenty left in it: better than the crates up here, so head down now rather
        // than once the surface is picked clean (on the way only what's right by us gets opened, see pickLoot).
        // Not if we're already into a crate, or there's something on the ground really worth having
        if (
            sk.smartLoot && !this.target && p.layer === 0 && !(cur && (cur.layer & 1) === 1) && now >= this.bunkerLookAt
            && !this.crateCommitted() && !(this.lootTarget && this.scoreLoot(this.lootTarget) >= 30)
            && comms.farSearches > 0
        ) {
            this.bunkerLookAt = now + 2;
            comms.farSearches--;
            const down = this.bestExplore(BUNKER_NEAR, cur, false, true);
            if (down && this.siteWorth(down) >= BUNKER_MIN_LEFT) {
                release();
                this.exploreTarget = down;
                comms.exploring.set(down.__id, p);
                this.crateTarget = undefined;
                this.lootTarget = undefined;
                return;
            }
        }
        if (!sk.smartLoot || this.lootTarget || this.crateTarget || this.target) return;
        if (now < this.exploreRetry) return;
        // when lots of bots want to look around the map at once, a couple of them do each tick and the rest get
        // their turn the next time they think (all in one tick makes the whole game stutter)
        if (comms.farSearches <= 0) return;
        comms.farSearches--;
        // with nowhere to go, look again soon: every moment spent wandering is loot time lost
        this.exploreRetry = now + 2;

        // nothing within the usual reach: look much further out (across the map if need be) rather than wander
        // about at random. Last of all, help out in a building someone else is already on
        // down in a bunker or cellar: finish it before heading back up (it's a long way back down)
        let best: Obstacle | undefined;
        // (a map that was picked clean a moment ago still is: don't search all of it again just yet)
        if (cur || now >= this.pickedCleanUntil) {
            best = this.bunkerLeft(cur);
            const near = sk.crateRange * 2.2 + 10;
            for (const [range, share] of [[near, false], [near * 2.5, false], [near * 6, true]] as const) {
                if (best) break;
                best = this.bestExplore(range, cur, share);
            }
            if (!best) this.pickedCleanUntil = now + 8;
        }
        if (best !== cur) {
            release();
            if (best) {
                this.exploreTarget = best;
                comms.exploring.set(best.__id, p);
            }
        }
        if (!best) this.pickLeftovers();
    }

    /** Nothing left to open anywhere: fetch the best gear others left lying about further out. */
    pickLeftovers() {
        const p = this.player;
        let best: Loot | undefined;
        let bestScore = -Infinity;
        for (const o of this.game.lootBarn.loots) {
            if (o.destroyed || !util.sameLayer(o.layer, p.layer) || this.ignored.has(o.__id)) continue;
            const d = v2.distance(p.pos, o.pos);
            if (d > 150) continue;
            const value = this.lootValue(o);
            const score = value - d * 0.3;
            if (value < 15 || score <= bestScore || this.isOthersLoot(o) || this.zoneUnsafe(o.pos)) continue;
            if (this.rivalsFor(o.pos, d, 12) > 0) continue;
            const other = this.comms.fetching.get(o);
            if (other && other.by !== p && !other.by.dead && other.until > this.comms.time) continue;
            bestScore = score;
            best = o;
        }
        if (!best) return;
        this.lootTarget = best;
        // a long walk gets the time it takes, and nobody else sets off for the same thing meanwhile
        const walk = v2.distance(p.pos, best.pos) / 8;
        this.lootTimer = -walk;
        this.comms.fetching.set(best, { by: p, until: this.comms.time + walk + 5 });
        this.lootReachTime = 0;
        this.pileTime = 0;
    }

    /** Down in a bunker: its nearest unopened container (by the walk there) out past crate reach, if any. */
    bunkerLeft(cur: Obstacle | undefined): Obstacle | undefined {
        const p = this.player;
        const site = this.bunkerSite();
        if (!site) return undefined;
        const min = v2.add(site.pos, site.bounds.min);
        const max = v2.add(site.pos, site.bounds.max);
        let best: Obstacle | undefined;
        let bestScore = -Infinity;
        for (const o of this.game.grid.intersectCollider(collider.createAabb(min, max))) {
            if (o.__type !== ObjectType.Obstacle || o.dead || !util.sameLayer(o.layer, p.layer)) continue;
            if (this.ignored.has(o.__id) || !this.isContainer(o) || this.isOthersCrate(o)) continue;
            const claimer = this.comms.exploring.get(o.__id);
            if (claimer && claimer !== p && !claimer.dead) continue;
            if (this.zoneUnsafe(o.pos)) continue;
            // the walk there through the bunker's corridors (behind a locked door: a lot further, see lockFor)
            const path = this.comms.underPath(this.game, p.pos, o.pos);
            const d = path ? walkLength(p.pos, path, o.pos) : v2.distance(p.pos, o.pos) + (path === null ? 40 : 0);
            const score = -d + this.containerBonus(o) + (o === cur ? 6 : 0);
            if (score > bestScore) {
                bestScore = score;
                best = o;
            }
        }
        return best;
    }

    /** The most promising unclaimed loot container within `range` that's not already within crate reach. */
    bestExplore(range: number, cur: Obstacle | undefined, share = false, underOnly = false): Obstacle | undefined {
        const p = this.player;
        const sk = this.skill;
        const comms = this.comms;
        const containers: Obstacle[] = [];
        // cellars and bunkers too (or the surface, from below), counting the walk by way of the stairs
        const otherFloor = p.layer < 2;
        const melee = GameObjectDefs.typeToDefSafe(p.weapons[WeaponSlot.Melee].type) as MeleeDef | undefined;
        for (const o of comms.lootObstaclesNear(this.game, p.pos, range)) {
            if (v2.distance(o.pos, p.pos) > range) continue;
            if (!util.sameLayer(o.layer, p.layer) && !(otherFloor && o.layer < 2)) continue;
            if (this.ignored.has(o.__id) || !isLootContainerFor(o, melee)) continue;
            if (underOnly && (o.layer & 1) !== 1) continue;
            containers.push(o);
        }
        const open = new Set(containers);
        // (per building, so worked out once each however many containers are in it)
        const penalties = new Map<Building, number>();
        const fresh = new Map<Building, number>();
        const pulls = new Map<Building, number>();
        const noGun = !this.hasUsableGun();
        // buildings someone else is already heading for: leave them to it and spread out
        const taken = new Set<Building>();
        for (const [id, by] of comms.exploring) {
            if (by === p || by.dead) continue;
            const o = this.game.objectRegister.getById(id);
            if (o?.__type === ObjectType.Obstacle && o.parentBuilding) taken.add(o.parentBuilding);
        }
        let best: Obstacle | undefined;
        let bestScore = -Infinity;
        for (const o of containers) {
            if (!share && o.parentBuilding && taken.has(o.parentBuilding)) continue;
            const same = util.sameLayer(o.layer, p.layer);
            // (no way it wins, even with the best of everything: the way down to a bunker is slow to work out)
            if (!same && 25 + 6 + 80 + 8 + BUNKER_PULL - v2.distance(o.pos, p.pos) * 0.6 <= bestScore) continue;
            const route = same ? undefined : this.stairRoute(o.pos, o.layer);
            if (!same && !route) continue;
            const d = route ? route.dist : v2.distance(o.pos, p.pos);
            if ((same && d < sk.crateRange * 0.8) || d > range) continue;
            const claimer = comms.exploring.get(o.__id);
            if (claimer && claimer !== p && !claimer.dead) continue;
            const shared = !!o.parentBuilding && (taken.has(o.parentBuilding) || this.sweptByOther(o));
            if (shared && !share) continue;
            // a cluster of crates (a building, a crate yard) is worth the walk
            let cluster = 0;
            for (const other of comms.lootNeighbors(this.game, o)) {
                if (open.has(other) && ++cluster >= 5) break;
            }
            let score = Math.min(cluster, 5) * 5 - d * 0.6 - o.health / 25 + (o === cur ? 6 : 0);
            // and what's likely inside, for what we need (a gun locker when unarmed, a chest any time)
            if (sk.smartLoot) score += this.contentsBonus(o.type, noGun) + (isAirdropLoot(o) ? 45 : 0);
            // (can't win even with everything below in its favour)
            const most = 8 + BUILDING_PULL_MAX + ((o.layer & 1) === 1 ? BUNKER_PULL : 0);
            if (score + most <= bestScore) continue;
            const b = o.parentBuilding;
            // someone's on it already: worth joining only where there's plenty left (a big building)
            if (shared && b) {
                if (!penalties.has(b)) penalties.set(b, this.sharePenalty(o));
                score += penalties.get(b)!;
                if (score + most <= bestScore) continue;
            }
            if (this.zoneUnsafe(o.pos)) continue;
            // a building nobody has opened anything in yet has all its loot still inside
            if (b) {
                if (!fresh.has(b)) fresh.set(b, this.freshness(b));
                score += fresh.get(b)! * 16 - 8;
                // and a building is where the loot is: what's still in it, on the floor as well as in the containers
                if ((o.layer & 1) !== 1) {
                    if (!pulls.has(b)) pulls.set(b, this.buildingPull(b));
                    score += pulls.get(b)!;
                }
            } else if (!isAirdropLoot(o)) {
                // a lone crate out in the open: one item, and nothing to hide behind while we open it
                score -= 6;
            }
            // a bunker or cellar: the best loot on the map, and a whole site of it once we're down there
            // (worth the trip down even when it's a fair walk: bots used to pass most of them by)
            if ((o.layer & 1) === 1) score += BUNKER_BONUS + this.siteWorth(o) * BUNKER_SITE_MULT;
            // somebody else gets there first: go somewhere they aren't
            score -= this.rivalsFor(o.pos, d, 30) * 14;
            if (score > bestScore) {
                bestScore = score;
                best = o;
            }
        }
        return best;
    }

    /** How far off we'd go for this container from where we are: further for one in a building (see buildingPull). */
    crateReach(o: Obstacle): number {
        const range = this.skill.crateRange;
        return o.parentBuilding && (o.layer & 1) !== 1 ? range * BUILDING_REACH : range;
    }

    /**
     * How much a building draws us in (up to BUILDING_PULL_MAX): its unopened containers, and the good loot lying on
     * its floors (houses have guns, armour and heals lying about, which a container count misses). The walls are
     * cover while we loot, too. Gets smaller as it's picked clean.
     */
    buildingPull(b: Building): number {
        let left = 0;
        for (const x of b.childObjects) {
            if (x.__type === ObjectType.Obstacle && !x.dead && this.isContainer(x)) left++;
        }
        let floor = 0;
        const rad = v2.length(v2.sub(b.bounds.max, b.bounds.min)) / 2;
        const center = v2.add(b.pos, v2.mul(v2.add(b.bounds.min, b.bounds.max), 0.5));
        for (const l of this.claims.lootNear(center, rad)) {
            if (l.destroyed || !this.inBuilding(b, l.pos, l.layer) || this.isOthersLoot(l)) continue;
            if (this.lootValue(l) >= 15 && ++floor >= 4) break;
        }
        if (!left && !floor) return 0;
        return 6 + Math.min(left, 6) * 2 + floor * 4;
    }

    /**
     * Joining someone else's building: a small one they'll have cleared before we're any use (go find our own),
     * a big one (police station, mansion) has room for two.
     */
    sharePenalty(o: Obstacle): number {
        const b = o.parentBuilding;
        if (!b) return 0;
        let left = 0;
        for (const x of b.childObjects) {
            if (x.__type === ObjectType.Obstacle && !x.dead && this.isContainer(x)) left++;
        }
        return left >= 10 ? -12 : -40;
    }

    /** How much of a building's loot is still unopened (1 = nobody has been in, 0 = picked clean). */
    freshness(b: Building): number {
        let total = 0;
        let intact = 0;
        for (const o of b.childObjects) {
            if (o.__type !== ObjectType.Obstacle || !o.destructible || !(obstacleDef(o)?.loot.length)) continue;
            total++;
            if (!o.dead) intact++;
        }
        return total ? intact / total : 1;
    }

    /** How many other players (up to 2) near a spot are closer to it than we are (dist): they'll beat us to it. */
    rivalsFor(pos: Vec2, dist: number, near: number): number {
        const p = this.player;
        let n = 0;
        for (const o of this.comms.playersNear(pos, near)) {
            if (o === p || o.downed || !util.sameLayer(o.layer, p.layer)) continue;
            const d = v2.distance(o.pos, pos);
            if (d < near && d < dist - 3 && ++n >= 2) break;
        }
        return n;
    }

    /** Already working on the crate: standing at it, or swung at something just now. */
    crateCommitted(): boolean {
        const c = this.crateTarget;
        if (!c || c.dead) return false;
        const p = this.player;
        if (this.comms.time - this.smashAt < 1.5) return true;
        return !!this.crateStand && v2.distance(p.pos, this.crateStand) < 2.5;
    }

    /**
     * A free spot right next to `o` that a melee swing reaches it from: the closest of several around it
     * with room to stand and nothing in between. Walking to the obstacle's center instead fails when it's
     * against a wall or packed in with other crates.
     */
    /** Something up against `o` that we can smash (and so make room to stand by `o`), nearest us first. */
    crateInTheWay(o: Obstacle): { o: Obstacle; stand: Vec2 } | undefined {
        const p = this.player;
        const box = collider.toAabb(o.collider);
        // only what's right up against it, in the gap a player would stand in
        const gap = v2.create(p.rad * 2, p.rad * 2);
        const around = collider.createAabb(v2.sub(box.min, gap), v2.add(box.max, gap));
        const next = this.game.grid.intersectCollider(around).filter((x): x is Obstacle =>
            x.__type === ObjectType.Obstacle && x !== o && !x.dead && x.collidable
            && !!util.sameLayer(x.layer, p.layer) && !this.ignored.has(x.__id)
            && (isBreakable(x) || this.isContainer(x))
        ).sort((a, b) => v2.distance(p.pos, a.pos) - v2.distance(p.pos, b.pos));
        for (const x of next) {
            const stand = this.standPoint(x);
            if (stand) return { o: x, stand };
        }
        return undefined;
    }

    standPoint(o: Obstacle): Vec2 | undefined {
        const p = this.player;
        const meleeDef = GameObjectDefs.typeToDefSafe(p.weapons[WeaponSlot.Melee].type) as MeleeDef | undefined;
        const reach = meleeDef?.attack ? meleeDef.attack.offset.x : 1.35;
        const standOff = Math.max(p.rad + 0.3, reach);
        const box = collider.toAabb(o.collider);
        const center = v2.mul(v2.add(box.min, box.max), 0.5);
        const near = this.game.grid.intersectCollider(
            collider.createAabb(v2.sub(box.min, v2.create(4, 4)), v2.add(box.max, v2.create(4, 4))),
        ).filter((x): x is Obstacle =>
            x.__type === ObjectType.Obstacle && x !== o && !x.dead && x.collidable
            && !!util.sameLayer(x.layer, p.layer) && this.isBlocking(x)
        );
        // candidate contact points on its surface, and which way is "out" from each
        const faces: Array<{ point: Vec2; out: Vec2 }> = [];
        if (o.collider.type === collider.Type.Aabb) {
            // boxes: facing a side (a corner is a single point, swings glance off it)
            const half = v2.mul(v2.sub(box.max, box.min), 0.5);
            for (const out of [v2.create(1, 0), v2.create(-1, 0), v2.create(0, 1), v2.create(0, -1)]) {
                const along = v2.perp(out);
                const span = Math.abs(along.x) * half.x + Math.abs(along.y) * half.y;
                const face = v2.add(center, v2.create(out.x * half.x, out.y * half.y));
                for (const k of [0, -0.5, 0.5]) faces.push({ point: v2.add(face, v2.mul(along, span * k)), out });
            }
        } else {
            for (let i = 0; i < 8; i++) {
                const a = (i / 8) * Math.PI * 2;
                const out = v2.create(Math.cos(a), Math.sin(a));
                faces.push({ point: v2.add(o.collider.pos, v2.mul(out, o.collider.rad)), out });
            }
        }
        let best: Vec2 | undefined;
        let bestDist = Infinity;
        for (const { point, out } of faces) {
            const hit = { point };
            const dir = out;
            const spot = v2.add(hit.point, v2.mul(dir, standOff));
            let free = true;
            for (const x of near) {
                if (
                    collider.intersectCircle(x.collider, spot, p.rad * 0.95)
                    || collider.intersectSegment(x.collider, spot, hit.point)
                ) {
                    free = false;
                    break;
                }
            }
            if (!free) continue;
            const d = v2.distance(spot, p.pos);
            if (d < bestDist) {
                bestDist = d;
                best = spot;
            }
        }
        return best;
    }

    scoreCrate(o: Obstacle, noGun: boolean) {
        const dist = v2.distance(this.player.pos, o.pos);
        // tougher containers take longer to open, but an opened airdrop is worth every swing
        const airdrop = isAirdropLoot(o) ? 45 : 0;
        if (!this.skill.smartLoot) return (noGun ? 60 : 28) + airdrop - dist * 1.5 - o.health / 25;
        // knows what's usually inside, and weighs it by what we need right now, compared with an ordinary
        // crate (one random item): a gun locker when unarmed or a medicine cabinet when out of heals is worth
        // a detour, but every container still counts (opening lots of them is how a bot gears up)
        return (noGun ? 60 : 28) + this.contentsBonus(o.type, noGun) + airdrop - dist * 1.5 - o.health / 25;
    }

    private bonusCache = { at: -1, noGun: false, byType: new Map<string, number>() };
    /**
     * How much better than an ordinary crate what's usually in this type of container is for us. Kept until the
     * next tick: one look around weighs up hundreds of containers of a few types, with the same needs for all.
     */
    contentsBonus(type: string, noGun: boolean): number {
        const c = this.bonusCache;
        if (c.at !== this.comms.time || c.noGun !== noGun) {
            c.at = this.comms.time;
            c.noGun = noGun;
            c.byType.clear();
        }
        let bonus = c.byType.get(type);
        if (bonus === undefined) {
            const lootTable = this.game.map.mapDef.lootTable;
            const need = this.lootNeeds(noGun);
            const worth = (t: string) => {
                let w = 0;
                for (const [kind, n] of Object.entries(containerProfile(lootTable, t)) as Array<[LootKind, number]>) {
                    w += n * need[kind];
                }
                return w;
            };
            bonus = math.clamp((worth(type) - worth("crate_01")) * 0.5, -15, 35);
            c.byType.set(type, bonus);
        }
        return bonus;
    }

    /** How much better than an ordinary crate this container's likely contents are for us (0 if dumb looter). */
    containerBonus(o: Obstacle): number {
        if (!this.skill.smartLoot) return 0;
        const noGun = !this.hasUsableGun();
        return this.contentsBonus(o.type, noGun) + (isAirdropLoot(o) ? 45 : 0);
    }

    /** The bunker we're down in, if any. */
    bunkerSite(): Structure | undefined {
        const p = this.player;
        const now = this.comms.time;
        if (this.siteCache.at === now) return this.siteCache.site;
        let site: Structure | undefined;
        if (p.layer === 1) {
            for (const st of this.game.map.structures) {
                const min = v2.add(st.pos, st.bounds.min);
                const max = v2.add(st.pos, st.bounds.max);
                if (p.pos.x > min.x && p.pos.x < max.x && p.pos.y > min.y && p.pos.y < max.y) {
                    site = st;
                    break;
                }
            }
        }
        this.siteCache = { at: now, site };
        return site;
    }

    /** A bunker's big container (a chest-sized haul or more), worth crossing the bunker for. */
    isPrize(o: Obstacle): boolean {
        const site = this.bunkerSite();
        const b = o.parentBuilding;
        if (!site || !b || (b.parentStructure ?? b.parentBuilding?.parentStructure) !== site) return false;
        if (!this.isContainer(o)) return false;
        let items = 0;
        for (const [kind, n] of Object.entries(containerProfile(this.game.map.mapDef.lootTable, o.type))) {
            if (kind !== "ammo" && kind !== "other") items += n;
        }
        return items >= 2;
    }

    /** How much we want each kind of loot right now (for weighing up containers). */
    lootNeeds(noGun: boolean): Record<LootKind, number> {
        const p = this.player;
        const inv = p.invManager;
        const freeSlot = GUN_SLOTS.some((s) => !gunDef(p.weapons[s].type));
        const armorTier = p.getGearLevel(p.helmet) + p.getGearLevel(p.chest);
        const heals = inv.get("healthkit") * 3 + inv.get("bandage") / 2 + inv.get("soda") / 2 + inv.get("painkiller");
        const cur = p.weapons[WeaponSlot.Melee].type;
        const pierces = !!(GameObjectDefs.typeToDefSafe(cur) as MeleeDef | undefined)?.armorPiercing;
        return {
            guns: noGun ? 100 : freeSlot ? 40 : 15,
            armor: armorTier >= 6 ? 4 : armorTier >= 4 ? 15 : 28,
            packs: p.getGearLevel(p.backpack) >= 3 ? 3 : 18,
            medical: heals < 4 ? 26 : heals < 10 ? 14 : 5,
            scopes: 10,
            throwables: this.skill.throwsGrenades ? 10 : 3,
            ammo: noGun ? 3 : 12,
            // a real melee (from a melee crate, say) beats fists in a brawl, opens crates faster and, if it's an
            // axe, opens the armored ones too
            melee: cur === "fists" ? 24 : pierces ? 3 : 12,
            other: 2,
        };
    }

    scoreLoot(loot: Loot) {
        const value = this.lootValue(loot);
        if (value <= 0) return 0;
        const dist = v2.distance(this.player.pos, loot.pos);
        if (!this.skill.smartLoot) return 50 - dist; // dumb bots: closest useful thing
        // finish the building we're in before wandering off for something across the street
        const here = this.sweep && this.inBuilding(this.sweep, loot.pos, loot.layer) ? 12 : 0;
        // somebody's a lot closer to it: they'll have it before we get there
        const beaten = dist > 6
            ? this.rivalsFor(loot.pos, dist, 12) * 15
            : 0;
        return value - dist * 1.2 + here - beaten;
    }

    /** True if a spot is inside a building's footprint (on its floor). */
    inBuilding(b: Building, pos: Vec2, layer: number): boolean {
        if (!util.sameLayer(layer, b.layer)) return false;
        const min = v2.add(b.bounds.min, b.pos);
        const max = v2.add(b.bounds.max, b.pos);
        return pos.x > min.x && pos.x < max.x && pos.y > min.y && pos.y < max.y;
    }

    /** How much an underground site (the bunker that container is in) has left to open: up to 24. */
    siteWorth(o: Obstacle): number {
        const b = o.parentBuilding;
        const st = b?.parentStructure ?? b?.parentBuilding?.parentStructure;
        if (!st) return 0;
        return this.comms.siteLeft(this.game, st, (x) => this.isContainer(x));
    }

    /** Whether a melee breaks stone-plated (or else armour-plated) obstacles. */
    pierces(melee: string, stone: boolean): boolean {
        const def = GameObjectDefs.typeToDefSafe(melee) as MeleeDef | undefined;
        return !!(stone ? def?.stonePiercing : def?.armorPiercing);
    }

    /** A stone or armoured wall sealing off a container (only a hammer or an axe breaks it), nearest us first. */
    breachFor(o: Obstacle): Obstacle | undefined {
        const p = this.player;
        let best: Obstacle | undefined;
        let bestScore = Infinity;
        for (const w of this.game.grid.intersectCollider(collider.createCircle(o.pos, 14))) {
            if (w.__type !== ObjectType.Obstacle || w.dead || !w.isWall || !w.destructible || w.isDoor) continue;
            if (!util.sameLayer(w.layer, o.layer) || w.health > 400) continue;
            const def = obstacleDef(w);
            if (!def?.stonePlated && !def?.armorPlated) continue;
            const score = v2.distance(w.pos, o.pos) + v2.distance(w.pos, p.pos) * 0.5;
            if (score < bestScore) {
                bestScore = score;
                best = w;
            }
        }
        return best;
    }

    /** A melee lying about that breaks that wall, if there's one close enough to fetch. */
    breakerNear(wall: Obstacle): Loot | undefined {
        const p = this.player;
        const stone = !!obstacleDef(wall)?.stonePlated;
        for (const o of this.claims.lootNear(p.pos, 40)) {
            if (o.destroyed || !util.sameLayer(o.layer, p.layer)) continue;
            if (this.pierces(o.type, stone)) return o;
        }
        return undefined;
    }

    /** A building (this container's own, or one around it) where pressing something opens the way to it. */
    lockFor(o: Obstacle): Building | undefined {
        const own = o.parentBuilding;
        const now = this.comms.time;
        const ok = (b: Building) => (this.lockBan.get(b) ?? 0) < now && !!this.unlockStep(b);
        if (own && ok(own)) return own;
        for (const b of this.comms.lockBuildings(this.game)) {
            if (b !== own && this.inBuilding(b, o.pos, o.layer) && ok(b)) return b;
        }
        // a bunker's back rooms open off another room's vault door (the chrysanthemum bunker's case sits two
        // compartments past the puzzle): try the nearest still-locked room of the same bunker
        const site = own?.parentStructure;
        if (!site) return undefined;
        let best: Building | undefined;
        let bestDist = Infinity;
        for (const b of this.comms.lockBuildings(this.game)) {
            if (b === own || b.parentStructure !== site || !util.sameLayer(b.layer, o.layer) || !ok(b)) continue;
            const d = v2.distance(o.pos, v2.add(b.pos, v2.mul(v2.add(b.bounds.min, b.bounds.max), 0.5)));
            if (d < bestDist) {
                bestDist = d;
                best = b;
            }
        }
        return best;
    }

    /** Containers in a building we haven't opened yet (and can get at). */
    sweepLeft(b: Building): Obstacle[] {
        const p = this.player;
        const left: Obstacle[] = [];
        for (const o of b.childObjects) {
            if (o.__type !== ObjectType.Obstacle || o.dead || this.ignored.has(o.__id)) continue;
            if (!util.sameLayer(o.layer, p.layer) || !this.isContainer(o)) continue;
            left.push(o);
        }
        return left;
    }

    /** Someone else is already sweeping the building this container is in. */
    sweptByOther(o: Obstacle): boolean {
        const b = o.parentBuilding;
        if (!b) return false;
        const by = this.comms.sweeps.get(b);
        return !!by && by !== this.player && !by.dead && !by.downed;
    }

    /**
     * Keeps track of the building we're looting out: picks one up when we start on a container inside it,
     * and lets it go once there's nothing left in it for us (or we've been pulled away).
     */
    updateSweep() {
        const p = this.player;
        const comms = this.comms;
        const release = () => {
            if (this.sweep && comms.sweeps.get(this.sweep) === p) comms.sweeps.delete(this.sweep);
            this.sweep = undefined;
        };
        if (!this.skill.smartLoot || p.downed) return release();
        const b = this.sweep;
        if (b) {
            const far = v2.distance(p.pos, v2.add(b.pos, v2.mul(v2.add(b.bounds.min, b.bounds.max), 0.5))) > 60;
            let wanted = false;
            if (!this.sweepLeft(b).length) {
                const min = v2.add(b.bounds.min, b.pos);
                const max = v2.add(b.bounds.max, b.pos);
                for (const o of this.game.grid.intersectCollider(collider.createAabb(min, max))) {
                    if (o.__type !== ObjectType.Loot || o.destroyed || this.ignored.has(o.__id)) continue;
                    if (this.inBuilding(b, o.pos, o.layer) && this.lootValue(o) > 0 && !this.isOthersLoot(o)) {
                        wanted = true;
                        break;
                    }
                }
                if (!wanted) return release();
            }
            if (far || this.zoneUnsafe(p.pos)) return release();
            return;
        }
        // starting on a container in a building nobody else is sweeping: take the building on
        const start = this.crateTarget?.parentBuilding ?? this.exploreTarget?.parentBuilding;
        if (start && !comms.sweeps.has(start) && this.sweepLeft(start).length) {
            this.sweep = start;
            comms.sweeps.set(start, p);
        }
    }

    // ------------------------------------------------------------------
    // Per-tick behaviour
    // ------------------------------------------------------------------

    act(dt: number) {
        const p = this.player;
        const sk = this.skill;
        const game = this.game;
        this.reactionTimer -= dt;
        this.tapTimer -= dt;
        // the tap pace belongs to the gun that fired: a fresh gun (e.g. after a quickswitch) only waits on its
        // own switch delay, which the game enforces, plus the bot's usual hesitation between taps
        if (p.curWeapIdx !== this.tapWeapIdx) {
            this.tapWeapIdx = p.curWeapIdx;
            this.tapTimer = Math.min(this.tapTimer, util.random(0, sk.tapDelay));
        }
        this.dodgeTimer -= dt;
        this.unstuckTimer -= dt;
        this.fleeTimer -= dt;
        this.shoot = false;
        this.shootStart = false;
        const now = this.comms.time;
        this.moveGoalDist = Infinity;

        this.aimOffset = v2.lerp(Math.min(dt * 4, 1), this.aimOffset, this.aimOffsetGoal);
        this.prob?.update(dt);
        // how long we've stayed on the target (a moment out of view is fine, longer starts the aim over)
        if (this.target && this.targetVisible) {
            if (this.target !== this.trackTarget) this.trackTime = 0;
            this.trackTarget = this.target;
            this.trackTime += dt;
        } else if (!this.target || now - this.lastSeenAt > 0.6) {
            this.trackTarget = undefined;
            this.trackTime = 0;
        }

        const gas = game.gas;
        let outsideZone = this.zoneUnsafe(p.pos);
        if (outsideZone) {
            this.zoneRun = true;
        } else if (this.zoneRun) {
            // once heading for the zone, keep going until comfortably inside instead of hovering on the edge
            const inside = Math.max(gas.radNew * 0.85 - 3, gas.radNew * 0.5);
            if (v2.distance(p.pos, gas.posNew) < inside) this.zoneRun = false;
            else outsideZone = true;
        }
        let toZone = v2.normalizeSafe(v2.sub(gas.posNew, p.pos), v2.create(1, 0));
        // caught in an airstrike zone: the quickest way out is straight away from its centre (leaning towards
        // the safe zone), not towards the middle of the map
        const strike = this.strikeZoneAt(p.pos, 2);
        if (strike) {
            const out = v2.normalizeSafe(v2.sub(p.pos, strike.pos), toZone);
            toZone = v2.normalizeSafe(v2.add(v2.mul(out, 2), toZone), out);
        }

        let move = v2.create(0, 0);
        let aim: Vec2 | undefined;
        const healing = p.actionType === GameConfig.Action.UseItem;
        const reviving = p.actionType === GameConfig.Action.Revive;

        const target = this.target && !this.target.dead ? this.target : undefined;

        const gift = this.giftTo ? this.deliverGift() : undefined;
        const leader = this.comms.leaderOf(p);
        if (this.huntPos && (now > this.huntUntil || v2.distance(p.pos, this.huntPos) < 5)) this.huntPos = undefined;
        // hold the rally point until the caller shows up (or the call expires)
        if (
            this.rallyPos
            && (now > this.rallyUntil || (leader && leader !== p && v2.distance(leader.pos, this.rallyPos) < 10))
        ) {
            this.rallyPos = undefined;
        }
        if (this.supportPlayer && (now > this.supportUntil || this.supportPlayer.dead)) this.supportPlayer = undefined;

        // what we're doing right now: decided by priority in think(), re-decided at once if it no longer applies
        this.outsideZone = outsideZone;
        let intent = this.intent;
        if (!this.intentValid(intent)) {
            // just picked it up / broke it open: line up the next one now rather than idle until we next think
            if ((intent === "loot" || intent === "crate")) {
                this.pickLoot();
                this.pickExplore();
            }
            intent = this.chooseIntent();
        }

        // a probability bot's special (running off, an ambush, a pan held out...) takes over the movement
        const special = intent === "crawl" ? undefined : this.prob?.act(dt);
        if (special) {
            move = special.move;
            aim = special.aim;
        } else if (intent === "crawl") {
            move = this.crawl();
            // our own self-revive perk: pick ourselves up once nobody is about to finish us
            if (
                p.hasPerk("self_revive") && p.actionType === GameConfig.Action.None
                && !(target && this.targetVisible && v2.distance(p.pos, target.pos) < 20)
            ) {
                this.inputs.push(Input.Revive);
            }
            if (target && this.targetVisible) aim = v2.normalizeSafe(v2.sub(target.pos, p.pos), this.aimDir);
        } else if (intent === "grabGun") {
            move = this.goToLoot(dt);
        } else if (target && (intent === "fight" || intent === "chase")) {
            const toTarget = v2.sub(target.pos, p.pos);
            const dist = v2.length(toTarget);
            const dir = v2.normalizeSafe(toTarget, v2.create(1, 0));
            const weapDef = gunDef(p.weapons[p.curWeapIdx].type);
            const usingGun = !!weapDef && readyAmmo(p, p.curWeapIdx) > 0;

            aim = v2.normalizeSafe(v2.sub(this.aimFor(target, usingGun ? weapDef : undefined), p.pos), dir);

            // behind cover for the slow parts of a gunfight (reloads, heals): ducking out of sight breaks their
            // aim, and we step back out once ready
            const reloadingNow = p.actionType === GameConfig.Action.Reload
                || p.actionType === GameConfig.Action.ReloadAlt;
            const cover = this.fightCover;
            const tp = this.throwPlan;
            // (cooking a Hyperfragmentation grenade: hidden until the last moment, then out to throw it)
            const peeking = !!tp?.fromCover && tp.held > 0 && tp.held >= tp.cook - 0.5;
            // a bolt-action between shots: nothing to do in the open but get shot, so step behind something close
            // and come back out when it's ready (the reappearance is where the next shot comes from)
            const boltDuck = this.uses("peekShoot") && usingGun && !!weapDef && weapDef.fireMode === "single"
                && weapDef.fireDelay >= 0.9 && weapDef.bulletCount === 1 && sk.counterplay > 0.1
                && this.tapTimer > 0.35 && !!cover && v2.distance(cover, p.pos) < 5;
            const wantCover = !!cover && dist > 8 && !outsideZone && this.usesCover && !peeking
                && (reloadingNow || healing || (!!weapDef && !usingGun) || boltDuck || !!this.duck);

            if (wantCover && cover) {
                move = v2.distance(p.pos, cover) > 0.8 ? this.moveTo(cover, dt) : v2.create(0, 0);
            } else if (!this.targetVisible) {
                // chase towards where we last saw them, finding a way around walls
                let goal = this.lastSeenPos ?? this.comms.sightingOf(p.teamId, target)?.pos ?? target.pos;
                // they've been dug in out of sight for a while: they're watching the way we'd come in, so come round
                // the side (a spot level with them, off to whichever side we're already on)
                if (this.battle.flank && v2.distance(goal, p.pos) > 7) {
                    const to = v2.normalizeSafe(v2.sub(goal, p.pos), dir);
                    const side = (p.__id % 2 ? 1 : -1) * 8;
                    const spot = v2.add(goal, v2.mul(v2.perp(to), side));
                    if (!this.deadly(spot)) goal = spot;
                } else if (this.uses("intercept") && sk.counterplay > 0 && !target.downed && now - this.lastSeenAt < 2.5) {
                    // they were running away when they dropped out of sight: go where they're headed, not where
                    // they were (following footsteps around a corner only ever finds where they used to be)
                    const vel = this.lastSeenVel;
                    const fromUs = v2.normalizeSafe(v2.sub(goal, p.pos), dir);
                    if (v2.length(vel) > 3 && v2.dot(v2.normalizeSafe(vel, fromUs), fromUs) > 0.3) {
                        const ahead = Math.min(now - this.lastSeenAt + 0.6, 2) * Math.min(1, sk.counterplay * 2);
                        const spot = v2.add(goal, v2.mul(vel, ahead));
                        if (!this.deadly(spot) && this.isPathClear(goal, spot)) goal = spot;
                    }
                }
                const plan = this.plan;
                if (
                    plan?.strategy === "hold" && plan.anchor && plan.anchor !== p
                    && v2.distance(goal, plan.anchor.pos) > 14
                ) {
                    // holding: don't go chasing them away from the squad
                    goal = this.planGoal ?? plan.anchor.pos;
                } else if (
                    (plan?.strategy === "push" || plan?.strategy === "engage")
                    && plan.target === target && this.planGoal && this.role !== "entry"
                ) {
                    // pushing: come at them from our side of the pinch
                    goal = this.planGoal;
                }
                // (with a good spot against several of them: let them come around the corner one by one)
                if (this.loneSpot && now - this.lastSeenAt < 6) {
                    goal = this.loneSpot;
                    if (this.lastSeenPos) aim = v2.normalizeSafe(v2.sub(this.lastSeenPos, p.pos), dir);
                }
                move = v2.distance(goal, p.pos) > 1.5 ? this.moveTo(goal, dt) : v2.create(0, 0);
                // gun up where they were last seen, so we're already aimed when they come back out
                // (aimed along the way we walk otherwise, and every reappearance costs a turn)
                if (!aim && this.uses("preAim") && this.lastSeenPos && now - this.lastSeenAt < 6 && sk.lead > 0) {
                    const seen = this.lastSeenPos;
                    if (v2.distance(seen, p.pos) > 2) aim = v2.normalizeSafe(v2.sub(seen, p.pos), dir);
                }
                // they ducked behind something and we decided to back off, or to wait a moment with the gun on the
                // spot (see pickHidden)
                const hid = this.hid?.target === target ? this.hid : undefined;
                if (hid && hid.choice !== "push") {
                    const spot = hid.choice === "back" ? hid.spot : undefined;
                    move = spot && v2.distance(spot, p.pos) > 1 ? this.moveTo(spot, dt) : v2.create(0, 0);
                    const seen = this.lastSeenPos ?? target.pos;
                    if (v2.distance(seen, p.pos) > 2) aim = v2.normalizeSafe(v2.sub(seen, p.pos), dir);
                }
                // probability bots: they're behind something breakable, so shoot it open (see ProbBrain.coverToBreak)
                const breaking = hid?.choice !== "back" && usingGun && weapDef && !healing
                    ? this.prob?.coverToBreak(target, weapDef)
                    : undefined;
                if (breaking && weapDef) {
                    aim = v2.normalizeSafe(v2.sub(breaking.pos, p.pos), dir);
                    move = v2.mul(v2.perp(dir), this.strafeSign * sk.strafe * 0.5);
                    if (this.reactionTimer <= 0 && v2.dot(this.aimDir, aim) > Math.cos(sk.fireCone)) {
                        this.shoot = true;
                        if (weapDef.fireMode === "auto") this.shootStart = true;
                        else if (this.tapTimer <= 0 && p.weapons[p.curWeapIdx].cooldown <= 0) {
                            this.shootStart = true;
                            this.tapTimer = weapDef.fireDelay + util.random(0, sk.tapDelay);
                        }
                    }
                }
                // support fire: keep the spot they ducked behind under fire so teammates can move up on them
                if (
                    (p.role === "lieutenant" || p.role === "captain") && usingGun && weapDef.fireMode === "auto"
                    && this.lastSeenPos && now - this.lastSeenAt < 3 && !healing && this.reactionTimer <= 0
                    && p.weapons[p.curWeapIdx].ammo > weapDef.maxClip * 0.3
                ) {
                    const d = v2.distance(this.lastSeenPos, p.pos);
                    if (d > 10 && d < Math.min(45, (bulletDef(weapDef)?.distance ?? 100) * 0.9)) {
                        aim = v2.normalizeSafe(v2.sub(v2.add(this.lastSeenPos, this.aimMiss(d)), p.pos), dir);
                        if (v2.dot(this.aimDir, aim) > Math.cos(sk.fireCone)) this.shoot = this.shootStart = true;
                        if (d < 22) move = v2.mul(v2.perp(dir), this.strafeSign * sk.strafe);
                    }
                }
            } else if (usingGun) {
                const range = bulletDef(weapDef)?.distance ?? 100;
                const isShotgun = weapDef.bulletCount > 1;
                let ideal = isShotgun ? 6 : math.lerp(sk.spacing, 14, weapDef.fireMode === "single" ? 24 : 16);
                // counterplay: fight where our guns beat theirs, jump them while they can't shoot back
                if (this.rangeGoal !== undefined) ideal = math.lerp(sk.counterplay, ideal, this.rangeGoal);
                // the situation: outnumbered, out of ammo, up against a shotgun... (see readBattle)
                // (and how we like to fight: a rusher gets in close, a marksman hangs back)
                const styleRange = this.styleDef.range * (isShotgun ? 0.33 : 1);
                ideal = Math.max(
                    isShotgun ? 3 : 5,
                    ideal + this.battle.range + styleRange + (this.prob?.rangeAdd() ?? 0)
                        + (this.temper === "passive" ? 3 : this.temper === "aggressive" ? -2 : 0),
                );
                if (this.punish) ideal = Math.min(ideal, isShotgun ? 4 : 8);
                // knocked, with their friends close by: walking in to finish them walks into the friends. Finish
                // them from range instead and shoot whoever comes out to pick them up
                const baiting = this.uses("baitKnock") && target.downed && sk.counterplay > 0.2 && this.friendsNear(target);
                if (baiting) ideal = Math.max(ideal, 14);
                // rushing: close in on a hurt enemy while we're clearly in better shape
                if (!baiting && sk.rush > 0 && target.health < 50 && p.health > target.health + 25 && this.pressure <= 0) {
                    ideal = math.lerp(sk.rush, ideal, Math.min(ideal, isShotgun ? 4 : 8));
                }
                const plan = this.plan;
                if (plan?.strategy === "push") {
                    // the entry closes the distance (once the flankers are set), overwatch keeps it
                    if (this.role === "entry") {
                        ideal = !this.pushGo ? Math.max(ideal, 16) : isShotgun ? 5 : Math.min(ideal, 10);
                    } else if (this.role === "overwatch") ideal = Math.max(ideal, 24);
                    else if (this.role === "support") ideal = Math.max(ideal, 17);
                } else if (plan?.strategy === "engage") {
                    // trading shots: same shape, less committed
                    if (this.role === "entry") ideal = isShotgun ? 6 : Math.min(ideal, 13);
                    else if (this.role === "overwatch") ideal = Math.max(ideal, 24);
                    else if (this.role === "support") ideal = Math.max(ideal, 15);
                }
                // promoted roles keep the distance their job is done from
                const recon = p.role === "recon";
                if (recon) ideal = Math.min(ideal, 9);
                else if (p.role === "marksman" && !isShotgun) ideal = Math.max(ideal, 28);
                else if (p.role === "lieutenant" && !isShotgun && !this.punish) ideal = Math.max(ideal, 18);
                else if (p.role === "medic" || p.role === "bugler" || p.role === "flag_man" || p.role === "paramedic") {
                    ideal = Math.max(ideal, isShotgun ? 8 : 17);
                }
                // a scoped long gun: hang back and fight from as far as the scope lets us see
                if (!isShotgun && weapDef.fireMode === "single" && this.zoomMul() > 1.2) {
                    ideal = Math.max(ideal, Math.min(range * 0.5, this.viewRange() * 0.45));
                }
                this.strafeTimer -= dt;
                if (this.strafeTimer <= 0) {
                    // (recon keeps going one way long enough to get around them)
                    this.strafeTimer = util.random(0.4, 1.4) * sk.strafePeriod * (recon ? 1.8 : 1);
                    this.strafeSign = -this.strafeSign;
                    // ...leaning towards the nearest cover: a reload or a heal is then a short step away
                    if (this.uses("strafeToCover") && this.fightCover && Math.random() < sk.counterplay * 0.7) {
                        const toCover = v2.dot(v2.perp(dir), v2.sub(this.fightCover, p.pos));
                        if (Math.abs(toCover) > 1) this.strafeSign = toCover > 0 ? 1 : -1;
                    }
                    // now and then a dead stop between directions: a shooter leading us aims at empty air
                    if (this.uses("stutter") && Math.random() < sk.dodge * 0.6) {
                        this.stutterUntil = now + util.random(0.12, 0.28);
                    }
                }
                let strafe = v2.mul(v2.perp(dir), this.strafeSign * (recon ? Math.max(0.7, sk.strafe * 1.4) : sk.strafe));
                // squads spread out around a shared target instead of standing in a line
                if (sk.flanks && this.comms.focusOn(p, target) > 0) {
                    const flank = ((p.__id % 3) - 1) * 0.8;
                    strafe = v2.add(strafe, v2.mul(v2.perp(dir), flank));
                }
                if ((plan?.strategy === "push" || plan?.strategy === "engage") && this.planSide) {
                    // flankers keep working around to their side while shooting
                    const swing = plan.strategy === "push" ? 0.6 : 0.4;
                    strafe = v2.add(strafe, v2.mul(v2.perp(dir), this.planSide * swing));
                }
                // counterplay: they've got a grenade out, don't bunch up with teammates for it
                if (sk.counterplay > 0 && target.curWeapIdx === WeaponSlot.Throwable) {
                    for (const mate of this.groupmates()) {
                        const off = v2.sub(p.pos, mate.pos);
                        const gap = v2.length(off);
                        if (gap < 7 && !mate.downed) {
                            strafe = v2.add(strafe, v2.mul(v2.normalizeSafe(off, v2.perp(dir)), sk.counterplay));
                        }
                    }
                }
                if (now < this.stutterUntil) strafe = v2.mul(strafe, 0.1);
                // strafing into water slows us right down: turn back before we get there (and get out if we're in it)
                if (this.uses("dryFeet") && sk.spacing > 0 && v2.length(strafe) > 0.2) {
                    const map = this.game.map;
                    const ahead = v2.add(p.pos, v2.mul(v2.normalizeSafe(strafe, dir), 3));
                    if (map.isOnWater(p.pos, p.layer)) {
                        if (map.isOnWater(ahead, p.layer)) {
                            this.strafeSign = -this.strafeSign;
                            strafe = v2.neg(strafe);
                        }
                    } else if (map.isOnWater(ahead, p.layer)) {
                        this.strafeSign = -this.strafeSign;
                        this.strafeTimer = Math.max(this.strafeTimer, 0.5);
                        strafe = v2.neg(strafe);
                    }
                }
                strafe = this.wallSafeStrafe(strafe, dir);
                if (this.battle.strafe !== 1) strafe = v2.mul(strafe, this.battle.strafe);
                const approach = dist > ideal + 4 ? 1 : dist < ideal - 4 ? -0.8 : 0;
                // keep a few steps from teammates: bunched up, one spray or grenade hits everyone
                if (sk.flanks) {
                    for (const mate of this.groupmates()) {
                        if (mate.downed) continue;
                        const off = v2.sub(p.pos, mate.pos);
                        const gap = v2.length(off);
                        if (gap < 4.5) {
                            strafe = v2.add(strafe, v2.mul(v2.normalizeSafe(off, v2.perp(dir)), (4.5 - gap) / 4.5));
                        }
                    }
                }
                move = v2.add(strafe, v2.mul(dir, approach));
                // probability bots: they started reloading, so stop dodging and run straight in
                if (this.prob?.pushesNow(target)) move = dir;
                // flankers keep moving to their spot off to the side while they shoot, so the target gets hit
                // from two directions and can't face both (strafing in place never gets them round)
                if (
                    this.role === "flank" && this.planGoal
                    && (plan?.strategy === "push" || plan?.strategy === "engage")
                    && v2.distance(p.pos, this.planGoal) > 4
                ) {
                    move = v2.add(v2.mul(this.moveTo(this.planGoal, dt), 1.2), v2.mul(strafe, 0.3));
                }
                if (this.loneSpot) {
                    // to the spot where only one of them can see us, then small steps around it
                    const off = v2.distance(p.pos, this.loneSpot);
                    move = off > 1.2 ? this.moveTo(this.loneSpot, dt) : v2.mul(strafe, 0.5);
                }
                if (healing) move = v2.mul(move, 0.5);

                const aimedWell = v2.dot(this.aimDir, aim) > Math.cos(sk.fireCone);
                const holdFire = this.duck === "reload" && p.isReloading();
                if (dist < range * 0.9 && this.reactionTimer <= 0 && aimedWell && !healing && !holdFire) {
                    this.shoot = true;
                    if (weapDef.fireMode !== "auto") {
                        // a tap while the gun is still cocking or being drawn is lost: wait for it to be ready
                        if (this.tapTimer <= 0 && p.weapons[p.curWeapIdx].cooldown <= 0) {
                            this.shootStart = true;
                            this.tapTimer = weapDef.fireDelay + util.random(0, sk.tapDelay);
                            // skilled bots stand still for the instant of a shot at range, since moving adds spread
                            const atRange = dist > 12 && !isShotgun;
                            if (this.plantsFeet && atRange && this.dodgeTimer <= 0 && !this.underFire()) move = v2.create(0, 0);
                        }
                    } else {
                        this.shootStart = true;
                        // ...and skilled bots plant for short bursts with automatics at range too
                        if (this.plantsBurst && dist > 10 && !isShotgun && this.dodgeTimer <= 0 && !this.underFire()) {
                            move = v2.create(0, 0);
                        }
                    }
                }
            } else {
                // melee: rush, zigzagging a bit at higher levels, at where the bot thinks they are (lower levels are
                // a moment behind: see meleeFollowLag)
                const chasePos = this.meleeChase(target, dt);
                const chaseOff = v2.sub(chasePos, p.pos);
                const chaseDir = v2.length(chaseOff) > 0.3 ? v2.normalize(chaseOff) : dir;
                const zig = v2.mul(v2.perp(chaseDir), Math.sin(this.comms.time * 4 + p.__id) * sk.meleeZig);
                const melee = p.weapons[WeaponSlot.Melee];
                const meleeDef = GameObjectDefs.typeToDefSafe(melee.type) as MeleeDef | undefined;
                const attack = meleeDef?.attack;
                // centre-to-centre distance a swing connects at
                const reach = (attack ? attack.offset.x + attack.rad : 2.25) + target.rad;
                const holdingMelee = p.curWeapIdx === WeaponSlot.Melee;
                const ready = holdingMelee && melee.cooldown < 0 && p.animType !== GameConfig.Anim.Melee;
                // once the weapon is ready, wait a level-dependent moment before the next swing
                if (!ready) this.swingWait = undefined;
                else if (this.swingWait === undefined) this.swingWait = util.random(0, sk.swingDelay);
                else this.swingWait -= dt;

                // close to swing range and hold there; charging through them just spins us around each other
                let approach = dist > 2.6 ? 1 : dist < 1.6 ? -0.7 : 0;
                // skilled bots step out of reach while their own swing recovers, then step back in
                if (holdingMelee && !ready && this.meleeBackOff) approach = dist < reach + 0.6 ? -1 : 0;
                // (backing off goes straight away from them: it's only following them that lags)
                const runDir = approach > 0 ? chaseDir : dir;
                move = this.prob?.meleeMove(target, dir, dist, reach) ?? v2.add(v2.mul(runDir, approach), zig);
                // not a melee fight at all, just a gun being reloaded: walking at them with it empty in hand hands
                // them a point-blank target (a third of the deaths). Back off sideways until it's loaded, unless
                // they can't shoot back either
                const reloading = !holdingMelee && !!weapDef && !this.meleeMode
                    && (p.isReloading() || (p.invManager.isValid(weapDef.ammo) && p.invManager.get(weapDef.ammo) > 0));
                if (reloading && isArmed(target) && !target.downed && this.uses("reloadBackOff")) {
                    const back = dist < 12 ? -1 : dist > 16 ? 0.4 : 0;
                    const sideways = v2.mul(v2.perp(dir), this.strafeSign * Math.max(0.6, sk.strafe));
                    const side = this.wallSafeStrafe(sideways, dir);
                    move = v2.add(v2.mul(dir, back), side);
                }

                // aim where they'll be when the hit lands, off by the level's (drifting) error
                // (better tracking: the drift is corrected faster, and the lead is closer to where they'll really be)
                this.meleeAimAngle = math.lerp(
                    Math.min(dt * (2 + 8 * sk.meleeTrack), 1),
                    this.meleeAimAngle,
                    this.meleeAimGoal,
                );
                const hitDelay = attack?.damageTimes[0] ?? 0.1;
                // (a probability bot's aim trails behind where they are: see aimDelayAt)
                // (classic bots: lower levels swing part of the way back towards where they last had them)
                const hitPos = this.prob
                    ? this.prob.delayed(target).pos
                    : v2.lerp(
                        sk.meleeTrack,
                        chasePos,
                        v2.add(target.pos, v2.mul(target.moveVel, hitDelay * sk.meleeTrack)),
                    );
                aim = v2.rotate(v2.normalizeSafe(v2.sub(hitPos, p.pos), dir), this.meleeAimAngle);

                // lower levels misjudge the range and swing at air, leaving themselves open
                const inRange = dist < reach * sk.meleeRangeJudge || !!this.prob?.swingsEarly(target, dist, reach);
                const canSwing = holdingMelee ? ready && this.swingWait! <= 0 : true;
                if (inRange && canSwing && this.reactionTimer <= 0) {
                    this.shoot = true;
                    this.shootStart = true;
                    if (holdingMelee) this.meleeBackOff = Math.random() < sk.meleeFootwork;
                }
            }

            // beginners sometimes just freeze up instead of shooting back
            if (this.hesitating) {
                this.shoot = false;
                this.shootStart = false;
            }

            // don't fight from inside the gas if we can avoid it
            if (outsideZone) move = v2.add(v2.mul(move, 0.5), toZone);
        } else if (intent === "retreat" && target) {
            // break line of sight (cover if there is any, otherwise run, towards teammates/zone), heal once hidden
            let away = v2.normalizeSafe(v2.sub(p.pos, target.pos), toZone);
            // away from all of them, the closest counting most: backing off from one straight into another is no
            // retreat
            if (this.uses("retreatAll") && sk.counterplay > 0) {
                let sum = v2.create(0, 0);
                for (const s of this.comms.sightingsFor(p.teamId)) {
                    const e = s.enemy;
                    if (e.dead || e.downed || now - s.time > 3) continue;
                    const off = v2.sub(p.pos, s.pos);
                    const d = v2.length(off);
                    if (d > 35) continue;
                    sum = v2.add(sum, v2.mul(v2.normalizeSafe(off, away), 1 / Math.max(d, 4)));
                }
                if (v2.length(sum) > 0.001) {
                    const k = Math.min(1, sk.counterplay * 1.5);
                    away = v2.normalizeSafe(v2.add(v2.mul(away, 1 - k), v2.mul(v2.normalizeSafe(sum, away), k)), away);
                }
            }
            const mate = this.medic ?? this.nearestTeammate();
            const toMate = mate && v2.distance(mate.pos, p.pos) > 6
                ? v2.normalizeSafe(v2.sub(mate.pos, p.pos), away)
                : v2.create(0, 0);
            if (this.coverPos && !outsideZone) {
                move = v2.distance(p.pos, this.coverPos) > 1 ? this.moveTo(this.coverPos, dt) : v2.create(0, 0);
            } else {
                move = v2.normalizeSafe(
                    v2.add(v2.add(away, v2.mul(toMate, 0.6)), v2.mul(toZone, outsideZone ? 1.5 : 0.3)),
                    away,
                );
                // running in a straight line in the open is an easy shot: weave while they can see us
                if (this.uses("weave") && this.targetVisible && sk.strafe > 0) {
                    const weave = Math.sin(now * 3.1 + p.__id) * Math.min(0.8, sk.strafe * 1.2);
                    move = v2.add(move, v2.mul(v2.perp(move), weave));
                }
            }
            aim = this.targetVisible ? v2.normalizeSafe(v2.sub(target.pos, p.pos), move) : move;
            // shooting back the whole way (this retreat's roll, see retreatShoot), or only once cornered
            if (this.retreatShoots && this.targetVisible) {
                const back = this.coverFire(target, healing);
                if (back) aim = back;
            } else if (this.targetVisible && v2.distance(p.pos, target.pos) < 10 && this.reactionTimer <= 0) {
                const miss = this.aimMiss(v2.distance(p.pos, target.pos));
                aim = v2.normalizeSafe(v2.add(v2.sub(target.pos, p.pos), miss), move);
                this.shoot = true;
                this.shootStart = this.tapTimer <= 0;
                if (this.shootStart) this.tapTimer = 0.15;
            }
        } else if (intent === "hide" && this.hide) {
            // under 20 health: into cover from where the danger was, then heal there with the gun that way
            const h = this.hide;
            move = v2.distance(p.pos, h.pos) > 1 ? this.moveTo(h.pos, dt) : v2.create(0, 0);
            if (h.arrived || v2.distance(p.pos, h.pos) < 4) aim = v2.normalizeSafe(v2.sub(h.from, p.pos), this.aimDir);
        } else if (intent === "landmark" && this.landmark) {
            move = this.moveTo(this.landmark.pos, dt);
            if (this.deadEndTime > 3) this.landmark = undefined;
        } else if (intent === "regroup" && this.regroup) {
            move = this.moveTo(this.regroup, dt);
            if (this.deadEndTime > 3) this.regroup = undefined;
        } else if (intent === "zone") {
            // the way into the zone runs through something breakable: smash it rather than walk into it
            const blocker = this.clearTarget && !this.clearTarget.dead ? this.smash(this.clearTarget) : undefined;
            if (blocker) {
                aim = blocker.aim;
                move = blocker.move ?? blocker.aim;
            } else {
                // the nearest spot comfortably inside the next zone: shorter than heading for the centre, and
                // we don't all pile into the middle
                const fromCenter = v2.normalizeSafe(v2.sub(p.pos, gas.posNew), v2.neg(toZone));
                const spot = v2.add(gas.posNew, v2.mul(fromCenter, gas.radNew * 0.6));
                move = this.moveTo(spot, dt);
            }
        } else if (intent === "gift" && gift) {
            if (gift.goal) move = this.moveTo(gift.goal, dt);
            aim = gift.aim;
        } else if (intent === "support" && this.supportPlayer) {
            // a teammate called for help
            move = this.moveTo(this.supportPlayer.pos, dt);
        } else if (intent === "clear" && this.clearTarget) {
            // smash through whatever is blocking the way
            const hit = this.smash(this.clearTarget);
            if (hit) {
                aim = hit.aim;
                move = hit.move ?? hit.aim;
            } else {
                move = v2.normalizeSafe(v2.sub(this.clearTarget.pos, p.pos), v2.create(1, 0));
            }
        } else if (intent === "revive" && this.reviveTarget) {
            // revive range is 5: get well inside it, then stand still until they're up (moving away cancels)
            const d = v2.distance(this.reviveTarget.pos, p.pos);
            if (reviving) {
                move = d > 3.5 ? this.moveTo(this.reviveTarget.pos, dt) : v2.create(0, 0);
            } else if (d > 3) {
                move = this.moveTo(this.reviveTarget.pos, dt);
            } else {
                move = v2.create(0, 0);
                if (p.actionType === GameConfig.Action.None) {
                    // a paramedic carries them out instead of sitting still under fire for the revive
                    const input = this.shouldCarry(this.reviveTarget) ? Input.Carry : Input.Revive;
                    // (it got dangerous since we decided: not kneeling down now, see reviveDanger)
                    const risky = input === Input.Revive && p.role !== "paramedic" && this.reviveDanger(this.reviveTarget);
                    // never press Carry twice in a tick: with nobody left to pick up it puts everyone down
                    if (!risky && !this.inputs.includes(input)) this.inputs.push(input);
                }
            }
        } else if (intent === "rally" && this.rallyPos) {
            move = v2.distance(p.pos, this.rallyPos) > 4 ? this.moveTo(this.rallyPos, dt) : v2.create(0, 0);
        } else if (intent === "airdrop" && this.dropPos) {
            // an airdrop: the best loot on the map
            const drop = this.goToDrop(dt);
            move = drop.move;
            if (drop.aim) aim = drop.aim;
        } else if (intent === "plan" && this.planGoal) {
            // our part of the squad plan: rotating, flanking, forming up, waiting in ambush
            move = this.moveTo(this.planGoal, dt);
        } else if (intent === "cutFlag" && this.flagTarget) {
            // an enemy's planted flag: only melee cuts it down
            const hit = this.smash(this.flagTarget);
            if (hit) aim = hit.aim;
            move = hit?.move ?? this.moveTo(this.flagTarget.pos, dt);
        } else if (intent === "duty" && this.duty) {
            const at = this.duty.follow?.pos ?? this.duty.pos;
            move = v2.distance(p.pos, at) > this.duty.near ? this.moveTo(at, dt) : v2.create(0, 0);
        } else if (intent === "hunt" && this.huntPos) {
            // go where a teammate spotted an enemy
            move = this.moveTo(this.huntPos, dt);
        } else if (intent === "loot" && this.lootTarget) {
            move = this.goToLoot(dt);
        } else if (intent === "crate" && this.crateTarget) {
            this.crateTimer += dt;
            // not getting any closer (the way in is out past what the path search covers, as in a bunker's
            // back rooms): counts as walled off too
            const standDist = v2.distance(p.pos, this.crateStand ?? this.crateTarget.pos);
            if (this.crateStall.id !== this.crateTarget.__id || standDist < this.crateStall.closest - 0.3) {
                this.crateStall = { id: this.crateTarget.__id, closest: standDist, time: 0 };
            } else {
                this.crateStall.time += dt;
            }
            const stalled = this.crateStall.time > 1.5 && standDist > 4;
            // walled off behind a locked door (the club's hidden vault, jail cells): press what opens it
            if (!this.lockBld && (this.goalWalledOff || stalled)) {
                this.lockBld = this.lockFor(this.crateTarget);
                this.lockTime = 0;
            }
            let step = this.lockBld ? this.unlockStep(this.lockBld) : undefined;
            // can't get to the switch (or it never opens): give the whole building a rest
            if (step && (this.lockTime += dt) > 20) {
                this.lockBan.set(this.lockBld!, now + 60);
                this.ignored.add(this.crateTarget.__id);
                step = undefined;
            }
            if (!step) this.lockBld = undefined;
            // sealed off by a stone (or armoured) wall: break through with the right melee, or go fetch one
            if (!step && !this.breach && (this.goalWalledOff || stalled)) {
                const wall = this.breachFor(this.crateTarget);
                if (wall) this.breach = { wall, crate: this.crateTarget, since: now };
            }
            const br = this.breach;
            if (br && (br.wall.dead || br.crate !== this.crateTarget || now - br.since > 25)) {
                if (br.wall.dead) this.comms.forgetGridsAt(br.wall.pos);
                else if (br.crate === this.crateTarget) this.ignored.add(this.crateTarget.__id);
                this.breach = undefined;
            }
            let breaching = false;
            if (!step && this.breach) {
                const wall = this.breach.wall;
                const stone = !!obstacleDef(wall)?.stonePlated;
                if (this.pierces(p.weapons[WeaponSlot.Melee].type, stone)) {
                    breaching = true;
                    const wh = this.smash(wall);
                    if (wh) aim = wh.aim;
                    move = wh?.move ?? this.moveTo(this.standPoint(wall) ?? wall.pos, dt);
                } else if (this.breakerNear(wall)) {
                    // the pickup logic fetches it (see lootValue's melee case); the crate waits
                    this.breachNeed = { stone, until: now + 20 };
                    breaching = true;
                    move = v2.create(0, 0);
                } else {
                    this.breach = undefined;
                }
                if (breaching) {
                    this.crateTimer = Math.min(this.crateTimer, 8);
                    this.deadEndTime = 0;
                    this.crateStall.time = 0;
                }
            }
            const hit = step || breaching ? undefined : this.smash(this.crateTarget);
            const stand = this.crateStand ?? this.crateTarget.pos;
            if (step) {
                // no giving up while the door is opening: it takes a few seconds
                if (step === "wait") this.crateTimer -= dt * 0.6;
                else this.crateTimer = Math.min(this.crateTimer, 8);
                this.deadEndTime = 0;
                if (step === "wait") move = this.moveTo(stand, dt);
                else move = this.pressButton(step, dt);
            } else if (breaching) {
                // (moving/smashing set above)
            } else if (hit) {
                aim = hit.aim;
                // pressed up against it but every swing lands on a wall: don't spend long on it
                if (hit.blocked && v2.distance(p.pos, stand) < 1) this.crateTimer += dt * 4;
                // at the spot but the swing still falls short: lean in
                move = hit.move ?? (v2.distance(p.pos, stand) < 1 ? hit.aim : this.moveTo(stand, dt));
                // in reach: some walk round it as they swing (see circleCrate)
                if (hit.move && v2.length(hit.move) < 0.01) move = this.circleStep(this.crateTarget, hit.aim) ?? move;
            } else {
                move = this.moveTo(stand, dt);
            }
            // a door on the way is opening (a bank vault takes 4 seconds): wait for it rather than give up
            if (this.doorOpeningNear()) {
                this.deadEndTime = 0;
                this.crateStall.time = 0;
                this.crateTimer -= dt * 0.8;
            }
            this.crateSpent.set(this.crateTarget.__id, this.crateTimer);
            if (this.crateTimer > 15 || (!hit?.move && this.deadEndTime > 1)) {
                this.crateSpent.delete(this.crateTarget.__id);
                this.ignored.add(this.crateTarget.__id);
                this.crateTarget = undefined;
            }
        } else {
            this.wanderTimer -= dt;
            if (this.wanderTimer <= 0) {
                this.wanderTimer = util.random(2, 5);
                // drift towards the safe zone while wandering, preferring somewhere dry: wading is 25% slower
                for (let i = 0; i < 6; i++) {
                    this.wanderDir = v2.normalizeSafe(
                        v2.add(v2.randomUnit(), v2.mul(toZone, sk.zoneAware ? 1 : 0.5)),
                        v2.create(1, 0),
                    );
                    const ahead = v2.add(p.pos, v2.mul(this.wanderDir, 15));
                    if (!game.map.isOnWater(ahead, p.layer)) break;
                }
            }
            // nobody follows anyone: bots explore on their own
            if (this.exploreTarget && !this.exploreTarget.dead) {
                move = this.moveToward(this.exploreTarget.pos, this.exploreTarget.layer, dt);
                // can't get there from here
                if (this.deadEndTime > 1.5) {
                    this.ignored.add(this.exploreTarget.__id);
                    this.exploreTarget = undefined;
                }
            } else {
                move = this.moveTo(v2.add(p.pos, v2.mul(this.wanderDir, 15)), dt);
            }
        }
        // down in a cellar/bunker with business up top (the zone, a hunt, nothing left to loot): out the stairs
        // (nothing in reach to do down here, but the bunker still has unopened containers further in: go on)
        if (
            (p.layer & 1) === 1 && intent === "wander" && !this.exploreTarget && this.skill.smartLoot
            && now >= this.bunkerCheckAt
        ) {
            this.bunkerCheckAt = now + 1;
            const left = this.bunkerLeft(undefined);
            if (left) {
                this.exploreTarget = left;
                this.comms.exploring.set(left.__id, p);
            }
        }
        if (
            (p.layer & 1) === 1
            && (SURFACE_INTENTS.has(intent) || (intent === "wander" && !this.exploreTarget))
        ) {
            const up = (this.comms.time - this.stairUsedAt < 1 ? this.stairway : undefined)
                ?? this.stairRoute(p.pos, 0)?.s;
            if (up) move = this.moveToward(up.top, 0, dt);
        }
        // partway up/down the stairs: finish the trip rather than turn back at the midpoint (we switch floors there)
        const s = this.stairway;
        if (
            s && p.layer >= 2 && this.comms.time - this.stairUsedAt < 1
            && intent !== "fight" && intent !== "chase" && intent !== "retreat"
        ) {
            move = this.stairDown ? s.dir : v2.neg(s.dir);
            this.stairUsedAt = this.comms.time;
        }

        // paramedic with patients in its arms: hands are full, so no fighting, just getting them out
        const carrying = p.carryTargets.length > 0;
        if (carrying) {
            move = this.carryMove(dt, outsideZone, toZone);
            aim = undefined;
            this.shoot = false;
            this.shootStart = false;
        } else {
            this.carryCover = undefined;
        }

        // busy with something more important (the zone, a revive, a pickup) but an enemy is in view: keep shooting
        if (
            !carrying && target && this.targetVisible && intent !== "fight" && intent !== "retreat"
            && intent !== "crawl" && !this.passing && !this.prob?.ignoresFire()
            && !(intent === "hide" && !this.hide?.shoots)
        ) {
            const coverAim = this.coverFire(target, healing || reviving);
            if (coverAim) aim = coverAim;
        }

        // reviving: keep moving (a sitting duck is easy to hit) but stay well inside revive range
        // (a paramedic reviving someone it carries brings them along wherever it goes: see carryMove)
        const patient = reviving && !carrying && !p.downed && p.action.targetId
                && p.playerBeingRevived?.__id === p.action.targetId
            ? p.playerBeingRevived
            : undefined;
        if (reviving && !carrying) move = patient ? this.reviveMove(patient, target) : v2.create(0, 0);
        // a dodge mustn't take us out of range of the teammate we're picking up
        const inReach = (dir: Vec2) =>
            !patient
            || v2.distance(v2.add(p.pos, v2.mul(v2.normalizeSafe(dir, v2.create(0, 0)), 1.2)), patient.pos) < 4;

        // the game has no half speed: any move at all is a full-speed run that way. So a near-nothing (a stutter's
        // dead stop, a beginner's faint strafe, small pushes that cancel out) would become a dash, and flip round
        // whenever it changes sign: the twitching next to enemies. With an enemy about, under this means stand still
        if (target && !reviving && v2.length(move) < MOVE_DEADZONE) move = v2.create(0, 0);

        // probability bots: now and then a moment the wrong way
        if (this.prob) move = this.prob.misstep(move, dt);

        // run from grenades about to go off
        if (this.fleeTimer > 0 && this.fleeDir) {
            const flee = v2.add(v2.mul(this.fleeDir, 2), v2.mul(move, 0.3));
            if (inReach(flee)) move = flee;
        }

        // bullet dodge overrides the planned movement for a moment
        if (this.dodgeTimer > 0 && this.dodgeDir) {
            // (probability bots never dodge back against where they're going: see ProbBrain.dodgeDir)
            const side = this.prob ? this.prob.dodgeDir(this.dodgeDir, move) : this.dodgeDir;
            const dodge = v2.add(v2.mul(side, 1.5), v2.mul(move, 0.4));
            if (inReach(dodge)) move = dodge;
        }

        if (this.unstuckTimer > 0) {
            move = this.unstuckDir;
        }

        // probability bots: shot from far off, sometimes it takes a moment to work out what's going on
        if (this.prob?.confused()) {
            move = v2.create(0, 0);
            aim = undefined;
            this.shoot = false;
            this.shootStart = false;
        }

        this.goalDir = v2.normalizeSafe(move, v2.create(0, 0));
        // feelers ignore whatever we're deliberately walking into
        const smashing = this.clearTarget ?? this.crateTarget;
        // on the stairs the feelers see walls of the floor we're leaving (we switch floors halfway): walk straight
        this.moveDir = this.unstuckTimer > 0 || p.layer >= 2 ? this.goalDir : this.steer(this.goalDir, smashing);

        // nobody in view, but someone was a moment ago: keep the gun on where they were, like a person would,
        // rather than looking wherever we walk (their reappearance then needs no turn)
        if (BATTLE.watchDanger && !aim && !carrying && !this.throwPlan && !p.downed && sk.adapt > 0) {
            const seen = this.lastSeenPos;
            const d = seen ? v2.distance(seen, p.pos) : 0;
            if (seen && now - this.lastSeenAt < 6 && d > 3 && d < 45) aim = v2.normalizeSafe(v2.sub(seen, p.pos), this.aimDir);
        }
        // just dropped them: keep firing at the spot a moment longer, like most people do (see shootDead)
        const ak = this.afterKill;
        const fresh = !!this.target && !this.target.dead && this.targetVisible;
        if (ak && (now > ak.until || carrying || p.downed || fresh || this.throwPlan)) {
            this.afterKill = undefined;
        } else if (ak) {
            const w = p.weapons[p.curWeapIdx];
            if (gunDef(w.type) && w.ammo > 0) {
                const to = v2.sub(ak.pos, p.pos);
                aim = v2.normalizeSafe(v2.add(to, this.aimMiss(v2.length(to))), this.aimDir);
                this.shoot = true;
                this.shootStart = this.tapTimer <= 0;
                if (this.shootStart) this.tapTimer = 0.15;
            }
        }
        // aim: look where we're going when not fighting; turn speed is limited by skill
        if (this.throwPlan) aim = v2.normalizeSafe(v2.sub(this.throwPlan.at, p.pos), this.aimDir);
        this.desiredAim = aim ?? (v2.length(this.moveDir) > 0 ? this.moveDir : this.aimDir);
        // swinging at someone close: turning to follow them around us is its own skill (see meleeTrack)
        const meleeing = !!aim && p.curWeapIdx === WeaponSlot.Melee && !!this.target && !this.target.dead
            && v2.distance(p.pos, this.target.pos) < 8;
        // a gun on someone close: what's hard to follow is how fast they cross the screen, not the angle, and
        // up close a few steps sideways is a big swing. The hand keeps up there (otherwise anyone who runs
        // circles round a gunner a step away is never shot)
        const gunClose = !!aim && !meleeing && !!this.target && this.targetVisible && !this.throwPlan
            ? math.clamp(6 / Math.max(v2.distance(p.pos, this.target.pos), 0.1), 1, 3)
            : 1;
        const maxTurn = aim ? sk.turnSpeed * (meleeing ? 1 + 2 * sk.meleeTrack : gunClose) : 8;
        // (and keeping the swing turning with someone running round us is that skill too)
        this.aimDir = this.turnAim(this.desiredAim, maxTurn, dt, !!aim, meleeing ? sk.meleeTrack : 1);
        this.updateThrow(dt);
        this.updateSpecialShot();
        this.updateRally();
    }

    /**
     * Where the bot runs when going in on `target` with melee: their position as it was about meleeFollowLag seconds
     * ago, caught up a little every tick (so a straight chase heads the same way, but sideways steps are followed
     * late and a quick change of direction leaves it running past). Starts fresh on a new target.
     */
    meleeChase(target: Player, dt: number): Vec2 {
        const lag = this.skill.meleeFollowLag;
        if (this.meleeChaseFor !== target || !this.meleeChasePos || v2.distance(this.meleeChasePos, target.pos) > 12) {
            this.meleeChaseFor = target;
            this.meleeChasePos = v2.copy(target.pos);
        } else {
            this.meleeChasePos = v2.lerp(Math.min(dt / Math.max(lag, 1e-3), 1), this.meleeChasePos, target.pos);
        }
        return this.meleeChasePos;
    }

    /**
     * Turns the aim towards `goal` the way a hand moves a mouse: it speeds up into a turn and eases off as it
     * gets there, instead of snapping round at full speed and stopping dead (which looks like flicking). On a
     * target it also follows how fast they're moving across us, so the easing doesn't leave it trailing behind
     * someone who runs sideways (`follow` of it: 1 keeps up fully, 0 only ever catches up after them). Small
     * wobbles in where we're walking are smoothed out of where we look.
     */
    turnAim(goal: Vec2, maxTurn: number, dt: number, onTarget: boolean, follow = 1): Vec2 {
        const cur = Math.atan2(this.aimDir.y, this.aimDir.x);
        const want = Math.atan2(goal.y, goal.x);
        const diff = wrapAngle(want - cur);
        // how fast the spot we want is sweeping round (a jump, to someone else or somewhere new, isn't sweeping)
        let rate = 0;
        if (this.aimGoalAngle !== undefined && dt > 0) {
            const moved = wrapAngle(want - this.aimGoalAngle);
            if (Math.abs(moved) < Math.max(0.3, maxTurn * dt * 1.5)) rate = moved / dt;
        }
        this.aimGoalAngle = want;
        this.aimGoalRate = onTarget ? math.lerp(Math.min(dt * 12, 1), this.aimGoalRate, rate * follow) : 0;
        // close the gap at a speed that falls off as we get there, never faster than the hand can turn...
        const ease = onTarget ? 18 : 7;
        const wantVel = math.clamp(
            this.aimGoalRate + diff * Math.min(ease, 0.8 / Math.max(dt, 1e-3)),
            -maxTurn,
            maxTurn,
        );
        // ...and get up to that speed over a moment (well under a tenth of a second on a target; the very
        // fastest hands, up close, take a little longer rather than whipping round)
        const accel = Math.min(maxTurn * (onTarget ? 14 : 7), 150) * dt;
        this.aimTurnVel += math.clamp(wantVel - this.aimTurnVel, -accel, accel);
        let step = this.aimTurnVel * dt;
        // arriving: settle on it rather than swinging past
        if (step * diff > 0 && Math.abs(step) > Math.abs(diff)) {
            step = diff;
            this.aimTurnVel = this.aimGoalRate;
        }
        const ang = cur + step;
        return v2.create(Math.cos(ang), Math.sin(ang));
    }

    /** Enemies seen in the last few seconds within `rad` of `pos` (where they were last seen). */
    threatsNear(pos: Vec2, rad: number): Vec2[] {
        const now = this.comms.time;
        const out: Vec2[] = [];
        for (const s of this.comms.sightingsFor(this.player.teamId)) {
            const e = s.enemy;
            if (e.dead || e.downed || now - s.time > 3) continue;
            if (v2.distance(s.pos, pos) <= rad) out.push(s.pos);
        }
        const t = this.target;
        if (t && !t.dead && !t.downed && this.targetVisible && v2.distance(t.pos, pos) <= rad) out.push(t.pos);
        return out;
    }

    /**
     * Paramedic at a downed teammate: carry them rather than revive them where they lie when that spot is
     * dangerous (enemies about, or the gas), or when we're already carrying someone (take them both).
     */
    shouldCarry(patient: Player): boolean {
        const p = this.player;
        if (p.role !== "paramedic" || !p.getPlayerToCarry()) return false;
        if (p.carryTargets.length) return true;
        if (this.zoneUnsafe(patient.pos)) return true;
        return this.threatsNear(patient.pos, 35).length > 0;
    }

    carryCover?: Vec2;
    carryCoverAt = -Infinity;
    carryReviveAt = -Infinity;

    /**
     * Paramedic with patients in its arms (it can't shoot, but walks at full speed and they take no damage):
     * scoop up a second downed teammate if one is close, get away from the enemy and the gas (into cover
     * when there's some), and revive them once nobody can shoot at us. Reviving is allowed while carrying,
     * and they come along wherever we walk, so we keep moving during it.
     */
    carryMove(dt: number, outsideZone: boolean, toZone: Vec2): Vec2 {
        const p = this.player;
        const now = this.comms.time;
        const A = GameConfig.Action;
        const reviving = p.actionType === A.Revive;
        const threats = this.threatsNear(p.pos, 45);
        const seen = threats.filter((t) => this.lineClear(t, p.pos));
        const close = seen.some((t) => v2.distance(t, p.pos) < 18);

        // a second patient within reach: take them along too (Carry would put everyone down if there wasn't one)
        if (p.actionType === A.None && p.getPlayerToCarry() && !this.inputs.includes(Input.Carry)) {
            this.inputs.push(Input.Carry);
        }

        if (reviving) {
            // caught in the open early in a revive: run instead (we start again once it's safe)
            if (close && now - this.carryReviveAt < GameConfig.player.reviveDuration * 0.5) {
                this.inputs.push(Input.Cancel);
            }
        } else if (p.actionType === A.None && !outsideZone && !close && !seen.length) {
            this.inputs.push(Input.Revive);
            this.carryReviveAt = now;
        }

        // the gas first: straight for the safe zone
        if (outsideZone) return toZone;

        if (threats.length) {
            // into cover from whoever can see us, if there's some close; else away from them all, zone-wards
            if (seen.length && now - this.carryCoverAt > 0.5) {
                this.carryCoverAt = now;
                this.carryCover = this.findCover(seen[0], seen.slice(1));
            }
            if (this.carryCover && seen.length) {
                return v2.distance(p.pos, this.carryCover) > 1 ? this.moveTo(this.carryCover, dt) : v2.create(0, 0);
            }
            let away = v2.create(0, 0);
            for (const t of threats) {
                const d = Math.max(v2.distance(p.pos, t), 1);
                away = v2.add(away, v2.mul(v2.normalizeSafe(v2.sub(p.pos, t), v2.create(0, 0)), 1 / d));
            }
            away = v2.normalizeSafe(away, toZone);
            // back towards our own lines: teammates who aren't the way the enemy is give us cover for the revive
            let back: Vec2 | undefined;
            let backDist = 70;
            for (const o of this.comms.playersNear(p.pos, backDist)) {
                if (o === p || o.teamId !== p.teamId || o.downed || o.dead || o.carriedBy) continue;
                const d = v2.distance(o.pos, p.pos);
                if (d < 6 || d > backDist) continue;
                const dir = v2.div(v2.sub(o.pos, p.pos), d);
                if (v2.dot(dir, away) < -0.2) continue;
                back = dir;
                backDist = d;
            }
            const goal = back ? v2.add(away, v2.mul(back, 0.8)) : away;
            return v2.normalizeSafe(v2.add(v2.normalizeSafe(goal, away), v2.mul(toZone, 0.4)), toZone);
        }
        this.carryCover = undefined;

        // nobody around: fetch another downed teammate close by if we have room
        const next = this.reviveTarget;
        if (
            next && !next.dead && next.downed && !next.carriedBy && p.carryTargets.length < 2
            && v2.distance(p.pos, next.pos) < 20
        ) {
            return this.moveTo(next.pos, dt);
        }
        // otherwise drift back to the nearest standing teammate so the patient wakes up with backup
        let mate: Player | undefined;
        let mateDist = 60;
        for (const o of this.comms.playersNear(p.pos, mateDist)) {
            if (o === p || o.teamId !== p.teamId || o.downed || o.dead) continue;
            const d = v2.distance(o.pos, p.pos);
            if (d < mateDist) {
                mateDist = d;
                mate = o;
            }
        }
        return mate && mateDist > 8 ? this.moveTo(mate.pos, dt) : v2.create(0, 0);
    }

    /**
     * Where to go while picking a teammate up (moving is allowed, out past revive range cancels it): with an
     * enemy in sight, between them and the teammate, strafing; otherwise circling slowly around them.
     */
    reviveMove(patient: Player, target: Player | undefined): Vec2 {
        const p = this.player;
        const t = this.comms.time + (p.__id % 7);
        const d = v2.distance(p.pos, patient.pos);
        // drifting out: straight back in
        if (d > 3.3) return v2.normalizeSafe(v2.sub(patient.pos, p.pos), v2.create(0, 0));
        let spot: Vec2;
        if (target && this.targetVisible) {
            // body-block: our side facing them, sidestepping back and forth
            const toThreat = v2.normalizeSafe(v2.sub(target.pos, patient.pos), v2.create(1, 0));
            const side = v2.perp(toThreat);
            spot = v2.add(v2.add(patient.pos, v2.mul(toThreat, 2)), v2.mul(side, Math.sin(t * 2.6) * 1.3));
        } else {
            const ang = t * 0.7;
            spot = v2.add(patient.pos, v2.create(Math.cos(ang) * 2.2, Math.sin(ang) * 2.2));
        }
        const to = v2.sub(spot, p.pos);
        return v2.length(to) < 0.3 ? v2.create(0, 0) : v2.normalizeSafe(to, v2.create(0, 0));
    }

    // ------------------------------------------------------------------
    // Squad strategy: the planner sizes things up, everyone follows the plan
    // ------------------------------------------------------------------

    /** Planner only: decides what the whole squad does next and hands out roles. */
    makePlan() {
        const p = this.player;
        const comms = this.comms;
        const now = comms.time;
        const squad = [p, ...this.groupmates()];
        if (squad.length < 2) {
            comms.plans.delete(p.groupId);
            return;
        }
        const up = squad.filter((m) => !m.downed);
        const downed = squad.filter((m) => m.downed);
        const center = centroid((up.length ? up : squad).map((m) => m.pos));
        const cp = this.skill.counterplay;
        const prev = comms.planOf(p.groupId);

        // enemies the squad knows about nearby, grouped by their squad; the closest squad is "the threat"
        const groups = new Map<number, Player[]>();
        const seenAt = new Map<Player, Vec2>();
        for (const s of comms.sightingsFor(p.teamId)) {
            if (s.enemy.dead || now - s.time > 6 || v2.distance(s.pos, center) > 60) continue;
            seenAt.set(s.enemy, s.pos);
            const list = groups.get(s.enemy.groupId) ?? [];
            list.push(s.enemy);
            groups.set(s.enemy.groupId, list);
        }
        let enemies: Player[] | undefined;
        let enemyPos = center;
        let enemyDist = Infinity;
        for (const list of groups.values()) {
            const c = centroid(list.map((e) => seenAt.get(e)!));
            const d = v2.distance(c, center);
            if (d < enemyDist) {
                enemyDist = d;
                enemies = list;
                enemyPos = c;
            }
        }

        type Choice = Pick<SquadPlan, "strategy" | "pos" | "target" | "anchor" | "threat">;
        let choice: Choice | undefined;
        // the squad holds around the planner (a bot), not around a human it would have to follow
        const holdAnchor = p;

        // 1) a teammate is down and the enemy is close: one of us picks them up (see pickReviveTarget)
        //    while everyone else turns on whoever is threatening the revive
        if (downed.length && enemies && up.length) {
            const knock = downed.reduce((a, b) => v2.distance(a.pos, center) <= v2.distance(b.pos, center) ? a : b);
            const standing = enemies.filter((e) => !e.downed);
            if (standing.length) {
                const threat = standing.reduce((a, b) =>
                    v2.distance(a.pos, knock.pos) <= v2.distance(b.pos, knock.pos) ? a : b
                );
                if (v2.distance(threat.pos, knock.pos) < 45) {
                    choice = {
                        strategy: "engage",
                        pos: v2.copy(seenAt.get(threat) ?? threat.pos),
                        target: threat,
                        anchor: knock,
                    };
                }
            }
        }

        // 2) an enemy squad nearby: push, hold or wait for them to finish someone else's fight
        if (!choice && enemies) {
            // counterplay: squadmates too far off to join in count for less, and the enemy squad's members we
            // haven't seen yet are probably close by (squads move together)
            const ourPower = squad.reduce((sum, m) => {
                const far = v2.distance(m.pos, enemyPos) > 60 ? math.lerp(cp, 1, 0.4) : 1;
                return sum + playerPower(m, cp) * far;
            }, 0);
            let theirPower = enemies.reduce((sum, e) => sum + playerPower(e, cp), 0);
            if (cp > 0) {
                for (const other of this.comms.groupLiving(enemies[0].groupId)) {
                    if (other.groupId !== enemies[0].groupId || other.downed || enemies.includes(other)) continue;
                    theirPower += 0.6 * cp;
                }
            }
            const standing = enemies.filter((e) => !e.downed);
            const weakest = (standing.length ? standing : enemies).reduce((a, b) => a.health <= b.health ? a : b);
            // lower strategy misjudges the odds (the same way each time for a given squad, so it commits to it)
            let misread = this.misreads.get(enemies[0].groupId);
            if (misread === undefined) {
                misread = Math.exp(wobble() * (1 - this.skill.strategy) * 0.8);
                this.misreads.set(enemies[0].groupId, misread);
            }
            const ratio = (ourPower / Math.max(theirPower, 0.1)) * misread;
            const keepTarget = prev?.strategy === "push" && prev.target && !prev.target.dead
                    && enemies.includes(prev.target)
                ? prev.target
                : undefined;
            const waitedLong = prev?.strategy === "ambush" && now - prev.since > 14;
            if (
                this.skill.ambush && !waitedLong && ratio < 2.5 && enemyDist > 22
                && this.enemyBusy(enemies, enemyPos)
            ) {
                choice = { strategy: "ambush", pos: enemyPos, target: weakest };
            } else if (ratio >= 1.25 || standing.length < enemies.length || (keepTarget && ratio >= 0.8)) {
                const target = keepTarget ?? weakest;
                choice = { strategy: "push", pos: v2.copy(seenAt.get(target) ?? target.pos), target };
            } else if (ratio >= 0.7) {
                choice = { strategy: "engage", pos: v2.copy(seenAt.get(weakest) ?? weakest.pos), target: weakest };
            } else {
                choice = { strategy: "hold", pos: v2.copy(holdAnchor.pos), anchor: holdAnchor, threat: enemyPos };
            }
        }

        // 3) the zone: rotate as a group, early, unless we're in the middle of a push or protecting a knock
        const busyFighting = choice?.strategy === "push" || choice?.strategy === "engage";
        if (!busyFighting) {
            const spot = this.rotateSpot(center);
            if (spot) choice = { strategy: "rotate", pos: spot };
        }

        // 4) a human teammate pinged an enemy: go there together (if we're not outmatched)
        if (!choice || choice.strategy === "loot") {
            for (const call of comms.callsFor(p.groupId, 0)) {
                if (call.type !== "danger" || call.from.bot || now - call.time > 8) continue;
                choice = { strategy: "push", pos: v2.copy(call.pos) };
            }
        }

        choice ??= { strategy: "loot", pos: center };

        // commit for a few seconds so the squad doesn't flip-flop, unless something urgent came up
        const urgent = !!choice.anchor?.downed || !prev || prev.strategy === "loot"
            || (!!prev.target && prev.target.dead);
        if (prev && prev.strategy !== choice.strategy && !urgent && now - prev.since < 3) {
            prev.updated = now;
            return;
        }

        const { roles, sides } = this.assignRoles(up.filter((m) => m.bot), prev);

        const changed = !prev || prev.strategy !== choice.strategy || prev.target !== choice.target;
        comms.plans.set(p.groupId, {
            ...choice,
            since: changed ? now : prev!.since,
            updated: now,
            planner: p,
            roles,
            sides,
        });

        // tell the squad (and any human in it) what we're doing
        if (changed && this.skill.pings) {
            if (choice.strategy === "push") comms.ping(p, "ping_danger", choice.pos, 4);
            else if (choice.strategy === "rotate") comms.ping(p, "ping_coming", choice.pos, 10);
            else if (choice.strategy === "hold" && !choice.anchor?.downed) comms.ping(p, "ping_help", choice.pos, 8);
        }
    }

    /**
     * Hands out roles across the squad (not each bot on its own, which can leave a squad all flankers or all
     * entries): the best close-range fighter, tougher the better, goes in first; the best long gun, if it
     * really is a long gun, keeps watch from range; everyone else flanks, alternating sides. Whoever already
     * has a role keeps it unless someone else is clearly better suited, so roles don't flip every replan.
     */
    assignRoles(bots: Player[], prev: SquadPlan | undefined) {
        const roles = new Map<Player, SquadRole>();
        const sides = new Map<Player, number>();

        const err = this.aimErrRad();
        const dpsAt = (m: Player, d: number) => {
            let best = 0;
            for (const slot of GUN_SLOTS) {
                const def = gunDef(m.weapons[slot].type);
                if (!def) continue;
                const reserve = m.invManager.isValid(def.ammo) ? m.invManager.get(def.ammo) : 0;
                if (m.weapons[slot].ammo > 0 || reserve > 0) best = Math.max(best, gunDps(def, d, err));
            }
            return best;
        };
        // lower strategy puts people in the wrong jobs (a fixed blunder per bot and job, so roles don't flicker)
        const miss = 1 - this.skill.strategy;
        // (and each playstyle has the job it's made for)
        const kept = (m: Player, role: SquadRole) => {
            const style = this.comms.styles.get(m);
            const made = style && PLAY_STYLES[style].role === role ? 1.3 : 1;
            return (prev?.roles.get(m) === role ? 1.2 : 1) * made
                * Math.max(0.05, 1 + (hash01(m.__id, role) - 0.5) * 4 * miss);
        };
        const pickBest = (pool: Player[], score: (m: Player) => number) => {
            let best: Player | undefined;
            let bestScore = 0;
            for (const m of pool) {
                const sc = score(m);
                if (sc > bestScore) {
                    bestScore = sc;
                    best = m;
                }
            }
            return best;
        };
        let pool = [...bots];
        // entry: hits hardest up close and can soak the first shots
        const entry = pickBest(pool, (m) => (dpsAt(m, 6) + 1) * Math.sqrt(effectiveHp(m) / 100) * kept(m, "entry"));
        if (entry) {
            roles.set(entry, "entry");
            sides.set(entry, 0);
            pool = pool.filter((m) => m !== entry);
        }
        // support (a squad of three or more): the one carrying the most heals and smoke, weakest gun
        if (pool.length >= 2) {
            const medic = pickBest(pool, (m) => {
                const inv = m.invManager;
                const kit = inv.get("healthkit") * 3 + inv.get("bandage") / 3 + inv.get("soda") + inv.get("painkiller")
                    + inv.get("smoke") * 2;
                return ((kit + 2) / (dpsAt(m, 15) + 30)) * kept(m, "support");
            });
            if (medic) {
                roles.set(medic, "support");
                sides.set(medic, 0);
                pool = pool.filter((m) => m !== medic);
            }
        }
        // overwatch: a gun that's better at range than up close
        const watch = pickBest(pool, (m) => {
            const far = dpsAt(m, 30);
            const ratio = far / Math.max(dpsAt(m, 6), 1);
            return ratio >= 0.85 ? far * ratio * kept(m, "overwatch") : 0;
        });
        if (watch) {
            roles.set(watch, "overwatch");
            sides.set(watch, 0);
            pool = pool.filter((m) => m !== watch);
        }
        // flankers: split left and right, keeping last plan's sides where we can
        let side = 1;
        for (const m of pool) {
            const was = prev?.roles.get(m) === "flank" ? prev.sides.get(m) : undefined;
            const s2 = was ?? (side = -side);
            roles.set(m, "flank");
            sides.set(m, s2);
        }
        return { roles, sides };
    }

    /** True if that enemy squad is busy with a third party rather than with us. */
    enemyBusy(enemies: Player[], at: Vec2): boolean {
        const p = this.player;
        for (const other of this.comms.playersNear(at, 30)) {
            if (other.downed || other.teamId === p.teamId || enemies.includes(other)) continue;
            if (other.groupId === enemies[0].groupId) continue;
            if (v2.distance(other.pos, at) < 30) return true;
        }
        return false;
    }

    /** A spot inside the next safe zone to rotate to, if it's time to go. */
    rotateSpot(center: Vec2): Vec2 | undefined {
        const gas = this.game.gas;
        if (!this.skill.zoneAware || gas.mode === GasMode.Inactive) return undefined;
        const fromZone = v2.sub(center, gas.posNew);
        const dist = v2.length(fromZone);
        const safe = gas.radNew * 0.7;
        if (dist <= safe) return undefined;
        if (gas.mode === GasMode.Waiting) {
            const left = gas.duration - (gas["_gasTicker"] as number);
            // leave with plenty of time: a squad is only as fast as its slowest member
            if (left > (dist - safe) / 9 + 25) return undefined;
        }
        return v2.add(gas.posNew, v2.mul(v2.normalizeSafe(fromZone, v2.create(1, 0)), safe * 0.8));
    }

    /** Reads the squad's plan and works out our part in it. */
    followPlan() {
        const p = this.player;
        this.planGoal = undefined;
        this.plan = this.skill.tactics && this.game.isTeamMode ? this.comms.planOf(p.groupId) : undefined;
        const plan = this.plan;
        if (!plan || p.downed) return;
        this.role = plan.roles.get(p) ?? roleFor(p);
        this.planSide = plan.sides.get(p) ?? 0;
        // below the flanking level everyone just goes straight in
        if (!this.skill.flanks) {
            this.role = "entry";
            this.planSide = 0;
        }
        if (PROMOTED_SQUAD_ROLE[p.role]) this.role = PROMOTED_SQUAD_ROLE[p.role];
        this.pushGo = this.entryReady(plan);
        const armed = this.hasUsableGun();
        // every few seconds: does this bot stick to its part, and how precisely? (10: always, spot on)
        const st = this.skill.strategy;
        const now = this.comms.time;
        if (now >= this.planCheckAt) {
            this.planCheckAt = now + util.random(3, 5);
            this.freelancing = Math.random() > 0.3 + 0.7 * st;
            this.planSlop = v2.mul(v2.randomUnit(), Math.random() * (1 - st) * 12);
        }
        if (this.freelancing && plan.strategy !== "hold") return;

        switch (plan.strategy) {
            case "rotate": {
                // spread out a little side by side instead of walking in a single file
                // in formation: entry leads, support trails, flankers on the wings
                const toSpot = v2.normalizeSafe(v2.sub(plan.pos, p.pos), v2.create(1, 0));
                const slot = this.role === "flank" ? (this.planSide || 1) * 5 : ((p.__id % 3) - 1) * 2;
                const ahead = this.role === "entry"
                    ? 5
                    : this.role === "support"
                    ? -6
                    : this.role === "overwatch"
                    ? -3
                    : 0;
                const goal = v2.add(plan.pos, v2.add(v2.mul(v2.perp(toSpot), slot), v2.mul(toSpot, ahead)));
                if (v2.distance(goal, p.pos) > 6) this.planGoal = goal;
                break;
            }
            case "engage":
            case "push": {
                // unarmed: keep looking for a gun; hurt: patch up first rather than walk into it
                if (!armed || p.health < 45) break;
                const target = plan.target;
                const tpos = target ? (this.comms.sightingOf(p.teamId, target)?.pos ?? plan.pos) : plan.pos;
                this.planGoal = this.approachPos(tpos, plan);
                break;
            }
            case "ambush": {
                if (!armed) break;
                // wait off to the side, a bit beyond where they're fighting
                const center = centroid([p.pos, ...this.groupmates().map((m) => m.pos)]);
                const back = v2.normalizeSafe(v2.sub(center, plan.pos), v2.create(1, 0));
                const spread = (this.planSide || ((p.__id % 3) - 1)) * 0.5;
                const goal = v2.add(plan.pos, v2.mul(v2.rotate(back, spread), 30));
                if (v2.distance(goal, p.pos) > 4) this.planGoal = goal;
                break;
            }
            case "hold": {
                const anchor = plan.anchor;
                if (!anchor || anchor === p || this.reviveTarget === anchor) break;
                // form up beside and behind the anchor, away from the threat, rather than standing in front of it
                const away = v2.normalizeSafe(v2.sub(anchor.pos, plan.threat ?? anchor.pos), v2.create(1, 0));
                const spread = this.planSide || ((p.__id % 3) - 1) || 1;
                // support right behind the anchor, ready to pick them up
                const goal = this.role === "support"
                    ? v2.add(anchor.pos, v2.mul(away, 3))
                    : v2.add(anchor.pos, v2.mul(v2.rotate(away, spread * 1.1), 4));
                if (v2.distance(goal, p.pos) > 3) this.planGoal = goal;
                break;
            }
        }
        if (this.planGoal) this.planGoal = v2.add(this.planGoal, this.planSlop);
    }

    /**
     * A fight habit (see BATTLE) that's switched on, used this decision as often as the level's strategy allows:
     * every time at level 10, now and then at level 1.
     */
    uses(habit: keyof typeof BATTLE): boolean {
        if (!BATTLE[habit]) return false;
        if (this.prob && CLASSIC_ONLY.has(habit)) return false;
        let r = this.habitRolls.get(habit);
        if (r === undefined) {
            r = Math.random() < this.skill.strategy;
            this.habitRolls.set(habit, r);
        }
        return r;
    }

    /**
     * Entry only: whether to go in now. Waits a moment at mid range for the flankers to get around the side,
     * unless the target is looking elsewhere (busy with a teammate: that's the opening) or nobody flanks.
     */
    entryReady(plan: SquadPlan): boolean {
        if (this.role !== "entry" || plan.strategy !== "push") return true;
        const flankers = [...plan.roles.values()].some((r) => r !== "entry");
        // (lower strategy: less patience waiting for the flankers to get round)
        if (!flankers || this.comms.time - plan.since > 3.5 * this.skill.strategy) return true;
        const t = plan.target;
        if (!t || t.dead || t.downed) return true;
        const p = this.player;
        const facing = v2.dot(t.dir, v2.normalizeSafe(v2.sub(p.pos, t.pos), t.dir));
        return facing < 0.5;
    }

    /** Where our role takes us when pushing an enemy at `tpos`. */
    approachPos(tpos: Vec2, plan: SquadPlan): Vec2 {
        const p = this.player;
        const center = centroid([p.pos, ...this.groupmates().filter((m) => !m.downed).map((m) => m.pos)]);
        const back = v2.normalizeSafe(v2.sub(center, tpos), v2.normalizeSafe(v2.sub(p.pos, tpos), v2.create(1, 0)));
        switch (this.role) {
            case "overwatch":
                // stay back with the long gun, on our side of them
                return v2.add(tpos, v2.mul(back, 26));
            case "support":
                // behind the squad, close enough to reach anyone who goes down
                return v2.add(tpos, v2.mul(back, 20));
            case "flank":
                // swing around the side so they get shot from two directions
                return v2.add(tpos, v2.mul(v2.rotate(back, (this.planSide || 1) * 1.2), 14));
            default:
                // entry: straight at them once the flankers are set, till then wait at mid range
                if (!this.pushGo) return v2.add(tpos, v2.mul(v2.normalizeSafe(v2.sub(p.pos, tpos), back), 18));
                return plan.target ? v2.copy(tpos) : plan.pos;
        }
    }

    // ------------------------------------------------------------------
    // Teamwork: pings, calls, sightings, following, gifting
    // ------------------------------------------------------------------

    /** How much this bot likes an outfit (0-1): its own fixed taste. */
    liking(type: string): number {
        let h = 2166136261 ^ this.player.__id;
        for (let i = 0; i < type.length; i++) h = Math.imul(h ^ type.charCodeAt(i), 16777619);
        h = Math.imul(h ^ (h >>> 15), 2246822507);
        return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
    }

    /** Shows a feeling with an emote now and then: chattier bots more often, never twice in a few seconds. */
    express(feeling: Feeling, chance = 1) {
        const now = this.comms.time;
        if (!this.chatty || now - this.emoteAt < 3 / this.chatty) return;
        if (Math.random() > chance * (0.6 + this.chatty * 0.4)) return;
        const list = FEELINGS[feeling];
        this.emoteAt = now;
        this.game.playerBarn.addEmote(
            this.comms.botEmote(list[Math.floor(Math.random() * list.length)]),
            this.player.__id,
        );
    }

    /** Notices what just happened to us and the squad (a kill, getting downed or picked up, a teammate lost). */
    feel() {
        const p = this.player;
        const now = this.comms.time;
        const mates = this.game.isTeamMode
            ? this.game.playerBarn.players.filter((o) => o !== p && o.groupId === p.groupId)
            : [];
        const alive = this.game.playerBarn.livingPlayers;
        const won = alive.length > 0 && alive.every((o) => o === p || (this.game.isTeamMode && o.teamId === p.teamId));
        const m = this.mood;
        const inGas = this.game.gas.isInGas(p.pos);
        this.mood = {
            kills: p.kills,
            downed: p.downed,
            mates: mates.filter((o) => !o.dead),
            readiness: this.readiness,
            won,
            health: p.health,
            mateKills: mates.reduce((n, o) => n + o.kills, 0),
            matesDowned: mates.filter((o) => o.downed && !o.dead),
            inGas,
        };
        this.helloAt ??= now + util.random(2, 6);
        this.chillAt ??= now + util.random(20, 50);
        const quiet = now - Math.max(this.lastThreatAt, 0);
        if (quiet < 1) this.lowSince = Math.min(this.lowSince, p.health);
        if (!m) return;
        const t = this.target;
        const knockedNow = !!t && t.downed && !t.dead && t.downedBy === p && t !== this.knocked;
        if (knockedNow) this.knocked = t;

        // a real player on our team emoted at us: answer with the same one, or something friendly
        const reply = this.comms.replies.get(p);
        if (reply && now >= reply.at) {
            this.comms.replies.delete(p);
            if (!p.downed && !(this.target && this.targetVisible)) {
                const friendly = FEELINGS[Math.random() < 0.5 ? "happy" : "hello"];
                this.emoteAt = now;
                this.game.playerBarn.addEmote(
                    this.comms.botEmote(Math.random() < 0.5 ? reply.type : util.randomItem([...friendly])),
                    p.__id,
                );
                return;
            }
        }
        if (won && !m.won && alive.length < this.comms.peakPlayers) {
            this.emoteAt = -Infinity;
            this.express("victory", 2);
        } else if (p.kills > m.kills) {
            // rubbing it in is for the cocky few
            this.express(Math.random() < 0.3 * this.chatty ? "cocky" : "proud", 1);
        } else if (knockedNow) {
            this.express("knock", 0.6);
        } else if (p.downed && !m.downed) {
            this.express("angry", 0.9);
        } else if (!p.downed && m.downed) {
            this.express("thanks", 1);
        } else if (m.mates.some((o) => o.dead)) {
            this.express("grief", 1);
        } else if (this.mood.mateKills > m.mateKills) {
            this.express("cheer", 0.5);
        } else if (m.matesDowned.some((o) => !o.downed && !o.dead)) {
            // a teammate back on their feet
            this.express("cheer", 0.6);
        } else if (inGas && !m.inGas) {
            this.express("panic", 0.4);
        } else if (p.health < 25 && m.health >= 25 && !p.downed) {
            this.express("panic", 0.4);
        } else if (quiet > 6 && this.lowSince < 35 && !p.downed) {
            // scraped through a fight
            this.lowSince = 100;
            this.express("relief", 0.7);
        } else if (this.readiness > m.readiness + 0.08 && this.readiness > 0.4) {
            // a big upgrade (a good gun, level 3 armour)
            this.express("happy", 0.8);
        } else if (p.health < m.health - 4 && !this.target) {
            // shot by someone we can't see
            this.express("confused", 0.8);
        } else if (now >= this.helloAt) {
            this.helloAt = Infinity;
            const human = mates.some((o) => !o.bot && !o.dead && v2.distance(o.pos, p.pos) < 25);
            this.express("hello", human ? 2 : 0.5);
        } else if (now >= this.chillAt && quiet > 15) {
            // nothing going on: mess about now and then (more with the squad around to see it)
            this.chillAt = now + util.random(25, 60) / this.chatty;
            const company = mates.some((o) => !o.dead && v2.distance(o.pos, p.pos) < 20);
            this.express(quiet > 45 && Math.random() < 0.4 ? "bored" : "chill", company ? 0.8 : 0.35);
        }
        if (quiet > 6 && this.lowSince < 100 && this.lowSince >= 35) this.lowSince = 100;
    }

    // ------------------------------------------------------------------
    // Promoted roles: commander, lieutenant, medic, marksman, recon, grenadier, bugler, Lone Survivr, Lone Nukr
    // ------------------------------------------------------------------

    /**
     * Commander (and the captain who takes over): sizes up what the team can see every few seconds and pings
     * an order, like a player would: attack where we have the numbers, cover me, move into the zone, group up.
     */
    command() {
        const p = this.player;
        const now = this.comms.time;
        if (!this.game.map.factionMode || !isCommander(p) || p.downed || now < this.nextCommandAt) return;
        this.nextCommandAt = now + 2;
        const mates = this.comms.teamOf(p.teamId).filter((m) => m !== p && !m.dead && !m.downed);
        const matesNear = (pos: Vec2, r: number) => mates.filter((m) => v2.distance(m.pos, pos) < r).length;
        const order = (type: TeamOrder["type"], ping: string, pos: Vec2, wait: number) => {
            if (!this.comms.ping(p, ping, pos, 4)) return;
            this.comms.giveOrder(p, type, pos);
            this.nextCommandAt = now + wait;
        };
        const known = [...this.comms.sightingsFor(p.teamId)].filter((s) =>
            !s.enemy.dead && !s.enemy.downed && now - s.time < 5 && !this.deadly(s.pos)
        );

        const onUs = known.filter((s) => v2.distance(s.pos, p.pos) < 30).length;
        if (onUs > matesNear(p.pos, 25) + 1) return order("defend", "ping_help", p.pos, 10);

        // the biggest group of enemies we outnumber
        let best: Vec2 | undefined;
        let bestScore = 0;
        for (const s of known) {
            if (v2.distance(s.pos, p.pos) > 120) continue;
            const enemies = known.filter((o) => v2.distance(o.pos, s.pos) < 18).length;
            const ours = matesNear(s.pos, 50);
            if (ours < 3 || ours < enemies * 1.3) continue;
            const score = enemies + Math.min(ours / enemies, 4) * 0.5 - v2.distance(s.pos, p.pos) * 0.02;
            if (score > bestScore) {
                bestScore = score;
                best = s.pos;
            }
        }
        if (best) return order("attack", "ping_danger", best, 9);

        // time to move: call everyone to the side of the zone we're on
        const gas = this.game.gas;
        if (this.zoneUnsafe(p.pos) && !this.strikeZoneAt(p.pos)) {
            const out = v2.normalizeSafe(v2.sub(p.pos, gas.posNew), v2.create(1, 0));
            return order("move", "ping_coming", v2.add(gas.posNew, v2.mul(out, gas.radNew * 0.6)), 18);
        }
        // on our own: call the team over
        if (matesNear(p.pos, 30) < 3 && matesNear(p.pos, 90) >= 3) order("move", "ping_coming", p.pos, 25);
    }

    /** Where our role, the commander or our health wants us, if anywhere (chooseIntent weighs it up). */
    pickDuty(dt: number) {
        const p = this.player;
        const now = this.comms.time;
        const prev = this.duty;
        this.duty = undefined;
        this.medic = undefined;
        if (!this.game.isTeamMode || p.downed) return;
        const consider = (d: Duty) => {
            if (this.deadly(d.pos) || (this.outsideZone && this.zoneUnsafe(d.pos))) return;
            if (!this.duty || d.score > this.duty.score) this.duty = d;
        };
        this.seeMedic(dt, prev, consider);
        if (p.hasPerk("aoe_heal")) this.treatTeam(prev, consider);
        if (!this.game.map.factionMode) return;

        const armed = this.hasUsableGun();
        const order = this.comms.orders.get(p.teamId);
        if (order && order.from !== p && !order.from.dead && now - order.time < 14 && !LONE_ROLES.has(p.role)) {
            const human = !order.from.bot;
            const d = v2.distance(p.pos, order.pos);
            const fit = order.type !== "attack" || (armed && p.health > 45);
            const joined = order.takers.has(p);
            if (fit && d < (human ? 100 : 70) && (joined || order.takers.size < (human ? 24 : 12))) {
                order.takers.add(p);
                // fan out around the spot rather than stacking on it
                const ang = p.__id * 2.4;
                const spread = v2.mul(v2.create(Math.cos(ang), Math.sin(ang)), order.type === "attack" ? 5 : 7);
                const score = human ? 68 : 58;
                consider({ kind: "order", pos: v2.add(order.pos, spread), near: 4, stay: false, score });
            }
        }

        const go = (pos: Vec2, near: number, score: number) =>
            consider({ kind: "position", pos, near, stay: false, score });
        // the enemy our role should be dealing with, out of everyone the team can see
        const pickEnemy = (range: number, worth: (s: Sighting) => number) => {
            if (p.health < 50 || this.retreating) return undefined;
            let best: Sighting | undefined;
            let bestScore = 0;
            for (const s of this.comms.sightingsFor(p.teamId)) {
                const d = v2.distance(s.pos, p.pos);
                if (s.enemy.dead || now - s.time > 4 || d > range || this.deadly(s.pos)) continue;
                const score = worth(s) - d * 0.1;
                if (score > bestScore) {
                    bestScore = score;
                    best = s;
                }
            }
            return best;
        };
        // a spot `dist` from `pos`, on our side of it
        const from = (pos: Vec2, dist: number) =>
            v2.add(pos, v2.mul(v2.normalizeSafe(v2.sub(p.pos, pos), v2.create(1, 0)), dist));
        const withCrowd = (near: number, score: number) => {
            const c = this.comms.crowdNear(p, 90);
            if (c) consider({ kind: "position", pos: c.mate.pos, follow: c.mate, near, stay: false, score });
        };

        switch (p.role) {
            case "leader":
            case "captain":
                // leads from within the team, not on its own
                withCrowd(14, 48);
                break;
            case "bugler":
            case "flag_man":
                // always within earshot (or the rally's reach) of as many people as possible
                withCrowd(10, 60);
                break;
            case "paramedic":
                // stays with the bulk of the team, a step behind, so whoever goes down is a short run away
                withCrowd(12, 52);
                break;
            case "lieutenant": {
                // backs up the nearest fight from mid range
                const s = armed ? pickEnemy(75, (s) => (s.enemy.downed || s.by === p ? 0 : 10)) : undefined;
                if (s) go(from(s.pos, 20), 4, 57);
                else withCrowd(18, 42);
                break;
            }
            case "marksman": {
                const worth = (s: Sighting) =>
                    s.enemy.downed || !s.enemy.perks.length ? 0 : HIGH_VALUE_ROLES.has(s.enemy.role) ? 16 : 11;
                const s = armed ? pickEnemy(90, worth) : undefined;
                if (s) go(from(s.pos, 32), 4, 57);
                break;
            }
            case "recon": {
                // runs around behind them: wide of them first, then in from the back
                const s = armed ? pickEnemy(75, (s) => (s.enemy.downed ? 0 : 10)) : undefined;
                if (!s) break;
                const facing = s.enemy.dir;
                const off = v2.sub(p.pos, s.pos);
                const side = v2.dot(v2.perp(facing), off) >= 0 ? 1 : -1;
                const inFront = v2.dot(facing, off) > 0;
                go(v2.add(s.pos, inFront ? v2.mul(v2.perp(facing), side * 22) : v2.mul(facing, -11)), 3, 57);
                break;
            }
            case "grenadier": {
                // within throwing range of wherever they're bunched up
                if (!p.invManager.has("mirv") && !p.invManager.has("frag")) break;
                const all = [...this.comms.sightingsFor(p.teamId)].filter((s) => !s.enemy.dead && now - s.time < 4);
                const s = pickEnemy(70, (s) => {
                    const n = all.filter((o) => v2.distance(o.pos, s.pos) < 9).length;
                    return n >= 2 ? 5 + n * 3 : 0;
                });
                if (s) go(from(s.pos, 20), 3, 57);
                break;
            }
            case "last_man":
            case "lone_nukr": {
                // two of them left: stick together (the Nukr behind the one with the armor)
                const partner = this.comms.teamOf(p.teamId).find((m) => m !== p && !m.dead && !m.downed);
                const follows = partner && (partner.role === p.role ? p.__id > partner.__id : p.role === "lone_nukr");
                if (partner && follows) {
                    consider({ kind: "position", pos: partner.pos, follow: partner, near: 16, stay: false, score: 52 });
                }
                // knocked players nobody is guarding
                const s = pickEnemy(45, (s) => {
                    if (!s.enemy.downed) return 0;
                    let guards = 0;
                    for (const o of this.comms.sightingsFor(p.teamId)) {
                        if (!o.enemy.dead && !o.enemy.downed && v2.distance(o.pos, s.pos) < 15) guards++;
                    }
                    return guards === 0 ? 10 : 0;
                });
                if (s) go(s.pos, 1.5, 64);
                // and anyone who's wandered off from the rest
                const alone = pickEnemy(70, (s) => {
                    if (s.enemy.downed) return 0;
                    for (const o of this.comms.sightingsFor(p.teamId)) {
                        if (o !== s && !o.enemy.dead && !o.enemy.downed && v2.distance(o.pos, s.pos) < 20) return 0;
                    }
                    return 10;
                });
                if (alone) go(from(alone.pos, 12), 4, 55);
                break;
            }
        }
    }

    /**
     * Lone Survivr against several enemies: uses walls, buildings and trees to take them one at a time. Looks for
     * a spot close by that only one of them has a line to; failing that, makes for the nearest building.
     */
    pickLoneSpot(dt: number) {
        const p = this.player;
        const now = this.comms.time;
        this.loneSpotTimer -= dt;
        if (!LONE_ROLES.has(p.role) || !this.target || this.target.downed || this.retreating) {
            this.loneSpot = undefined;
            return;
        }
        if (this.loneSpotTimer > 0) return;
        this.loneSpotTimer = 0.7;
        this.loneSpot = undefined;
        const foes: Vec2[] = [];
        for (const s of this.comms.sightingsFor(p.teamId)) {
            const e = s.enemy;
            if (e.dead || e.downed || now - s.time > 4 || v2.distance(s.pos, p.pos) > 50) continue;
            foes.push(s.pos);
        }
        if (foes.length < 2 || foes.some((f) => v2.distance(f, p.pos) < 6)) return;

        // how bad it is to stand somewhere: every gun past the first one counts, and no shot at anyone is a waste
        const badness = (at: Vec2) => {
            let see = 0;
            for (const f of foes) if (this.lineClear(f, at)) see++;
            return see === 0 ? 2.5 : (see - 1) * 3;
        };
        const here = badness(p.pos);
        if (here === 0) {
            this.loneSpot = v2.copy(p.pos);
            return;
        }
        let best: Vec2 | undefined;
        let bestScore = here - 1;
        for (let i = 0; i < 12; i++) {
            const ang = (i / 12) * Math.PI * 2;
            const dir = v2.create(Math.cos(ang), Math.sin(ang));
            for (const d of [2.5, 5, 8, 12]) {
                const at = v2.add(p.pos, v2.mul(dir, d));
                if (!this.isPathClear(p.pos, at)) break;
                if (this.deadly(at) || foes.some((f) => v2.distance(f, at) < 8)) continue;
                const cost = d * 0.2 - (this.comms.buildingAt(this.game, at) ? 0.7 : 0);
                if (cost >= bestScore) continue;
                const score = badness(at) + cost;
                if (score < bestScore) {
                    bestScore = score;
                    best = at;
                }
            }
        }
        if (!best && here >= 6 && !this.comms.buildingAt(this.game, p.pos)) {
            // out in the open with three or more on us: get to a building, unless they're in the way
            const b = this.comms.buildingNear(this.game, p.pos, 35);
            const dir = b && v2.normalizeSafe(v2.sub(b, p.pos), v2.create(1, 0));
            const blocked = !b || !dir || this.deadly(b) || foes.some((f) =>
                v2.distance(f, b) < 10 || v2.dot(v2.normalizeSafe(v2.sub(f, p.pos), dir), dir) > 0.7
            );
            if (!blocked) best = b;
        }
        this.loneSpot = best;
    }

    /** Hurt or out of adrenaline: go to a teammate with the medic's healing aura and stay until treated. */
    seeMedic(dt: number, prev: Duty | undefined, consider: (d: Duty) => void) {
        const p = this.player;
        const now = this.comms.time;
        if (p.hasPerk("aoe_heal")) return;
        // once we've started, keep at it until properly patched up
        const started = prev?.kind === "patient";
        const hurt = p.health < (started ? 90 : 65);
        const tired = p.boost < (started ? 45 : 20) && !p.invManager.has("soda") && !p.invManager.has("painkiller");
        if ((!hurt && !tired) || now < this.noMedicUntil) {
            this.medicWait = 0;
            return;
        }
        let best: Player | undefined;
        let bestDist = hurt ? 65 : 30;
        for (const m of this.comms.teamOf(p.teamId)) {
            if (m === p || m.dead || m.downed || !m.hasPerk("aoe_heal") || !util.sameLayer(m.layer, p.layer)) continue;
            if (hurt ? !hasMedicine(m) : !m.invManager.has("soda") && !m.invManager.has("painkiller")) continue;
            const d = v2.distance(m.pos, p.pos);
            if (d < bestDist) {
                bestDist = d;
                best = m;
            }
        }
        if (!best) return;
        const there = bestDist < GameConfig.player.medicHealRange - 1;
        // next to them and nothing's happening: don't stand there forever
        if (there) this.medicWait = best.actionType === GameConfig.Action.UseItem ? 0 : this.medicWait + dt;
        if (this.medicWait > 8) {
            this.medicWait = 0;
            this.noMedicUntil = now + 25;
            this.comms.wantsMedic.delete(p);
            return;
        }
        this.medic = best;
        this.comms.wantsMedic.set(p, now + 3);
        // a real player can't read our mind: ask
        if (there && !best.bot) this.comms.ping(p, "emote_medical", p.pos, 12);
        const score = hurt ? 60 + (65 - Math.min(p.health, 65)) * 0.15 : 46;
        consider({ kind: "patient", pos: best.pos, follow: best, near: 4.5, stay: true, score });
    }

    /** Medic: someone who came to us for treatment is in range. */
    patientNear(): boolean {
        const p = this.player;
        for (const m of this.comms.wantsMedic.keys()) {
            if (m === p || m.dead || m.downed || m.teamId !== p.teamId) continue;
            if (v2.distance(m.pos, p.pos) < GameConfig.player.medicHealRange - 1) return true;
        }
        return false;
    }

    /** Medic: go where healing helps the most people, otherwise stay close to the biggest crowd. */
    treatTeam(prev: Duty | undefined, consider: (d: Duty) => void) {
        const p = this.player;
        const inv = p.invManager;
        if (!hasMedicine(p)) return;
        const heals = inv.has("healthkit") || inv.has("bandage");
        const boosts = inv.has("soda") || inv.has("painkiller");
        const needs = new Map<Player, number>();
        for (const m of this.comms.teamOf(p.teamId)) {
            if (m === p || m.dead || m.downed || !util.sameLayer(m.layer, p.layer)) continue;
            if (v2.distance(m.pos, p.pos) > 70) continue;
            let need = 0;
            if (heals && m.health < 85) need += 100 - m.health;
            if (boosts && m.boost < 40) need += 10;
            // asked for it, or already on their way to us
            if (need > 0 && this.comms.wantsMedic.has(m)) need += m.bot ? 15 : 60;
            if (need > 0) needs.set(m, need);
        }
        let best: Player | undefined;
        let bestNeed = 0;
        let bestScore = 0;
        for (const [m, own] of needs) {
            let need = own;
            for (const [o, n] of needs) {
                if (o !== m && v2.distance(o.pos, m.pos) < GameConfig.player.medicHealRange - 2) need += n;
            }
            const score = need - v2.distance(m.pos, p.pos) * 1.2 + (prev?.follow === m ? 10 : 0);
            if (score > bestScore) {
                bestScore = score;
                bestNeed = need;
                best = m;
            }
        }
        if (best && bestNeed >= 35) {
            // people to treat beats trading shots from far away, not someone right on top of us
            const enemy = this.target && this.targetVisible ? v2.distance(this.target.pos, p.pos) : Infinity;
            const score = bestNeed >= 60 && enemy > 20 ? 78 : 62;
            consider({ kind: "medic", pos: best.pos, follow: best, near: 4, stay: true, score });
            return;
        }
        const crowd = this.comms.crowdNear(p, 90);
        if (crowd) {
            consider({ kind: "position", pos: crowd.mate.pos, follow: crowd.mate, near: 9, stay: false, score: 56 });
        }
    }

    groupmates(): Player[] {
        const p = this.player;
        if (!this.game.isTeamMode) return [];
        return this.comms.groupLiving(p.groupId).filter((o) => o !== p);
    }

    /** Reacts to pings and emotes from the squad (human or bot). */
    readCalls() {
        const p = this.player;
        const sk = this.skill;
        if (!this.game.isTeamMode) return;
        for (const call of this.comms.callsFor(p.groupId, this.lastCallId)) {
            this.lastCallId = Math.max(this.lastCallId, call.id);
            if (call.from === p || call.from.dead) continue;
            const dist = v2.distance(p.pos, call.pos);
            switch (call.type) {
                case "danger":
                    // a teammate spotted something: go check it out
                    if (dist < 70 && sk.pings) this.setHunt(call.pos, 10);
                    break;
                case "help":
                    if (dist < 80) {
                        this.supportPlayer = call.from;
                        this.supportUntil = this.comms.time + 12;
                        // the closest bot acknowledges
                        if (!call.handledBy) {
                            call.handledBy = p;
                            this.comms.ping(p, "ping_coming", call.from.pos, 4);
                        }
                    }
                    break;
                case "coming":
                    // "I'm heading there": regroup at that spot
                    if (dist < 90 && !call.from.bot) {
                        this.rallyPos = v2.copy(call.pos);
                        this.rallyUntil = this.comms.time + 15;
                    }
                    break;
                case "medical":
                case "ammo": {
                    // a human squadmate asking is worth a longer walk than a bot
                    if (call.handledBy || v2.distance(p.pos, call.from.pos) > (call.from.bot ? 60 : 100)) break;
                    const item = this.giftFor(call.type, call.from);
                    if (item) {
                        call.handledBy = p;
                        this.giftTo = call.from;
                        this.giftItem = item;
                        this.giftUntil = this.comms.time + 20;
                    }
                    break;
                }
            }
        }
    }

    /** What we can spare for a teammate asking for heals or ammo. */
    giftFor(type: CallType, to: Player): string | undefined {
        const inv = this.player.invManager;
        if (type === "medical") {
            if (inv.get("healthkit") >= 2) return "healthkit";
            if (inv.get("bandage") >= 10) return "bandage";
            if (inv.get("painkiller") >= 2) return "painkiller";
            return undefined;
        }
        const mine = new Set(GUN_SLOTS.map((s) => gunDef(this.player.weapons[s].type)?.ammo));
        for (const slot of GUN_SLOTS) {
            const ammo = gunDef(to.weapons[slot].type)?.ammo;
            if (!ammo || !inv.isValid(ammo)) continue;
            const have = inv.get(ammo);
            if (have >= (mine.has(ammo) ? 90 : 10)) return ammo;
        }
        return undefined;
    }

    /**
     * Cobalt: pick a class like a player at the menu (after a moment, not when the timer runs out). In a squad,
     * fill what it's missing; on our own, go by what suits playing alone. Better strategy, better squads.
     */
    pickClass() {
        const p = this.player;
        const now = this.comms.time;
        const choices = this.game.map.mapDef.gameMode.perkModeRoles ?? [];
        if (!choices.length) return;
        this.classAt ??= now + util.random(0.5, 3);
        if (now < this.classAt) return;
        let pick: string | undefined;
        if (this.game.isTeamMode && Math.random() < 0.4 + 0.6 * this.skill.strategy) {
            const taken = new Set(this.groupmates().map((m) => m.role));
            pick = CLASS_ORDER.find((c) => choices.includes(c) && !taken.has(c));
        }
        if (!pick) {
            const weighted = choices.map((type) => ({ type, weight: SOLO_CLASS_WEIGHT[type] ?? 1 }));
            pick = util.weightedRandom(weighted).type;
        }
        p.roleSelect(pick);
    }

    /**
     * Savannah: the kill leader becomes The Hunted, and everyone can see them on the map. A bot that's geared up
     * and healthy goes after them (they're worth it, and we know where they are); one that isn't leaves them be.
     */
    huntTheHunted() {
        const p = this.player;
        const sk = this.skill;
        if (!this.game.map.sniperMode || this.target || p.downed || p.role === "the_hunted" || p.huntedExtra) return;
        const now = this.comms.time;
        if (this.huntPos && now < this.huntUntil) return;
        if (now < this.huntCheckAt) return;
        this.huntCheckAt = now + 4;
        const hunted = this.game.playerBarn.livingPlayers.find((o) =>
            (o.role === "the_hunted" || o.huntedExtra) && this.isHostile(o)
        );
        if (!hunted || hunted.downed) return;
        const d = v2.distance(hunted.pos, p.pos);
        if (d > 250 || this.deadly(hunted.pos)) return;
        const ready = this.hasUsableGun() && p.health > 60 && this.readiness > 0.45;
        if (ready && Math.random() < sk.strategy) this.setHunt(hunted.pos, 10);
    }

    setHunt(pos: Vec2, seconds: number) {
        this.huntPos = v2.copy(pos);
        this.huntUntil = this.comms.time + seconds;
    }

    /** Sends pings / emotes about what's going on. */
    sendPings() {
        const p = this.player;
        const sk = this.skill;
        if (!this.game.isTeamMode || !sk.pings || this.groupmates().length === 0) return;
        const inv = p.invManager;

        if (p.downed) {
            this.comms.ping(p, "ping_help", p.pos, 8);
            return;
        }
        // call out new enemies nobody on the team has spotted yet
        const t = this.target;
        // (a commander's pings are orders to the whole team: command() decides those)
        const commanding = this.game.map.factionMode && isCommander(p);
        if (t && this.targetVisible && !commanding && !this.comms.knownByTeam(p, t, 6)) {
            this.comms.ping(p, "ping_danger", t.pos, 5);
        }
        if (t && this.targetVisible && p.health < 35) {
            this.comms.ping(p, "ping_help", p.pos, 15);
        }
        if (this.reviveTarget && !this.pingedRevive) {
            this.pingedRevive = this.comms.ping(p, "ping_coming", this.reviveTarget.pos, 3);
        }
        if (!this.reviveTarget) this.pingedRevive = false;

        const noHeals = !inv.has("healthkit") && !inv.has("bandage");
        if (noHeals && p.health < 55 && this.comms.time > this.nextRequest) {
            this.comms.ping(p, "emote_medical", p.pos, 20);
            this.nextRequest = this.comms.time + 30;
        }
        const hasGun = GUN_SLOTS.some((s) => gunDef(p.weapons[s].type));
        if (hasGun && !this.hasUsableGun() && this.comms.time > this.nextRequest) {
            this.comms.ping(p, "emote_ammo", p.pos, 20);
            this.nextRequest = this.comms.time + 30;
        }
    }

    /** Picks up hunting a target a teammate is fighting, when we have nothing else to shoot. */
    pickAssist() {
        const p = this.player;
        const sk = this.skill;
        if (this.target || this.retreating || p.downed || sk.assistRange <= 0) return;
        // holding or waiting in ambush: stay put, the plan says where we're needed
        if (this.plan && (this.plan.strategy === "hold" || this.plan.strategy === "ambush")) return;
        if (!this.hasUsableGun() || p.health < 45) return;
        const range = sk.assistRange;
        let best: Sighting | undefined;
        let bestDist = range;
        for (const s of this.comms.sightingsFor(p.teamId)) {
            if (s.by === p || s.enemy.dead || this.comms.time - s.time > 4) continue;
            // in big faction modes only help your own squad, otherwise everyone piles onto one fight
            if (this.game.map.factionMode && s.by.groupId !== p.groupId) continue;
            const d = v2.distance(p.pos, s.pos);
            if (d < bestDist) {
                bestDist = d;
                best = s;
            }
        }
        if (best) this.setHunt(best.pos, 5);
    }

    /**
     * Walks to the teammate who asked for something and drops it at their feet.
     * Dropped items fly out behind the player, so we turn our back to them first.
     */
    deliverGift(): { goal?: Vec2; aim?: Vec2 } | undefined {
        const p = this.player;
        const to = this.giftTo;
        if (
            !to
            || to.dead
            || this.comms.time > this.giftUntil
            || !p.invManager.isValid(this.giftItem)
            || !p.invManager.has(this.giftItem)
        ) {
            this.giftTo = undefined;
            return undefined;
        }
        if (v2.distance(p.pos, to.pos) > 3.5) return { goal: v2.copy(to.pos) };
        const away = v2.normalizeSafe(v2.sub(p.pos, to.pos), v2.create(1, 0));
        if (v2.dot(p.dir, away) > 0.85) {
            // make sure the dropped stack counts as theirs, not ours
            this.claims.reserve(p.pos, p.layer, to);
            const msg = new net.DropItemMsg();
            msg.item = this.giftItem;
            msg.weapIdx = 0;
            p.dropItem(msg);
            this.giftTo = undefined;
        }
        return { aim: away };
    }

    // ------------------------------------------------------------------
    // Survival
    // ------------------------------------------------------------------

    /** True if nothing solid is between two points. */
    lineClear(a: Vec2, b: Vec2) {
        const layer = this.player.layer;
        for (const o of this.game.grid.intersectLineSegment(a, b)) {
            if (o.__type !== ObjectType.Obstacle) continue;
            if (o.dead || !o.collidable || !util.sameLayer(o.layer, layer)) continue;
            if (o.height < GameConfig.bullet.height) continue;
            if (collider.intersectSegment(o.collider, a, b)) return false;
        }
        return true;
    }

    /** How far we'll go for cover mid fight: a heal is worth a few more steps than a reload. */
    duckReach(): number {
        return this.duck === "heal" ? 13 : 9;
    }

    /** Other enemies on their feet seen close by lately (cover from the target alone is no use if they see us). */
    otherThreats(): Vec2[] {
        const p = this.player;
        const now = this.comms.time;
        const out: Vec2[] = [];
        for (const s of this.comms.sightingsFor(p.teamId)) {
            const e = s.enemy;
            if (e === this.target || e.dead || e.downed || now - s.time > 3) continue;
            if (v2.distance(s.pos, p.pos) > 30) continue;
            out.push(s.pos);
            if (out.length >= 3) break;
        }
        return out;
    }

    /**
     * Mid fight: decide whether to step behind cover to reload or heal (and carry on doing so until it's done),
     * rather than stand in the open for the slow parts of a fight.
     */
    updateDuck() {
        const p = this.player;
        const sk = this.skill;
        const now = this.comms.time;
        const t = this.target;
        const w = p.weapons[p.curWeapIdx];
        const gun = isUtilityGun(w.type) ? undefined : gunDef(w.type);
        const reserve = gun && p.invManager.isValid(gun.ammo) ? p.invManager.get(gun.ammo) : 0;
        const kits = (p.invManager.has("healthkit") ? 1 : 0) + (p.invManager.has("bandage") ? 1 : 0);
        const inGas = this.game.gas.isInGas(p.pos);
        const fighting = !!t && !t.dead && !t.downed && !this.retreating && !p.downed && !inGas;

        if (this.duck) {
            const healingNow = p.actionType === GameConfig.Action.UseItem;
            const done = !fighting || now > this.duckUntil
                || (this.duck === "reload" && (!gun || (!p.isReloading() && (w.ammo >= gun.maxClip || reserve <= 0))))
                || (this.duck === "heal" && !healingNow && (p.health >= sk.healAt || !kits));
            if (done) {
                this.duck = undefined;
                this.duckCheckAt = now + 1;
            }
            return;
        }
        if (!fighting || sk.coverUse <= 0 || now < this.duckCheckAt) return;
        if (p.actionType === GameConfig.Action.UseItem || this.throwPlan) return;
        const dist = v2.distance(p.pos, t!.pos);
        if (dist <= 8) return;

        let want: "reload" | "heal" | undefined;
        // (only properly hurt: leaving the fight to top up a scratch hands them the numbers)
        if (this.uses("coverHeal") && kits && p.health < Math.min(sk.healAt, 50) && !(this.duty?.kind === "patient" && this.medic)) {
            want = "heal";
        } else if (this.uses("coverReload") && gun && reserve > 0 && w.ammo < gun.maxClip) {
            const other = GUN_SLOTS.some((s) =>
                s !== p.curWeapIdx && readyAmmo(p, s) > 0 && gunDef(p.weapons[s].type)
                && !isUtilityGun(p.weapons[s].type)
            );
            const empty = readyAmmo(p, p.curWeapIdx) <= 0 && !(sk.quickSwap && other);
            // a few rounds left and cover right next to us: worth a reload there rather than run dry in the open
            // (not with Belt Fed on an automatic: it just keeps firing out of the backpack)
            const belt = gun.fireMode === "auto" && p.hasPerk("belt_fed");
            const low = this.targetVisible && !belt && w.ammo <= gun.maxClip * 0.3 && !!this.fightCover
                && v2.distance(this.fightCover, p.pos) < 5;
            if (empty || low || p.isReloading()) want = "reload";
        }
        if (!want) return;
        // the level's habit: lower levels mostly stand there doing it in the open
        if (Math.random() > sk.coverUse + this.battle.cover) {
            this.duckCheckAt = now + 2.5;
            return;
        }
        this.duck = want;
        let cover = this.fightCover;
        if (!cover || want === "heal") {
            const c = this.findCover(t!.pos, this.otherThreats());
            cover = c && v2.distance(c, p.pos) <= this.duckReach() ? c : undefined;
        }
        if (!cover) {
            this.duck = undefined;
            this.duckCheckAt = now + 1.5;
            return;
        }
        this.fightCover = cover;
        this.fightCoverTimer = 1;
        const walk = v2.distance(cover, p.pos) / 5;
        this.duckUntil = now + walk + (want === "heal" ? 7.5 : 3.5);
    }

    /** Nearby reachable spot the threat can't see. */
    findCover(threat: Vec2, others: Vec2[] = []): Vec2 | undefined {
        const p = this.player;
        const gas = this.game.gas;
        const away = v2.normalizeSafe(v2.sub(p.pos, threat), v2.create(1, 0));
        let best: Vec2 | undefined;
        let bestScore = Infinity;
        for (let i = 0; i < 12; i++) {
            const ang = (i / 12) * Math.PI * 2;
            const dir = v2.create(Math.cos(ang), Math.sin(ang));
            for (const r of [3, 6, 9, 12]) {
                const c = v2.add(p.pos, v2.mul(dir, r));
                if (gas.isInGas(c)) break;
                if (!this.isPathClear(p.pos, c)) break;
                if (this.lineClear(threat, c) || others.some((o) => this.lineClear(o, c))) continue;
                // prefer close spots that don't take us towards the enemy
                const score = r + (v2.dot(dir, away) < -0.2 ? 8 : 0);
                if (score < bestScore) {
                    bestScore = score;
                    best = c;
                }
                break;
            }
        }
        return best;
    }

    /**
     * Looks for grenades about to go off near us: an enemy's (if we notice it), or our own. Everyone knows where
     * they threw their own, so walking after the enemy we just threw at doesn't take us into it.
     */
    checkGrenades() {
        const p = this.player;
        const sk = this.skill;
        if (this.fleeTimer > 0) return;
        const cp = sk.counterplay;
        for (const proj of this.game.projectileBarn.projectiles) {
            if (proj.dead || !util.sameLayer(proj.layer, p.layer)) continue;
            const own = proj.playerId === p.__id;
            if (!own && sk.grenadeSense <= 0) continue;
            const thrower = this.game.objectRegister.getById(proj.playerId);
            if (!own && thrower?.__type === ObjectType.Player && this.game.isTeamMode && thrower.teamId === p.teamId) {
                continue;
            }
            const def = GameObjectDefs.typeToDefSafe(proj.type) as { explosionType?: string } | undefined;
            const expl = def?.explosionType
                ? (GameObjectDefs.typeToDefSafe(def.explosionType) as
                    | { rad?: { max: number }; damage?: number }
                    | undefined)
                : undefined;
            // counterplay: knows smoke is harmless
            if ((cp > 0 || own) && expl && !expl.damage) continue;
            const rad = (expl?.rad?.max ?? 8) + 2;
            // counterplay: runs from where it'll be when it goes off, not where it is now (our own: we know)
            const blast = cp > 0 || own ? this.blastPos(proj) : proj.pos;
            const d = v2.distance(p.pos, blast);
            if (d > rad) continue;
            // ...and knows a wall between us and the blast stops it
            if ((cp > 0 || own) && this.blastBlocked(blast, p.pos)) continue;
            if (!own && Math.random() > sk.grenadeSense) continue;
            let dir = v2.normalizeSafe(v2.sub(p.pos, blast), v2.randomUnit());
            if (cp > 0 && Math.random() < cp) {
                const spot = this.blastCover(blast, rad, proj.fuseTime);
                if (spot) dir = v2.normalizeSafe(v2.sub(spot, p.pos), dir);
            }
            this.fleeDir = dir;
            this.fleeTimer = Math.min(proj.fuseTime + 0.3, 2);
            return;
        }
    }

    /** Where a thrown grenade will be when its fuse runs out (its flight and roll, ignoring bounces). */
    blastPos(proj: { pos: Vec2; vel: Vec2; posZ: number; velZ: number; fuseTime: number }): Vec2 {
        let pos = proj.pos;
        let vel = proj.vel;
        let z = proj.posZ;
        let vz = proj.velZ;
        const step = 0.05;
        for (let t = 0; t < Math.min(proj.fuseTime, 5); t += step) {
            if (z <= 0) vel = v2.mul(vel, 1 / (1 + step * 2.3)); // rolling: same drag as the game
            pos = v2.add(pos, v2.mul(vel, step));
            vz -= 10.5 * step;
            z = math.clamp(z + vz * step, 0, GameConfig.projectile.maxHeight);
            if (z <= 0 && v2.length(vel) < 0.2) break;
        }
        return pos;
    }

    /** True if something solid and tall enough to stop an explosion is between the two points. */
    blastBlocked(a: Vec2, b: Vec2) {
        const layer = this.player.layer;
        for (const o of this.game.grid.intersectLineSegment(a, b)) {
            if (o.__type !== ObjectType.Obstacle) continue;
            if (o.dead || !o.collidable || !util.sameLayer(o.layer, layer) || o.height <= 0.5) continue;
            if (collider.intersectSegment(o.collider, a, b)) return true;
        }
        return false;
    }

    /** The nearest spot we can get to before a grenade blows: out of its reach, or behind a wall from it. */
    blastCover(blast: Vec2, rad: number, fuse: number): Vec2 | undefined {
        const p = this.player;
        const reach = Math.max(fuse, 0.3) * 9;
        const away = v2.normalizeSafe(v2.sub(p.pos, blast), v2.create(1, 0));
        let best: Vec2 | undefined;
        let bestScore = Infinity;
        for (let i = 0; i < 16; i++) {
            const ang = (i / 16) * Math.PI * 2;
            const dir = v2.create(Math.cos(ang), Math.sin(ang));
            // running past the grenade is a gamble
            if (v2.dot(dir, away) < -0.3) continue;
            for (let r = 2; r <= Math.min(reach, 14); r += 2) {
                const c = v2.add(p.pos, v2.mul(dir, r));
                if (!this.isPathClear(p.pos, c) || this.game.gas.isInGas(c)) break;
                if (v2.distance(c, blast) < rad && !this.blastBlocked(blast, c)) continue;
                if (r < bestScore) {
                    bestScore = r;
                    best = c;
                }
                break;
            }
        }
        return best;
    }

    /**
     * Decides whether to throw something: a frag or MIRV at an enemy we can't shoot (behind cover), or one
     * that's sitting still (healing, reviving, camping); smoke to cover a retreat in the open or a revive.
     */
    pickThrow() {
        const p = this.player;
        const sk = this.skill;
        const now = this.comms.time;
        const plan = this.throwPlan;
        if (plan) {
            // couldn't get it out in time (or got downed): forget it
            if (now > plan.until || p.downed) this.throwPlan = undefined;
            return;
        }
        if (now < this.nextThrowAt || p.downed) return;
        if (this.throwAtCrowd() || !sk.throwsGrenades) return;
        if (p.actionType !== GameConfig.Action.None) return;
        const target = this.target;
        if (!target || target.dead) return;
        const inv = p.invManager;
        const has = (t: string) => inv.isValid(t) && inv.get(t) > 0;
        const dist = v2.distance(p.pos, target.pos);

        // smoke: caught in the open while backing off, or picking a teammate up under fire
        if (sk.throwsSmoke && has("smoke") && this.targetVisible && dist > 7 && dist < 30) {
            const exposed = (this.retreating && !this.coverPos) || !!this.reviveTarget;
            // the entry covers the run in with smoke
            const entering = this.role === "entry" && this.plan?.strategy === "push" && this.pushGo
                && !this.retreating && dist > 12;
            if ((exposed && Math.random() < 0.6) || (entering && Math.random() < 0.15)) {
                // between us and them, a bit closer to us
                const at = v2.add(p.pos, v2.mul(v2.normalizeSafe(v2.sub(target.pos, p.pos)), Math.min(dist * 0.4, 8)));
                this.startThrow("smoke", at, 0);
                return;
            }
        }

        // snowballs (snow maps): little damage but they freeze whoever they hit for a moment. Good for
        // stopping someone closing in, or pinning a runner. (They always fly their full distance, so it's all aim.)
        if (has("snowball") && this.targetVisible && !target.downed && dist > 5 && dist < 22) {
            const coming = v2.dot(target.moveVel, v2.normalizeSafe(v2.sub(p.pos, target.pos))) > 3;
            if (Math.random() < sk.throwChance * (coming ? 3 : 1.5)) {
                const lead = v2.add(target.pos, v2.mul(target.moveVel, (dist / 52) * sk.lead));
                this.startThrow("snowball", lead, 0);
                this.nextThrowAt = now + util.random(1.5, 3);
                return;
            }
        }

        // strobe (woods): calls three bombing runs on the spot a few seconds later. For an enemy squad dug in or
        // busy, far enough off that it can't catch us or a teammate
        if (has("strobe") && !this.retreating) {
            const seenAt = this.lastSeenPos && now - this.lastThreatAt < 4 ? this.lastSeenPos : undefined;
            const at = this.targetVisible ? target.pos : seenAt;
            const ad = at ? v2.distance(p.pos, at) : 0;
            if (at && ad > STROBE_RAD + 2 && ad < 34 && !this.deadly(at)) {
                const still = v2.length(target.moveVel) < 2 || target.actionType !== GameConfig.Action.None
                    || target.downed || !this.targetVisible;
                let crowd = 0;
                let friendly = false;
                for (const other of this.comms.playersNear(at, STROBE_RAD + 6)) {
                    const od = v2.distance(other.pos, at);
                    if (other === p || od > STROBE_RAD + 6) continue;
                    if (this.isHostile(other)) crowd++;
                    else friendly = true;
                }
                const worth = (still ? 1 : 0.3) * (crowd >= 2 ? 2 : 1) * sk.strategy;
                if (!friendly && Math.random() < sk.throwChance * 2 * worth) {
                    this.startThrow("strobe", at, 0);
                    return;
                }
            }
        }

        const nade = has("mirv") ? "mirv" : has("frag") ? "frag" : undefined;
        if (!nade || this.retreating) return;
        // where they are (or were last seen, when they're hiding)
        const seen = this.lastSeenPos && now - this.lastThreatAt < 4 ? this.lastSeenPos : undefined;
        const spot = this.targetVisible ? target.pos : seen;
        if (!spot) return;
        const d = v2.distance(p.pos, spot);
        if (d < 12 || d > 28) return; // too close to be safe, or past a strong throw
        const still = v2.length(target.moveVel) < 2;
        const busy = target.actionType !== GameConfig.Action.None;
        const hiding = !this.targetVisible;
        if (!(hiding || still || busy || target.downed)) return;
        // never into our own teammates
        for (const mate of this.comms.playersNear(spot, 10)) {
            if (mate === p || mate.teamId !== p.teamId || !this.game.isTeamMode) continue;
            if (v2.distance(mate.pos, spot) < 10) return;
        }
        if (Math.random() > sk.throwChance) return;
        // skilled bots cook it so it goes off as it lands instead of rolling for a few seconds
        const def = GameObjectDefs.typeToDefSafe(nade) as { fuseTime?: number } | undefined;
        const fuse = def?.fuseTime ?? 4;
        const settle = 1.6 + 0.037 * d;
        const cook = Math.max(0, fuse - settle - 0.4) * sk.cookSkill;
        this.startThrow(nade, spot, cook);
    }

    /**
     * Grenadier, Lone Nukr and Lone Survivr: grenades are a main weapon, not an occasional one. Looks at every enemy the
     * team knows about and throws where it catches the most of them, moving or not.
     */
    throwAtCrowd(): boolean {
        const p = this.player;
        const sk = this.skill;
        // (the Lone Nukr is a grenadier with every explosives perk at once)
        const grenadier = p.role === "grenadier" || p.role === "lone_nukr";
        if (!grenadier && p.role !== "last_man") return false;
        // (pulling a grenade out would cancel a reload or a heal)
        if (p.actionType !== GameConfig.Action.None || this.specialShot || this.meleeMode) return false;
        // the Lone Survivr has a machine gun and no one to cover it: while someone's shooting at it that beats a
        // grenade, so it throws whenever they're all out of sight (behind cover, around the corner) instead
        if (!grenadier && (this.standing > 0 || !this.hasUsableGun())) return false;
        if (this.nukrShootsFirst()) return false;
        const inv = p.invManager;
        const mirvs = inv.get("mirv");
        const frags = inv.get("frag");
        if (!mirvs && !frags) return false;

        const now = this.comms.time;
        // Fabricate refills the pack every 10 s: grenades are free, so throw them like bullets.
        // Hyperfragmentation: every frag is a shrapnel bomb, so cook it fully from cover and drop it on them behind
        // theirs.
        const fabricate = grenadier && p.hasPerk("fabricate");
        const amped = grenadier && p.hasPerk("amped_explosives");
        const known: Array<{ pos: Vec2; vel: Vec2; worth: number }> = [];
        for (const s of this.comms.sightingsFor(p.teamId)) {
            const e = s.enemy;
            const age = now - s.time;
            if (e.dead || age > (fabricate || amped ? 4 : 2.5) || !util.sameLayer(e.layer, p.layer)) continue;
            if (v2.distance(s.pos, p.pos) > 38) continue;
            let worth = e.downed ? 0.7 : 1;
            // hiding from us behind something: exactly what a shrapnel grenade is for
            if (amped && !this.lineClear(p.pos, s.pos)) worth *= 1.4;
            // an old sighting: they've moved on from there, so don't lead it
            known.push({ pos: s.pos, vel: age > 1 ? v2.create(0, 0) : e.moveVel, worth });
        }
        // a grenadier barely feels its own blasts (Flak Jacket)
        const minDist = grenadier ? 8 : 12;
        const mates = this.comms.teamOf(p.teamId);
        let best: Vec2 | undefined;
        let bestWorth = 0;
        for (const k of known) {
            // where they're heading, as far as this level reads it
            const at = v2.add(k.pos, v2.mul(k.vel, 1.2 * sk.lead));
            const d = v2.distance(p.pos, at);
            if (d < minDist || d > (fabricate ? 32 : 28)) continue;
            if (mates.some((m) => m !== p && !m.dead && v2.distance(m.pos, at) < 9)) continue;
            let worth = 0;
            for (const o of known) if (v2.distance(o.pos, k.pos) < 8) worth += o.worth;
            if (worth > bestWorth) {
                bestWorth = worth;
                best = at;
            }
        }
        if (!best) return false;
        const crowd = bestWorth >= 1.6;
        const eager = grenadier ? Math.max(0.2, sk.throwChance * 2.2) : Math.max(0.4, sk.throwChance * 2.5);
        let chance = Math.min(0.9, eager * (crowd ? 1.8 : grenadier ? 0.7 : 1));
        // free grenades: anyone in range is worth one
        if (fabricate) chance = Math.max(chance, crowd ? 0.95 : 0.8);
        if (amped) chance = Math.max(chance, crowd ? 0.9 : 0.6);
        if (Math.random() > chance) return false;
        // MIRVs cover more ground: for crowds first
        const nade = mirvs && (crowd || !frags) ? "mirv" : "frag";
        const def = GameObjectDefs.typeToDefSafe(nade) as { fuseTime?: number } | undefined;
        const settle = 1.6 + 0.037 * v2.distance(p.pos, best);
        // (cooked out of sight, it can afford to be cooked right down: it goes off the moment it lands)
        const cookSkill = amped ? Math.max(sk.cookSkill, 0.95) : sk.cookSkill;
        this.startThrow(nade, best, Math.max(0, (def?.fuseTime ?? 4) - settle - 0.4) * cookSkill);
        if (amped && this.throwPlan) {
            this.throwPlan.fromCover = true;
            this.throwPlan.until += 1.5; // time to get behind cover and back out
        }
        this.nextThrowAt = now
            + (fabricate ? util.random(0.8, 1.6) : grenadier ? util.random(2.5, 4.5) : util.random(4, 6));
        return true;
    }

    /**
     * Lone Nukr: someone in view and in range of its loaded explosive gun gets that, right away. Cooking a grenade
     * takes a second or two of standing in front of them; those are for everyone further off or behind cover.
     */
    nukrShootsFirst(): boolean {
        const p = this.player;
        const t = this.target;
        if (p.role !== "lone_nukr" || !t || t.dead || t.downed || !this.targetVisible) return false;
        const d = v2.distance(p.pos, t.pos);
        return GUN_SLOTS.some((s) => {
            const def = gunDef(p.weapons[s].type);
            return !!def?.toMouseHit && readyAmmo(p, s) > 0 && d < (bulletDef(def)?.distance ?? 0) * 0.9;
        });
    }

    startThrow(type: string, target: Vec2, cook: number) {
        const p = this.player;
        const d = v2.distance(p.pos, target);
        const at = v2.add(target, v2.mul(v2.randomUnit(), util.random(0, d * this.skill.throwError)));
        this.throwPlan = { type, at, cook, held: 0, until: this.comms.time + 2.5 + cook };
        this.nextThrowAt = this.comms.time + util.random(6, 10);
    }

    /** Runs the current throw: get the right throwable out, cook it, let go once aimed. */
    updateThrow(dt: number) {
        const p = this.player;
        const plan = this.throwPlan;
        const slot = WeaponSlot.Throwable;
        this.throwLen = undefined;
        if (!plan) {
            // just thrown (or gave up): never cook another by accident, go back to a gun
            if (p.curWeapIdx === slot) {
                this.shoot = false;
                this.shootStart = false;
                if (!p.weaponManager.cookingThrowable && this.comms.time >= this.equipThrowAt) {
                    this.equipThrowAt = this.comms.time + 0.25;
                    this.pickWeapon();
                }
            }
            return;
        }
        if (this.nukrShootsFirst()) {
            // they've come into view up close: back to the gun, or get rid of the grenade if it's already lit
            if (plan.held <= 0) {
                this.throwPlan = undefined;
                return;
            }
            plan.cook = 0;
            plan.fromCover = false;
        }
        // keep fighting with the gun until the throwable is actually in hand
        if (p.curWeapIdx !== slot || p.weapons[slot].type !== plan.type) {
            if (plan.held > 0) {
                this.throwPlan = undefined; // dropped mid-cook somehow
                return;
            }
            // equipping it, or (when it's already out) cycling to the right kind
            if (this.comms.time >= this.equipThrowAt) {
                this.inputs.push(Input.EquipThrowable);
                this.equipThrowAt = this.comms.time + 0.25;
            }
            this.shoot = false;
            this.shootStart = false;
            return;
        }
        const def = GameObjectDefs.typeToDefSafe(plan.type) as { throwPhysics?: { speed: number } } | undefined;
        // Hyperfragmentation: thrown harder, and the mouse can go further out for full strength (see throwThrowable)
        const { throwableRangeMult, throwableSpeedMult } = PerkProperties.amped_explosives;
        const amped = p.hasPerk("amped_explosives");
        const speed = (def?.throwPhysics?.speed ?? 20) * (amped ? throwableSpeedMult / throwableRangeMult : 1);
        // measured: a throw at full strength (mouse 18 away) lands ~1.65 units per unit of speed/20 * 18
        this.throwLen = math.clamp(
            v2.distance(p.pos, plan.at) / (speed * 0.0825),
            1,
            GameConfig.player.throwableMaxMouseDist * (amped ? throwableRangeMult : 1),
        );
        const aimed = v2.dot(this.aimDir, v2.normalizeSafe(v2.sub(plan.at, p.pos), this.aimDir)) > Math.cos(0.12);
        this.shoot = true;
        this.shootStart = plan.held === 0;
        plan.held += dt;
        // from cover: don't bounce it off our own wall; step out first (up to a safe margin before the fuse)
        const blocked = plan.fromCover && plan.held < plan.cook + 0.6
            && !this.lineClear(p.pos, v2.add(p.pos, v2.mul(v2.normalizeSafe(v2.sub(plan.at, p.pos)), 5)));
        if (plan.held >= Math.max(plan.cook, GameConfig.player.cookTime + 0.05) && aimed && !blocked) {
            // let go: the server throws it on release
            this.shoot = false;
            this.shootStart = false;
            this.throwPlan = undefined;
        }
    }

    /** Switch to the best scope we carry (a human's client does this on pickup; ours has to ask). */
    pickScope() {
        const p = this.player;
        if (this.useItem || p.downed) return;
        const inv = p.invManager;
        let best = SCOPES.indexOf(p.scope);
        for (let i = SCOPES.length - 1; i > best; i--) {
            const scope = SCOPES[i];
            if (inv.isValid(scope) && inv.has(scope)) {
                this.useItem = scope;
                return;
            }
        }
    }

    /**
     * Utility guns: a flare gun calls an airdrop where it's fired, so fire it somewhere safe and go get it;
     * the bugle (with the bugler's perk) speeds up teammates nearby, so play it going into a fight.
     */
    pickSpecialShot() {
        const p = this.player;
        const sk = this.skill;
        const now = this.comms.time;
        if (this.specialShot) {
            if (now > this.specialShot.until || p.downed) this.specialShot = undefined;
            return;
        }
        if (!sk.smartLoot || p.downed || this.throwPlan || p.actionType !== GameConfig.Action.None) return;
        const fighting = !!this.target && this.targetVisible && v2.distance(p.pos, this.target.pos) < 25;
        for (const slot of GUN_SLOTS) {
            const w = p.weapons[slot];
            if (isFlareGun(w.type)) {
                // loaded, or a flare in the bag to load it with
                const spare = p.invManager.isValid("flare") ? p.invManager.get("flare") : 0;
                if (w.ammo <= 0 && spare <= 0) continue;
                // not with someone right on us (it takes a moment to fire, and the gun's no use in a fight), and
                // somewhere the drop will land where we can go and get it
                const close = !!this.target && this.targetVisible && v2.distance(p.pos, this.target.pos) < 20;
                if (!close && !this.zoneUnsafe(p.pos)) {
                    this.specialShot = { slot, until: now + (w.ammo > 0 ? 2 : 5) };
                    return;
                }
                continue;
            }
            if (w.ammo <= 0) continue;
            if (w.type === "bugle" && p.hasPerk("inspiration")) {
                // everyone within 30 gets the speed, and it's ready again every 8 seconds: play it whenever someone
                // can do something with it (a fight, running from the gas), ourselves included when in trouble
                let inAction = 0;
                for (const m of this.comms.teamOf(p.teamId)) {
                    if (m === p || m.dead || m.downed || v2.distance(m.pos, p.pos) > 29) continue;
                    if (m.hasteType !== GameConfig.HasteType.None) continue;
                    const busy = fighting || !!this.comms.targets.get(m) || m.shotSlowdownTimer > 0;
                    if (busy || this.game.gas.isInGas(m.pos)) inAction++;
                }
                const onTop = !!this.target && this.targetVisible && v2.distance(p.pos, this.target.pos) < 8;
                if (!onTop && (inAction >= 1 || this.retreating || this.game.gas.isInGas(p.pos))) {
                    this.specialShot = { slot, until: now + 2 };
                    return;
                }
            }
        }
    }

    /**
     * Flag Man: swinging the flag rallies everyone within 35 (attacks 1.25x as fast for 5 seconds, every 10
     * seconds), so swing it when teammates nearby are in a fight, ourselves included. Better bots see the moment
     * sooner (see rallyDelayAt).
     */
    pickRally() {
        const p = this.player;
        const now = this.comms.time;
        if (this.rallySwing !== undefined && (now > this.rallySwing || p.rallyCooldown > 0 || p.downed)) {
            this.rallySwing = undefined;
        }
        if (!p.hasPerk("rally") || !isFlag(p.weapons[WeaponSlot.Melee].type) || p.downed || p.rallyCooldown > 0) {
            this.rallySince = undefined;
            return;
        }
        if (this.rallySwing !== undefined || this.throwPlan || this.specialShot) return;
        if (p.actionType !== GameConfig.Action.None) return;
        const range = PerkProperties.rally.effectRange - 1;
        let inAction = 0;
        for (const m of this.comms.teamOf(p.teamId)) {
            if (m.dead || m.downed || v2.distance(m.pos, p.pos) > range || m.rallyTicker > 0) continue;
            const busy = m === p
                ? !!this.target && this.targetVisible && v2.distance(p.pos, this.target.pos) < 30
                : !!this.comms.targets.get(m) || m.shotSlowdownTimer > 0;
            if (busy) inAction++;
        }
        if (!inAction) {
            this.rallySince = undefined;
            return;
        }
        this.rallySince ??= now;
        // (not with someone right on us: a swing at the air is a swing we don't take at them)
        const onTop = !!this.target && this.targetVisible && !this.target.downed
            && v2.distance(p.pos, this.target.pos) < 5 && this.hasUsableGun();
        if (onTop || now - this.rallySince < rallyDelayAt(this.skill.level)) return;
        this.rallySwing = now + 1.5;
    }

    /** Runs a rally: flag out, one swing, then back to the guns. */
    updateRally() {
        const p = this.player;
        if (this.rallySwing === undefined) return;
        if (p.rallyCooldown > 0) {
            this.rallySwing = undefined;
            this.rallySince = undefined;
            this.pickWeapon();
            return;
        }
        if (p.curWeapIdx !== WeaponSlot.Melee) {
            this.inputs.push(Input.EquipMelee);
            this.shoot = false;
            this.shootStart = false;
            return;
        }
        this.shoot = true;
        this.shootStart = true;
    }

    /**
     * The nearest enemy Flag Man's planted flag (it speeds up their side's attacks until someone cuts it down).
     * Better bots notice them from further away.
     */
    pickFlagTarget() {
        const p = this.player;
        const t = this.flagTarget;
        if (t && (t.dead || this.zoneUnsafe(t.pos))) this.flagTarget = undefined;
        const flags = this.game.playerBarn.plantedFlags;
        if (!flags.length || this.flagTarget) return;
        let best: Obstacle | undefined;
        let bestDist = 20 + 6 * this.skill.level;
        for (const o of flags) {
            const def = obstacleDef(o);
            if (o.dead || !def?.flagZone || def.teamId === p.teamId || !util.sameLayer(o.layer, p.layer)) continue;
            const d = v2.distance(p.pos, o.pos);
            if (d >= bestDist || this.zoneUnsafe(o.pos)) continue;
            best = o;
            bestDist = d;
        }
        this.flagTarget = best;
    }

    /** Runs the current utility shot: equip, fire once, then back to the guns. */
    updateSpecialShot() {
        const p = this.player;
        const shot = this.specialShot;
        if (!shot) return;
        if (p.curWeapIdx !== shot.slot) {
            this.inputs.push(shot.slot === WeaponSlot.Primary ? Input.EquipPrimary : Input.EquipSecondary);
            this.shoot = false;
            this.shootStart = false;
            return;
        }
        const w = p.weapons[shot.slot];
        if (w.ammo <= 0) {
            const inv = p.invManager;
            const def = gunDef(w.type);
            const spare = def && inv.isValid(def.ammo) ? inv.get(def.ammo) : 0;
            // an empty flare gun with a flare in the bag: load it first
            if (!shot.fired && spare > 0) {
                if (!p.isReloading()) this.inputs.push(Input.Reload);
                this.shoot = false;
                this.shootStart = false;
                return;
            }
            // fired: let the normal weapon choice take over again
            this.specialShot = undefined;
            this.pickWeapon();
            return;
        }
        if (p.isReloading()) return;
        this.shoot = true;
        this.shootStart = true;
        shot.fired = true;
    }

    /** Head for an airdrop (falling or on the ground) when it's close enough and not already crowded by teammates. */
    pickAirdrop() {
        const p = this.player;
        const sk = this.skill;
        this.dropPos = undefined;
        if (!sk.smartLoot || p.downed || (this.target && this.targetVisible)) return;
        // (everyone sees the crate coming down from a long way off: it's the best loot on the map, worth the trip)
        const range = 100 + sk.level * 25;
        let best: { pos: Vec2; landed: boolean } | undefined;
        let bestDist = range;
        for (const d of this.comms.drops) {
            const dist = v2.distance(p.pos, d.pos);
            if (dist > bestDist || this.zoneUnsafe(d.pos)) continue;
            // a few from each team is plenty; the rest keep doing their thing
            let closerMates = 0;
            for (const m of this.comms.playersNear(d.pos, dist)) {
                if (m === p || m.teamId !== p.teamId || m.downed) continue;
                if (this.game.isTeamMode && v2.distance(m.pos, d.pos) < dist) closerMates++;
            }
            if (closerMates >= 3) continue;
            best = d;
            bestDist = dist;
        }
        if (!best) return;
        this.dropPos = best.pos;
        const crate = best.landed ? this.comms.dropCrate(best.pos) : undefined;
        if (crate !== this.dropCrate) {
            this.dropCrate = crate;
            this.dropStand = crate ? this.standPoint(crate) : undefined;
        }
    }

    /** Walks to the airdrop: waits clear of where it lands, unlocks it, then breaks it open. */
    goToDrop(dt: number): { move: Vec2; aim?: Vec2 } {
        const p = this.player;
        const pos = this.dropPos!;
        const crate = this.dropCrate && !this.dropCrate.dead ? this.dropCrate : undefined;
        if (!crate) {
            // still falling (or just landed): don't stand where it comes down
            const wait = v2.add(pos, v2.mul(v2.normalizeSafe(v2.sub(p.pos, pos), v2.create(1, 0)), 7));
            return { move: v2.distance(p.pos, wait) > 1.5 ? this.moveTo(wait, dt) : v2.create(0, 0) };
        }
        const def = obstacleDef(crate) as (ObstacleDef & { airdropCrate?: boolean }) | undefined;
        if (def?.airdropCrate) {
            // locked: walk up to it and press use (it takes a couple of seconds to open)
            const near = !!collider.intersectCircle(crate.collider, p.pos, crate.interactionRad + p.rad - 0.2);
            if (near) {
                if (this.comms.time >= this.nextInteractAt) {
                    this.inputs.push(Input.Interact);
                    this.nextInteractAt = this.comms.time + 0.5;
                }
                return { move: v2.create(0, 0) };
            }
            const stand = this.dropStand ?? crate.pos;
            return { move: this.moveTo(stand, dt) };
        }
        // opened: smash it like any crate
        const hit = this.smash(crate);
        const stand = this.dropStand ?? crate.pos;
        if (hit) {
            return {
                move: hit.move ?? (v2.distance(p.pos, stand) < 1 ? hit.aim : this.moveTo(stand, dt)),
                aim: hit.aim,
            };
        }
        return { move: this.moveTo(stand, dt) };
    }

    // ------------------------------------------------------------------
    // Priorities: every option gets a score from the situation; the best one wins
    // ------------------------------------------------------------------

    /** Whether an intent can still be carried out right now. */
    intentValid(intent: Intent | undefined): intent is Intent {
        const p = this.player;
        const target = this.target && !this.target.dead ? this.target : undefined;
        switch (intent) {
            case undefined:
                return false;
            case "crawl":
                return p.downed;
            case "grabGun":
                return !p.downed && this.urgentLoot && !!this.lootTarget && !this.lootTarget.destroyed;
            case "fight":
                return !p.downed && !!target && !this.retreating && this.targetVisible;
            case "chase":
                return !p.downed && !!target && !this.retreating && !this.targetVisible;
            case "retreat":
                return !p.downed && !!target && this.retreating;
            case "zone":
                return !p.downed && this.outsideZone;
            case "gift":
                return !p.downed && !!this.giftTo;
            case "support":
                return !p.downed && !!this.supportPlayer && v2.distance(p.pos, this.supportPlayer.pos) > 6;
            case "clear":
                return !p.downed && !!this.clearTarget && !this.clearTarget.dead;
            case "revive":
                return !p.downed && !!this.reviveTarget && !this.reviveTarget.dead && this.reviveTarget.downed;
            case "rally":
                return !p.downed && !!this.rallyPos;
            case "airdrop":
                return !p.downed && !!this.dropPos;
            case "plan":
                return !p.downed && !!this.planGoal;
            case "hunt":
                // never into the gas or an airstrike zone after a sound
                return !p.downed && !!this.huntPos && this.hasUsableGun() && !this.deadly(this.huntPos);
            case "duty": {
                const duty = this.duty;
                if (p.downed || !duty || duty.follow?.dead) return false;
                return duty.stay || v2.distance(p.pos, duty.follow?.pos ?? duty.pos) > duty.near;
            }
            case "loot":
                return !p.downed && !!this.lootTarget && !this.lootTarget.destroyed;
            case "crate":
                return !p.downed && !!this.crateTarget && !this.crateTarget.dead;
            case "cutFlag":
                return !p.downed && !!this.flagTarget && !this.flagTarget.dead;
            case "hide":
                return !p.downed && !!this.hide;
            case "landmark":
                return !p.downed && !!this.landmark;
            case "regroup":
                return !p.downed && !!this.regroup;
            case "wander":
                return !p.downed;
        }
    }

    /**
     * Hears gunfire nearby and marks it as somewhere to hunt (useful mostly solo, where nobody calls out
     * enemies). Whether the bot actually goes is up to chooseIntent: geared up and late in the game it heads
     * for the fight, badly geared it keeps looting. Better bots hear further and place the sound better.
     */
    hearGunfire() {
        const p = this.player;
        const sk = this.skill;
        // (a hunter goes after gunfire at any level)
        if ((sk.adapt <= 0 && this.style !== "hunter") || this.target || p.downed) return;
        const now = this.comms.time;
        if (this.huntPos && now < this.huntUntil) return;
        const range = (50 + 50 * sk.adapt) * this.styleDef.hearing;
        let best: Vec2 | undefined;
        let bestD = range;
        for (const [pl, shot] of this.comms.gunfire) {
            if (pl === p || now - shot.time > 3 || !this.isHostile(pl)) continue;
            if (!util.sameLayer(pl.layer, p.layer)) continue;
            const d = v2.distance(shot.pos, p.pos);
            if (d < bestD && !this.deadly(shot.pos)) {
                bestD = d;
                best = shot.pos;
            }
        }
        if (!best) return;
        // the further and the less experienced, the vaguer the guess of where it came from
        const blur = (1.2 - sk.adapt) * bestD * 0.15;
        this.setHunt(v2.add(best, v2.mul(v2.randomUnit(), util.random(0, blur))), 10);
    }

    /**
     * Keeps track of how things are going, for adapting priorities: recent damage trades (dealt vs taken over
     * the last half minute or so), how fight-ready its gear is, and how far into the game we are.
     */
    updateOutlook(dt: number) {
        const p = this.player;
        const dealt = p.damageDealt - this.lastDealt;
        const taken = p.damageTaken - this.lastTaken;
        this.lastDealt = p.damageDealt;
        this.lastTaken = p.damageTaken;
        const keep = Math.exp(-dt / 30);
        this.dealtEw = this.dealtEw * keep + dealt;
        this.takenEw = this.takenEw * keep + taken;
        const keepNow = Math.exp(-dt / 3);
        this.dealtNow = this.dealtNow * keepNow + dealt;
        this.takenNow = this.takenNow * keepNow + taken;
        // small samples count for little: a single stray shot isn't a trend
        this.form = math.clamp((this.dealtEw - this.takenEw) / Math.max(this.dealtEw + this.takenEw, 60), -1, 1);

        let gun = 0;
        for (const slot of GUN_SLOTS) {
            const def = gunDef(p.weapons[slot].type);
            if (def && this.ammoFactor(def, p.weapons[slot].ammo) > 0.5) gun = Math.max(gun, gunRating(def));
        }
        const inv = p.invManager;
        const heals = inv.get("healthkit") * 3 + inv.get("bandage") / 2 + inv.get("soda") / 2 + inv.get("painkiller");
        const armor = (p.getGearLevel(p.helmet) + p.getGearLevel(p.chest)) / 6;
        this.readiness = math.clamp(gun / 75, 0, 1) * 0.5 + armor * 0.3 + Math.min(heals / 8, 1) * 0.2;

        const comms = this.comms;
        const alive = this.game.playerBarn.livingPlayers.length;
        comms.peakPlayers = Math.max(comms.peakPlayers, alive);
        this.lateness = comms.peakPlayers > 1 ? math.clamp(1 - alive / comms.peakPlayers, 0, 1) : 0;
    }

    /**
     * Weighs everything the bot could be doing and picks the most pressing. Scores depend on the situation
     * (health, ammo, gas, what the enemy is doing), and the current choice gets a small bonus so the bot
     * doesn't flip back and forth between two near-equal options.
     */
    chooseIntent(): Intent {
        const p = this.player;
        const sk = this.skill;
        const scores = new Map<Intent, number>();
        const consider = (intent: Intent, score: number) => {
            if (this.intentValid(intent)) scores.set(intent, score);
        };
        if (p.downed) {
            this.intent = "crawl";
            return "crawl";
        }
        const target = this.target && !this.target.dead ? this.target : undefined;
        const dist = target ? v2.distance(p.pos, target.pos) : Infinity;
        const inGas = this.game.gas.isInGas(p.pos);
        const armed = this.hasUsableGun();

        // adaptability: geared up and late in the game, stop scavenging and go find fights; badly geared,
        // loot and airdrops matter more; on a losing streak, don't go looking for more trouble
        const a = sk.adapt;
        const ready = this.readiness;
        const lootScale = 1 - a * 0.5 * ready * (0.4 + 0.6 * this.lateness);
        const hungry = a * 12 * (0.5 - ready);
        // 1: in an aggressive mood, -1: playing it safe (see rollTemper)
        const mood = this.temper === "aggressive" ? 1 : this.temper === "passive" ? -1 : 0;

        consider("grabGun", 90);
        consider("retreat", 85);
        // an enemy in view: fight, more urgently the closer they are (in the gas only if they're on top of us)
        // (fists against fists far off: only if there's nothing better to do, see skipsBrawl; one that hasn't seen
        // us: as much as our style and our read of the fight say, see fightToPass)
        const pass = this.fightToPass();
        consider(
            "fight",
            (this.skipsBrawl ? 25 : 70 + (dist < 15 ? 15 : 0) + (inGas && dist < 12 ? 10 : 0)) - pass,
        );
        const style = this.styleDef;
        if (target) {
            // an enemy we can't see: worth chasing when we're in good shape, or they're nearly dead / close
            let chase = 40;
            if (this.plan?.strategy === "push" && this.plan.target === target) chase += 20;
            // a hurt or downed enemy: aggressive (higher level) bots go after them
            if (target.health < 40 || target.downed) chase += 5 + 10 * sk.rush;
            if (dist < 12) chase += 15;
            if (p.health < 50) chase -= 15;
            if (!armed) chase -= 20;
            if (this.skipsBrawl) chase -= 30;
            chase += style.chase;
            chase += a * (10 * this.form + 10 * (ready - 0.5));
            // they ran into the gas (or a strike zone): let it finish them rather than follow
            if (this.deadly(this.lastSeenPos ?? target.pos)) chase -= 35;
            chase += this.battle.chase;
            // the mood we're in: keen, or happy to let them go (unless they're nearly done)
            if (mood > 0) chase += 10;
            else if (mood < 0 && !(target.downed || target.health < 30)) chase -= 15;
            // they ducked behind something: pushing them goes ahead; backing off and waiting happen here too
            const hid = this.hid?.target === target ? this.hid.choice : undefined;
            if (hid) chase += hid === "push" ? 15 : 20;
            consider("chase", chase);
        }
        // the gas: urgent when it's on us, pressing when it's about to close
        consider("zone", inGas ? 92 : this.zoneUrgent() ? 75 : 60);
        // a downed teammate, unless it means walking into enemy fire
        // a downed teammate: drop almost everything for them (it's a whole extra gun on our side), but deal with an
        // enemy that's right there first, since they'd shoot us both mid-revive (smoke covers us, see pickThrow)
        if (this.reviveTarget) {
            const down = this.reviveTarget;
            const threat = target && this.targetVisible
                && Math.min(dist, v2.distance(down.pos, target.pos)) < (target.downed ? 0 : 22);
            const close = v2.distance(p.pos, down.pos) < 8;
            // already kneeling next to them / nearly there: finish it unless they're on top of us
            // (a paramedic doesn't wait for the fight to end: it scoops them up and carries them out, see
            // shouldCarry, unless the enemy is right on it)
            const paramedic = p.role === "paramedic" && p.carryTargets.length < 2 && dist > 7;
            // being shot, or an enemy close to us or them: no kneeling down for it now (a paramedic carries them off)
            if (paramedic || !this.reviveDanger(down)) {
                consider("revive", threat ? (paramedic ? 80 : close && dist > 12 ? 78 : 40) : inGas ? 88 : 82);
            }
        }
        consider("clear", 65);
        // a teammate asked us for heals or ammo: quick to do and it keeps them alive (beats rallying and plans)
        // (not in the middle of a close fight though)
        consider("gift", this.targetVisible && dist < 20 ? 60 : 90);
        // a teammate called for help: beats rallying / plans even when we're already committed to those
        consider("support", 60);
        // a human's "coming" ping is an order: getting there is the order; once there, waiting for them is something anything useful can interrupt
        consider("rally", this.rallyPos && v2.distance(p.pos, this.rallyPos) > 4 ? 80 : 30);
        // airdrops: the worse our guns, the more we want one
        const best = Math.max(
            0,
            ...GUN_SLOTS.map((s) => {
                const def = gunDef(p.weapons[s].type);
                return def ? gunRating(def) : 0;
            }),
        );
        consider("airdrop", 60 + (best < 60 ? 10 : 0) + hungry + style.airdrop + mood * 6);
        consider("plan", this.plan?.strategy === "push" ? 55 : 44);
        if (this.duty) consider("duty", this.duty.score);
        consider(
            "hunt",
            (p.health > 40 ? 35 : 15) + a * (20 * (ready - 0.5) + 15 * ready * this.lateness + 10 * this.form)
                + style.hunt + (mood > 0 ? 12 : mood < 0 ? -20 : 0),
        );
        // loot and crates: as much as they're worth (an unarmed bot's gun, a medkit when hurt...)
        if (this.lootTarget) {
            // capped below following orders; the one exception is an unarmed bot going for a gun
            const gun = !armed && this.armsUs(this.lootTarget.type);
            const worth = (20 + this.scoreLoot(this.lootTarget) * 0.5) * lootScale + hungry + style.loot;
            consider("loot", gun ? 75 : math.clamp(worth, 10, 60));
        }
        if (this.crateTarget) {
            consider(
                "crate",
                math.clamp(
                    (15 + this.scoreCrate(this.crateTarget, !armed) * 0.5) * lootScale + hungry + style.loot * 0.7,
                    8,
                    60,
                ),
            );
        }
        // an enemy Flag Man's planted flag speeds up their side's shooting: cut it down (better bots care more)
        if (this.flagTarget) consider("cutFlag", 35 + 4 * sk.level);
        // under 20 health after a fight: cover before healing (see pickHide)
        consider("hide", 84);
        // a club, teahouse, mansion or bank close by: worth a look (see pickLandmark)
        consider("landmark", 34);
        consider("wander", 1);

        // probability bots: hanging back from a squad, diving for loot under fire, going it alone
        this.prob?.weigh(scores);
        // stick with what we're doing unless something is clearly better
        const cur = this.intent;
        // (small: it only settles near-ties, lower levels a little more stubborn)
        if (cur && scores.has(cur)) scores.set(cur, scores.get(cur)! + (sk.level >= 6 ? 6 : 9));

        let pick: Intent = "wander";
        let bestScore = -Infinity;
        for (const [intent, score] of scores) {
            if (score > bestScore) {
                bestScore = score;
                pick = intent;
            }
        }
        // switching to something else takes a moment to sink in (longer at lower levels): carry on with what we
        // were doing until the new choice has been the best one for that long. Unless what we were doing can't go
        // on (the target's gone, the loot picked up...): then at once
        const now = this.comms.time;
        if (cur && pick !== cur && scores.has(cur)) {
            if (this.switchTo?.intent !== pick) {
                this.switchTo = { intent: pick, at: now + switchDelayAt(sk.level) * util.random(0.7, 1.3) };
            }
            if (now < this.switchTo.at) pick = cur;
            else this.switchTo = undefined;
        } else this.switchTo = undefined;
        this.intent = pick;
        // left them be: carry on without a shot that gives us away
        this.passing = pass > 0 && pick !== "fight" && pick !== "chase" && pick !== "retreat";
        return pick;
    }

    /**
     * Picking fights: an enemy far off who hasn't noticed us yet is a fight we can take or leave. Returns how much
     * less we want it: cautious styles leave most of them, and anyone who reads fights (counterplay) leaves the
     * ones its guns lose at that range. Negative: a rusher wants it all the more. 0: it isn't ours to leave.
     */
    fightToPass(): number {
        const p = this.player;
        const t = this.target;
        if (!t || t.dead || t.downed || !this.targetVisible || this.skipsBrawl || p.downed) return 0;
        if (v2.distance(p.pos, t.pos) < 22) return 0;
        // shot at lately, or they're looking our way or already coming for us: it's on
        if (this.comms.time - this.hurtAt < 4 || this.comms.targets.get(t) === p) return 0;
        if (v2.dot(t.dir, v2.normalizeSafe(v2.sub(p.pos, t.pos), t.dir)) > 0.8) return 0;
        // the squad is on them: a push, a trade of shots, or teammates already shooting
        const plan = this.plan;
        if (plan?.target === t && (plan.strategy === "push" || plan.strategy === "engage")) return 0;
        if (this.comms.focusOn(p, t) > 0) return 0;
        const losing = this.edgeHere !== undefined && this.edgeHere < 0.8 ? this.skill.counterplay : 0;
        // badly hurt and they're fresh: a fifth of the deaths were fights started 30 health behind. Heal first
        const hurt = this.uses("hurtPass") && p.health + 30 < t.health ? this.skill.counterplay : 0;
        // (probability bots: playing for kills takes them all the more, playing to survive leaves them)
        // (and our mood: playing it safe lets most of them go)
        const mood = this.temper === "passive" ? 30 : this.temper === "aggressive" ? -15 : 0;
        return this.styleDef.caution * 25 + losing * 30 + hurt * 25 + (this.prob?.passAdd() ?? 0) + mood;
    }

    /**
     * Shoots at a visible enemy while doing something else (running for the zone, picking up a gun...).
     * Returns where to aim, or undefined if we can't shoot right now.
     */
    coverFire(target: Player, busy: boolean): Vec2 | undefined {
        const p = this.player;
        const sk = this.skill;
        const w = p.weapons[p.curWeapIdx];
        const def = gunDef(w.type);
        if (!def || w.ammo <= 0 || busy || this.throwPlan || this.specialShot) return undefined;
        const dist = v2.distance(p.pos, target.pos);
        if (dist > (bulletDef(def)?.distance ?? 100) * 0.9) return undefined;
        const aim = v2.normalizeSafe(v2.sub(this.aimFor(target, def), p.pos), this.aimDir);
        if (this.reactionTimer <= 0 && v2.dot(this.aimDir, aim) > Math.cos(sk.fireCone)) {
            this.shoot = true;
            if (def.fireMode === "auto") {
                this.shootStart = true;
            } else if (this.tapTimer <= 0 && p.weapons[p.curWeapIdx].cooldown <= 0) {
                this.shootStart = true;
                this.tapTimer = def.fireDelay + util.random(0, sk.tapDelay);
            }
        }
        return aim;
    }

    /** Should we start heading into the next safe zone already? */
    /** Would standing at `pos` send us running for the safe zone? */
    /** An airstrike zone (the red circle bombs are about to fall in) covering this spot, if any. */
    strikeZoneAt(pos: Vec2, margin = 4): { pos: Vec2; rad: number } | undefined {
        if (!this.skill.zoneAware) return undefined;
        for (const z of this.game.planeBarn.airstrikeZones) {
            if (z.durationTicker > 0 && v2.distance(pos, z.pos) < z.rad + margin) return z;
        }
        // a strobe on the ground (anyone's, ours too) calls bombing runs right on top of it
        for (const proj of this.game.projectileBarn.projectiles) {
            if (proj.dead || !proj.strobe) continue;
            if (v2.distance(pos, proj.pos) < STROBE_RAD + margin) return { pos: proj.pos, rad: STROBE_RAD };
        }
        return undefined;
    }

    /** In the gas right now, or under an airstrike: places not to follow anyone into. */
    deadly(pos: Vec2): boolean {
        return this.game.gas.isInGas(pos) || !!this.strikeZoneAt(pos, 0);
    }

    zoneUnsafe(pos: Vec2): boolean {
        const gas = this.game.gas;
        if (gas.isInGas(pos) || this.strikeZoneAt(pos)) return true;
        if (gas.isOutSideSafeZone(pos)) {
            if (gas.mode === GasMode.Moving) return true;
            if (!this.skill.zoneAware) return false;
            // the gas is still a while off: looting past the next zone's edge is fine if there's time to get
            // there, spend a little while, and still walk in before it closes (instead of everyone crowding the
            // middle of the map from the start)
            if (gas.mode === GasMode.Waiting) {
                const left = gas.duration - (gas["_gasTicker"] as number);
                const there = v2.distance(this.player.pos, pos);
                const back = v2.distance(pos, gas.posNew) - gas.radNew * 0.85;
                return left < (there + back) / 9 + 25 + this.styleDef.zoneEarly;
            }
            return true;
        }
        return this.zoneUrgent(pos);
    }

    zoneUrgent(pos = this.player.pos): boolean {
        const gas = this.game.gas;
        if (!this.skill.zoneAware || gas.mode !== GasMode.Waiting) return false;
        const outside = v2.distance(pos, gas.posNew) - gas.radNew * 0.85;
        if (outside <= 0) return false;
        const left = gas.duration - (gas["_gasTicker"] as number);
        // walk speed is roughly 10 units/s; leave with time to spare (more of it, for some styles)
        return left < outside / 9 + 8 + this.styleDef.zoneEarly;
    }

    /** Downed: crawl to the nearest standing teammate, away from enemies. */
    crawl(): Vec2 {
        const p = this.player;
        let mate: Player | undefined;
        let mateDist = Infinity;
        for (const o of this.groupmates()) {
            if (o.downed) continue;
            const d = v2.distance(o.pos, p.pos);
            if (d < mateDist) {
                mateDist = d;
                mate = o;
            }
        }
        // being picked up: crawling out of range would cancel it
        if (p.revivedBy && p.revivedBy !== p) return v2.create(0, 0);
        // someone (a paramedic, say) is on their way for us: meet them halfway
        const coming = this.comms.revivers.get(p);
        if (coming && coming !== p && !coming.dead && !coming.downed) {
            mate = coming;
            mateDist = v2.distance(coming.pos, p.pos);
        }
        let dir = mate && mateDist > 2 ? v2.normalize(v2.sub(mate.pos, p.pos)) : v2.create(0, 0);
        if (this.target) {
            const away = v2.normalizeSafe(v2.sub(p.pos, this.target.pos), v2.create(0, 0));
            dir = v2.add(dir, v2.mul(away, mate ? 0.6 : 1));
        }
        return v2.normalizeSafe(dir, v2.create(0, 0));
    }

    /** How much more of the map our scope shows than a 1x (less indoors), like a player's screen. */
    zoomMul(): number {
        const p = this.player;
        const base = p.scopeZoomRadius?.["1xscope"] || 28;
        return math.clamp((p.zoom || base) / base, 0.6, 4);
    }

    /**
     * How far away we notice and fight enemies: the same range our scope gives a player (its zoom radius, the
     * distance from the middle of the screen to its side edge: 28 with a 1x, 68 with an 8x, less indoors), a
     * little less at the lowest levels.
     */
    viewRange(): number {
        const p = this.player;
        const radius = p.zoom || p.scopeZoomRadius?.[p.scope] || 28;
        return this.skill.sight * radius;
    }

    /**
     * Where the aim lands off a target `dist` away: the drifting aim error grows with the distance (it's the
     * hand's angle that's off), up to 3x at 30 units. Worked out on the spot, so an enemy who rushes in isn't
     * missed by a mile because the aim was last set for them across the field.
     */
    /**
     * Where to aim a shot at the target: led by its movement for our bullet's speed and off by our aim error, or, for a
     * probability bot, where they were a moment ago (see ProbBrain.aimPoint). Melee (no gun): no lead.
     */
    aimFor(target: Player, gun: GunDef | undefined): Vec2 {
        if (this.prob) return this.prob.aimPoint(target, gun);
        const dist = v2.distance(this.player.pos, target.pos);
        let point = target.pos;
        if (gun && this.skill.lead > 0) {
            const t = dist / (bulletDef(gun)?.speed ?? 100);
            point = v2.add(point, v2.mul(target.moveVel, t * this.skill.lead));
        }
        return v2.add(point, this.aimMiss(dist));
    }

    aimMiss(dist: number): Vec2 {
        return v2.mul(this.aimOffset, math.clamp(dist / 10, 0, 3));
    }

    nearestTeammate(): Player | undefined {
        const p = this.player;
        if (!this.game.isTeamMode) return undefined;
        let best: Player | undefined;
        let bestDist = Infinity;
        for (const other of this.comms.groupLiving(p.groupId)) {
            if (other === p || other.groupId !== p.groupId || other.downed) continue;
            const d = v2.distance(other.pos, p.pos);
            if (d < bestDist) {
                bestDist = d;
                best = other;
            }
        }
        return best;
    }

    goToLoot(dt: number): Vec2 {
        const p = this.player;
        const loot = this.lootTarget!;
        this.lootTimer += dt;
        const dist = v2.distance(p.pos, loot.pos);
        if (dist < p.rad + loot.rad - 0.1) {
            // only press pickup when our item is the closest one, so we never grab something else by accident
            if (p.getClosestLoot() === loot) {
                // probability bots: a moment standing on what fell out of a container before taking it
                if (this.prob?.holdsPickup(loot)) return v2.create(0, 0);
                // swapping guns: the pickup replaces the gun in our hands, so hold the one we're giving up
                const full = GUN_SLOTS.every((s) => p.weapons[s].type);
                const swap = full && gunDef(loot.type) ? this.swapFor(loot.type) : undefined;
                this.swapSlot = swap?.slot;
                if (swap && p.curWeapIdx !== swap.slot) {
                    this.inputs.push(swap.slot === WeaponSlot.Primary ? Input.EquipPrimary : Input.EquipSecondary);
                    return v2.create(0, 0);
                }
                this.inputs.push(Input.Loot);
                this.lootReachTime += dt;
                // still there after pressing pickup for a while: the server won't let us take it
                if (this.lootReachTime > 1.5) this.ignoreLoot();
                // in reach: stand still, walking at its center only overshoots back and forth
                return v2.create(0, 0);
            }
            // something else in the pile is closer. If it's something that only adds to what we carry (ammo,
            // heals...), take it: that clears the way to ours. Otherwise step onto ours
            const top = p.getClosestLoot();
            const topKind = top && (GameObjectDefs.typeToDefSafe(top.type) as { type?: string } | undefined)?.type;
            if (
                top && topKind && STACKING_LOOT.has(topKind) && this.lootValue(top) > 0
                && this.doorTimer <= this.comms.time
            ) {
                this.inputs.push(Input.Loot);
                this.doorTimer = this.comms.time + 0.25;
            }
            this.pileTime += dt;
            if (this.pileTime > 2.5) this.ignoreLoot();
            return dist > 0.3 ? v2.normalizeSafe(v2.sub(loot.pos, p.pos), v2.create(0, 0)) : v2.create(0, 0);
        }
        const move = this.moveTo(loot.pos, dt);
        if (this.lootTimer > 12 || this.deadEndTime > 1.5) this.ignoreLoot();
        return move;
    }

    /**
     * Breaks an obstacle with melee. Once close, returns where to aim and how to move:
     * the swing hits a circle in front of the player, so we step in until that circle touches it.
     * Returns undefined while still far away (the caller paths there).
     */
    smash(o: Obstacle): { aim: Vec2; move: Vec2 | undefined; blocked: boolean } | undefined {
        const p = this.player;
        const meleeDef = GameObjectDefs.typeToDefSafe(p.weapons[WeaponSlot.Melee].type) as MeleeDef | undefined;
        const offset = meleeDef?.attack ? meleeDef.attack.offset.x : 1.35;
        const rad = meleeDef?.attack ? meleeDef.attack.rad : 0.9;
        const near = collider.intersectCircle(o.collider, p.pos, offset + rad + 2);
        if (!near) return undefined;
        // aim at the closest point of the obstacle rather than its center
        const fallback = v2.normalizeSafe(v2.sub(o.pos, p.pos), v2.create(1, 0));
        const base = v2.normalizeSafe(v2.neg(near.dir), fallback);
        // a swing only damages whatever it overlaps most: in a corner the wall soaks it up, so find an angle
        // where the target is what gets hit
        let dir = base;
        let inReach = false;
        let blocked = false;
        for (const turn of [0, 0.25, -0.25, 0.5, -0.5, 0.8, -0.8]) {
            const d = turn ? v2.rotate(base, turn) : base;
            const swing = this.swingHits(o, v2.add(p.pos, v2.mul(d, offset)), rad);
            if (swing === "hit") {
                dir = d;
                inReach = true;
                break;
            }
            if (swing === "blocked") blocked = true;
        }
        this.smashAt = this.comms.time;
        if (p.curWeapIdx !== WeaponSlot.Melee) {
            this.inputs.push(Input.EquipMelee);
        } else if (inReach && v2.dot(this.aimDir, dir) > 0.9) {
            this.shoot = true;
            this.shootStart = true;
        }
        // out of reach: let the caller path there rather than walking straight into whatever is in between
        return { aim: dir, move: inReach ? v2.create(0, 0) : undefined, blocked: !inReach && blocked };
    }

    /** A loot container we can open with what we're carrying (an axe gets into armored crates). */
    isContainer(o: Obstacle): boolean {
        const melee = GameObjectDefs.typeToDefSafe(this.player.weapons[WeaponSlot.Melee].type) as MeleeDef | undefined;
        return isLootContainerFor(o, melee);
    }

    /** Whether a melee swing centered at pos would land on o, or something else would take the hit. */
    swingHits(o: Obstacle, pos: Vec2, rad: number): "hit" | "blocked" | "miss" {
        // a little short of full reach so a step doesn't put it out of range; pens compared like the server does
        if (!collider.intersectCircle(o.collider, pos, rad * 0.8)) return "miss";
        const mine = collider.intersectCircle(o.collider, pos, rad)!;
        const layer = this.player.layer & 1;
        for (const x of this.nearObstacles) {
            if (x === o || x.dead || x.isSkin || x.height < GameConfig.player.meleeHeight) continue;
            if (!util.sameLayer(x.layer, layer)) continue;
            const res = collider.intersectCircle(x.collider, pos, rad);
            if (res && res.pen >= mine.pen) return "blocked";
        }
        return "hit";
    }

    /** First breakable obstacle directly in front of us. */
    breakableAhead(dir: Vec2, dist: number): Obstacle | undefined {
        const p = this.player;
        if (v2.length(dir) < 0.01) return undefined;
        const probe = v2.add(p.pos, v2.mul(v2.normalize(dir), dist));
        for (const o of this.nearObstacles) {
            if (!isBreakable(o)) continue;
            if (
                collider.intersectSegment(o.collider, p.pos, probe)
                || collider.intersectCircle(o.collider, probe, p.rad)
            ) {
                return o;
            }
        }
        return undefined;
    }

    /** Forgets the obstacle we were smashing once it's gone or a fight starts. */
    setClearTarget(o: Obstacle) {
        // the same thing again (we're still stuck on it): keep the clock running, so we do give up on it
        if (o === this.clearTarget) return;
        this.clearTarget = o;
        this.clearSince = this.comms.time;
        this.clearHealth = o.health;
        this.clearProgressAt = this.comms.time;
        this.path = undefined;
    }

    pickClearTarget() {
        const o = this.clearTarget;
        if (!o) return;
        // give up when it's gone, a fight starts, it takes too long, or we've drifted away from it
        // (or nothing's come off it for a couple of seconds: our swings land on the wall beside it, or we can't
        // get close enough, so it's quicker to go round, e.g. through the door next to that window)
        const now = this.comms.time;
        if (o.health < this.clearHealth) {
            this.clearHealth = o.health;
            this.clearProgressAt = now;
        }
        const tooLong = now - this.clearSince > 5 || now - this.clearProgressAt > 2;
        const away = !collider.intersectCircle(o.collider, this.player.pos, this.player.rad + 3);
        if (o.dead || this.target || tooLong || away) {
            if (tooLong) this.ignored.add(o.__id);
            this.clearTarget = undefined;
        }
    }

    /**
     * The next switch/button to press to open a building's locked door (a puzzle vault, jail cells), "wait" while
     * it's solving/opening, or undefined if there's nothing (left) to open.
     */
    unlockStep(b: Building): Obstacle | "wait" | undefined {
        const p = this.player;
        const usable = (o: Obstacle) =>
            !o.dead && !!o.button?.canUse && !o.button.onOff && !!util.sameLayer(o.layer, p.layer)
            && v2.distance(o.pos, p.pos) < 60;
        const pz = b.puzzle;
        const def = b.hasPuzzle && pz ? MapObjectDefs.typeToDef(b.type, "building").puzzle : undefined;
        if (pz && def) {
            let door: Obstacle | undefined;
            for (const o of b.childObjects) {
                if (o.__type === ObjectType.Obstacle && o.type === def.completeUseType) door = o;
            }
            if (door && !door.dead && !door.door?.open) {
                if (pz.solved || pz.resetTicker > 0) return "wait";
                const name = this.game.map.woodsMode && def.name === "bunker_eye_02" ? "bunker_eye_02_woods" : def.name;
                const code = Puzzles[name];
                if (code) {
                    // someone fumbled the order: it resets by itself
                    if (pz.inputCode.some((c, i) => c !== code[i])) return "wait";
                    const next = code[pz.inputCode.length];
                    let piece: Obstacle | undefined;
                    for (const o of b.childObjects) {
                        if (o.__type === ObjectType.Obstacle && o.puzzlePiece === next && !o.dead) piece = o;
                    }
                    if (piece && usable(piece)) return piece;
                    // up on the other floor or across the map: no time to get there before it resets (the twins
                    // bunker's switches are spread over both floors, meant for a squad)
                    if (piece && piece.button?.canUse && !piece.button.onOff) return undefined;
                    return "wait";
                }
            }
        }
        // a button wired to doors that are still shut (a police station's cells)
        for (const o of b.childObjects) {
            if (o.__type !== ObjectType.Obstacle || !o.button?.useType || o.isPuzzlePiece) continue;
            const type = o.button.useType;
            let shut = false;
            let opening = false;
            for (const d of b.childObjects) {
                if (d.__type !== ObjectType.Obstacle || d.type !== type || !d.isDoor || d.dead || d.door?.open) {
                    continue;
                }
                if (d.delayedDoorTicker > 0) opening = true;
                else shut = true;
            }
            if (opening) return "wait";
            if (shut && usable(o)) return o;
        }
        return undefined;
    }

    /** Walks up to a switch and presses it. */
    pressButton(btn: Obstacle, dt: number) {
        const p = this.player;
        const res = collider.intersectCircle(btn.collider, p.pos, btn.interactionRad + p.rad);
        if (res && this.doorTimer <= this.comms.time) {
            this.inputs.push(Input.Use);
            this.doorTimer = this.comms.time + 0.5;
        }
        if (res) return v2.create(0, 0);
        const spot = this.pressSpot(btn);
        if (!spot) {
            // boxed in (the chrysanthemum bunker's switches are planters in a solid block of planters): smash
            // our way up to it
            const key = this.crateInTheWay(btn);
            if (key) {
                if (this.clearTarget !== key.o) this.setClearTarget(key.o);
                return this.moveTo(key.stand, dt);
            }
        }
        const goal = spot ?? btn.pos;
        // switches sit on walls, so the path search stops a step short of them: walk the last bit straight in
        const dir = v2.normalizeSafe(v2.sub(goal, p.pos), v2.create(1, 0));
        if (v2.distance(p.pos, goal) < 4.5 && this.lineClear(p.pos, spot ?? v2.sub(btn.pos, v2.mul(dir, 1.2)))) {
            // (and the steering mustn't shy away from the wall it's on)
            this.moveGoalDist = 0;
            return dir;
        }
        return this.moveTo(goal, dt);
    }

    /** Somewhere free to stand that's close enough to press `btn`, nearest us first. */
    pressSpot(btn: Obstacle): Vec2 | undefined {
        const p = this.player;
        const box = collider.toAabb(btn.collider);
        const reach = p.rad + Math.min(btn.interactionRad, 0.5) * 0.5;
        const near = this.game.grid.intersectCollider(
            collider.createAabb(v2.sub(box.min, v2.create(3, 3)), v2.add(box.max, v2.create(3, 3))),
        ).filter((x): x is Obstacle =>
            x.__type === ObjectType.Obstacle && x !== btn && !x.dead && x.collidable
            && !!util.sameLayer(x.layer, p.layer) && this.isBlocking(x)
        );
        const center = v2.mul(v2.add(box.min, box.max), 0.5);
        const half = v2.mul(v2.sub(box.max, box.min), 0.5);
        let best: Vec2 | undefined;
        let bestDist = Infinity;
        for (const out of [v2.create(1, 0), v2.create(-1, 0), v2.create(0, 1), v2.create(0, -1)]) {
            const along = v2.perp(out);
            const span = Math.abs(along.x) * half.x + Math.abs(along.y) * half.y;
            const face = v2.add(center, v2.create(out.x * half.x, out.y * half.y));
            for (const k of [0, -0.6, 0.6]) {
                const spot = v2.add(v2.add(face, v2.mul(along, span * k)), v2.mul(out, reach));
                if (near.some((x) => collider.intersectCircle(x.collider, spot, p.rad * 0.95))) continue;
                const d = v2.distance(p.pos, spot);
                if (d < bestDist) {
                    bestDist = d;
                    best = spot;
                }
            }
        }
        return best;
    }

    /** True if a door close by is counting down to open (someone used a bank vault's door). */
    doorOpeningNear(): boolean {
        const p = this.player;
        return this.nearObstacles.some((o) =>
            o.isDoor && o.delayedDoorTicker > 0 && !o.door?.open && v2.distance(o.pos, p.pos) < 8
        );
    }

    /** Opens closed doors we're walking into. */
    useDoors() {
        const p = this.player;
        if (this.doorTimer > this.comms.time || v2.length(this.moveDir) < 0.1) return;
        // an open door that swung our way and stands across where we're going (someone opened it from the other
        // side): shut it, and the next press opens it away from us (doors swing away from whoever opens them)
        for (const o of this.nearObstacles) {
            const door = o.door;
            if (!o.isDoor || !door?.open || o.dead) continue;
            if (!collider.intersectCircle(o.collider, p.pos, o.interactionRad + p.rad)) continue;
            const ahead = v2.add(p.pos, v2.mul(this.moveDir, 2.5));
            if (!collider.intersectSegment(o.collider, p.pos, ahead) && !collider.intersectCircle(o.collider, ahead, p.rad)) {
                continue;
            }
            if (!this.canShut(o)) continue;
            // somebody on the far side would just swing it back at us
            const shut = v2.rotate(v2.create(1, 0), math.oriToRad(door.closedOri));
            const mySide = v2.dot(v2.sub(p.pos, o.pos), shut);
            let other = false;
            for (const pl of this.comms.playersNear(o.pos, 4)) {
                if (pl === p || !util.sameLayer(pl.layer, p.layer) || v2.distance(pl.pos, o.pos) > 4) continue;
                if (v2.dot(v2.sub(pl.pos, o.pos), shut) * mySide < 0) other = true;
            }
            if (other) continue;
            this.inputs.push(Input.Use);
            this.doorTimer = this.comms.time + 0.4;
            return;
        }
        for (const o of this.nearObstacles) {
            if (!o.isDoor || !o.door || o.door.open || o.door.locked || !o.door.canUse) continue;
            // same reach check the server uses for interacting
            const res = collider.intersectCircle(o.collider, p.pos, o.interactionRad + p.rad);
            if (!res) continue;
            const toDoor = v2.normalizeSafe(v2.neg(res.dir), this.moveDir);
            if (v2.dot(toDoor, this.moveDir) < -0.2) continue;
            // (some probability bots punch it open instead)
            if (this.prob?.punchesDoor(o)) {
                this.setClearTarget(o);
                this.doorTimer = this.comms.time + 3;
                return;
            }
            // (and low levels stand there a second first)
            if (this.prob?.waitsAtDoor(o)) return;
            this.inputs.push(Input.Use);
            this.doorTimer = this.comms.time + 0.8;
            return;
        }
    }

    /**
     * An open door we can simply shut: one that swung over to our side of its doorway (opened from the other side, or
     * by us on the way through, and now standing across the corridor). Doors swing away from whoever opens them,
     * so shutting it clears our side, and opening it again swings it away from us.
     */
    canShut(o: Obstacle): boolean {
        const door = o.door;
        if (!o.isDoor || !door?.open || door.locked || !door.canUse || door.autoOpen || door.openOneWay) return false;
        if (door.slideToOpen || o.dead) return false;
        const box = collider.toAabb(o.collider);
        const mid = v2.mul(v2.add(box.min, box.max), 0.5);
        const shut = v2.rotate(v2.create(1, 0), math.oriToRad(door.closedOri));
        return v2.dot(v2.sub(mid, o.pos), shut) * v2.dot(v2.sub(this.player.pos, o.pos), shut) > 0;
    }

    isBlocking(o: Obstacle) {
        if (o.dead || !o.collidable || !util.sameLayer(o.layer, this.player.layer)) return false;
        // closed doors are fine (we open them); an open door sticks out beside the doorway like a wall
        if (o.isDoor && o.door?.canUse && !o.door.locked) {
            // a one-way door that opens itself (bunker labs) only does so from its side: from the other it's a wall
            // until it opens. (Others that swing one way, like a bank vault's, open from either side when used.)
            if (
                !o.door.open && o.door.openOneWay && o.door.autoOpen
                && o.getPlayerSide(this.player) !== o.door.openOneWay
            ) return true;
            // open, but standing across our side of the doorway: no wall, we shut it when we get there (useDoors)
            if (o.door.open && this.canShut(o)) return false;
            return o.door.open;
        }
        // a door counting down to open (a bank vault): wait at it rather than treat it as a wall
        if (o.isDoor && o.delayedDoorTicker > 0 && !o.door?.open) return false;
        return true;
    }

    /** True if a player-sized circle can travel in a straight line from a to b. */
    isPathClear(a: Vec2, b: Vec2) {
        const p = this.player;
        const dir = v2.normalizeSafe(v2.sub(b, a), v2.create(1, 0));
        const side = v2.mul(v2.perp(dir), p.rad * 0.9);
        for (const off of [v2.create(0, 0), side, v2.neg(side)]) {
            const a2 = v2.add(a, off);
            const b2 = v2.add(b, off);
            for (const o of this.game.grid.intersectLineSegment(a2, b2)) {
                if (o.__type !== ObjectType.Obstacle || !this.isBlocking(o)) continue;
                if (collider.intersectSegment(o.collider, a2, b2)) return false;
            }
        }
        return true;
    }

    /** Direction to walk to reach `goal`: straight if the way is clear, otherwise along an A* path. */
    /** The best stairs for getting from where we are to `goal` on the other floor, and how far that way is. */
    stairRoute(goal: Vec2, layer: number): { s: Stairway; dist: number } | undefined {
        const p = this.player;
        const down = (layer & 1) === 1;
        let best: { s: Stairway; dist: number } | undefined;
        const now = this.comms.time;
        // back up the way we came: we know we can get there
        // underground: only stairs we can actually walk to (the hydra bunker's entrance is one-way)
        let exits = !down && p.layer === 1 ? this.exitsNow() : undefined;
        if (exits && !exits.size) exits = undefined;
        const came = this.cameVia;
        if (
            !down && came && (this.badStairs.get(came) ?? 0) < now && v2.distance(p.pos, came.bottom) < 160
            && (!exits || exits.has(came))
        ) {
            return { s: came, dist: v2.distance(p.pos, came.bottom) + v2.distance(came.top, goal) + 4 };
        }
        // going down: stairs whose foot connects to the spot (the hydra bunker's doors only open one way, so
        // the nearest stairs can leave us on the wrong side of one); any stairs if none do (a shut vault door)
        let fallback: { s: Stairway; dist: number } | undefined;
        // the cellar/bunker the spot is in: other places' stairs don't lead there
        const site = down ? this.comms.underAt(this.game, goal)?.st : undefined;
        for (const s of this.comms.stairways(this.game)) {
            if (site && s.structure !== site) continue;
            if ((this.badStairs.get(s) ?? 0) > now) continue;
            if (exits && s.structure === [...exits][0].structure && !exits.has(s)) continue;
            const entry = down ? s.top : s.bottom;
            const exit = down ? s.bottom : s.top;
            let dEntry = v2.distance(p.pos, entry);
            if (dEntry > 160) continue;
            // underground: the walk there, which can wind a long way round
            if (exits?.has(s)) dEntry = walkLength(p.pos, this.comms.underPath(this.game, p.pos, entry), entry);
            let dExit = v2.distance(exit, goal);
            let reachable = true;
            if (down && dExit < 160) {
                const path = this.comms.underPath(this.game, s.bottom, goal);
                reachable = path !== null;
                dExit = walkLength(s.bottom, path, goal);
            }
            const dist = dEntry + dExit + 4;
            if (!reachable) {
                if (!fallback || dist < fallback.dist) fallback = { s, dist };
            } else if (!best || dist < best.dist) {
                best = { s, dist };
            }
        }
        return best ?? fallback;
    }

    private exitsCache?: { at: number; pos: Vec2; exits: Set<Stairway> | undefined };
    /** The stairs we can walk to from here underground, refreshed every couple of seconds or few steps. */
    exitsNow(): Set<Stairway> | undefined {
        const p = this.player;
        const c = this.exitsCache;
        const now = this.comms.time;
        if (c && now - c.at < 2 && v2.distance(c.pos, p.pos) < 3) return c.exits;
        const exits = this.comms.exitsFrom(this.game, p.pos);
        this.exitsCache = { at: now, pos: v2.copy(p.pos), exits };
        return exits;
    }

    /** Heads for a spot that may be on the other floor (a cellar, a bunker), by way of the stairs. */
    moveToward(goal: Vec2, layer: number, dt: number): Vec2 {
        const p = this.player;
        // a trip that was dropped a while ago: pick the stairs afresh
        if (this.comms.time - this.stairUsedAt > 1 && p.layer < 2) this.stairway = undefined;
        this.stairUsedAt = this.comms.time;
        const down = (layer & 1) === 1;
        const now = this.comms.time;
        this.stairDown = down;
        if (p.layer >= 2) {
            // on the stairs: keep walking through to the end we want
            const s = this.stairway ?? this.stairsHere();
            if (!s) return this.moveTo(goal, dt);
            this.stairway = s;
            if (down) this.cameVia = s;
            return down ? s.dir : v2.neg(s.dir);
        }
        if ((p.layer & 1) === (layer & 1)) {
            this.stairway = undefined;
            return this.moveTo(goal, dt);
        }
        if (!this.stairway) {
            this.stairway = this.stairRoute(goal, layer)?.s;
            this.stairBest = Infinity;
            this.stairBestAt = now;
        }
        const s = this.stairway;
        if (!s) return this.moveTo(goal, dt);
        const entry = down ? s.top : s.bottom;
        const d = this.walkDist(entry);
        if (d < this.stairBest - 1) {
            this.stairBest = d;
            this.stairBestAt = now;
        } else if (now - this.stairBestAt > 6 || (this.deadEndTime > 1.5 && d > 1)) {
            // not getting any closer: these stairs can't be reached from here, try others
            this.badStairs.set(s, now + 60);
            if (s === this.cameVia) this.cameVia = undefined;
            this.stairway = undefined;
        }
        if (d > 1) return this.moveTo(entry, dt);
        return down ? s.dir : v2.neg(s.dir);
    }

    /** The stairs we're standing on. */
    stairsHere(): Stairway | undefined {
        const p = this.player;
        for (const s of this.comms.stairways(this.game)) {
            if (coldet.testCircleAabb(p.pos, p.rad, s.box.min, s.box.max)) return s;
        }
        return undefined;
    }

    /** our walk across a cellar/bunker: the route's corners, and how far it still is */
    private under?: { goal: Vec2; at: number; path: Vec2[]; wp?: Vec2; wpAt: number; leaving?: Building };

    /** a spot inside a building we found no route to (so we don't search again every step) */
    private noRoute?: { goal: Vec2; at: number };

    /**
     * The path search only sees a few rooms around us: a bunker's way through can wind well past that, and so can
     * the way into a big building (a warehouse's doors are at the far ends). Underground, or detouring to a spot
     * inside a building, plan over the whole bunker or building and walk it corner by corner. The next spot to
     * head for, if any.
     */
    underWaypoint(goal: Vec2): Vec2 | undefined {
        const p = this.player;
        const surface = p.layer === 0;
        // (on the surface: once on a route, keep to it; walking straight at its next corner ends the detour)
        const onRoute = !!this.under && v2.distance(this.under.goal, goal) <= 2;
        // close by, the local search takes over, but only once nothing's in between: it's too coarse to find the
        // doorway when the goal is just the other side of an inside wall. Out of the building we were leaving: done
        const leaving = this.under?.leaving;
        if (
            (p.layer !== 1 && !(surface && (this.pathMode || onRoute)))
            || (v2.distance(p.pos, goal) < 6 && this.isPathClear(p.pos, goal))
            || (leaving && onRoute && this.comms.buildingAt(this.game, p.pos) !== leaving)
        ) {
            this.under = undefined;
            return undefined;
        }
        const now = this.comms.time;
        let r = this.under;
        if (!r || v2.distance(r.goal, goal) > 2 || now - r.at > 1.5) {
            const miss = this.noRoute;
            if (miss && now - miss.at < 1.5 && v2.distance(miss.goal, goal) < 2) return undefined;
            let path: Vec2[] | null | undefined;
            let leaving: Building | undefined;
            if (surface) {
                const b = this.comms.buildingAt(this.game, goal);
                if (b) {
                    path = this.comms.bldPath(this.game, b, p.pos, goal);
                } else if ((leaving = this.comms.buildingAt(this.game, p.pos))) {
                    // getting out of the building we're in: across its floor plan to the edge on the goal's side
                    // (the local search often can't find the doorway in time)
                    const g = this.comms.bldGrid(this.game, leaving);
                    const edge = v2.create(
                        math.clamp(goal.x, g.min.x + 1, g.max.x - 1),
                        math.clamp(goal.y, g.min.y + 1, g.max.y - 1),
                    );
                    path = this.comms.bldPath(this.game, leaving, p.pos, edge);
                }
            } else {
                path = this.comms.underPath(this.game, p.pos, goal);
            }
            if (!path?.length) {
                this.under = undefined;
                this.noRoute = { goal: v2.copy(goal), at: now };
                return undefined;
            }
            r = this.under = { goal: v2.copy(goal), at: now, path, wpAt: -1, leaving };
        }
        const path = r.path;
        while (path.length > 1 && v2.distance(p.pos, path[0]) < 1.2) path.shift();
        // the furthest corner a few ahead that we can walk straight to
        if (!r.wp || now - r.wpAt > 0.3) {
            r.wp = path[0];
            for (let i = Math.min(path.length - 1, 5); i >= 1; i--) {
                if (this.isPathClear(p.pos, path[i])) {
                    r.wp = path[i];
                    break;
                }
            }
            r.wpAt = now;
        }
        return r.wp;
    }

    /** How far the walk to `goal` is: along our route across the bunker if we're on one there. */
    walkDist(goal: Vec2): number {
        const p = this.player;
        const r = this.under;
        if (!r || p.layer >= 2 || v2.distance(r.goal, goal) > 2) return v2.distance(p.pos, goal);
        return walkLength(p.pos, r.path, goal);
    }

    moveTo(goal: Vec2, dt: number): Vec2 {
        const p = this.player;
        goal = this.underWaypoint(goal) ?? goal;
        this.pathTimer -= dt;
        this.planCooldown -= dt;
        this.directCheckTimer -= dt;
        const to = v2.sub(goal, p.pos);
        const dist = v2.length(to);
        this.moveGoalDist = dist;
        if (dist < 0.2) return v2.create(0, 0);
        const direct = v2.div(to, dist);

        // a moving goal (a teammate, an enemy) only counts as a new goal once it has moved a fair bit,
        // relative to how far away it is: the old path still leads the right way
        const goalShift = this.pathGoal ? v2.distance(this.pathGoal, goal) : Infinity;
        const goalMoved = goalShift > Math.max(3, dist * 0.25);
        if (goalMoved) {
            this.deadEndTime = 0;
            // a new destination: try the straight way first (unless it moved only a little and we were detouring)
            if (goalShift > 12) this.pathMode = false;
        }
        if (this.directCheckTimer <= 0 || goalMoved) {
            this.directCheckTimer = 0.25;
            if (this.pathMode) {
                // detouring: only walk straight again once the way there is clear well past what made us detour
                const far = dist > 30 ? v2.add(p.pos, v2.mul(direct, 30)) : goal;
                this.directClear = this.isPathClear(p.pos, far) && !this.crossesWater(p.pos, far);
                if (this.directClear) this.pathMode = false;
            } else {
                const probe = dist > 12 ? v2.add(p.pos, v2.mul(direct, 12)) : goal;
                this.directClear = this.isPathClear(p.pos, probe) && !this.crossesWater(p.pos, probe);
                if (!this.directClear) this.pathMode = true;
            }
        }
        if (this.directClear) {
            this.path = undefined;
            this.pathGoal = v2.copy(goal);
            this.deadEndTime = 0;
            return direct;
        }

        if ((!this.path || goalMoved || this.pathTimer <= 0) && this.planCooldown <= 0 && this.comms.plansLeft > 0) {
            this.comms.plansLeft--;
            this.path = this.planPath(goal);
            this.pathGoal = v2.copy(goal);
            // keep following the same plan instead of re-planning from wherever we are every couple of seconds
            // (a fresh plan toward a far goal can pick a different exit each time and we'd dither between them);
            // getting stuck or the goal moving re-plans sooner
            this.pathTimer = 6;
            this.planCooldown = 0.4;
        }

        const path = this.path;
        // stuck at the closest point to a walled-off goal: callers use this to give up on it
        if (this.goalWalledOff && (!path || path.length <= 1)) this.deadEndTime += dt;
        else if (!this.goalWalledOff) this.deadEndTime = 0;
        if (path?.length) {
            while (path.length > 1 && v2.distance(p.pos, path[0]) < 0.8) path.shift();
            if (path.length === 1 && v2.distance(p.pos, path[0]) < 0.5) {
                this.path = undefined;
                return direct;
            }
            // the planner already routed around obstacles: feelers only need to cover the next leg
            const leg = v2.sub(path[0], p.pos);
            this.moveGoalDist = v2.length(leg);
            // the plan goes through something breakable (a window, a crate in a doorway): smash it now
            // rather than sliding along it
            if (!this.target && !this.clearTarget) {
                const blocker = this.breakableAhead(leg, Math.min(this.moveGoalDist + 0.5, 2.5));
                if (blocker && blocker !== this.crateTarget && !this.ignored.has(blocker.__id)) {
                    this.setClearTarget(blocker);
                }
            }
            return v2.normalizeSafe(leg, direct);
        }
        return direct;
    }

    /**
     * True if a straight walk from `a` to `b` wades through water we could maybe walk around
     * (already in the water, or only a short hop: just go).
     */
    crossesWater(a: Vec2, b: Vec2): boolean {
        const map = this.game.map;
        const layer = this.player.layer;
        if (v2.distance(a, b) < 5 || map.isOnWater(a, layer)) return false;
        for (const t of [0.35, 0.7, 1]) {
            if (this.comms.onWater(this.game, v2.lerp(t, a, b), layer)) return true;
        }
        return false;
    }

    /** On think: skip ahead along the path when a later point is directly reachable. */
    skipPathPoints() {
        const path = this.path;
        if (!path || path.length < 2) return;
        const p = this.player;
        for (let i = Math.min(path.length - 1, 4); i >= 1; i--) {
            if (this.isPathClear(p.pos, path[i]) && !this.crossesWater(p.pos, path[i])) {
                path.splice(0, i);
                return;
            }
        }
    }

    /** A* over a small grid centered on the bot. Breakable obstacles are passable at a cost (we smash them). */
    planPath(goal: Vec2): Vec2[] | undefined {
        const p = this.player;
        const origin = v2.copy(p.pos);
        const range = NAV_HALF * NAV_CELL;
        const obstacles: Obstacle[] = [];
        const ext = range + 4;
        for (const o of this.game.grid.intersectCollider(collider.createAabbExtents(origin, v2.create(ext, ext)))) {
            if (o.__type === ObjectType.Obstacle && this.isBlocking(o)) obstacles.push(o);
        }

        // clamp the goal into the grid
        let rel = v2.sub(goal, origin);
        const m = Math.max(Math.abs(rel.x), Math.abs(rel.y));
        if (m > range) rel = v2.mul(rel, range / m);
        const gx = math.clamp(Math.round(rel.x / NAV_CELL) + NAV_HALF, 0, NAV_SIZE - 1);
        const gy = math.clamp(Math.round(rel.y / NAV_CELL) + NAV_HALF, 0, NAV_SIZE - 1);
        const goalIdx = gy * NAV_SIZE + gx;
        const startIdx = NAV_HALF * NAV_SIZE + NAV_HALF;

        navState.fill(0);
        navClosed.fill(0);
        navG.fill(Infinity);
        heapIds.length = 0;
        heapKeys.length = 0;

        const rad = p.rad * 0.95;
        // sort obstacles into coarse buckets of cells, so each cell only tests the few obstacles near it
        // (testing every obstacle in range for every cell made a plan cost several ms)
        for (const b of navBuckets) b.length = 0;
        const cellMin = (v: number, o: number) =>
            math.clamp(
                Math.floor((v - o + NAV_HALF * NAV_CELL + NAV_CELL * 0.5) / NAV_CELL / NAV_BUCKET),
                0,
                NAV_BUCKETS - 1,
            );
        for (const o of obstacles) {
            const box = collider.toAabb(o.collider);
            const x0 = cellMin(box.min.x - rad, origin.x);
            const x1 = cellMin(box.max.x + rad, origin.x);
            const y0 = cellMin(box.min.y - rad, origin.y);
            const y1 = cellMin(box.max.y + rad, origin.y);
            for (let by = y0; by <= y1; by++) {
                for (let bx = x0; bx <= x1; bx++) navBuckets[by * NAV_BUCKETS + bx].push(o);
            }
        }
        // mid fight there's no time to stop and smash things: route around them
        const canBreak = !this.target;
        const cellState = (idx: number) => {
            let st = navState[idx];
            if (st) return st;
            st = 1;
            const pos = this.cellPos(origin, idx);
            const cx = idx % NAV_SIZE;
            const cy = (idx - cx) / NAV_SIZE;
            const bucket = navBuckets[Math.floor(cy / NAV_BUCKET) * NAV_BUCKETS + Math.floor(cx / NAV_BUCKET)];
            for (const o of bucket) {
                if (collider.intersectCircle(o.collider, pos, rad)) {
                    if (!canBreak || !isBreakable(o) || this.ignored.has(o.__id)) {
                        st = 2;
                        break;
                    }
                    st = 3;
                }
            }
            if (st === 1 && this.comms.onWater(this.game, pos, p.layer)) st = 4;
            navState[idx] = st;
            return st;
        };
        navState[startIdx] = 1;
        // the goal may sit right next to an obstacle (e.g. loot against a wall), never treat it as solid
        if (cellState(goalIdx) === 2) navState[goalIdx] = 1;

        const h = (idx: number) => {
            const x = idx % NAV_SIZE;
            const y = (idx - x) / NAV_SIZE;
            const dx = Math.abs(x - gx);
            const dy = Math.abs(y - gy);
            return Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy);
        };

        navG[startIdx] = 0;
        navFrom[startIdx] = -1;
        heapPush(startIdx, h(startIdx));
        let bestIdx = startIdx;
        let bestH = h(startIdx);
        let expansions = 0;

        while (heapIds.length && expansions < NAV_MAX_EXPANSIONS) {
            const cur = heapPop();
            if (navClosed[cur]) continue;
            navClosed[cur] = 1;
            expansions++;
            const hc = h(cur);
            if (hc < bestH) {
                bestH = hc;
                bestIdx = cur;
            }
            if (cur === goalIdx) break;
            const cx = cur % NAV_SIZE;
            const cy = (cur - cx) / NAV_SIZE;
            for (let d = 0; d < 8; d++) {
                const dx = NAV_DX[d];
                const dy = NAV_DY[d];
                const cost = NAV_COST[d];
                const nx = cx + dx;
                const ny = cy + dy;
                if (nx < 0 || ny < 0 || nx >= NAV_SIZE || ny >= NAV_SIZE) continue;
                const n = ny * NAV_SIZE + nx;
                if (navClosed[n]) continue;
                const st = cellState(n);
                if (st === 2) continue;
                // no cutting corners past solid cells
                if (dx && dy && (cellState(cy * NAV_SIZE + nx) === 2 || cellState(ny * NAV_SIZE + cx) === 2)) continue;
                const g = navG[cur] + cost * (st === 4 ? 1 + NAV_WATER_COST : 1) + (st === 3 ? NAV_BREAK_COST : 0);
                if (g < navG[n]) {
                    navG[n] = g;
                    navFrom[n] = cur;
                    heapPush(n, g + h(n));
                }
            }
        }

        // if the goal can't be reached, head for the closest point we found
        const end = navClosed[goalIdx] ? goalIdx : bestIdx;
        // goal inside the grid but no way to it: it's walled off (from this side at least)
        this.goalWalledOff = !navClosed[goalIdx] && m <= range;
        if (end === startIdx) return undefined;
        const cells: number[] = [];
        for (let c = end; c !== -1 && c !== startIdx; c = navFrom[c]) cells.push(c);
        cells.reverse();

        // keep only the corners of the path
        const points: Vec2[] = [];
        let lastDx = 0;
        let lastDy = 0;
        let prev = startIdx;
        for (let i = 0; i < cells.length; i++) {
            const c = cells[i];
            const dx = (c % NAV_SIZE) - (prev % NAV_SIZE);
            const dy = Math.floor(c / NAV_SIZE) - Math.floor(prev / NAV_SIZE);
            if (i > 0 && (dx !== lastDx || dy !== lastDy)) points.push(this.cellPos(origin, prev));
            lastDx = dx;
            lastDy = dy;
            prev = c;
        }
        points.push(end === goalIdx && m <= range ? v2.copy(goal) : this.cellPos(origin, end));
        return points;
    }

    cellPos(origin: Vec2, idx: number): Vec2 {
        const x = idx % NAV_SIZE;
        const y = (idx - x) / NAV_SIZE;
        return v2.create(origin.x + (x - NAV_HALF) * NAV_CELL, origin.y + (y - NAV_HALF) * NAV_CELL);
    }

    ignoreLoot() {
        if (this.lootTarget) this.ignored.add(this.lootTarget.__id);
        this.lootTarget = undefined;
    }

    /** Picks the closest unblocked direction to `goal` using short feelers against nearby obstacles. */
    /**
     * Strafing into a wall, tree or rock just pins us against it (an easy target), and the steering then bounces us
     * off it back and forth: the odd movement next to enemies. Every bot turns round while there's still room, and
     * with walls on both sides (a corridor, a corner) doesn't strafe at all.
     */
    wallSafeStrafe(strafe: Vec2, dir: Vec2): Vec2 {
        if (v2.length(strafe) <= 0.2) return strafe;
        const p = this.player;
        const side = v2.normalizeSafe(strafe, v2.perp(dir));
        if (this.isPathClear(p.pos, v2.add(p.pos, v2.mul(side, 2.5)))) return strafe;
        if (!this.isPathClear(p.pos, v2.sub(p.pos, v2.mul(side, 2.5)))) return v2.create(0, 0);
        this.strafeSign = -this.strafeSign;
        this.strafeTimer = Math.max(this.strafeTimer, 0.5);
        return v2.neg(strafe);
    }

    steer(goal: Vec2, ignore?: Obstacle): Vec2 {
        const p = this.player;
        if (v2.length(goal) < 0.01) return goal;
        const look = Math.min(2.2, this.moveGoalDist);
        // same clearance the path planner uses, so the two never disagree about a gap
        const rad = p.rad * 0.95;
        const blocked = (dir: Vec2) => {
            const probe = v2.add(p.pos, v2.mul(dir, look));
            const mid = v2.add(p.pos, v2.mul(dir, look * 0.5));
            for (const o of this.nearObstacles) {
                if (o.dead || o === ignore) continue;
                if (!this.isBlocking(o)) continue;
                if (
                    collider.intersectCircle(o.collider, probe, rad)
                    || collider.intersectCircle(o.collider, mid, rad)
                ) {
                    return true;
                }
            }
            return false;
        };
        const now = this.comms.time;
        // turned well away from a wall a moment ago, still heading the same way: keep going round it while that
        // way is clear. Snapping straight back as soon as the wall is a step behind us walks us right back into it:
        // bouncing back and forth off walls was half of all the back-and-forth movement in fights
        const held = this.steerHeld;
        if (held && now < held.until && v2.dot(goal, held.goal) > 0.8 && !blocked(held.dir)) return held.dir;
        this.steerHeld = undefined;
        if (!blocked(goal)) return goal;

        const baseAng = Math.atan2(goal.y, goal.x);
        // stick to the side we picked last time (for a moment) so we slide along walls instead of
        // flip-flopping: try every angle up to sideways on that side before looking at the other side
        if (now - this.steerSideAt > 0.6) this.steerSide = this.strafeSign;
        const tries: Array<[number, number]> = [];
        for (const sign of [this.steerSide, -this.steerSide]) {
            for (const step of [0.4, 0.8, 1.2, 1.6]) tries.push([step, sign]);
        }
        // (beyond sideways: turning back the way we came. Probability bots only do once they've stopped making
        // headway; until then they slide along whatever's there)
        if (!this.prob || this.stuckTimer > 0) {
            for (const step of [2.0, 2.5]) {
                tries.push([step, this.steerSide], [step, -this.steerSide]);
            }
        }
        for (const [step, sign] of tries) {
            const a = baseAng + step * sign;
            const d = v2.create(Math.cos(a), Math.sin(a));
            if (!blocked(d)) {
                this.steerSide = sign;
                this.steerSideAt = now;
                // a big turn (70 degrees or more): hold it a moment (the sharper, the longer)
                if (step >= 1.2) this.steerHeld = { dir: d, goal: v2.copy(goal), until: now + 0.15 + step * 0.1 };
                return d;
            }
        }
        return goal;
    }

    sendInputs() {
        const p = this.player;
        const msg = new net.InputMsg();

        // analog movement, the same thing the touch joystick uses
        const m = this.moveDir;
        if (v2.length(m) > 0.01) {
            msg.touchMoveActive = true;
            msg.touchMoveDir = v2.normalize(m);
            msg.touchMoveLen = 255;
        }

        msg.toMouseDir = v2.copy(this.aimDir);
        // shaky hands: each shot wobbles a little around the aim (see aimShake)
        if (this.shoot && this.skill.aimShake > 0 && !this.throwPlan && gunDef(p.weapons[p.curWeapIdx].type)) {
            msg.toMouseDir = v2.rotate(msg.toMouseDir, (Math.random() + Math.random() - 1) * this.skill.aimShake);
        }
        // the mouse distance sets how hard throwables are thrown
        // explosive rounds (USAS) go off where the mouse is: put it on the target
        const mouseHit = this.target && gunDef(p.weapons[p.curWeapIdx].type)?.toMouseHit;
        msg.toMouseLen = this.throwLen ?? (mouseHit ? math.clamp(v2.distance(p.pos, this.target!.pos), 1, 60) : 20);
        // switching weapons or swinging melee cancels heals and revives: don't, unless an enemy is in our face
        const busy = p.actionType === GameConfig.Action.UseItem || p.actionType === GameConfig.Action.Revive;
        const danger = !!this.target && this.targetVisible && v2.distance(p.pos, this.target.pos) < 12;
        if (busy && !danger) {
            this.shoot = false;
            this.shootStart = false;
            this.inputs = this.inputs.filter((i) =>
                i !== Input.Reload && (i < Input.EquipPrimary || i > Input.EquipOtherGun)
            );
        }

        msg.shootHold = this.shoot;
        msg.shootStart = this.shootStart;

        for (const input of this.inputs) {
            msg.addInput(input);
        }
        this.inputs.length = 0;

        msg.useItem = this.useItem;
        this.useItem = "";

        p.handleInput(msg);
    }
}

/**
 * A "balanced" spread of bot levels: level 5 is the most common and each step away from it is 40%
 * less likely (about 27% level 5, 16% each 4 and 6, 10% each 3 and 7, 6% each 2 and 8, 3.5% each
 * 1 and 9, 2% level 10).
 */
const BALANCED_LEVEL_WEIGHTS = Array.from(
    { length: 10 },
    (_, i) => ({ level: i + 1, weight: 0.6 ** Math.abs(i + 1 - 5) }),
);
export function balancedBotLevel(): number {
    const total = BALANCED_LEVEL_WEIGHTS.reduce((sum, w) => sum + w.weight, 0);
    let roll = Math.random() * total;
    for (const w of BALANCED_LEVEL_WEIGHTS) {
        roll -= w.weight;
        if (roll <= 0) return w.level;
    }
    return 5;
}

/** Seconds over which bots keep arriving after a match opens (it takes players for a minute). */
export const JOIN_SPREAD = 55;
/** About this many players are already in when a match opens; the rest of the bots arrive over JOIN_SPREAD. */
export const START_PLAYERS = 20;

/** A bot waiting to join: its name, level, and where it goes (custom bots: worked out when it arrives). */
export interface Arrival {
    name: string;
    level: number;
    place?: () => { groupHash?: string; teamId?: number; style?: PlayStyle } | undefined;
}

/**
 * When someone arrives after the opening crowd (see START_PLAYERS), in seconds from the match opening: quickly at
 * first, then more and more slowly, up to `spread` seconds in.
 */
export function arrivalTime(spread = JOIN_SPREAD): number {
    return spread * Math.random() ** 1.6;
}

/** How many people come in together: mostly on their own, sometimes with friends (up to a full squad). */
export function partySize(teamMode: number): number {
    if (teamMode <= 1) return 1;
    const r = Math.random();
    if (teamMode === 2) return r < 0.6 ? 1 : 2;
    return r < 0.5 ? 1 : r < 0.75 ? 2 : r < 0.85 ? 3 : 4;
}

export class OfflineBotManager {
    bots: OfflineBot[] = [];
    claims: LootClaims;
    comms: SquadComms;

    /** `shareWith` lets several managers (e.g. different bot levels) share loot claims and squad comms. */
    constructor(
        readonly game: Game,
        readonly level = 5,
        shareWith?: OfflineBotManager,
    ) {
        this.claims = shareWith?.claims ?? new LootClaims(game);
        this.comms = shareWith?.comms ?? new SquadComms(game);
    }

    /** Bots get the stronger promoted roles ("Buffed Roles" on the home page). */
    buffedRoles = false;
    /** New bots are probability bots (the "Probability Bots" box, see probabilityBots.ts). */
    probability = false;
    /** Marks each new bot's player as a bot (the multiplayer lobby filler: elsewhere only debug builds set it). */
    flagBots = false;

    /** bots still on their way in (see queueBots), soonest first, and the clock they go by */
    arrivals: Array<{ at: number; party: Arrival[] }> = [];
    clock = 0;

    /** `levelFor` picks each bot's level; without it every bot gets this manager's level. */
    /** names already used by the player's own bots (lowercase), so random bots don't take them too */
    takenNames = new Set<string>();

    addBots(count: number, levelFor?: () => number) {
        const names = this.botNames(count);
        for (const name of names) {
            if (!this.game.canJoin) break;
            this.addBot(name, levelFor?.() ?? this.level);
        }
    }

    /** `count` random names nobody has taken (numbered once the list runs out). */
    botNames(count: number): string[] {
        const names = BOT_NAMES.filter((n) => !this.takenNames.has(n.toLowerCase()));
        util.shuffleArray(names);
        return Array.from({ length: count }, (_, i) => {
            const base = names[i % names.length];
            const name = i < names.length ? base : `${base}${Math.floor(i / names.length) + 1}`;
            return Math.random() < 0.0002 ? RARE_BOT_NAME : name;
        });
    }

    /**
     * Like addBots, but they come in over the next `spread` seconds the way people do: enough to make about
     * START_PLAYERS are already there when the match opens, the rest arrive quickly at first and then more and more
     * slowly. In duos and squads some come as
     * a party that joins the same squad together. Levels are picked now; anyone still on the way once the match stops
     * taking players (a minute after it starts) doesn't come.
     */
    queueBots(count: number, levelFor?: () => number, spread = JOIN_SPREAD) {
        const names = this.botNames(count);
        // the opening crowd: whoever's in already or due right now counts (someone always is, so the match gets going)
        let due = 0;
        for (const a of this.arrivals) if (a.at <= this.clock) due += a.party.length;
        let start = Math.max(1, START_PLAYERS - this.game.aliveCount - due);
        let i = 0;
        while (i < count) {
            const size = Math.min(partySize(this.game.teamMode), count - i);
            const party = names.slice(i, i + size).map((name) => ({ name, level: levelFor?.() ?? this.level }));
            i += size;
            this.queueParty(start > 0 ? 0 : arrivalTime(spread), party);
            start -= size;
        }
    }

    /** Adds bots that join together, `at` seconds from now (0: right away, on the next update). */
    queueParty(at: number, party: Arrival[]) {
        if (!party.length) return;
        const entry = { at: this.clock + at, party };
        const idx = this.arrivals.findIndex((a) => a.at > entry.at);
        this.arrivals.splice(idx < 0 ? this.arrivals.length : idx, 0, entry);
    }

    /** Lets in whoever's due. */
    admit(dt: number) {
        this.clock += dt;
        while (this.arrivals.length && this.arrivals[0].at <= this.clock) {
            const { party } = this.arrivals.shift()!;
            if (!this.game.canJoin) {
                this.arrivals.length = 0;
                return;
            }
            let lead: OfflineBot | undefined;
            for (const a of party) {
                let place = a.place?.();
                // the rest of a party go where the first one went (if there's still room)
                const g = lead?.player.group;
                if (!place && g && g.players.length < this.game.teamMode) {
                    place = { groupHash: g.hash, teamId: lead!.player.teamId };
                }
                const bot = this.addBot(a.name, a.level, place);
                lead ??= bot;
            }
        }
    }

    /** Bots still on their way in. */
    get arriving(): number {
        return this.arrivals.reduce((n, a) => n + a.party.length, 0);
    }

    addBot(
        name: string,
        level = this.level,
        place?: { groupHash?: string; teamId?: number; style?: PlayStyle },
    ) {
        const joinMsg = new net.JoinMsg();
        joinMsg.protocol = GameConfig.protocolVersion;
        joinMsg.name = name;
        joinMsg.bot = true;
        joinMsg.buffedRoles = this.buffedRoles;
        joinMsg.isMobile = false;
        joinMsg.loadout = {
            outfit: util.randomItem(LOADOUT_POOL.outfit),
            melee: util.randomItem(LOADOUT_POOL.melee),
            heal: util.randomItem(LOADOUT_POOL.heal_effect),
            boost: util.randomItem(LOADOUT_POOL.boost_effect),
            emotes: Array.from({ length: GameConfig.EmoteSlot.Count }, () => util.randomItem(LOADOUT_POOL.emote)),
        };

        const client = this.game.clientBarn.addClientWithPlayer(
            new NoOpSocket<Client>(),
            {
                userId: null,
                findGameIp: "",
                groupData: {
                    autoFill: true,
                    playerCount: 1,
                    groupHashToJoin: place?.groupHash ?? "",
                    teamId: place?.teamId,
                },
            },
            joinMsg,
        );
        if (!client?.player) return undefined;
        if (this.flagBots) client.player.bot = true;
        // joined a given group directly: hold its slot, like an auto-filled join does, so random bots see it as taken
        if (place?.groupHash && client.player.group?.hash === place.groupHash) client.player.group.reservedSlots++;

        // nobody is listening on the other end, so skip serializing network updates for bots
        client.sendMsgs = () => {
            client.msgsToSend.length = 0;
        };

        const bot = new OfflineBot(client.player, level, this.claims, this.comms, place?.style, this.probability);
        this.bots.push(bot);
        this.botsChanged = true;
        return bot;
    }

    /**
     * Offline only: a person whose player died takes control of a living, standing bot on their side
     * (`playerId` if it's one, otherwise the closest, own squad first). The two players swap clients, so the
     * person's connection now drives the bot's player and the dead body goes quiet. Returns the new player.
     */
    takeOver(client: Client, playerId?: number): Player | undefined {
        const me = client.player;
        if (!me || !me.dead || this.game.over || !this.game.isTeamMode && !this.game.map.factionMode) return undefined;
        const usable = (b: OfflineBot) => {
            const p = b.player;
            return !p.dead && !p.downed && !p.disconnected && p.teamId === me.teamId;
        };
        const score = (b: OfflineBot) =>
            v2.distance(b.player.pos, me.pos) + (b.player.groupId === me.groupId ? 0 : 1000);
        const bot = this.bots.find((b) => b.player.__id === playerId && usable(b))
            ?? this.bots.filter(usable).sort((a, b) => score(a) - score(b))[0];
        if (!bot) return undefined;

        util.removeFrom(this.bots, bot);
        this.botsChanged = true;
        const p = bot.player;
        const botClient = p.client;
        botClient.player = me;
        me.client = botClient;
        client.player = p;
        p.client = client;
        // bots now follow and protect it like any other person
        p.bot = false;
        p.isMobile = me.isMobile;
        // opt-in roles go by the person, not the body
        p.paramedicRole = me.paramedicRole;
        p.loadout.emotes = [...me.loadout.emotes];
        // the next update sends the whole state of the new player, like starting to spectate does
        client.spectating = undefined;
        client.startedSpectating = true;
        return p;
    }

    update(dt: number, updateShared = true) {
        this.admit(dt);
        const eco = this.eco;
        if (updateShared) {
            // (what every bot shares only needs doing as often as bots act, not on every one of the server's ticks)
            this.sharedDt += dt;
            if (this.sharedDt >= (eco?.sharedStep ?? 0)) {
                this.claims.update(this.sharedDt);
                this.comms.update(this.sharedDt);
                this.sharedDt = 0;
            }
        }
        if (!eco) {
            for (const bot of this.bots) bot.update(dt);
            return;
        }
        const started = performance.now();
        // what people can see right now (their own player, or the one they're watching)
        const botClients = this.botClients;
        if (this.botsChanged) {
            this.botsChanged = false;
            botClients.clear();
            for (const b of this.bots) botClients.add(b.player.client);
        }
        const eyes = this.eyes;
        eyes.length = 0;
        for (const c of this.game.clientBarn.clients) {
            const p = c.spectating ?? c.player;
            if (p && !botClients.has(c)) eyes.push(p);
        }
        const seenStep = eco.seenStep ?? 0;
        const far: OfflineBot[] = [];
        const n = this.bots.length;
        for (let i = 0; i < n; i++) {
            // (starting from whoever was left waiting last time, so everyone gets their turn)
            const bot = this.bots[(this.nextBot + i) % n];
            const pos = bot.player.pos;
            const seen = eyes.some((e) => v2.distance(e.pos, pos) < e.zoom * 1.5 + 25);
            bot.thinkSlow = seen ? 1 : eco.think;
            bot.owedTime += dt;
            if (seen) {
                if (bot.owedTime < seenStep) continue;
                bot.update(bot.owedTime);
                bot.owedTime = 0;
            } else if (bot.owedTime >= eco.step) {
                far.push(bot);
            }
        }
        for (const bot of far) {
            if (bot.owedTime < eco.maxWait && performance.now() - started > eco.budget) {
                this.nextBot = this.bots.indexOf(bot);
                break;
            }
            bot.update(bot.owedTime);
            bot.owedTime = 0;
        }
    }

    nextBot = 0;
    private sharedDt = 0;
    /** the bots' clients, kept up to date when bots join or someone takes one over */
    private botClients = new Set<Client>();
    private botsChanged = true;
    private eyes: Player[] = [];
    /**
     * Keeps ticks short (undefined: every bot updates every tick). Bots nobody can see act only once `step` seconds
     * have gone by, take `think` times as long between decisions, and wait for the next tick when this one's bots
     * have already taken `budget` ms (but never longer than `maxWait` seconds). It's the same for every side, and
     * they're back to full speed before they come into view. Bots people can see act every tick, or every
     * `seenStep` seconds. Each bot keeps its own clock, so bots on the same step take turns over the ticks rather
     * than all coming due on the same one. What they all share (loot claims, squad comms) updates every `sharedStep`.
     */
    eco?: { step: number; think: number; budget: number; maxWait: number; seenStep?: number; sharedStep?: number };
}

/**
 * Where the player's custom bots go: with the player, against them, or in their own numbered squads (bots sharing a
 * number fight together, never with the player). Solo free-for-all has no sides, so it leaves them where they land.
 */
export function customPlacer(game: Game, human: Player | undefined, expected = game.map.mapDef.gameMode.maxPlayers) {
    const pb = game.playerBarn;
    const size = game.teamMode;
    const faction = game.map.factionMode;
    const room = (g: Group | undefined) => !!g && g.players.length < size;
    const squads = new Map<number, Group>();
    const squadSide = new Map<number, number>();
    // the other side with the fewest players (faction modes)
    const enemySide = () =>
        pb.teams.filter((t) => t !== human?.team).sort((a, b) => a.players.length - b.players.length)[0]?.id;

    // a side is full at its share of everyone expected in the match
    const cap = Math.max(1, Math.ceil(expected / Math.max(1, pb.teams.length)));

    return (team: number): { groupHash?: string; teamId?: number } | undefined => {
        if (!game.isTeamMode && !faction) return undefined;
        // Random in faction modes: really any side (that isn't full yet), each bot on its own. Not the smallest
        // side, which put a few named bots one on each enemy side every time, and the first ones in our squad
        if (!team && faction) {
            const open = pb.teams.filter((t) => t.players.length < cap);
            return { teamId: util.randomItem(open.length ? open : pb.teams).id };
        }
        if (!team || !human) return undefined;
        if (team === CUSTOM_TEAM.mine) {
            if (game.isTeamMode && room(human.group)) return { groupHash: human.group!.hash, teamId: human.team?.id };
            // our squad is full: in faction modes they still fight on our side
            return faction ? { teamId: human.team?.id } : undefined;
        }
        if (team === CUSTOM_TEAM.enemy) {
            if (faction) return { teamId: enemySide() };
            // any other squad with room (it fills with random bots too), or a new one
            let g = pb.groups.find((g) => g !== human.group && g.autoFill && room(g) && g.players.length > 0);
            g ??= pb.addGroup(true);
            return { groupHash: g.hash };
        }
        // a numbered squad: its own group (just the player's bots, no random fill), a new one each time it's full
        // (in faction modes: whichever side is smaller when the squad's first bot joins, and the rest follow it)
        if (faction && !squadSide.has(team)) squadSide.set(team, pb.getSmallestTeam().id);
        const side = squadSide.get(team);
        if (!game.isTeamMode) return { teamId: side };
        let g = squads.get(team);
        if (!room(g)) {
            g = pb.addGroup(false);
            squads.set(team, g);
        }
        return { groupHash: g!.hash, teamId: side };
    };
}
