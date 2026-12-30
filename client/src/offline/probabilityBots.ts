// Probability bots: a second version of the offline bots, picked with the "Probability Bots" box. They find their way
// around, loot, heal and follow the zone like the normal bots (it's the same OfflineBot), but how they fight is rolled
// from the chances in PROB_RULES instead: when they go in with melee, run, dodge, push or make a mistake. They aim
// with a delay rather than a set error: where the target was a moment ago, and about 3 shots in 4 aimed true
// (more at higher levels, see accuracyAt).
//
// The chances in PROB_RULES are for a level 4-5 bot. Each rule says which way it goes with level: things good players
// do more of get more likely the higher the level, mistakes get less likely, and the rest stay the same (see probAt).

import type { Obstacle } from "../../../server/src/game/objects/obstacle.ts";
import type { Player } from "../../../server/src/game/objects/player.ts";
import type { GunDef } from "../../../shared/defs/gameObjects/gunDefs.ts";
import { GameObjectDefs } from "../../../shared/defs/register.ts";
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

/** Every chance the probability bots roll, for a level 4-5 bot (see probAt for other levels). */
export const PROB_RULES = {
    // --- going into melee, with the enemy within swinging range (rolled once each time it comes up) ---
    /** out of ammo, holding a melee weapon */
    meleeEmptyWithMelee: { p: 0.5, trend: 1 },
    /** out of ammo, only fists */
    meleeEmptyFists: { p: 0.1, trend: 0 },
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
    /** the enemy is knocked or nearly dead, or our gun is (nearly) empty: finish with melee instead of reloading */
    finishWithFists: { p: 0.6, trend: 0 },
    /** right after a full shotgun hit (or another big hit) with them close: out with the melee */
    comboMelee: { p: 0.1, trend: 1 },
    /** added to each melee chance above while adrenaline is over half */
    adrenalineMelee: { p: 0.1, trend: 0 },
    /** going in with melee from a few steps further out (left open in the spec: tune it here) */
    meleeGeneral: { p: 0.05, trend: 0 },

    // --- movement and aim ---
    /** a quarter second the wrong way, this often per second */
    wrongWay: { p: 0.3, trend: -1 },
    /** leading a moving target the wrong way (rolled twice a second) */
    wrongLead: { p: 0.2, trend: -1 },

    // --- pushing, kiting, dodging ---
    /** the enemy started reloading: stop dodging and run straight at them */
    pushOnReload: { p: 0.3, trend: 1 },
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
    buildingAmbush: { p: 0.2, trend: 1 },
    /** under 5 health, a barrel close and a better armed enemy: blow ourselves up with the barrel */
    barrel: { p: 0.03, trend: -1 },
    /** punches a door open instead of opening it */
    doorPunch: { p: 0.1, trend: 0 },
    /** punches the mansion's piano for 3-20 seconds */
    piano: { p: 0.04, trend: -1 },
    /** no gun, only fists: stands next to an enemy acting friendly, and pushes or runs once hit */
    fakeFriend: { p: 0.05, trend: 0 },
    /** dodging bullets and using cover close by */
    cover: { p: 0.5, trend: 1 },
    /** shot at, with an airdrop or a very good gun close: goes for it instead of fighting */
    greedy: { p: 0.4, trend: -1 },
    /** alone against a whole squad: still pushes them */
    pushSquad: { p: 0.5, trend: -1 },

    // --- general ---
    /** low: back off (still shooting), heal, and come back, instead of fighting to the death */
    retreatHeal: { p: 0.3, trend: 1 },
    /** runs away from someone it sees, whatever happens */
    panicRun: { p: 0.05, trend: -1 },
    /** camps in a bush for an ambush (rolled every half minute with nothing going on) */
    bushCamp: { p: 0.02, trend: 0 },
    /** goes off on its own, far from the squad, all match */
    loner: { p: 0.1, trend: -1 },
    /** plays for kills all match (the rest play to survive and win: see FOCUS_SHIFT). Better players go for kills */
    killFocus: { p: 0.5, trend: 1 },
    /** shot from far off (a new spell of being shot at): stands there doing nothing, confused (see confusedTimeAt) */
    confused: { p: 0.4, trend: -1 },

    // --- every bot: the classic bots roll these too (see OfflineBot.chance) ---
    /** under 20 health after a fight: into cover first, and only then heal (rolled once each time it gets that low) */
    lowCover: { p: 0.85, trend: 1 },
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
    hidPush: { p: 0.7, trend: 1 },
    /** just killed someone: keeps shooting where they were for a moment */
    shootDead: { p: 0.9, trend: -1 },
    /** mood for the next half minute or so: plays aggressively (see OfflineBot.rollTemper) */
    moodAggressive: { p: 0.3, trend: 0 },
    /** ...or plays it safe: lets fights go, doesn't chase, backs off sooner. The rest of the time: its usual self */
    moodPassive: { p: 0.25, trend: 0 },
} satisfies Record<string, { p: number; trend: Trend }>;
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

/** What a bot plays for all match (rolled once, see killFocus). */
export type Focus = "kills" | "survival";

/**
 * Added to some chances by what a bot plays for: a killer pushes and fights on low, a survivor hangs back, uses cover
 * and heals up. (How it picks what to do is shifted as well: see ProbBrain.weigh and passAdd.)
 */
const FOCUS_SHIFT: Record<Focus, Partial<Record<ProbRule, number>>> = {
    kills: { pushOnReload: 0.2, pushSquad: 0.2, retreatHeal: -0.15, comboMelee: 0.05, hidPush: 0.1 },
    survival: { pushOnReload: -0.15, pushSquad: -0.3, retreatHeal: 0.3, cover: 0.15, bushCamp: 0.02, hidPush: -0.15 },
};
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
/** Centre-to-centre distance counted as melee range. */
const MELEE_RANGE = 4.5;

function gunOf(type: string): GunDef | undefined {
    const def = GameObjectDefs.typeToDefSafe(type);
    return def?.type === "gun" ? (def as GunDef) : undefined;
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
    /** plays for kills, or to survive and win */
    readonly focus: Focus;
    special?: Special;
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
    private melee?: { target: Player; band: string; want: boolean; until: number };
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
    /** finishing a knocked enemy under fire: circling them, and when to stop or turn */
    private orbit = 1;
    private orbitTurnAt = 0;
    private orbitStopUntil = 0;

    constructor(
        readonly bot: OfflineBot,
        level: number,
    ) {
        this.level = level;
        this.focus = Math.random() < probAt("killFocus", level) ? "kills" : "survival";
        this.loner = bot.game.isTeamMode && Math.random() < this.p("loner");
    }

    p(rule: ProbRule): number {
        const shift = FOCUS_SHIFT[this.focus]?.[rule] ?? 0;
        return math.clamp(probAt(rule, this.level) + shift, 0, 1);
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
        if (!hasFirearm(p)) return true;
        const d = v2.distance(p.pos, t.pos);
        const item = p.weapons[WeaponSlot.Melee].type !== "fists";
        const cur = ammoOf(p, p.curWeapIdx);
        const loaded = GUN_SLOTS.some((sl) => ammoOf(p, sl).mag > 0);
        const short = !!cur.def && cur.mag <= Math.max(1, cur.def.maxClip * 0.2);

        let band: string | undefined;
        let chance = 0;
        let hold = 3;
        if (t.downed) {
            if (d < 12) {
                band = "downed";
                chance = this.p("finishWithFists");
                hold = 10;
            }
        } else if (d <= MELEE_RANGE) {
            band = "close";
            chance = loaded
                ? this.p(item ? "meleeAmmoWithMelee" : "meleeAmmoFists")
                : this.p(item ? "meleeEmptyWithMelee" : "meleeEmptyFists");
            // nearly dead, or our gun's nearly (not quite) empty: finishing them off with melee instead of reloading
            // (quite empty is the matrix's own case above)
            if (t.health < 25 || (short && loaded)) chance = Math.max(chance, this.p("finishWithFists"));
        } else if (d < 7 && (t.health < 25 || short)) {
            band = "finish";
            chance = this.p("finishWithFists");
        } else if (d < 9 && item) {
            band = "near";
            chance = this.p("meleeGeneral");
        }

        const m = this.melee;
        if (m && (m.target !== t || now > m.until || d > 9 || (m.band !== band && m.band !== "combo"))) {
            this.melee = undefined;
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
    think() {
        const bot = this.bot;
        const p = bot.player;
        const now = this.now;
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

        // low: back off and heal (this spell's roll), or fight to the end
        const low = p.health < LOW_HEALTH;
        if (!low && p.health > 65) {
            this.lowRoll = undefined;
            this.lowRolled.clear();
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

    /** Low on health: whether we back off to heal (rolled once each time we get low), given the classic outnumbered call. */
    retreats(canHeal: boolean, outnumbered: boolean): boolean {
        const p = this.bot.player;
        if (p.health < LOW_HEALTH) {
            this.lowRoll ??= this.roll("retreatHeal");
            if (this.lowRoll && canHeal) return true;
        }
        // (a bot that rolled to fight to the end this low spell doesn't back off from numbers either)
        return outnumbered && this.lowRoll !== false;
    }

    /** Extra fighting distance (hanging back from a squad we don't push alone). */
    rangeAdd(): number {
        return this.holdBack ? 10 : 0;
    }

    /**
     * How much less a bot wants a fight it could leave (see fightToPass): one playing for kills takes them all, one
     * playing to survive leaves them, less so late on when winning means getting through the last few.
     */
    passAdd(): number {
        if (this.focus === "kills") return -15;
        return this.focus === "survival" ? 35 * (1 - 0.6 * this.bot.lateness) : 0;
    }

    /** Adjusts the intent scores before the bot picks one (see chooseIntent). */
    weigh(scores: Map<string, number>) {
        const bot = this.bot;
        const now = this.now;
        const add = (intent: string, n: number) => {
            if (scores.has(intent)) scores.set(intent, scores.get(intent)! + n);
        };
        if (this.focus === "kills") {
            // out looking for people: chases them down, goes after gunfire, and grabs airdrops (where the fights are)
            add("chase", 15);
            add("hunt", 20);
            add("airdrop", 5);
            add("loot", -5);
        } else if (this.focus === "survival") {
            // staying alive to the end: gears up, gets into the zone early, and lets people go unless they're nearly
            // dead (eases off late on, when the last few have to be dealt with to win)
            const ease = 1 - 0.6 * bot.lateness;
            const t = bot.target;
            const weak = !!t && (t.downed || t.health < 30);
            if (!weak) add("chase", -20 * ease);
            add("hunt", -25 * ease);
            add("airdrop", -10);
            add("loot", 8);
            add("crate", 5);
            if (!bot.game.gas.isInGas(bot.player.pos)) add("zone", 10);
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
        const s = this.special;
        const bot = this.bot;
        const p = bot.player;
        if (!s || p.downed) return undefined;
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

    /** A quarter second the wrong way now and then (never into a wall, or while it matters most). */
    misstep(move: Vec2, dt: number): Vec2 {
        const bot = this.bot;
        const p = bot.player;
        const now = this.now;
        if (v2.length(move) < 0.1 || bot.outsideZone || p.downed || p.carryTargets.length) return move;
        if (p.actionType === GameConfig.Action.Revive) return move;
        if (now < this.wrongUntil) {
            const wrong = v2.rotate(move, this.wrongTurn);
            return bot.isPathClear(p.pos, v2.add(p.pos, v2.mul(v2.normalizeSafe(wrong, move), 2))) ? wrong : move;
        }
        if (now < this.wrongNext) return move;
        if (Math.random() < this.p("wrongWay") * dt) {
            this.wrongTurn = (Math.random() < 0.5 ? 1 : -1) * util.random(Math.PI * 0.55, Math.PI);
            this.wrongUntil = now + 0.25;
            this.wrongNext = now + 1;
        }
        return move;
    }
}
