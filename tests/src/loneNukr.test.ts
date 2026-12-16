import { expect, test } from "vitest";
import { GameConfig, TeamMode } from "../../shared/gameConfig.ts";
import { v2 } from "../../shared/utils/v2.ts";
import { createGame } from "./gameTestHelpers.ts";
import "./testHelpers.ts";

/**
 * a red side of `count` people against one blue, with joining closed so the last-two promotion can happen.
 * `optIn`: whether the red players ticked "Paramedic + Nukr" on the home page
 */
function setup(count: number, optIn = true) {
    const game = createGame(TeamMode.Squad, "test_faction");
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

test("The last two on a side become one Lone Survivr and one Lone Nukr, either way round", () => {
    let firstIsNukr = 0;
    const runs = 40;
    for (let i = 0; i < runs; i++) {
        const { red, reds } = setup(2);
        red.checkAndApplyLastMan();
        expect(reds.map((p) => p.role).sort()).toEqual(["last_man", "lone_nukr"]);
        if (reds[0].role === "lone_nukr") firstIsNukr++;
    }
    expect(firstIsNukr).toBeGreaterThan(5);
    expect(firstIsNukr).toBeLessThan(runs - 5);
});

test("With the option off, both of the last two are Lone Survivrs, bots included", () => {
    for (const bot of [false, true]) {
        for (let i = 0; i < 10; i++) {
            const { red, reds } = setup(2, false);
            for (const p of reds) p.bot = bot;
            red.checkAndApplyLastMan();
            expect(reds.map((p) => p.role)).toEqual(["last_man", "last_man"]);
        }
    }
});

test("Someone who didn't opt in is never the Lone Nukr, even as a grenadier", () => {
    for (let i = 0; i < 10; i++) {
        const { red, reds } = setup(2);
        reds[0].paramedicRole = false;
        reds[0].promoteToRole("grenadier");
        red.checkAndApplyLastMan();
        expect(reds.map((p) => p.role)).toEqual(["last_man", "lone_nukr"]);
    }
});

test("Bots can be the Lone Nukr once anyone in the match opted in", () => {
    const { red, reds, enemy } = setup(2, false);
    for (const p of reds) p.bot = true;
    enemy.paramedicRole = true;
    red.checkAndApplyLastMan();
    expect(reds.map((p) => p.role).sort()).toEqual(["last_man", "lone_nukr"]);
});

test("A grenadier among the last two is always the Lone Nukr", () => {
    for (let i = 0; i < 10; i++) {
        const { red, reds } = setup(2);
        reds[1].promoteToRole("grenadier");
        red.checkAndApplyLastMan();
        expect(reds.map((p) => p.role)).toEqual(["last_man", "lone_nukr"]);
    }
});

test("Someone left all alone is the Lone Survivr, and three left are nothing yet", () => {
    const alone = setup(1);
    alone.red.checkAndApplyLastMan();
    expect(alone.reds[0].role).toBe("last_man");

    const three = setup(3);
    three.red.checkAndApplyLastMan();
    expect(three.reds.map((p) => p.role)).toEqual(["", "", ""]);
});

test("Lone Nukr kit: four explosives perks and Windwalk, a USAS, full health, and no Ironskin", () => {
    const { reds } = setup(2);
    const nukr = reds[0];
    nukr.health = 20;
    nukr.promoteToRole("lone_nukr");
    expect(nukr.perks.map((p) => p.type).sort()).toEqual(["amped_explosives", "fabricate", "flak_jacket", "takedown", "windwalk"]);
    expect(nukr.weapons[GameConfig.WeaponSlot.Secondary].type).toBe("usas");
    expect(nukr.weapons[GameConfig.WeaponSlot.Throwable].type).toBe("mirv");
    expect(nukr.helmet).toBe("helmet04_lone_nukr_red");
    expect(nukr.health).toBe(100);
    expect(nukr.boost).toBe(100);
});

test("Explosives beat the Lone Survivr, bullets beat the Lone Nukr", () => {
    const { reds, enemy } = setup(2);
    const [survivr, nukr] = reds;
    survivr.promoteToRole("last_man");
    nukr.promoteToRole("lone_nukr");
    const hit = (p: typeof nukr, isExplosion: boolean) => {
        p.health = 100;
        p.damage({
            amount: 40,
            damageType: GameConfig.DamageType.Player,
            dir: v2.create(1, 0),
            source: enemy,
            isExplosion,
        });
        return 100 - p.health;
    };
    expect(hit(nukr, true)).toBeLessThan(hit(survivr, true));
    expect(hit(survivr, false)).toBeLessThan(hit(nukr, false));
});

test("Cast Ironskin blocks less of a Lone Nukr's blast than of anyone else's, and bullets as usual", () => {
    const { reds, enemy } = setup(1);
    const survivr = reds[0];
    survivr.promoteToRole("last_man");
    const hit = (isExplosion: boolean) => {
        survivr.health = 100;
        survivr.damage({
            amount: 40,
            damageType: GameConfig.DamageType.Player,
            dir: v2.create(1, 0),
            source: enemy,
            isExplosion,
        });
        return 100 - survivr.health;
    };
    const blast = hit(true);
    const bullet = hit(false);
    enemy.promoteToRole("lone_nukr");
    expect(hit(true)).toBeGreaterThan(blast * 1.2);
    expect(hit(false)).toBeCloseTo(bullet, 3);
});

test("Only a Lone Nukr's explosions shake the screen harder", () => {
    const { game, reds } = setup(2);
    const [survivr, nukr] = reds;
    survivr.promoteToRole("last_man");
    nukr.promoteToRole("lone_nukr");
    for (const source of [survivr, nukr]) {
        game.explosionBarn.addExplosion("explosion_frag", source.pos, 0, {
            damageType: GameConfig.DamageType.Player,
            source,
        });
    }
    expect(game.explosionBarn.newExplosions.map((e) => e.quake)).toEqual([false, true]);
});
