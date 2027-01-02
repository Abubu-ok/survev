import { expect, test } from "vitest";
import { OfflineBotManager } from "../../client/src/offline/offlineBots.ts";
import {
    ARCHETYPES,
    CALM_MOOD_UNTIL,
    earlyCalmMult,
    probAt,
    type ProbRule,
} from "../../client/src/offline/probabilityBots.ts";
import { TeamMode } from "../../shared/gameConfig.ts";
import { createGame } from "./gameTestHelpers.ts";
import "./testHelpers.ts";

function probBot(level: number, archetype: "aggressive" | "tactical" | "passive" = "tactical") {
    const game = createGame(TeamMode.Solo, "test_normal");
    const bots = new OfflineBotManager(game, level);
    bots.probability = true;
    bots.addBot("Bot", level, { style: "balanced" });
    const bot = bots.bots[0] as any;
    bot.prob.archetype = archetype;
    return { game, bot, prob: bot.prob };
}

test("Levels 1-7 push less and back off and hide more in the first minute, fading out from 45 to 75 seconds", () => {
    // the numbers asked for are the level 4-5 ones
    expect(earlyCalmMult("aggr", 4.5, 0)).toBeCloseTo(0.5);
    expect(earlyCalmMult("retreat", 4.5, 30)).toBeCloseTo(1.4);
    expect(earlyCalmMult("hide", 4.5, 45)).toBeCloseTo(1.2);
    // halfway out at a minute, gone at 75 seconds
    expect(earlyCalmMult("aggr", 4.5, 60)).toBeCloseTo(0.75);
    expect(earlyCalmMult("retreat", 4.5, 75)).toBe(1);
    expect(earlyCalmMult("hide", 4.5, 200)).toBe(1);
    // more so at lower levels, less at level 7, none at 8-10
    expect(earlyCalmMult("aggr", 1, 0)).toBeLessThan(0.35);
    expect(earlyCalmMult("retreat", 1, 0)).toBeGreaterThan(1.5);
    expect(earlyCalmMult("aggr", 7, 0)).toBeGreaterThan(0.6);
    expect(earlyCalmMult("aggr", 7, 0)).toBeLessThan(0.7);
    for (const level of [8, 9, 10]) {
        for (const cat of ["aggr", "retreat", "hide"] as const) expect(earlyCalmMult(cat, level, 0)).toBe(1);
    }
});

test("A bot's chances take the early calm after its archetype and before the 5-95% limits", () => {
    const { game, prob } = probBot(5, "aggressive");
    const rules: Array<[ProbRule, "aggr" | "retreat" | "hide"]> = [
        ["pushLowEnemy", "aggr"],
        ["tacticalPush", "aggr"],
        ["retreatHeal", "retreat"],
        ["cover", "hide"],
    ];
    for (const time of [0, 30, 60, 90]) {
        game.startedTime = time;
        for (const [rule, cat] of rules) {
            const base = probAt(rule, 5);
            const want = base * ARCHETYPES.aggressive[cat] * earlyCalmMult(cat, 5, time);
            expect(prob.p(rule)).toBeCloseTo(Math.min(Math.max(want, Math.min(base, 0.05)), Math.max(base, 0.95)));
        }
    }
    // pushing is down and backing off up in the first minute, and back to normal after
    game.startedTime = 0;
    const early = { push: prob.p("pushLowEnemy"), heal: prob.p("retreatHeal") };
    game.startedTime = 90;
    expect(early.push).toBeLessThan(prob.p("pushLowEnemy"));
    expect(early.heal).toBeGreaterThan(prob.p("retreatHeal"));

    // rules of their own (no category) aren't touched, and levels 8-10 play as usual from the start
    game.startedTime = 0;
    for (const rule of ["noGunMelee", "standoffIgnore", "moodPassive"] as const) {
        expect(prob.p(rule)).toBe(probAt(rule, 5));
    }
    const high = probBot(9, "aggressive");
    high.game.startedTime = 0;
    expect(high.prob.p("pushLowEnemy")).toBeCloseTo(
        Math.min(0.95, Math.max(probAt("pushLowEnemy", 9), probAt("pushLowEnemy", 9) * 1.6)),
    );
});

test("Levels 1-7 don't get into an aggressive mood before a minute, and roll again soon after it", () => {
    const moods = (level: number, time: number) => {
        const { game, bot } = probBot(level, "aggressive");
        game.startedTime = time;
        const seen = new Set<string>();
        for (let i = 0; i < 400; i++) {
            bot.temperUntil = 0;
            bot.rollTemper();
            seen.add(bot.temper);
            if (time < CALM_MOOD_UNTIL && level <= 7) {
                expect(bot.temperUntil - bot.comms.time).toBeLessThanOrEqual(CALM_MOOD_UNTIL - time + 15);
            }
        }
        return seen;
    };
    for (const level of [1, 5, 7]) {
        expect(moods(level, 0).has("aggressive")).toBe(false);
        expect(moods(level, 50).has("aggressive")).toBe(false);
        expect(moods(level, 60).has("aggressive")).toBe(true);
    }
    expect(moods(8, 0).has("aggressive")).toBe(true);
    expect(moods(10, 10).has("aggressive")).toBe(true);
});

test("In the first minute levels 1-7 also chase and hunt less, loot more and leave more fights be", () => {
    const scores = () => new Map([["hunt", 40], ["chase", 40], ["loot", 40]]);
    const weighAt = (prob: any, game: any, time: number) => {
        game.startedTime = time;
        const s = scores();
        prob.weigh(s);
        return { s, pass: prob.passAdd() };
    };
    for (const archetype of ["aggressive", "tactical"] as const) {
        const { game, prob } = probBot(5, archetype);
        const early = weighAt(prob, game, 0);
        const late = weighAt(prob, game, 100);
        expect(early.s.get("hunt")!).toBeLessThan(late.s.get("hunt")!);
        expect(early.s.get("chase")!).toBeLessThan(late.s.get("chase")!);
        expect(early.s.get("loot")!).toBeGreaterThan(late.s.get("loot")!);
        expect(early.pass).toBeGreaterThan(late.pass + 25);
        // an aggressive bot still leans to fights, just less: it lets them go like a tactical one does later
        if (archetype === "aggressive") expect(early.pass).toBeGreaterThan(0);
    }
    const high = probBot(9, "aggressive");
    const early = weighAt(high.prob, high.game, 0);
    const late = weighAt(high.prob, high.game, 100);
    expect(early.s).toEqual(late.s);
    expect(early.pass).toBe(late.pass);
});
