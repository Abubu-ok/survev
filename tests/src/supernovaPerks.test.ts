import { expect, test } from "vitest";
import type { MapDefKey } from "../../shared/defs/mapDefs.ts";
import { GameConfig, TeamMode } from "../../shared/gameConfig.ts";
import { v2 } from "../../shared/utils/v2.ts";
import { createGame } from "./gameTestHelpers.ts";
import "./testHelpers.ts";

/** a red side of `count` people against one blue, with joining closed so the last-two promotion can happen */
function setup(map: MapDefKey, count: number, optIn = false) {
    const game = createGame(TeamMode.Squad, map);
    const [red, blue] = game.playerBarn.teams;
    const mid = v2.create(game.map.width / 2, game.map.height / 2);
    const reds = Array.from(
        { length: count },
        (_, i) => game.playerBarn.addTestPlayer({ team: red, pos: v2.add(mid, v2.create(-40, i * 4)) }),
    );
    for (const p of reds) p.paramedicRole = optIn;
    const enemy = game.playerBarn.addTestPlayer({ team: blue, pos: v2.add(mid, v2.create(40, 0)) });
    Object.defineProperty(game, "canJoin", { get: () => false });
    return { game, red, reds, enemy };
}

test("On Potato 50v50 one of the last two is the Hyperpowered Lone Survivr", () => {
    for (let i = 0; i < 10; i++) {
        const { red, reds } = setup("faction_potato", 2);
        red.checkAndApplyLastMan();
        expect(reds.map((p) => p.role).sort()).toEqual(["last_man", "last_man_hyperpowered"]);
        const hyper = reds.find((p) => p.role === "last_man_hyperpowered")!;
        expect(hyper.hasPerk("hyperpowered")).toBe(true);
        expect(hyper.health).toBe(100);
    }
});

test("With a Lone Nukr, the other one is the Hyperpowered Lone Survivr", () => {
    const { red, reds } = setup("faction_potato", 2, true);
    red.checkAndApplyLastMan();
    expect(reds.map((p) => p.role).sort()).toEqual(["last_man_hyperpowered", "lone_nukr"]);
});

test("Other faction maps keep the plain Lone Survivr", () => {
    const { red, reds } = setup("test_faction", 2);
    red.checkAndApplyLastMan();
    expect(reds.map((p) => p.role)).toEqual(["last_man", "last_man"]);
});

test("Bloodlust heals on a kill, only for the player who has it", () => {
    for (const has of [true, false]) {
        const { reds, enemy } = setup("test_faction", 3);
        const shooter = reds[0];
        if (has) shooter.addPerk("bloodlust");
        shooter.health = 50;
        enemy.kill({ amount: 999, damageType: GameConfig.DamageType.Player, source: shooter, dir: v2.create(1, 0) });
        expect(shooter.health).toBe(has ? 80 : 50);
    }
});
