// Probability bots: a second version of the offline bots, picked with the "Probability Bots" box. They find their way
// around, loot, heal and follow the zone like the normal bots (it's the same OfflineBot), but how they fight is rolled
// from the chances in PROB_RULES instead: when they go in with melee, run, dodge, push or make a mistake. They aim
// with a delay rather than a set error: where the target was a moment ago, and about 3 shots in 4 aimed true
// (more at higher levels, see accuracyAt).
//
// The chances in PROB_RULES are for a level 4-5 bot. Each rule says which way it goes with level: things good players
// do more of get more likely the higher the level, mistakes get less likely, and the rest stay the same (see probAt).
//
// Each bot also gets an archetype at spawn (aggressive, tactical or passive, by level: see archetypeOddsAt), which
// scales the chances of pushing, backing off and hiding (see ARCHETYPES and ProbBrain.p).

import type { Obstacle } from "../../../server/src/game/objects/obstacle.ts";
import type { Player } from "../../../server/src/game/objects/player.ts";
import { BulletDefs } from "../../../shared/defs/gameObjects/bulletDefs.ts";
import { ExplosionDefs } from "../../../shared/defs/gameObjects/explosionsDefs.ts";
import type { GunDef } from "../../../shared/defs/gameObjects/gunDefs.ts";
import type { ObstacleDef } from "../../../shared/defs/mapObjects/obstacles/obstacleDefs.ts";
import { GameObjectDefs, MapObjectDefs } from "../../../shared/defs/register.ts";
import { GameConfig } from "../../../shared/gameConfig.ts";
import { ObjectType } from "../../../shared/net/objectSerializeFns.ts";
import { collider } from "../../../shared/utils/collider.ts";
import { math } from "../../../shared/utils/math.ts";
import { util } from "../../../shared/utils/util.ts";
import { v2, type Vec2 } from "../../../shared/utils/v2.ts";
import type { BotSkill, OfflineBot } from "./offlineBots.ts";

const { WeaponSlot, Input } = GameConfig;
const GUN_SLOTS = [WeaponSlot.Primary, WeaponSlot.Secondary];

/** 1: better players do it more, -1: a mistake, better players do it less, 0: the same at every level */
type Trend = 1 | -1 | 0;
/** Which archetype multiplier a rule takes (see ARCHETYPES): pushing for kills, backing off, or hiding. */
type Category = "aggr" | "retreat" | "hide";

/** Every chance the probability bots roll, for a level 4-5 bot (see probAt for other levels). */
export const PROB_RULES = {
    // --- going into melee, with the enemy within swinging range (rolled once each time it comes up) ---
    /**
     * gun empty (ammo left to reload with), holding a melee weapon. A mistake that better players make less: it
     * used to go up with level, and level 10s pulled out the melee most times their magazine ran dry
     */
    meleeEmptyWithMelee: { p: 0.5, trend: -1 },
    /** gun empty (ammo left to reload with), only fists */
    meleeEmptyFists: { p: 0.1, trend: -1 },
    /** ammo left, holding a melee weapon */
    meleeAmmoWithMelee: { p: 0.3, trend: -1 },
    /** ammo left, only fists */
    meleeAmmoFists: { p: 0.02, trend: -1 },
    /** no gun but a melee weapon: go in when an enemy is near */
    noGunMelee: { p: 0.9, trend: 0 },
    /** no gun, only fists, against someone else without one */
    fistsVsFists: { p: 0.5, trend: 0 },
    /** no gun, only fists, against a gun */
    fistsVsGun: { p: 0.15, trend: -1 },
    /**
     * the enemy is knocked or nearly dead, or our gun is nearly empty: finish with melee instead of shooting. A
     * mistake: the walk up is where they (or their friends) get the kill, so better players do it much less
     */
    finishWithFists: { p: 0.4, trend: -1 },
    /** right after a full shotgun hit (or another big hit) with them close: out with the melee */
    comboMelee: { p: 0.1, trend: 1, cat: "aggr" },
    /** added to each melee chance above while adrenaline is over half (less at higher levels) */
    adrenalineMelee: { p: 0.1, trend: -1 },
    /** going in with melee from a few steps further out (left open in the spec: tune it here) */
    meleeGeneral: { p: 0.05, trend: 0 },

    // --- movement and aim ---
    /** a quarter second the wrong way, this often per second */
    wrongWay: { p: 0.3, trend: -1 },
    /** leading a moving target the wrong way (rolled twice a second) */
    wrongLead: { p: 0.2, trend: -1 },

    // --- pushing, kiting, dodging ---
    /** the enemy started reloading: stop dodging and run straight at them */
    pushOnReload: { p: 0.3, trend: 1, cat: "aggr" },
    /** taking heavy melee damage: back off sideways, swinging back */
    kiteMelee: { p: 0.45, trend: 1 },
    /** going in with melee: swings at the air before they're in reach */
    earlySwing: { p: 0.7, trend: -1 },
    /** running away low with melee out: keep it out 1-2 seconds before the gun comes back */
    lateSwitch: { p: 0.8, trend: 0 },

    // --- cover, survival, specials ---
    /** a pan and under 30 health: run, holding the pan towards whoever is shooting */
    panRetreat: { p: 0.4, trend: 1 },
    /** low, a melee weapon and a building close: hide in it, heal, and wait for whoever follows */
    buildingAmbush: { p: 0.2, trend: 1, cat: "hide" },
    /** under 5 health, a barrel close and a better armed enemy: blow ourselves up with the barrel */
    barrel: { p: 0.03, trend: -1 },
    /** punches a door open instead of opening it */
    doorPunch: { p: 0.1, trend: 0 },
    /** punches the mansion's piano for 3-20 seconds */
    piano: { p: 0.04, trend: -1 },
    /** no gun, only fists: stands next to an enemy acting friendly, and pushes or runs once hit */
    fakeFriend: { p: 0.05, trend: 0 },
    /** dodging bullets and using cover close by */
    cover: { p: 0.5, trend: 1, cat: "hide" },
    /** shot at, with an airdrop or a very good gun close: goes for it instead of fighting */
    greedy: { p: 0.4, trend: -1 },
    /** alone against a whole squad: still pushes them */
    pushSquad: { p: 0.5, trend: -1, cat: "aggr" },

    // --- general ---
    /** low: back off (still shooting), heal, and come back, instead of fighting to the death */
    retreatHeal: { p: 0.5, trend: 1, cat: "retreat" },
    /** low, but the enemy is as low or lower: push them for the kill instead of backing off (once per enemy, per low spell) */
    pushLowEnemy: { p: 0.7, trend: 1, cat: "aggr" },
    /** runs away from someone it sees, whatever happens */
    panicRun: { p: 0.05, trend: -1, cat: "retreat" },
    /** camps in a bush for an ambush (rolled every half minute with nothing going on) */
    bushCamp: { p: 0.02, trend: 0, cat: "hide" },
    /** goes off on its own, far from the squad, all match */
    loner: { p: 0.1, trend: -1 },
    /** shot from far off (a new spell of being shot at): stands there doing nothing, confused (see confusedTimeAt) */
    confused: { p: 0.4, trend: -1 },

    // --- a knocked teammate (rolled once per knock, with what we carry at the time; see ProbBrain.mayRevive) ---
    /** no gun, or one gun and no armor: goes to pick them up anyway (well geared bots always go) */
    reviveBadLoot: { p: 0.3, trend: 1 },
    /** mid loot (two guns, or level 1 armor): goes to pick them up */
    reviveMidLoot: { p: 0.6, trend: 1 },

    /** the enemy ducked behind something breakable (a crate, a tree, a door...): shoots it open (see coverToBreak) */
    breakCover: { p: 0.8, trend: 1, cat: "aggr" },

    // --- sizing up a fight (rolled once per enemy, or per spell of it) ---
    /** worse gear than them (a pistol and level 1 armor against an AR and level 3): back off */
    gearRetreat: { p: 0.8, trend: 1, cat: "retreat" },
    /** two or more of them on us, more than we have with us: back off */
    outnumberedRetreat: { p: 0.8, trend: 1, cat: "retreat" },
    /** a tactical bot without the upper hand: pushes them anyway */
    tacticalPush: { p: 0.2, trend: -1, cat: "aggr" },
    /** neither of us has picked anything up yet: leave each other be, until one of us hits the other */
    standoffIgnore: { p: 0.5, trend: 0 },
    /** ...and when they hit us anyway: run (the rest of the time: fight back) */
    standoffRun: { p: 0.5, trend: 0, cat: "retreat" },
    /** backing off under 20 health and not shooting back: drops grenades behind it as it runs (once per retreat) */
    denialNade: { p: 0.2, trend: 1, cat: "retreat" },

    // --- looting like a person (never with an enemy about, and cut short by a hit) ---
    /** stops on a gun, melee weapon or perk on the ground for about 2 seconds, as if reading it (not at levels 7-10) */
    readLoot: { p: 0.4, trend: -1 },

    // --- every bot: the classic bots roll these too (see OfflineBot.chance) ---
    /** under 20 health after a fight: into cover first, and only then heal (rolled once each time it gets that low) */
    lowCover: { p: 0.85, trend: 1, cat: "hide" },
    /** backing off under 20 health (a classic bot: any time it backs off): shoots back on the way (once per retreat) */
    retreatShoot: { p: 0.5, trend: 0 },
    /** goes to look round a club, teahouse, mansion or bank nearby, looted or not (rolled every 20s or so) */
    landmark: { p: 0.25, trend: 0 },
    /** circles round a crate while breaking it open (rolled once per crate) */
    circleCrate: { p: 0.2, trend: 1 },
    /**
     * over half health, the enemy just ducked behind something: push them. The rest of the time it backs off (two
     * parts in three) or waits 3 seconds and decides again (see OfflineBot.pickHidden)
     */
    hidPush: { p: 0.7, trend: 1, cat: "aggr" },
    /** just killed someone: keeps shooting where they were for a moment */
    shootDead: { p: 0.9, trend: -1 },
    /** mood for the next half minute or so: plays aggressively (see OfflineBot.rollTemper) */
    moodAggressive: { p: 0.3, trend: 0 },
    /** ...or plays it safe: lets fights go, doesn't chase, backs off sooner. The rest of the time: its usual self */
    moodPassive: { p: 0.25, trend: 0 },
} satisfies Record<string, { p: number; trend: Trend; cat?: Category }>;
export type ProbRule = keyof typeof PROB_RULES;

/** The level the chances in PROB_RULES are for. */
const BASE_LEVEL = 4.5;
/** Levels it takes to double (or halve) the odds of a rule that changes with level. */
const LEVELS_PER_DOUBLING = 3;

/**
 * A rule's chance at a level. The odds (not the chance itself, so it never goes past 0 or 1) double every 3 levels up
 * for things good players do and halve for mistakes: 50% at level 4-5 is about 31% at level 1 and 78% at level 10.
 */
export function probAt(rule: ProbRule, level: number): number {
    const { p, trend } = PROB_RULES[rule] as { p: number; trend: Trend };
    if (!trend || p <= 0 || p >= 1) return p;
    const odds = (p / (1 - p)) * 2 ** ((trend * (level - BASE_LEVEL)) / LEVELS_PER_DOUBLING);
    return odds / (1 + odds);
}

/** How far behind the target the aim is, in seconds: 300ms at level 1, 150ms at 5, 10ms at 10. */
export function aimDelayAt(level: number): number {
    const l = math.clamp(level, 1, 10);
    return l <= 5 ? math.lerp((l - 1) / 4, 0.3, 0.15) : math.lerp((l - 5) / 5, 0.15, 0.01);
}

/** What a bot is like all match (rolled at spawn, see archetypeOddsAt). */
export type Archetype = "aggressive" | "tactical" | "passive";

/**
 * Each archetype's multiplier on the chances in each category (see Category): an aggressive bot pushes 1.6 times as
 * often and backs off and hides 0.4 times as often, a passive one the other way round. Tactical keeps the rules as
 * they are, and backs off from worse gear or being outnumbered and pushes mainly with the upper hand (those are
 * rules of their own: gearRetreat, outnumberedRetreat, tacticalPush). (How it picks what to do is shifted as well:
 * see ProbBrain.weigh and passAdd.)
 */
export const ARCHETYPES: Record<Archetype, Record<Category, number>> = {
    aggressive: { aggr: 1.6, retreat: 0.4, hide: 0.4 },
    tactical: { aggr: 1, retreat: 1, hide: 1 },
    passive: { aggr: 0.4, retreat: 2, hide: 1.5 },
};

/** How likely each archetype is at a level: aggressive, tactical, passive. */
export function archetypeOddsAt(level: number): [aggressive: number, tactical: number, passive: number] {
    const l = Math.round(level);
    if (l >= 8) return [0.7, 0.3, 0];
    if (l >= 5) return [0.3, 0.5, 0.2];
    return [0.1, 0.4, 0.5];
}

/**
 * A chance scaled by an archetype stays inside this range: never quite certain, never quite never. (A rule whose own
 * chance is already outside it, like the 2% bush camp, keeps that.)
 */
const SCALED_MIN = 0.05;
const SCALED_MAX = 0.95;
/**
 * Levels 1-7 ease into a match (everyone charging in at once made the first minute feel robotic): for the first
 * minute, on top of their archetype, they push 0.5 times as often, back off 1.4 times and hide 1.2 times (at level 4-5;
 * more so at lower levels, less at level 7, not at all at 8-10). It holds until CALM_FULL and fades out by CALM_END.
 */
const EARLY_CALM: Record<Category, number> = { aggr: 0.5, retreat: 1.4, hide: 1.2 };
const CALM_MAX_LEVEL = 7;
/** how much more (or less) of it a level gets, per level below (above) 4.5: 1.42 times at level 1, 0.7 at 7 */
const CALM_PER_LEVEL = 0.12;
const CALM_FULL = 45;
const CALM_END = 75;
/**
 * ...and they chase and hunt less, loot more, and leave more of the fights they could leave (this much more: an
 * aggressive bot's -15 and a tactical one's 0 become about +15 and +30 at level 4-5, see ProbBrain.passAdd and weigh)
 */
const CALM_PASS = 30;
/** ...and they don't get into an aggressive mood before this (see OfflineBot.rollTemper) */
export const CALM_MOOD_UNTIL = 60;

/** How much of the early calm (see EARLY_CALM) a level gets `time` seconds into the match: 0 is none, 1 the base. */
export function earlyCalmAt(level: number, time: number): number {
    if (Math.round(level) > CALM_MAX_LEVEL || time >= CALM_END) return 0;
    const byLevel = Math.max(0, 1 + (BASE_LEVEL - level) * CALM_PER_LEVEL);
    return time <= CALM_FULL ? byLevel : (byLevel * (CALM_END - time)) / (CALM_END - CALM_FULL);
}

/** The early calm's multiplier on a category's chances (1 once it's over). */
export function earlyCalmMult(cat: Category, level: number, time: number): number {
    return Math.max(0, 1 + (EARLY_CALM[cat] - 1) * earlyCalmAt(level, time));
}

/** Passive bots loot and keep out of fights until this far into the match (seconds)... */
const PASSIVE_UNTIL = 180;
/** ...unless an enemy comes this close or hits them: then they play the encounter tactical, for this long after. */
const PROXIMITY = 18;
const ENCOUNTER_TIME = 10;

/** What a bot plays for right now, from its archetype (see ProbBrain.mode). */
export type Focus = "kills" | "survival" | "balanced";

/**
 * How much better their gear has to be (OfflineBot.gearScore: armor levels, plus about 3 for a decent gun) for us
 * to count as outgunned. A pistol and level 1 armor against an AR and level 2 is about 3.5.
 */
const GEAR_GAP = 3;
/** After backing off from someone (outgunned or outnumbered): leave them be this long, unless they come close or hit us. */
const DISENGAGE_TIME = 10;
/** Closer than this, someone we backed off from gets fought again. */
const DISENGAGE_NEAR = 15;

/** Squads, from this far into the match: keeping with the squad (see cohesionAt). */
const COHESION_FROM = 60;
/** How likely a bot is to keep with its squad (rerolled every 20 seconds): lower levels stick together more. */
export function cohesionAt(level: number): number {
    const l = Math.round(level);
    return l >= 8 ? 0.3 : l >= 5 ? 0.6 : 0.7;
}
/** Further than this from the middle of the squad: head back. Closer than REGROUP_DONE: back with them. */
const REGROUP_FAR = 16;
const REGROUP_DONE = 8;
/** Where we head: this far out from the middle of the squad, on our side (loose, not stacked on each other). */
const REGROUP_SPACING = 5;

/**
 * Breaking open a crate, chest, toilet...: how long a bot stands on what fell out before picking it up, and how
 * often it does: none at all at levels 8-10, half a second mostly at 5-7, a full second always at 1-4.
 */
export function dropWaitAt(level: number): { chance: number; wait: number } {
    const l = Math.round(level);
    if (l >= 8) return { chance: 0.8, wait: 0 };
    if (l >= 5) return { chance: 0.8, wait: 0.5 };
    return { chance: 1, wait: 1 };
}
/** Levels this low stand a second at a closed door before opening it. */
const DOOR_WAIT_LEVEL = 2;
/** Levels above this never stop to read loot (see readLoot). */
const READ_LOOT_LEVEL = 6;
/** The same item isn't read again by the same bot within this long. */
const READ_AGAIN = 60;
/** What a bot does while it reads loot (or waits at a drop). */
const READ_INTENTS = new Set(["loot", "crate", "wander", "landmark", "regroup", "plan", "duty"]);
/** Dropped behind us when running low (see denialNade): smoke first, then frags. */
const DENIAL_NADES = ["smoke", "frag", "mirv"];
/** How long a confused bot stands there (see the confused rule): 2.6s at level 1, 2s at 4-5, 1.2s at 10. */
export function confusedTimeAt(level: number): number {
    const l = math.clamp(level, 1, 10);
    return l <= BASE_LEVEL
        ? math.lerp((l - 1) / (BASE_LEVEL - 1), 2.6, 2)
        : math.lerp((l - BASE_LEVEL) / (10 - BASE_LEVEL), 2, 1.2);
}
/** How far off the shooter has to be to confuse us. */
const CONFUSED_RANGE = 20;
/** Hit again this soon after the last hit: the same spell of being shot at (no new confusion roll). */
const SHOT_SPELL = 4;

/** Share of shots aimed true at level 4-5 (the rest are aimed just past them): see accuracyAt for other levels. */
export const PROB_ACCURACY = 0.75;
/** Added to the share of true shots per level up from 4-5, and taken off per level down (more: beginners differ more). */
const ACCURACY_PER_LEVEL = { up: 0.04, down: 0.055 };

/** Share of shots aimed true at a level: 56% at level 1, 75% at 4-5, 97% at 10. */
export function accuracyAt(level: number): number {
    const d = math.clamp(level, 1, 10) - BASE_LEVEL;
    return math.clamp(PROB_ACCURACY + d * (d > 0 ? ACCURACY_PER_LEVEL.up : ACCURACY_PER_LEVEL.down), 0.5, 0.97);
}

/**
 * How far past the target a missed shot goes, as a multiple of the level 4-5 miss: beginners miss by a mile, experts
 * only just (a near miss that sometimes still clips them). Halves every 5 levels: 1.6x at level 1, 0.47x at 10.
 */
export function missScaleAt(level: number): number {
    return 2 ** (-(math.clamp(level, 1, 10) - BASE_LEVEL) / 5);
}
/** Health under which a bot counts as low (retreat and heal, ambushes). */
const LOW_HEALTH = 35;
/** A knocked teammate: trips to them we get driven off (shot, or an enemy turning up) before we give up on them... */
const REVIVE_TRIES = 2;
/** ...and how long after being driven off we wait before going back (fighting or in cover meanwhile). */
const REVIVE_RETRY = 5;
/** Hit within this long: no going for a revive, unless the shooter can't see us now (cover) or we're in smoke. */
const REVIVE_HURT = 2.5;
/** An enemy (seen in the last 3s) this close to us or the knock blocks a revive, unless a teammate is on them... */
const REVIVE_THREAT = 20;
/** ...and this close, whoever is on them: they'd shoot us mid-revive. */
const REVIVE_POINT_BLANK = 8;
/** A teammate this close to an enemy is fighting them (contested). */
const CONTEST_RANGE = 15;
/** Under this health, with an enemy about (this close), heal first and pick them up after. */
const REVIVE_LOW_HP = 20;
const REVIVE_LOW_NEAR = 45;
/** Shooting at cover they hide behind: given up after this long, or once they've moved this far from where we saw them. */
const BREAK_TIME = 5;
const BREAK_MOVED = 6;
/** Don't shoot an explosive closer than its blast reaches, plus this much. */
const BLAST_MARGIN = 3;

/** Centre-to-centre distance counted as melee range. */
const MELEE_RANGE = 4.5;
/** When melee comes up, closest last: a decision to stay on the gun is rolled again only somewhere closer. */
const MELEE_BANDS = { near: 1, finish: 2, close: 3, downed: 4, combo: 5 };
type MeleeBand = keyof typeof MELEE_BANDS;

function gunOf(type: string): GunDef | undefined {
    const def = GameObjectDefs.typeToDefSafe(type);
    return def?.type === "gun" ? (def as GunDef) : undefined;
}

/** Whoever carries what we do, for picking a knocked teammate up (see reviveBadLoot and reviveMidLoot). */
export type ReviveGear = "bad" | "mid" | "good";
export function reviveGear(pl: Player): ReviveGear {
    const guns = GUN_SLOTS.filter((s) => {
        const a = ammoOf(pl, s);
        return !!a.def && a.def.ammo !== "flare" && pl.weapons[s].type !== "bugle" && a.mag + a.spare > 0;
    }).length;
    const level = (type: string) => (GameObjectDefs.typeToDefSafe(type) as { level?: number } | undefined)?.level ?? 0;
    const armor = Math.max(pl.helmet ? level(pl.helmet) : 0, pl.chest ? level(pl.chest) : 0);
    if (!guns) return "bad";
    if (armor >= 2) return "good";
    return armor === 1 || guns >= 2 ? "mid" : "bad";
}

/** Bullet-blocking obstacles on the line from a to b (on the player's floor). */
function blockersBetween(pl: Player, a: Vec2, b: Vec2): Obstacle[] {
    const out: Obstacle[] = [];
    for (const o of pl.game.grid.intersectLineSegment(a, b)) {
        if (o.__type !== ObjectType.Obstacle) continue;
        if (o.dead || !o.collidable || !util.sameLayer(o.layer, pl.layer) || o.height < GameConfig.bullet.height) {
            continue;
        }
        if (collider.intersectSegment(o.collider, a, b)) out.push(o);
    }
    return out;
}

/** Ammo for a gun slot: in the gun, and in the backpack. */
function ammoOf(pl: Player, slot: number): { mag: number; spare: number; def?: GunDef } {
    const w = pl.weapons[slot];
    const def = gunOf(w.type);
    if (!def) return { mag: 0, spare: 0 };
    const inv = pl.invManager;
    const spare = def.ammoInfinite ? 999 : inv.isValid(def.ammo) ? inv.get(def.ammo) : 0;
    return { mag: w.ammo, spare, def };
}

/** A real gun with something to shoot in a gun slot (not a flare gun or a bugle). */
function hasFirearm(pl: Player): boolean {
    return GUN_SLOTS.some((s) => {
        const a = ammoOf(pl, s);
        return !!a.def && a.def.ammo !== "flare" && pl.weapons[s].type !== "bugle" && a.mag + a.spare > 0;
    });
}

/**
 * Nothing picked up yet: no gun, no armor. (A melee weapon doesn't count: most people start with one from their
 * loadout.)
 */
function unlooted(pl: Player): boolean {
    return !hasFirearm(pl) && !pl.helmet && !pl.chest;
}

/** The grenade to drop behind us while running (see denialNade), or undefined if we carry none. */
function denialNade(pl: Player): string | undefined {
    const inv = pl.invManager;
    return DENIAL_NADES.find((t) => inv.isValid(t) && inv.get(t) > 0);
}

type LootItem = ReturnType<OfflineBot["claims"]["lootNear"]>[number];

type Special =
    /** runs from someone, whatever happens */
    | { kind: "flee"; from: Player; until: number }
    /** pan out, backing away from the shooter with it pointed at them */
    | { kind: "pan"; from: Player; until: number }
    /** blowing ourselves up with a barrel */
    | { kind: "barrel"; barrel: Obstacle; until: number }
    /** hiding in a building to heal, then waiting with melee out for whoever comes in */
    | { kind: "ambush"; spot: Vec2; from: Vec2; until: number; arrived: boolean }
    /** standing next to an enemy, acting friendly */
    | { kind: "friend"; enemy: Player; until: number; health: number; waved: boolean }
    /** punching a piano */
    | { kind: "piano"; piano: Obstacle; until: number }
    /** in a bush, waiting for someone to walk past */
    | { kind: "camp"; spot: Vec2; until: number };

/** The probability bots' decisions, for one bot (see OfflineBot.prob for where it hooks in). */
export class ProbBrain {
    readonly level: number;
    /** goes off on its own all match */
    readonly loner: boolean;
    /** what it's like all match (see ARCHETYPES) */
    readonly archetype: Archetype;
    special?: Special;
    /** a passive bot caught in an encounter early on (see PASSIVE_UNTIL): plays it tactical until then */
    private encounterUntil = -Infinity;
    /** standing there confused (shot from far off) until then */
    confusedUntil = 0;
    /** when we were last hit by someone, to tell a new spell of being shot at from more of the same */
    private lastShotAt = -Infinity;

    /** where the target was over the last moment, to aim where they were aimDelayAt ago */
    private track: Array<{ t: number; pos: Vec2; vel: Vec2 }> = [];
    private trackOf?: Player;
    /** this shot (well, the next moment's shots) aimed true, and which side a miss goes */
    private aimTrue = true;
    private missSide = 1;
    private aimRollAt = 0;
    private leadWrong = false;
    private leadRollAt = 0;

    /** the melee choice for this target and situation, and until when it holds */
    private melee?: { target: Player; band: MeleeBand; want: boolean; until: number };
    /** going in (or not) without a gun against this target */
    private brawl?: { target: Player; fight: boolean; until: number };
    /** target health last tick, to see a big hit land */
    private lastHit?: { target: Player; health: number };
    /** the reload we decided about pushing, and whether we push */
    private reloadPush?: { target: Player; push: boolean };
    /** melee damage taken lately, and backing off from it until when */
    private meleeTaken = 0;
    /** our health last tick (the bot's own copy is already updated by the time we look) */
    private lastHealth = 100;
    private kiteRolled = false;
    private kiteUntil = 0;
    private kiteSide = 1;
    /** going in with melee: swinging early at this target */
    private swingFor?: Player;
    private swingEarly = false;
    /** keeps the melee out until then while running */
    private lateSwitchUntil = 0;
    private retreatSeen = false;
    /** this low spell: backing off to heal, or fighting on */
    private lowRoll?: boolean;
    /** this low spell: whether we push each enemy who's as low as us */
    private lowPush = new Map<Player, boolean>();
    /** the specials we already rolled for in this low spell */
    private lowRolled = new Set<string>();
    /** enemy squads (by group) we push alone anyway, or not */
    private squadPush = new Map<number, boolean>();
    holdBack = false;
    /** enemies we've seen (each gets one panic roll), and the fake-friend rolls */
    private seen = new WeakSet<Player>();
    private friendRolled = new WeakSet<Player>();
    /** a quarter second the wrong way: until when, which way, and the next one no sooner than */
    private wrongUntil = 0;
    private wrongTurn = 0;
    private wrongNext = 0;
    /** doors and pianos rolled for (by id) */
    private doorRolls = new Map<number, boolean>();
    private pianoRolled = new Set<number>();
    private campCheckAt = 0;
    /** the good gun or airdrop we're going for under fire, until when, and what we already rolled for */
    greedyUntil = 0;
    private greedyLoot?: { pos: Vec2; loot?: ReturnType<OfflineBot["claims"]["lootNear"]>[number] };
    private greedyRolled = new Set<number>();

    /** outgunned by an enemy: whether we back off from them, and until when (rolled once per enemy) */
    private gearCalls = new WeakMap<Player, { run: boolean; until: number }>();
    /** this spell of being outnumbered: whether we back off, and until when */
    private swarm?: { run: boolean; until: number };
    private swarmSeenAt = -Infinity;
    /** why we're backing off right now (from retreats) */
    private retreatWhy?: "heal" | "gear" | "swarm";
    /** who we backed off from (outgunned or outnumbered), and those we leave be for a while now (see DISENGAGE_TIME) */
    private retreatFrom?: Player;
    private disengaged = new WeakMap<Player, number>();
    /** tactical: pushing an enemy we have no upper hand on anyway, and until when (see tacticalPush) */
    private pushCalls = new WeakMap<Player, { push: boolean; until: number }>();
    /** tactical, without the upper hand and not pushing: hanging back from the target */
    private hangBack = false;
    /** neither of us has anything yet: whether we leave each other be (rolled once per enemy) */
    private standoffs = new WeakMap<Player, boolean>();
    /** the enemy we're leaving be right now */
    ignoring?: Player;
    /** keeping with the squad (rerolled every 20 seconds), heading back to them right now */
    private cohesive = false;
    private cohesionRollAt = 0;
    private regrouping = false;
    /** standing still a moment: reading loot on the ground, from when (a hit since then ends it), and what we look at */
    private pause?: { until: number; from: number; look: Vec2 };
    /** loot we've read (by id), and when; next look for loot to read */
    private readAt = new Map<number, number>();
    private readCheckAt = 0;
    /** the container we're breaking open, and the drop it left (where and when): we wait on it before picking up */
    private opening?: Obstacle;
    private drop?: { pos: Vec2; at: number; waitUntil?: number };
    /** low levels at a closed door: when the wait at each (by id) is over */
    private doorWaits = new Map<number, number>();
    /** this retreat's grenade drops: how many more, the next no sooner than, and one on its way out now */
    private denial?: { left: number; next: number; throwing: boolean } | null;
    /** finishing a knocked enemy under fire: circling them, and when to stop or turn */
    private orbit = 1;
    private orbitTurnAt = 0;
    private orbitStopUntil = 0;
    /** each knocked teammate (this knock): whether we go for them, trips we got driven off, and no going back before */
    private knocks = new Map<Player, { assist: boolean; fails: number; retryAt: number }>();
    /** shooting open the cover an enemy hides behind: rolled once per enemy and obstacle, and the one we're on now */
    private breakRolls = new Map<string, boolean>();
    private breaking?: { target: Player; obj: Obstacle; until: number };

    constructor(
        readonly bot: OfflineBot,
        level: number,
    ) {
        this.level = level;
        const [aggressive, tactical] = archetypeOddsAt(level);
        const r = Math.random();
        this.archetype = r < aggressive ? "aggressive" : r < aggressive + tactical ? "tactical" : "passive";
        this.loner = bot.game.isTeamMode && Math.random() < this.p("loner");
    }

    /**
     * A rule's chance for this bot: its level's (see probAt), scaled by the archetype it's playing right now and, in
     * the first minute, the early calm (see EARLY_CALM).
     */
    p(rule: ProbRule): number {
        const base = probAt(rule, this.level);
        const cat = (PROB_RULES[rule] as { cat?: Category }).cat;
        if (!cat) return base;
        const calm = earlyCalmMult(cat, this.level, this.bot.game.startedTime);
        const scaled = base * ARCHETYPES[this.mode()][cat] * calm;
        return math.clamp(scaled, Math.min(base, SCALED_MIN), Math.max(base, SCALED_MAX));
    }

    /** Too early in the match for this bot to get into an aggressive mood (see CALM_MOOD_UNTIL). */
    calmMood(): boolean {
        return Math.round(this.level) <= CALM_MAX_LEVEL && this.bot.game.startedTime < CALM_MOOD_UNTIL;
    }

    /** The archetype whose rules apply right now: a passive bot caught in an encounter early on plays it tactical. */
    mode(): Archetype {
        if (this.archetype === "passive" && this.early() && this.now < this.encounterUntil) return "tactical";
        return this.archetype;
    }

    /** Early in the match: passive bots stay out of fights (see PASSIVE_UNTIL). */
    early(): boolean {
        return this.bot.game.startedTime < PASSIVE_UNTIL;
    }

    /** What we play for right now: kills (aggressive), survival (passive) or a bit of both (tactical). */
    get focus(): Focus {
        const m = this.mode();
        return m === "aggressive" ? "kills" : m === "passive" ? "survival" : "balanced";
    }

    /** Standing there doing nothing (shot from far off and confused for a moment). */
    confused(): boolean {
        return this.now < this.confusedUntil;
    }

    roll(rule: ProbRule, extra = 0): boolean {
        return Math.random() < Math.min(1, this.p(rule) + extra);
    }

    get now(): number {
        return this.bot.comms.time;
    }

    /** The level's skill, adjusted: accuracy comes from the aim delay and accuracyAt, cover and dodging from the rules. */
    tune(s: BotSkill) {
        s.aimError = 0;
        s.aimShake = 0;
        s.lead = 1;
        s.meleeAimError = 0;
        // (swinging at air is earlySwing's job)
        s.meleeRangeJudge = 1;
        s.coverUse = this.p("cover");
        s.dodge = this.p("cover");
        // what to do without a gun is rolled (see think)
        s.avoidsGunsUnarmed = false;
    }

    // ------------------------------------------------------------------
    // every tick (from OfflineBot.act)
    // ------------------------------------------------------------------

    update(dt: number) {
        const bot = this.bot;
        const p = bot.player;
        const now = this.now;
        const t = bot.target && !bot.target.dead ? bot.target : undefined;

        // where the target has been
        if (t !== this.trackOf) {
            this.trackOf = t;
            this.track.length = 0;
        }
        if (t) {
            this.track.push({ t: now, pos: v2.copy(t.pos), vel: v2.copy(t.moveVel) });
            while (this.track.length > 2 && now - this.track[1].t > 0.4) this.track.shift();
        }
        if (now >= this.aimRollAt) {
            this.aimRollAt = now + util.random(0.25, 0.45);
            this.aimTrue = Math.random() < accuracyAt(this.level);
            this.missSide = Math.random() < 0.5 ? 1 : -1;
        }
        if (now >= this.leadRollAt) {
            this.leadRollAt = now + 0.5;
            this.leadWrong = Math.random() < this.p("wrongLead");
        }

        // a big hit on the target (a full shotgun blast): maybe follow it up with melee
        if (t && bot.targetVisible) {
            const last = this.lastHit?.target === t ? this.lastHit.health : t.health;
            const drop = last - t.health;
            const gun = gunOf(p.weapons[p.curWeapIdx].type);
            const big = drop >= 50 || (drop >= 35 && !!gun && gun.bulletCount > 1);
            if (big && !t.downed && v2.distance(p.pos, t.pos) < 6 && this.roll("comboMelee", this.adrenaline())) {
                this.melee = { target: t, band: "combo", want: true, until: now + 3 };
                if (p.curWeapIdx !== WeaponSlot.Melee) bot.inputs.push(Input.EquipMelee);
            }
            this.lastHit = { target: t, health: t.health };
        }

        // heavy melee damage: maybe back off from it, swinging back
        const hitBy = p.lastDamagedBy;
        const dropped = this.lastHealth - p.health;
        this.lastHealth = p.health;

        // shot from far off out of the blue: sometimes it takes a moment to work out what's going on
        // (gas damage doesn't name a shooter, and lastDamagedBy may be stale then)
        if (dropped > 0 && hitBy && !hitBy.dead && hitBy !== p && !p.downed && !bot.game.gas.isInGas(p.pos)) {
            const fresh = now - this.lastShotAt > SHOT_SPELL;
            this.lastShotAt = now;
            // (not when we're already in a shootout with them: that's no surprise)
            const trading = hitBy === bot.target && bot.targetVisible && bot.intent === "fight";
            if (fresh && !trading && v2.distance(hitBy.pos, p.pos) > CONFUSED_RANGE && this.roll("confused")) {
                this.confusedUntil = now + confusedTimeAt(this.level);
            }
        }
        if (
            dropped > 0 && hitBy && !hitBy.dead && hitBy.curWeapIdx === WeaponSlot.Melee
            && v2.distance(hitBy.pos, p.pos) < 5
        ) {
            this.meleeTaken += dropped;
        }
        this.meleeTaken *= Math.exp(-dt / 2);
        if (this.meleeTaken > 25 && !this.kiteRolled) {
            this.kiteRolled = true;
            if (this.roll("kiteMelee")) {
                this.kiteUntil = now + util.random(1.5, 3);
                this.kiteSide = Math.random() < 0.5 ? 1 : -1;
            }
        } else if (this.meleeTaken < 5) {
            this.kiteRolled = false;
        }

        // running away with melee out: keep it out a moment (it's faster) before the gun comes back
        if (bot.retreating && !this.retreatSeen) {
            this.retreatSeen = true;
            if (p.curWeapIdx === WeaponSlot.Melee && this.roll("lateSwitch")) {
                this.lateSwitchUntil = now + util.random(1, 2);
            }
        } else if (!bot.retreating) {
            this.retreatSeen = false;
        }

        // a passive bot early on: an enemy close by, or hitting us, is an encounter (played tactical, see mode)
        if (this.archetype === "passive") {
            const close = !!t && bot.targetVisible && v2.distance(t.pos, p.pos) < PROXIMITY;
            if (close || now - bot.hurtAt < 1) this.encounterUntil = now + ENCOUNTER_TIME;
        }

        // backed off from someone (outgunned or outnumbered) and got away: leave them be for a while, so we don't
        // go straight back in and have to back off all over again
        if (bot.retreating && t && (this.retreatWhy === "gear" || this.retreatWhy === "swarm")) this.retreatFrom = t;
        else if (!bot.retreating && this.retreatFrom) {
            this.disengaged.set(this.retreatFrom, now + DISENGAGE_TIME);
            this.retreatFrom = undefined;
        }

        // a container we're breaking open: once it's gone, what fell out is where we wait before picking up
        const c = bot.crateTarget;
        if (c && !c.dead) this.opening = c;
        else if (this.opening?.dead) {
            this.drop = { pos: v2.copy(this.opening.pos), at: now };
            this.opening = undefined;
        } else this.opening = undefined;

        this.dropNades(t);

        // now and then, stopping on a gun or a perk on the ground as if reading what it is
        if (this.level <= READ_LOOT_LEVEL && !this.pause && now >= this.readCheckAt) {
            this.readCheckAt = now + 0.25;
            this.checkRead();
        }
    }

    /**
     * Running under 20 health without shooting back: maybe (once per retreat) drop grenades behind us as we go, one
     * every 0.3-0.5 seconds, smoke first. Thrown at our own feet: we're already running out of the blast.
     */
    private dropNades(t: Player | undefined) {
        const bot = this.bot;
        const p = bot.player;
        const now = this.now;
        if (!bot.retreating || !t) {
            this.denial = undefined;
            return;
        }
        if (p.health >= 20 || bot.retreatShoots !== false || p.downed) return;
        if (this.denial === undefined) {
            this.denial = denialNade(p) && this.roll("denialNade") ? { left: 3, next: now, throwing: false } : null;
        }
        const dn = this.denial;
        if (!dn) return;
        if (dn.throwing && !bot.throwPlan) {
            dn.throwing = false;
            dn.next = now + util.random(0.3, 0.5);
        }
        const type = denialNade(p);
        if (!type || dn.throwing || dn.left <= 0 || now < dn.next || bot.throwPlan) return;
        if (p.actionType !== GameConfig.Action.None) return;
        const at = v2.add(p.pos, v2.mul(v2.randomUnit(), util.random(0, 0.5)));
        bot.throwPlan = { type, at, cook: 0, held: 0, until: now + 2 };
        dn.left--;
        dn.throwing = true;
    }

    /** An enemy about (in view, hitting us, or seen a moment ago), or the zone on us: no stopping for loot. */
    danger(): boolean {
        const bot = this.bot;
        const now = this.now;
        return (!!bot.target && bot.targetVisible) || now - bot.hurtAt < 3 || now - bot.lastThreatAt < 4
            || bot.outsideZone;
    }

    /** Standing on a gun, melee weapon or perk: maybe stop and read it (once a minute per item, see readLoot). */
    private checkRead() {
        const bot = this.bot;
        const p = bot.player;
        const now = this.now;
        if (p.downed || this.special || p.actionType !== GameConfig.Action.None || this.danger()) return;
        if (!bot.intent || !READ_INTENTS.has(bot.intent) || v2.length(bot.moveDir) < 0.1) return;
        for (const loot of bot.claims.lootNear(p.pos, 3)) {
            if (loot.destroyed || !util.sameLayer(loot.layer, p.layer)) continue;
            if (v2.distance(loot.pos, p.pos) > p.rad + loot.rad + 0.3) continue;
            const kind = (GameObjectDefs.typeToDefSafe(loot.type) as { type?: string } | undefined)?.type;
            if (kind !== "gun" && kind !== "melee" && kind !== "perk") continue;
            const last = this.readAt.get(loot.__id);
            if (last !== undefined && now - last < READ_AGAIN) continue;
            this.readAt.set(loot.__id, now);
            if (this.roll("readLoot")) {
                this.pause = { until: now + util.random(1.6, 2.4), from: now, look: v2.copy(loot.pos) };
                break;
            }
        }
        if (this.readAt.size > 64) {
            for (const [id, at] of this.readAt) if (now - at >= READ_AGAIN) this.readAt.delete(id);
        }
    }

    /** Standing still for a pause (reading loot), or undefined once it's over (or an enemy turns up, or hits us). */
    private pauseMove(): { move: Vec2; aim?: Vec2 } | undefined {
        const ps = this.pause;
        if (!ps) return undefined;
        const bot = this.bot;
        if (this.now >= ps.until || bot.hurtAt > ps.from || this.danger() || this.special) {
            this.pause = undefined;
            return undefined;
        }
        return { move: v2.create(0, 0), aim: v2.normalizeSafe(v2.sub(ps.look, bot.player.pos), bot.aimDir) };
    }

    /**
     * Standing on what just fell out of a container we broke: wait a moment before picking it up (see dropWaitAt).
     * Never with an enemy about, and a hit ends the wait.
     */
    holdsPickup(loot: LootItem): boolean {
        const d = this.drop;
        if (!d) return false;
        const now = this.now;
        if (now - d.at > 8 || this.bot.hurtAt > d.at || this.danger()) {
            this.drop = undefined;
            return false;
        }
        if (v2.distance(loot.pos, d.pos) > 5) return false;
        if (d.waitUntil === undefined) {
            const w = dropWaitAt(this.level);
            d.waitUntil = now + (Math.random() < w.chance ? w.wait : 0);
        }
        if (now < d.waitUntil) return true;
        this.drop = undefined;
        return false;
    }

    /** Low levels at a closed door: stand there a second before opening it (once per door for a while). */
    waitsAtDoor(door: Obstacle): boolean {
        if (this.level > DOOR_WAIT_LEVEL || this.danger()) return false;
        const now = this.now;
        const until = this.doorWaits.get(door.__id);
        if (until === undefined || now - until > 30) {
            this.doorWaits.set(door.__id, now + 1);
            if (this.doorWaits.size > 32) {
                for (const [id, at] of this.doorWaits) if (now - at > 30) this.doorWaits.delete(id);
            }
            return true;
        }
        return now < until;
    }

    adrenaline(): number {
        return this.bot.player.boost > 50 ? this.p("adrenalineMelee") : 0;
    }

    /** Where the target was aimDelayAt ago (as far back as we've watched them). */
    delayed(target: Player): { pos: Vec2; vel: Vec2 } {
        if (target !== this.trackOf || !this.track.length) return { pos: target.pos, vel: target.moveVel };
        const at = this.now - aimDelayAt(this.level);
        let s = this.track[0];
        for (const x of this.track) {
            if (x.t > at) break;
            s = x;
        }
        return s;
    }

    /** Where to aim at the target: where they were a moment ago, led (sometimes the wrong way), and now and then just past them. */
    aimPoint(target: Player, gun: GunDef | undefined): Vec2 {
        const p = this.bot.player;
        const seen = this.delayed(target);
        let point = seen.pos;
        if (gun) {
            const bullet = GameObjectDefs.typeToDefSafe(gun.bulletType) as { speed?: number } | undefined;
            const time = v2.distance(p.pos, point) / (bullet?.speed ?? 100);
            point = v2.add(point, v2.mul(seen.vel, time * (this.leadWrong ? -1 : 1)));
        }
        if (!this.aimTrue) {
            const dir = v2.normalizeSafe(v2.sub(point, p.pos), v2.create(1, 0));
            const off = target.rad + util.random(0.8, 1.6) * missScaleAt(this.level);
            point = v2.add(point, v2.mul(v2.perp(dir), this.missSide * off));
        }
        return point;
    }

    // ------------------------------------------------------------------
    // decisions (from OfflineBot.think and pickWeapon)
    // ------------------------------------------------------------------

    /** Melee out (or kept out) instead of a gun. */
    wantsMelee(): boolean {
        const bot = this.bot;
        const p = bot.player;
        const now = this.now;
        const s = this.special;
        if (s && (s.kind === "pan" || s.kind === "ambush" || s.kind === "friend" || s.kind === "piano")) return true;
        if (now < this.lateSwitchUntil && p.curWeapIdx === WeaponSlot.Melee) return true;
        const t = bot.target;
        if (!t || t.dead || !bot.targetVisible || bot.retreating) {
            this.melee = undefined;
            return false;
        }
        // no ammo at all (the matrix's "out of ammo" case): melee is all there is
        if (!hasFirearm(p)) return true;
        const d = v2.distance(p.pos, t.pos);
        const item = p.weapons[WeaponSlot.Melee].type !== "fists";
        const cur = ammoOf(p, p.curWeapIdx);
        const loaded = GUN_SLOTS.some((sl) => ammoOf(p, sl).mag > 0);
        const short = !!cur.def && cur.mag > 0 && cur.mag <= Math.max(1, cur.def.maxClip * 0.2);

        let band: MeleeBand | undefined;
        let chance = 0;
        let hold = 3;
        if (t.downed) {
            // (not with their friends about to punish the walk up)
            if (d < 12 && bot.coastClear()) {
                band = "downed";
                chance = this.p("finishWithFists");
                hold = 10;
            }
        } else if (d <= MELEE_RANGE) {
            band = "close";
            chance = loaded
                ? this.p(item ? "meleeAmmoWithMelee" : "meleeAmmoFists")
                : this.p(item ? "meleeEmptyWithMelee" : "meleeEmptyFists");
            // nearly dead, or the last couple of rounds: finishing them off with melee
            if (t.health < 25 || short) chance = Math.max(chance, this.p("finishWithFists"));
        } else if (d < 7 && t.health < 25) {
            band = "finish";
            chance = this.p("finishWithFists");
        } else if (d < 9 && item) {
            band = "near";
            chance = this.p("meleeGeneral");
        }

        // The choice holds a few seconds. Going in, it holds while they're still about in reach: a step out of a band
        // used to mean back to the gun, then the melee again, and every swap's delay left the bot doing neither
        // (pulling out the melee and never swinging). Staying on the gun, only somewhere closer is a new roll
        const m = this.melee;
        if (m) {
            const over = m.target !== t || now > m.until || d > 9 || (m.band === "downed") !== t.downed;
            const keep = m.want
                ? m.band === "downed" || d <= MELEE_RANGE + 2.5
                : !band || MELEE_BANDS[band] <= MELEE_BANDS[m.band];
            if (over || !keep) this.melee = undefined;
        }
        if (this.melee) return this.melee.want;
        if (!band) return false;
        const want = Math.random() < Math.min(1, chance + this.adrenaline());
        this.melee = { target: t, band, want, until: now + hold };
        return want;
    }

    /** Keeps the weapon in hand as it is (see pickWeapon). */
    holdsWeapon(): boolean {
        return this.now < this.lateSwitchUntil && this.bot.player.curWeapIdx === WeaponSlot.Melee;
    }

    /** Run once per decision, after the target and the classic choices: rolls what this bot does about them. */
    /**
     * Whether to go for a knocked teammate at all: rolled once per knock on what we carry then (no gun or bad loot
     * reviveBadLoot, mid loot reviveMidLoot, good loot always, a medic always), and not after we've been driven off
     * them REVIVE_TRIES times, or for REVIVE_RETRY seconds after each time.
     */
    mayRevive(down: Player): boolean {
        const p = this.bot.player;
        let k = this.knocks.get(down);
        if (!k) {
            const gear = reviveGear(p);
            const medic = p.role === "paramedic" || p.role === "medic" || p.hasPerk("aoe_heal");
            const assist = medic || gear === "good"
                || Math.random() < this.p(gear === "mid" ? "reviveMidLoot" : "reviveBadLoot");
            k = { assist, fails: 0, retryAt: 0 };
            this.knocks.set(down, k);
        }
        return k.assist && k.fails < REVIVE_TRIES && this.now >= k.retryAt;
    }

    /**
     * Too dangerous to go for (or kneel down at) a revive right now, checked every decision on the way there, not
     * only at the end. Being driven off a trip that way counts against mayRevive.
     */
    reviveDanger(down: Player | undefined): boolean {
        const bot = this.bot;
        const p = bot.player;
        const danger = this.reviveBlocked(down);
        const k = down && this.knocks.get(down);
        const going = bot.reviveTarget === down
            && (bot.intent === "revive" || p.actionType === GameConfig.Action.Revive);
        if (danger && k && going && this.now >= k.retryAt) {
            k.fails++;
            k.retryAt = this.now + REVIVE_RETRY;
        }
        return danger;
    }

    private reviveBlocked(down: Player | undefined): boolean {
        const bot = this.bot;
        const p = bot.player;
        const now = this.now;
        // just hit, out in the open
        if (now - bot.hurtAt < REVIVE_HURT) {
            const from = p.lastDamagedBy;
            const covered = !!from && from !== p && !from.dead && !bot.hasLineOfSight(from.pos);
            if (!covered && !this.inSmoke()) return true;
        }
        // an enemy close to us or them that nobody on our side is busy with (or one right on top of us)
        let near = false;
        const check = (e: Player, pos: Vec2) => {
            if (e.dead || e.downed) return false;
            const d = Math.min(v2.distance(pos, p.pos), down ? v2.distance(pos, down.pos) : Infinity);
            if (d <= REVIVE_LOW_NEAR) near = true;
            return d <= REVIVE_POINT_BLANK || (d <= REVIVE_THREAT && !this.contested(pos, down));
        };
        for (const s of bot.comms.sightingsFor(p.teamId)) {
            if (now - s.time <= 3 && check(s.enemy, s.pos)) return true;
        }
        const t = bot.target;
        if (t && bot.targetVisible && check(t, t.pos)) return true;
        // nearly dead ourselves with enemies about: heal first
        if (p.health < REVIVE_LOW_HP && near) return true;
        // they're lying in the gas and the trip there and the revive would kill us
        return !!down && this.gasFatal(down);
    }

    /** A teammate (not the one down, not us) is close to this enemy, fighting them. */
    private contested(pos: Vec2, down: Player | undefined): boolean {
        const p = this.bot.player;
        return this.bot.groupmates().some((m) =>
            m !== p && m !== down && !m.dead && !m.downed && v2.distance(m.pos, pos) <= CONTEST_RANGE
        );
    }

    private inSmoke(): boolean {
        const p = this.bot.player;
        return this.bot.game.smokeBarn.smokes.some((s) =>
            !s.destroyed && util.sameLayer(s.layer, p.layer) && v2.distance(s.pos, p.pos) < s.rad
        );
    }

    /** Walking to them and reviving them in the gas would take about all our health. */
    private gasFatal(down: Player): boolean {
        const p = this.bot.player;
        const gas = this.bot.game.gas;
        if (!gas.isInGas(down.pos)) return false;
        const perSec = gas.damage * GameConfig.gas.damageTickRate;
        const time = v2.distance(p.pos, down.pos) / GameConfig.player.moveSpeed + GameConfig.player.reviveDuration;
        return perSec * time >= p.health - 10;
    }

    /**
     * The enemy ducked out of sight behind something our gun can break open (a crate, a tree, a door, a weak wall):
     * the obstacle to shoot at (rolled once per enemy and obstacle, see breakCover), or undefined. Not when it would
     * take more than we've got (or more than about a magazine and a half), not stone or armor plating (bullets do
     * nothing to it), and never an explosive close enough to catch us in the blast.
     */
    coverToBreak(t: Player, gun: GunDef): Obstacle | undefined {
        const bot = this.bot;
        const p = bot.player;
        const now = this.now;
        const seen = bot.lastSeenPos;
        if (
            t.dead || t.downed || bot.targetVisible || !seen || now - bot.lastSeenAt > BREAK_TIME
            || v2.distance(t.pos, seen) > BREAK_MOVED
        ) {
            this.breaking = undefined;
            return undefined;
        }
        const b = this.breaking;
        if (b && b.target === t && now < b.until && !b.obj.dead && this.breakable(b.obj, gun)) {
            const still = blockersBetween(p, p.pos, t.pos);
            if (still.length === 1 && still[0] === b.obj) return b.obj;
        }
        this.breaking = undefined;
        // only what stands between us: something else behind it would still hide them
        const blockers = blockersBetween(p, p.pos, t.pos);
        if (blockers.length !== 1) return undefined;
        const obj = blockers[0];
        if (!this.breakable(obj, gun)) return undefined;
        const key = `${t.__id}:${obj.__id}`;
        let roll = this.breakRolls.get(key);
        if (roll === undefined) {
            roll = Math.random() < this.p("breakCover");
            this.breakRolls.set(key, roll);
        }
        if (!roll) return undefined;
        this.breaking = { target: t, obj, until: now + BREAK_TIME };
        return obj;
    }

    private breakable(o: Obstacle, gun: GunDef): boolean {
        if (o.dead || !o.destructible || o.isButton) return false;
        const def = MapObjectDefs.typeToDefSafe(o.type) as ObstacleDef | undefined;
        if (!def || def.armorPlated || def.stonePlated) return false;
        const p = this.bot.player;
        const d = v2.distance(p.pos, o.pos);
        if (def.explosion) {
            const blast = ExplosionDefs[def.explosion];
            if (!blast || d < blast.rad.max + BLAST_MARGIN) return false;
        }
        const bullet = BulletDefs[gun.bulletType];
        if (!bullet || d > bullet.distance * 0.9) return false;
        // (a shotgun's pellets don't all hit)
        const perShot = bullet.damage * bullet.obstacleDamage * Math.max(1, gun.bulletCount)
            * (gun.bulletCount > 1 ? 0.6 : 1);
        if (perShot <= 0) return false;
        const shots = Math.ceil(o.health / perShot);
        const a = ammoOf(p, p.curWeapIdx);
        return shots <= a.mag + a.spare && shots <= gun.maxClip * 1.5;
    }

    think() {
        const bot = this.bot;
        const p = bot.player;
        const now = this.now;
        // picked back up (or dead): the next knock is a new roll
        for (const pl of this.knocks.keys()) if (!pl.downed || pl.dead) this.knocks.delete(pl);
        const t = bot.target && !bot.target.dead ? bot.target : undefined;
        const d = t ? v2.distance(p.pos, t.pos) : Infinity;

        if (this.loner) {
            // off on its own: no squad plans, no forming up
            bot.freelancing = true;
            bot.planGoal = undefined;
        }

        // no gun: whether to go in at all (sticky for a few seconds per enemy)
        if (t && !t.downed && bot.targetVisible && !hasFirearm(p) && d < 15) {
            const b = this.brawl;
            if (!b || b.target !== t || now > b.until) {
                const item = p.weapons[WeaponSlot.Melee].type !== "fists";
                const rule: ProbRule = item ? "noGunMelee" : hasFirearm(t) ? "fistsVsGun" : "fistsVsFists";
                this.brawl = { target: t, fight: this.roll(rule, this.adrenaline()), until: now + 6 };
            }
            // hit up close: fight back whatever we decided
            const cornered = now - bot.hurtAt < 2 && d < 5;
            bot.skipsBrawl = !this.brawl!.fight && !cornered;
        } else if (t && !hasFirearm(p) && !bot.targetVisible) {
            // (out of sight: nothing to decide yet)
        } else {
            this.brawl = undefined;
        }

        // neither of us has picked anything up yet: maybe leave each other be (rolled once per enemy). If they hit us
        // anyway, that's over: run, or fight back
        this.ignoring = undefined;
        if (t && !t.downed && bot.targetVisible && unlooted(p) && unlooted(t)) {
            if (!this.standoffs.has(t)) this.standoffs.set(t, this.roll("standoffIgnore"));
            if (this.standoffs.get(t)) {
                if (p.lastDamagedBy === t && now - bot.hurtAt < 1.5) {
                    this.standoffs.set(t, false);
                    if (this.roll("standoffRun")) {
                        this.special = { kind: "flee", from: t, until: now + util.random(3, 5) };
                    } else {
                        this.brawl = { target: t, fight: true, until: now + 8 };
                        bot.skipsBrawl = false;
                    }
                } else {
                    this.ignoring = t;
                    bot.skipsBrawl = true;
                }
            }
        }

        // tactical: push only with the upper hand (or now and then anyway), otherwise hang back
        this.hangBack = this.mode() === "tactical" && !!t && !t.downed && !this.pushes(t);

        // squads, from a minute in: keeping with the squad (rerolled every 20 seconds), loosely
        this.regroupCheck(t);

        // low: back off and heal (this spell's roll), or fight to the end
        const low = p.health < LOW_HEALTH;
        if (!low && p.health > 65) {
            this.lowRoll = undefined;
            this.lowRolled.clear();
            this.lowPush.clear();
        }

        // alone against a whole squad: hang back, unless this one pushes anyway
        this.holdBack = false;
        if (t && bot.targetVisible && bot.game.isTeamMode && !t.downed) {
            const theirs = new Set<Player>();
            for (const s of bot.comms.sightingsFor(p.teamId)) {
                const e = s.enemy;
                if (e.dead || e.downed || e.groupId !== t.groupId || now - s.time > 4) continue;
                if (v2.distance(s.pos, t.pos) < 30) theirs.add(e);
            }
            theirs.add(t);
            const mates = bot.groupmates().some((m) => !m.downed && v2.distance(m.pos, p.pos) < 25);
            if (theirs.size >= 3 && !mates) {
                if (!this.squadPush.has(t.groupId)) this.squadPush.set(t.groupId, this.roll("pushSquad"));
                this.holdBack = !this.squadPush.get(t.groupId);
            }
        }

        this.checkSpecial(t, d);
        if (!this.special) this.startSpecial(t, d, low);
        this.checkGreedy(t);
    }

    /**
     * Whether we back off from the target: low on health (rolled once each time we get low, to heal), outnumbered
     * (once per spell of it) or outgunned (once per enemy).
     */
    retreats(canHeal: boolean, target: Player): boolean {
        const bot = this.bot;
        const p = bot.player;
        const now = this.now;
        this.retreatWhy = undefined;
        if (p.health < LOW_HEALTH) {
            // they're as low as we are (or lower): that's the time to push for the kill, not to turn our back
            if (target.downed || target.health < Math.max(25, p.health)) {
                let push = this.lowPush.get(target);
                if (push === undefined) {
                    push = this.roll("pushLowEnemy");
                    this.lowPush.set(target, push);
                }
                if (push) return false;
            }
            this.lowRoll ??= this.roll("retreatHeal");
            if (this.lowRoll && canHeal) {
                this.retreatWhy = "heal";
                return true;
            }
        }
        // (a bot that rolled to fight to the end this low spell doesn't back off from anything)
        if (this.lowRoll === false || target.downed) return false;
        // two or more on us, more than we have with us (one alone that rolled to push a whole squad stays in it)
        if (bot.pressure >= 1) {
            this.swarmSeenAt = now;
            this.swarm ??= {
                run: this.squadPush.get(target.groupId) !== true && this.roll("outnumberedRetreat"),
                until: now + 10,
            };
        } else if (this.swarm && now - this.swarmSeenAt > 4) {
            this.swarm = undefined;
        }
        if (this.swarm?.run && now < this.swarm.until) {
            this.retreatWhy = "swarm";
            return true;
        }
        // outgunned: their gear well beyond ours (not when they're nearly dead)
        if (target.health < 25) return false;
        const gap = bot.gearScore(target) - bot.gearScore(p);
        let call = this.gearCalls.get(target);
        if (!call && gap >= GEAR_GAP && bot.targetVisible) {
            call = { run: this.roll("gearRetreat"), until: now + 12 };
            this.gearCalls.set(target, call);
        }
        if (call?.run && now < call.until && gap >= GEAR_GAP - 1) {
            this.retreatWhy = "gear";
            return true;
        }
        return false;
    }

    /** Tactical: the upper hand on them (hurt, reloading, outnumbered or outgunned), or rolled to push them anyway. */
    private pushes(t: Player): boolean {
        const bot = this.bot;
        const A = GameConfig.Action;
        const reloading = t.actionType === A.Reload || t.actionType === A.ReloadAlt;
        if (t.health < 40 || reloading || bot.pressure < 0) return true;
        if (bot.powerOf(bot.player) > bot.powerOf(t) * 1.25) return true;
        let call = this.pushCalls.get(t);
        if (!call || this.now > call.until) {
            call = { push: this.roll("tacticalPush"), until: this.now + 15 };
            this.pushCalls.set(t, call);
        }
        return call.push;
    }

    /** Someone we backed off from a moment ago, still keeping their distance and not hitting us. */
    private leavingBe(t: Player): boolean {
        const bot = this.bot;
        const p = bot.player;
        const now = this.now;
        if (now >= (this.disengaged.get(t) ?? 0)) return false;
        const hitUs = p.lastDamagedBy === t && now - bot.hurtAt < 3;
        return !hitUs && v2.distance(t.pos, p.pos) > DISENGAGE_NEAR;
    }

    /** Squads, from a minute in: whether to head back to the squad, and where (see regroup). */
    private regroupCheck(t: Player | undefined) {
        const bot = this.bot;
        const p = bot.player;
        const now = this.now;
        bot.regroup = undefined;
        if (!bot.game.isTeamMode || this.loner || bot.game.startedTime < COHESION_FROM) return;
        if (now >= this.cohesionRollAt) {
            this.cohesionRollAt = now + 20;
            this.cohesive = Math.random() < cohesionAt(this.level);
        }
        if (!this.cohesive || t || p.downed) {
            this.regrouping = false;
            return;
        }
        let x = 0;
        let y = 0;
        let n = 0;
        for (const m of bot.groupmates()) {
            if (m.downed || !util.sameLayer(m.layer, p.layer) || v2.distance(m.pos, p.pos) > 150) continue;
            x += m.pos.x;
            y += m.pos.y;
            n++;
        }
        if (!n) {
            this.regrouping = false;
            return;
        }
        const mid = v2.create(x / n, y / n);
        const d = v2.distance(mid, p.pos);
        this.regrouping = d > (this.regrouping ? REGROUP_DONE : REGROUP_FAR);
        if (!this.regrouping) return;
        // (a few steps out from the middle, on our side: a loose group, nobody standing on anyone)
        const spot = v2.add(mid, v2.mul(v2.normalizeSafe(v2.sub(p.pos, mid), v2.create(1, 0)), REGROUP_SPACING));
        if (!bot.zoneUnsafe(spot)) bot.regroup = spot;
    }

    /** Extra fighting distance (hanging back from a squad we don't push alone, or a fight we have no edge in). */
    rangeAdd(): number {
        return (this.holdBack ? 10 : 0) + (this.hangBack ? 4 : 0);
    }

    /**
     * How much less a bot wants a fight it could leave (see fightToPass): an aggressive one takes them all, a passive
     * one leaves them (all of them early on, less so late, when winning means getting through the last few).
     */
    passAdd(): number {
        // (levels 1-7 in the first minute leave more of them, see EARLY_CALM)
        const calm = CALM_PASS * earlyCalmAt(this.level, this.bot.game.startedTime);
        const mode = this.mode();
        if (mode === "aggressive") return -15 + calm;
        if (mode !== "passive") return calm;
        return (this.early() ? 60 : 35 * (1 - 0.6 * this.bot.lateness)) + calm;
    }

    /** Adjusts the intent scores before the bot picks one (see chooseIntent). */
    weigh(scores: Map<string, number>) {
        const bot = this.bot;
        const now = this.now;
        const add = (intent: string, n: number) => {
            if (scores.has(intent)) scores.set(intent, scores.get(intent)! + n);
        };
        const mode = this.mode();
        const t = bot.target && !bot.target.dead ? bot.target : undefined;
        // levels 1-7 in the first minute (see EARLY_CALM): less chasing and hunting, more looting
        const calm = earlyCalmAt(this.level, bot.game.startedTime);
        if (calm > 0) {
            if (!t || (!t.downed && t.health >= 30)) add("chase", -15 * calm);
            add("hunt", -20 * calm);
            add("loot", 5 * calm);
        }
        if (mode === "aggressive") {
            // out looking for people: chases them down, goes after gunfire, and grabs airdrops (where the fights are)
            add("chase", 15);
            add("hunt", 20);
            add("airdrop", 5);
            add("loot", -5);
        } else if (mode === "passive") {
            // staying alive to the end: gears up, gets into the zone early, and lets people go unless they're nearly
            // dead (eases off late on, when the last few have to be dealt with to win)
            const ease = 1 - 0.6 * bot.lateness;
            const weak = !!t && (t.downed || t.health < 30);
            if (!weak) add("chase", -20 * ease);
            add("hunt", -25 * ease);
            add("airdrop", -10);
            add("loot", 8);
            add("crate", 5);
            if (!bot.game.gas.isInGas(bot.player.pos)) add("zone", 10);
            if (this.early()) {
                // the first few minutes: looting, and keeping away from anyone not right on us (see mode)
                add("chase", -40);
                add("hunt", -40);
                add("airdrop", -15);
                add("loot", 10);
                add("crate", 6);
                if (t && bot.targetVisible && v2.distance(t.pos, bot.player.pos) > PROXIMITY) add("fight", -30);
            }
        } else if (this.hangBack) {
            // tactical, without the upper hand: no running after them
            add("chase", -25);
            add("hunt", -15);
        }
        // someone we just backed off from: leave them be unless they come for us
        if (t && this.leavingBe(t)) {
            add("chase", -45);
            add("hunt", -30);
            add("fight", -30);
        }
        // leaving each other be: no fight unless one of us starts it (see think)
        if (t && this.ignoring === t) {
            scores.delete("fight");
            scores.delete("chase");
        }
        // keeping with the squad: back to them when we've drifted off (more urgent the further)
        if (bot.regroup) {
            scores.set("regroup", v2.distance(bot.regroup, bot.player.pos) > 30 ? 58 : 40);
        }
        if (this.holdBack) {
            if (scores.has("chase")) scores.set("chase", scores.get("chase")! - 40);
            if (scores.has("hunt")) scores.set("hunt", scores.get("hunt")! - 30);
        }
        if (this.loner) {
            scores.delete("plan");
            scores.delete("support");
            scores.delete("duty");
        }
        // diving for the good stuff under fire
        const g = this.greedyLoot;
        if (g && now < this.greedyUntil) {
            if (g.loot && !g.loot.destroyed) {
                bot.lootTarget = g.loot;
                scores.set("loot", 95);
            } else if (!g.loot && bot.dropPos) {
                scores.set("airdrop", 95);
            }
        }
    }

    /** Not shooting back while diving for loot. */
    ignoresFire(): boolean {
        return this.now < this.greedyUntil;
    }

    private checkGreedy(t: Player | undefined) {
        const bot = this.bot;
        const p = bot.player;
        const now = this.now;
        if (now < this.greedyUntil) {
            if (this.greedyLoot?.loot?.destroyed) this.greedyUntil = 0;
            return;
        }
        this.greedyLoot = undefined;
        const shotAt = now - bot.hurtAt < 3 || (!!t && bot.targetVisible && v2.distance(t.pos, p.pos) < 30);
        if (!t || !shotAt) return;
        // an airdrop coming down close by
        if (bot.dropPos && v2.distance(bot.dropPos, p.pos) < 25) {
            const id = Math.round(bot.dropPos.x) * 10000 + Math.round(bot.dropPos.y);
            if (!this.greedyRolled.has(id)) {
                this.greedyRolled.add(id);
                if (this.roll("greedy")) {
                    this.greedyLoot = { pos: v2.copy(bot.dropPos) };
                    this.greedyUntil = now + 8;
                    return;
                }
            }
        }
        // a very good gun (or other prize) on the ground close by
        for (const loot of bot.claims.lootNear(p.pos, 15)) {
            if (loot.destroyed || this.greedyRolled.has(loot.__id) || !util.sameLayer(loot.layer, p.layer)) continue;
            if (bot.lootValue(loot) < 62) continue;
            this.greedyRolled.add(loot.__id);
            if (this.roll("greedy")) {
                this.greedyLoot = { pos: v2.copy(loot.pos), loot };
                this.greedyUntil = now + 6;
                return;
            }
        }
    }

    /** Ends the special we're doing once it's done or no longer makes sense. */
    private checkSpecial(t: Player | undefined, d: number) {
        const s = this.special;
        if (!s) return;
        const bot = this.bot;
        const p = bot.player;
        const now = this.now;
        let done = now > s.until || p.downed;
        switch (s.kind) {
            case "flee":
            case "pan":
                done ||= s.from.dead || s.from.downed;
                if (s.kind === "pan") done ||= p.health >= 30 || p.weapons[WeaponSlot.Melee].type !== "pan";
                break;
            case "barrel":
                done ||= s.barrel.dead || !t;
                break;
            case "ambush":
                // somebody came in after us: that's the fight we waited for
                done ||= !!t && bot.targetVisible && d < 6;
                // ...or they saw through it and stand off shooting: waiting there with a knife only gets us killed
                // (a tenth of the probability bots' deaths were in this ambush), so it's a gunfight after all
                done ||= s.arrived && !!t && bot.targetVisible && d >= 8 && hasFirearm(t) && hasFirearm(p)
                    && now - bot.hurtAt < 1;
                if (done && t && !t.dead && bot.targetVisible && d < 6) {
                    this.melee = { target: t, band: "combo", want: true, until: now + 4 };
                }
                break;
            case "friend": {
                const e = s.enemy;
                done ||= e.dead || e.downed;
                if (!done && p.health < s.health - 1) {
                    // they hit us: push them, or run
                    done = true;
                    if (Math.random() < 0.5) {
                        this.brawl = { target: e, fight: true, until: now + 8 };
                    } else {
                        this.special = { kind: "flee", from: e, until: now + util.random(3, 5) };
                        return;
                    }
                }
                break;
            }
            case "piano":
            case "camp":
                // somebody showed up
                done ||= !!t && bot.targetVisible;
                break;
        }
        if (done || bot.outsideZone && s.kind !== "flee") this.special = undefined;
    }

    /** Rolls for the special things a bot might do right now. */
    private startSpecial(t: Player | undefined, d: number, low: boolean) {
        const bot = this.bot;
        const p = bot.player;
        const now = this.now;
        if (p.downed || bot.outsideZone) return;
        const visible = !!t && bot.targetVisible && !t.downed;

        // a new face: now and then, a bot just runs from them whatever happens
        if (visible && t && !this.seen.has(t)) {
            this.seen.add(t);
            if (this.roll("panicRun")) {
                this.special = { kind: "flee", from: t, until: now + util.random(3, 6) };
                return;
            }
        }

        if (low && t) {
            // a pan in hand and nearly dead: run with the pan held towards them
            const melee = p.weapons[WeaponSlot.Melee].type;
            if (visible && p.health < 30 && melee === "pan" && this.once("pan") && this.roll("panRetreat")) {
                this.special = { kind: "pan", from: t, until: now + 8 };
                return;
            }
            // nearly dead with a better armed enemy and a barrel close: take the barrel with us
            if (p.health < 5 && visible && this.once("barrel") && hasFirearm(t)) {
                const barrel = this.findObstacle(p.pos, 12, (o) => o.type.startsWith("barrel") && !o.dead);
                if (barrel && this.roll("barrel")) {
                    this.special = { kind: "barrel", barrel, until: now + 6 };
                    return;
                }
            }
            // a melee weapon and a building close: hide inside, heal, and wait for them
            if (melee !== "fists" && this.once("ambush")) {
                const room = bot.comms.buildingNear(bot.game, p.pos, 30);
                if (room && this.roll("buildingAmbush")) {
                    const spot = this.ambushSpot(room, t.pos);
                    this.special = { kind: "ambush", spot, from: v2.copy(t.pos), until: now + 25, arrived: false };
                    return;
                }
            }
        }

        // nothing to fight with but fists: stand next to them, friendly
        if (
            visible && t && d < 25 && !hasFirearm(p) && p.weapons[WeaponSlot.Melee].type === "fists"
            && !this.friendRolled.has(t)
        ) {
            this.friendRolled.add(t);
            if (this.roll("fakeFriend")) {
                this.special = {
                    kind: "friend",
                    enemy: t,
                    until: now + util.random(4, 8),
                    health: p.health,
                    waved: false,
                };
                return;
            }
        }

        if (t) return;
        // nothing going on: a piano close by...
        const piano = this.findObstacle(p.pos, 25, (o) => o.type === "piano_01" && !this.pianoRolled.has(o.__id));
        if (piano) {
            this.pianoRolled.add(piano.__id);
            if (this.roll("piano")) {
                this.special = { kind: "piano", piano, until: now + util.random(3, 20) };
                return;
            }
        }
        // ...or a bush to sit in for a while
        if (now >= this.campCheckAt) {
            this.campCheckAt = now + 30;
            if (this.roll("bushCamp")) {
                const bush = this.findObstacle(p.pos, 30, (o) => o.type.startsWith("bush") && !o.dead);
                if (bush && !bot.zoneUnsafe(bush.pos)) {
                    this.special = { kind: "camp", spot: v2.copy(bush.pos), until: now + util.random(15, 40) };
                }
            }
        }
    }

    /** True the first time this low spell asks about `what`. */
    /**
     * Where to wait in a room for whoever follows: just inside the doorway nearest them and off to one side of it,
     * so they walk into swinging range instead of seeing us from the door and shooting. The room's middle if it has
     * no door to wait by.
     */
    private ambushSpot(room: Vec2, from: Vec2): Vec2 {
        const bot = this.bot;
        let door: Obstacle | undefined;
        let best = Infinity;
        for (const o of bot.game.grid.intersectCollider(collider.createCircle(room, 14))) {
            if (o.__type !== ObjectType.Obstacle || !o.isDoor || o.dead || o.layer !== bot.player.layer) continue;
            const d = v2.distance(o.pos, from);
            if (d < best) {
                best = d;
                door = o;
            }
        }
        if (!door) return room;
        const inward = v2.normalizeSafe(v2.sub(room, door.pos), v2.create(1, 0));
        const inside = v2.add(door.pos, v2.mul(inward, 2.2));
        const side = v2.perp(inward);
        for (const sign of util.randomInt(0, 1) ? [1, -1] : [-1, 1]) {
            const spot = v2.add(inside, v2.mul(side, 1.8 * sign));
            if (bot.isPathClear(room, spot)) return spot;
        }
        return bot.isPathClear(room, inside) ? inside : room;
    }

    private once(what: string): boolean {
        if (this.lowRolled.has(what)) return false;
        this.lowRolled.add(what);
        return true;
    }

    private findObstacle(pos: Vec2, rad: number, ok: (o: Obstacle) => boolean): Obstacle | undefined {
        const p = this.bot.player;
        let best: Obstacle | undefined;
        let bestD = rad;
        for (const o of this.bot.game.grid.intersectCollider(collider.createCircle(pos, rad))) {
            if (o.__type !== ObjectType.Obstacle || !util.sameLayer(o.layer, p.layer) || !ok(o)) continue;
            const d = v2.distance(o.pos, pos);
            if (d < bestD) {
                bestD = d;
                best = o;
            }
        }
        return best;
    }

    /** A door we're about to open: punch it open instead? (rolled once per door) */
    punchesDoor(door: Obstacle): boolean {
        if (!this.doorRolls.has(door.__id)) this.doorRolls.set(door.__id, this.roll("doorPunch"));
        // (not one we already tried and failed to get through)
        return this.doorRolls.get(door.__id)! && door.destructible && !this.bot.target
            && !this.bot.ignored.has(door.__id);
    }

    // ------------------------------------------------------------------
    // moving (from OfflineBot.act)
    // ------------------------------------------------------------------

    /** Movement and aim while doing a special, or undefined to carry on as normal. */
    act(dt: number): { move: Vec2; aim?: Vec2 } | undefined {
        const bot = this.bot;
        const p = bot.player;
        if (p.downed) return undefined;
        const pause = this.pauseMove();
        if (pause) return pause;
        const s = this.special;
        if (!s) return undefined;
        const now = this.now;
        switch (s.kind) {
            case "flee":
            case "pan": {
                const away = v2.normalizeSafe(v2.sub(p.pos, s.from.pos), v2.randomUnit());
                const move = bot.moveTo(v2.add(p.pos, v2.mul(away, 12)), dt);
                if (s.kind === "flee") return { move };
                if (p.curWeapIdx !== WeaponSlot.Melee && !bot.inputs.includes(Input.EquipMelee)) {
                    bot.inputs.push(Input.EquipMelee);
                }
                // the pan held out towards them catches their bullets
                return { move, aim: v2.normalizeSafe(v2.sub(s.from.pos, p.pos), away) };
            }
            case "barrel": {
                const d = v2.distance(p.pos, s.barrel.pos);
                const gun = ammoOf(p, p.curWeapIdx);
                if (gun.def && gun.mag > 0) {
                    const to = v2.normalizeSafe(v2.sub(s.barrel.pos, p.pos), bot.aimDir);
                    if (d > 4) return { move: bot.moveTo(s.barrel.pos, dt), aim: to };
                    if (v2.dot(bot.aimDir, to) > 0.97) {
                        bot.shoot = true;
                        bot.shootStart = true;
                    }
                    return { move: v2.create(0, 0), aim: to };
                }
                const hit = bot.smash(s.barrel);
                if (hit) return { move: hit.move ?? hit.aim, aim: hit.aim };
                return { move: bot.moveTo(s.barrel.pos, dt) };
            }
            case "ambush": {
                const d = v2.distance(p.pos, s.spot);
                if (!s.arrived && d < 2.5) {
                    s.arrived = true;
                    // heal, then wait a while for whoever followed
                    s.until = Math.max(s.until, now + 15);
                }
                const watch = v2.normalizeSafe(v2.sub(s.from, p.pos), bot.aimDir);
                return { move: d > 2 ? bot.moveTo(s.spot, dt) : v2.create(0, 0), aim: s.arrived ? watch : undefined };
            }
            case "friend": {
                const e = s.enemy;
                const d = v2.distance(p.pos, e.pos);
                const to = v2.normalizeSafe(v2.sub(e.pos, p.pos), bot.aimDir);
                if (d < 6 && !s.waved) {
                    s.waved = true;
                    bot.express("hello");
                }
                return { move: d > 3.5 ? bot.moveTo(e.pos, dt) : v2.create(0, 0), aim: to };
            }
            case "piano": {
                const hit = bot.smash(s.piano);
                if (hit) return { move: hit.move ?? v2.create(0, 0), aim: hit.aim };
                return { move: bot.moveTo(s.piano.pos, dt) };
            }
            case "camp": {
                const d = v2.distance(p.pos, s.spot);
                if (d > 1) return { move: bot.moveTo(s.spot, dt) };
                // looking around slowly from the bush
                const look = v2.create(Math.cos(now * 0.6 + p.__id), Math.sin(now * 0.6 + p.__id));
                return { move: v2.create(0, 0), aim: look };
            }
        }
    }

    /** Pushing straight at someone who just started reloading (rolled once per reload). */
    pushesNow(target: Player): boolean {
        const A = GameConfig.Action;
        const reloading = target.actionType === A.Reload || target.actionType === A.ReloadAlt;
        if (!reloading) {
            if (this.reloadPush?.target === target) this.reloadPush = undefined;
            return false;
        }
        if (this.reloadPush?.target !== target) this.reloadPush = { target, push: this.roll("pushOnReload") };
        return this.reloadPush.push && v2.distance(this.bot.player.pos, target.pos) > 4;
    }

    /**
     * Melee footwork: backing off sideways from heavy melee damage (still swinging), and circling a knocked enemy
     * we're finishing while someone shoots at us. Returns the movement, or undefined for the usual.
     */
    meleeMove(target: Player, dir: Vec2, dist: number, reach: number): Vec2 | undefined {
        const now = this.now;
        if (now < this.kiteUntil && !target.downed) {
            return v2.add(v2.mul(dir, dist < reach + 1.5 ? -0.8 : 0), v2.mul(v2.perp(dir), this.kiteSide * 0.7));
        }
        if (target.downed && now - this.bot.hurtAt < 1.5) {
            // weaving: round them, a short stop now and then, and back the other way
            if (now >= this.orbitTurnAt) {
                this.orbitTurnAt = now + util.random(0.4, 1.2);
                if (Math.random() < 0.5) this.orbit = -this.orbit;
                if (Math.random() < 0.3) this.orbitStopUntil = now + util.random(0.1, 0.25);
            }
            if (now < this.orbitStopUntil) return v2.create(0, 0);
            const keep = dist > reach ? 0.6 : dist < reach * 0.6 ? -0.4 : 0;
            return v2.add(v2.mul(dir, keep), v2.mul(v2.perp(dir), this.orbit));
        }
        return undefined;
    }

    /** Going in with melee: swinging before they're in reach (rolled once per approach). */
    swingsEarly(target: Player, dist: number, reach: number): boolean {
        if (this.swingFor !== target || dist > reach + 5) {
            this.swingFor = dist > reach + 5 ? undefined : target;
            this.swingEarly = this.swingFor ? this.roll("earlySwing") : false;
        }
        return this.swingEarly && dist < reach + 2.5;
    }

    /**
     * A quarter second the wrong way now and then: off to one side, never straight back (never into a wall, or while
     * it matters most, and never while dodging or running from a grenade: those go where they go).
     */
    misstep(move: Vec2, dt: number): Vec2 {
        const bot = this.bot;
        const p = bot.player;
        const now = this.now;
        if (v2.length(move) < 0.1 || bot.outsideZone || p.downed || p.carryTargets.length) return move;
        if (p.actionType === GameConfig.Action.Revive) return move;
        if (bot.dodgeTimer > 0 || bot.fleeTimer > 0) {
            this.wrongUntil = 0;
            return move;
        }
        if (now < this.wrongUntil) {
            const wrong = v2.rotate(move, this.wrongTurn);
            return bot.isPathClear(p.pos, v2.add(p.pos, v2.mul(v2.normalizeSafe(wrong, move), 2))) ? wrong : move;
        }
        if (now < this.wrongNext) return move;
        if (Math.random() < this.p("wrongWay") * dt) {
            // (63-117 degrees: clearly the wrong way, but never a snap back the way we came)
            this.wrongTurn = (Math.random() < 0.5 ? 1 : -1) * util.random(Math.PI * 0.35, Math.PI * 0.65);
            this.wrongUntil = now + 0.25;
            this.wrongNext = now + 1;
        }
        return move;
    }

    /**
     * A bullet dodge that never goes against where we're heading: if the sidestep away from the bullet points back
     * the way we're going, straight sideways to our way instead (on the bullet's far side where it can).
     */
    dodgeDir(dodge: Vec2, move: Vec2): Vec2 {
        if (v2.length(move) < 0.1) return dodge;
        const want = v2.normalize(move);
        if (v2.dot(dodge, want) >= 0) return dodge;
        const side = v2.perp(want);
        return v2.dot(side, dodge) >= 0 ? side : v2.neg(side);
    }
}
