import { expect, test } from "vitest";
import { Camera } from "../../client/src/camera.ts";
import { OfflineBotManager } from "../../client/src/offline/offlineBots.ts";
import { TeamMode } from "../../shared/gameConfig.ts";
import { v2 } from "../../shared/utils/v2.ts";
import { createGame } from "./gameTestHelpers.ts";
import "./testHelpers.ts";

test("One late update barely changes how long players take to glide to their next position", () => {
    const camera = new Camera();
    for (let i = 0; i < 100; i++) camera.m_addUpdateInterval(0.03);
    const steady = camera.m_interpInterval;
    expect(steady).toBeGreaterThan(0.03);
    expect(steady).toBeLessThan(0.045);
    camera.m_addUpdateInterval(0.4);
    expect(camera.m_interpInterval).toBeLessThan(steady * 1.2);
    // really slower updates: it follows
    for (let i = 0; i < 100; i++) camera.m_addUpdateInterval(0.06);
    expect(camera.m_interpInterval).toBeGreaterThan(0.06);
});

test("In big matches bots nobody can see act less often, the ones in view every tick", () => {
    const game = createGame(TeamMode.Solo, "main");
    const mid = v2.create(game.map.width / 2, game.map.height / 2);
    game.playerBarn.addTestPlayer({ pos: v2.copy(mid), name: "Me" });
    const bots = new OfflineBotManager(game, 5);
    bots.addBots(12);
    game.started = true;
    const acted = new Map<unknown, number[]>();
    let now = 0;
    for (const [i, bot] of bots.bots.entries()) {
        const spot = v2.add(mid, i < 4 ? v2.create(10, i * 3) : v2.create(300, i * 10 - 80));
        v2.set(bot.player.pos, spot);
        bot.owedTime = 0;
        // just note when each one acts, and for how much time
        acted.set(bot, []);
        bot.update = (dt: number) => {
            acted.get(bot)!.push(now, dt);
        };
    }
    const dt = 1 / 30;
    const ticks = 60;
    const play = (budget: number) => {
        for (const list of acted.values()) list.length = 0;
        bots.eco = { step: 0.055, think: 1.5, budget, maxWait: 0.15 };
        for (let i = 0; i < ticks; i++, now += dt) bots.update(dt);
        return bots.bots.map((b) => acted.get(b)!.filter((_, i) => i % 2 === 1));
    };
    for (const budget of [1000, -1]) {
        const steps = play(budget);
        for (const [i, list] of steps.entries()) {
            if (i < 4) {
                expect(list).toHaveLength(ticks);
                continue;
            }
            // no time left for them: still never kept waiting for long
            expect(list.length).toBeLessThanOrEqual(ticks / 2);
            expect(list.length).toBeGreaterThanOrEqual(ticks / 5 - 1);
            expect(Math.max(...list)).toBeLessThan(0.15 + dt * 1.5);
            // and no time goes missing
            expect(list.reduce((a, b) => a + b, 0)).toBeGreaterThan(ticks * dt - 0.2);
        }
    }
});
