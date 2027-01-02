import { expect, test } from "vitest";
import { OfflineBotManager } from "../../client/src/offline/offlineBots.ts";
import type { Player } from "../../server/src/game/objects/player.ts";
import { GameConfig, TeamMode } from "../../shared/gameConfig.ts";
import { v2 } from "../../shared/utils/v2.ts";
import { createGame } from "./gameTestHelpers.ts";
import "./testHelpers.ts";

function place(player: Player, x: number, y: number) {
    v2.set(player.pos, v2.create(x, y));
    player.game.grid.updateObject(player);
    player.setDirty();
}

function disarm(player: Player) {
    player.weaponManager.setWeapon(GameConfig.WeaponSlot.Primary, "", 0);
    player.weaponManager.setWeapon(GameConfig.WeaponSlot.Secondary, "", 0);
    player.weaponManager.setCurWeapIndex(GameConfig.WeaponSlot.Melee);
}

test("Unarmed bots loot on instead of walking over to punch an unarmed enemy far off, and fight once they come close", () => {
    const game = createGame(TeamMode.Solo, "test_normal");
    const bots = new OfflineBotManager(game, 6);
    bots.addBot("Bot", 6, { style: "balanced" });
    const bot = bots.bots[0] as any;
    const p: Player = bot.player;
    p.bot = true;
    disarm(p);
    const enemy = game.playerBarn.addTestPlayer({});
    disarm(enemy);

    const cx = game.map.width / 2;
    const cy = game.map.height / 2;
    place(p, cx, cy);
    // a few things to pick up, a little way off from each other
    game.lootBarn.addLoot("helmet02", v2.create(cx, cy + 10), p.layer, 1, {});
    game.lootBarn.addLoot("chest02", v2.create(cx - 6, cy + 22), p.layer, 1, {});
    game.lootBarn.addLoot("backpack02", v2.create(cx - 14, cy + 30), p.layer, 1, {});

    const dt = 1 / 30;
    const intents = new Set<string>();
    for (let t = 0; t < 1.5; t += dt) {
        place(enemy, p.pos.x + 18, p.pos.y);
        bots.update(dt);
        game.update(dt);
        intents.add(bot.intent);
    }
    expect(bot.target).toBe(enemy);
    expect(bot.skipsBrawl).toBe(true);
    expect(intents.has("fight")).toBe(false);
    expect(intents.has("loot")).toBe(true);

    // now they're right there: that fight can't be walked away from
    for (let t = 0; t < 1.5; t += dt) {
        place(enemy, p.pos.x + 4, p.pos.y);
        bots.update(dt);
        game.update(dt);
    }
    expect(bot.skipsBrawl).toBe(false);
    expect(bot.intent).toBe("fight");
});

test("A bot with a gun keeps its aim on an enemy running circles around it a step away", () => {
    const game = createGame(TeamMode.Solo, "test_normal");
    const bots = new OfflineBotManager(game, 5);
    bots.addBot("Gunner", 5, { style: "balanced" });
    const bot = bots.bots[0] as any;
    // an ordinary level 5 hand (no personal quirks: a slow-turning one is the quirk doing its job)
    for (const k of Object.keys(bot.quirks)) bot.quirks[k] = 1;
    bot.setStyle("balanced");
    // (and a steady hand: the level's aim error now and then lands outside the test's cone even at a step away,
    // which is the aim error's business; this is about turning fast enough to follow them)
    bot.skill.aimError = 0;
    const p: Player = bot.player;
    p.bot = true;
    p.weaponManager.setWeapon(GameConfig.WeaponSlot.Primary, "mp5", 30);
    p.invManager.set("9mm", 120);
    p.weaponManager.setCurWeapIndex(GameConfig.WeaponSlot.Primary);
    const enemy = game.playerBarn.addTestPlayer({});
    disarm(enemy);
    // (it can't be killed: the test is about the aim)
    enemy.damage = () => {};

    const cx = game.map.width / 2;
    const cy = game.map.height / 2;
    place(p, cx, cy);
    const dt = 1 / 30;
    const rad = 2.5;
    // circling at a run: about 5 radians a second round the gunner
    const spin = 12 / rad;
    let on = 0;
    let ticks = 0;
    for (let t = 0; t < 4; t += dt) {
        const a = t * spin;
        place(enemy, p.pos.x + Math.cos(a) * rad, p.pos.y + Math.sin(a) * rad);
        bots.update(dt);
        game.update(dt);
        if (t < 1.5) continue;
        const to = v2.normalize(v2.sub(enemy.pos, p.pos));
        ticks++;
        if (v2.dot(to, bot.aimDir) > Math.cos(0.45)) on++;
    }
    expect(on / ticks).toBeGreaterThan(0.6);
});

test("Playstyles pick different guns: a rusher wants the shotgun, a marksman the sniper", () => {
    const game = createGame(TeamMode.Solo, "test_normal");
    const bots = new OfflineBotManager(game, 8);
    bots.addBot("Rusher", 8, { style: "rusher" });
    bots.addBot("Marksman", 8, { style: "marksman" });
    const cx = game.map.width / 2;
    const cy = game.map.height / 2;
    const value: Record<string, Record<string, number>> = {};
    for (const bot of bots.bots as any[]) {
        const p: Player = bot.player;
        p.weaponManager.setWeapon(GameConfig.WeaponSlot.Primary, "ak47", 30);
        for (const ammo of ["762mm", "12gauge"]) p.invManager.set(ammo as any, 60);
        value[bot.style] = {};
        for (const gun of ["spas12", "mosin"]) {
            game.lootBarn.addLoot(gun, v2.create(cx, cy), 0, 1, {});
            const loot = game.lootBarn.loots.filter((l) => l.type === gun).pop()!;
            value[bot.style][gun] = bot.lootValue(loot);
        }
    }
    expect(value.rusher.spas12).toBeGreaterThan(value.rusher.mosin);
    expect(value.marksman.mosin).toBeGreaterThan(value.marksman.spas12);
});

test("Picking fights: a survivor leaves an enemy far off who hasn't seen it be and loots on without a shot, a rusher goes for them", () => {
    const run = (style: "survivor" | "rusher") => {
        const game = createGame(TeamMode.Solo, "test_normal");
        const bots = new OfflineBotManager(game, 6);
        bots.addBot("Bot", 6, { style });
        const bot = bots.bots[0] as any;
        const p: Player = bot.player;
        p.bot = true;
        p.weaponManager.setWeapon(GameConfig.WeaponSlot.Primary, "mp5", 30);
        p.invManager.set("9mm", 120);
        const enemy = game.playerBarn.addTestPlayer({});
        enemy.weaponManager.setWeapon(GameConfig.WeaponSlot.Primary, "ak47", 30);
        enemy.damage = () => {};
        const cx = game.map.width / 2;
        const cy = game.map.height / 2;
        place(p, cx, cy);
        for (const [i, type] of ["helmet02", "chest02", "backpack02"].entries()) {
            game.lootBarn.addLoot(type, v2.create(cx - 6 * i, cy + 10 + 6 * i), p.layer, 1, {});
        }
        const intents = new Set<string>();
        let shots = 0;
        for (let t = 0; t < 1.5; t += 1 / 30) {
            // 26 units off, looking the other way
            place(enemy, p.pos.x + 26, p.pos.y);
            enemy.dir = v2.create(1, 0);
            bots.update(1 / 30);
            game.update(1 / 30);
            intents.add(bot.intent);
            if (bot.shoot) shots++;
        }
        expect(bot.target).toBe(enemy);
        return { intents, shots };
    };
    const survivor = run("survivor");
    expect(survivor.intents.has("fight")).toBe(false);
    expect(survivor.intents.has("loot")).toBe(true);
    expect(survivor.shots).toBe(0);
    const rusher = run("rusher");
    expect(rusher.intents.has("fight")).toBe(true);
    expect(rusher.shots).toBeGreaterThan(0);
});

test("Reloading close in, a bot backs off from an armed enemy instead of walking at them with its gun empty", () => {
    const game = createGame(TeamMode.Solo, "test_normal");
    const bots = new OfflineBotManager(game, 8);
    bots.addBot("Bot", 8, { style: "balanced" });
    const bot = bots.bots[0] as any;
    const p: Player = bot.player;
    p.bot = true;
    const uses = bot.uses.bind(bot);
    bot.uses = (habit: string) => habit === "reloadBackOff" || uses(habit);
    // (this is about the gun, not a choice to go in with melee)
    bot.wantsMelee = () => false;
    p.weaponManager.setWeapon(GameConfig.WeaponSlot.Primary, "mp5", 0);
    p.weaponManager.setCurWeapIndex(GameConfig.WeaponSlot.Primary, true);
    p.invManager.set("9mm", 120);
    const enemy = game.playerBarn.addTestPlayer({});
    enemy.weaponManager.setWeapon(GameConfig.WeaponSlot.Primary, "mp5", 30);
    enemy.weaponManager.setCurWeapIndex(GameConfig.WeaponSlot.Primary, true);

    const cx = game.map.width / 2;
    const cy = game.map.height / 2;
    place(p, cx, cy);
    place(enemy, cx + 7, cy);
    // already in the fight (noticing them takes its own moment: see the switching test)
    bot.target = enemy;
    bot.targetVisible = true;
    bot.intent = "fight";
    const dt = 1 / 30;
    let closest = Infinity;
    for (let t = 0; t < 1.2; t += dt) {
        bots.update(dt);
        game.update(dt);
        closest = Math.min(closest, v2.distance(p.pos, enemy.pos));
    }
    expect(bot.target).toBe(enemy);
    expect(closest).toBeGreaterThan(5);
    expect(v2.distance(p.pos, enemy.pos)).toBeGreaterThan(8);
});

test("A bot hit mid heal by an enemy it can see puts the heal away to fight back", () => {
    const game = createGame(TeamMode.Solo, "test_normal");
    const bots = new OfflineBotManager(game, 8);
    bots.addBot("Bot", 8, { style: "balanced" });
    const bot = bots.bots[0] as any;
    const p: Player = bot.player;
    const uses = bot.uses.bind(bot);
    bot.uses = (habit: string) => habit === "healCancel" || uses(habit);
    const enemy = game.playerBarn.addTestPlayer({});
    enemy.weaponManager.setWeapon(GameConfig.WeaponSlot.Primary, "mp5", 30);
    const cx = game.map.width / 2;
    const cy = game.map.height / 2;
    place(p, cx, cy);
    place(enemy, cx + 15, cy);
    p.health = 40;
    p.invManager.set("healthkit", 1);
    p.doAction("healthkit", GameConfig.Action.UseItem, 6);
    bot.target = enemy;
    bot.targetVisible = true;

    // not being hit: carry on healing
    bot.inputs = [];
    bot.pickHeal();
    expect(bot.inputs).not.toContain(GameConfig.Input.Cancel);
    // hit just now: put it away
    bot.hurtAt = bot.comms.time;
    bot.pickHeal();
    expect(bot.inputs).toContain(GameConfig.Input.Cancel);
});

test("Switching to something else takes a moment to sink in, longer at lower levels", () => {
    const reactsAfter = (level: number) => {
        const game = createGame(TeamMode.Solo, "test_normal");
        const bots = new OfflineBotManager(game, level);
        bots.addBot("Bot", level, { style: "balanced" });
        const bot = bots.bots[0] as any;
        const p: Player = bot.player;
        p.weaponManager.setWeapon(GameConfig.WeaponSlot.Primary, "mp5", 30);
        p.invManager.set("9mm", 120);
        const enemy = game.playerBarn.addTestPlayer({});
        const cx = game.map.width / 2;
        const cy = game.map.height / 2;
        place(p, cx, cy);
        place(enemy, cx + 12, cy);
        bot.intent = "wander";
        // an enemy shows up right in front of it
        bot.target = enemy;
        bot.targetVisible = true;
        bot.retreating = false;
        const start = bot.comms.time;
        for (let t = 0; t <= 2; t += 0.05) {
            bot.comms.time = start + t;
            if (bot.chooseIntent() === "fight") return t;
        }
        return Infinity;
    };
    const low: number[] = [];
    const high: number[] = [];
    for (let i = 0; i < 6; i++) {
        low.push(reactsAfter(1));
        high.push(reactsAfter(10));
    }
    // level 1: 0.7s (give or take 30%), level 10: 0.1s
    for (const t of low) expect(t).toBeGreaterThan(0.45);
    for (const t of low) expect(t).toBeLessThan(1);
    for (const t of high) expect(t).toBeLessThan(0.2);
    for (const t of high) expect(t).toBeGreaterThan(0);
});

test("Going in with melee, lower levels follow someone's sidesteps late, and the higher the level the closer they keep up", () => {
    const game = createGame(TeamMode.Solo, "test_normal");
    const bots = new OfflineBotManager(game, 5);
    const lagBehind = (level: number) => {
        const bot = bots.addBot(`L${level}`, level, { style: "balanced" }) as any;
        const target = game.playerBarn.addTestPlayer({});
        const cx = game.map.width / 2;
        const cy = game.map.height / 2;
        place(target, cx, cy);
        bot.meleeChase(target, 1 / 30);
        // they dash 5 units sideways: how far behind is where the bot runs, a third of a second later?
        place(target, cx, cy + 5);
        let pos = target.pos;
        for (let t = 0; t < 0.34; t += 1 / 30) pos = bot.meleeChase(target, 1 / 30);
        // (it catches up along the way they went, so a run in a straight line is followed the same way, just later)
        const along = v2.sub(target.pos, pos);
        expect(Math.abs(along.x)).toBeLessThan(1e-6);
        return v2.distance(pos, target.pos);
    };
    const behind = [1, 3, 5, 8, 10].map(lagBehind);
    for (let i = 1; i < behind.length; i++) expect(behind[i]).toBeLessThan(behind[i - 1]);
    // a beginner is most of the way back where they were; an expert is already there
    expect(behind[0]).toBeGreaterThan(3);
    expect(behind[4]).toBeLessThan(0.1);
});
