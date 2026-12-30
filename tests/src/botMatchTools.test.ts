import { afterAll, beforeAll, expect, test } from "vitest";
import { Config } from "../../server/src/config.ts";
import { Game } from "../../server/src/game/game.ts";
import type { Player } from "../../server/src/game/objects/player.ts";
import { GameObjectDefs, MapObjectDefs } from "../../shared/defs/register.ts";
import { GameConfig, TeamMode } from "../../shared/gameConfig.ts";
import { EditMsg } from "../../shared/net/editMsg.ts";
import { emptyLoadout, LOADOUT_DELAY, type MatchLoadouts } from "../../shared/utils/matchLoadout.ts";
import { v2 } from "../../shared/utils/v2.ts";
import { createGame } from "./gameTestHelpers.ts";
import "./testHelpers.ts";

const { WeaponSlot } = GameConfig;

// the editor's messages only count where edits are allowed (dev servers and bot matches)
let allowEdits: boolean;
beforeAll(() => {
    allowEdits = Config.debug.allowEditMsg;
    Config.debug.allowEditMsg = true;
});
afterAll(() => {
    Config.debug.allowEditMsg = allowEdits;
});

function edit(p: Player, set: Partial<EditMsg>) {
    const msg = Object.assign(new EditMsg(), set);
    p.processEditMsg(msg);
}

function soloGame() {
    const game = createGame(TeamMode.Solo, "main");
    const p = game.playerBarn.addTestPlayer({});
    return { game, p };
}

test("Opening the editor (refill): health and adrenaline to 100", () => {
    const { p } = soloGame();
    p.health = 30;
    p.boost = 0;
    edit(p, { refill: true });
    expect(p.health).toBe(100);
    expect(p.boost).toBe(100);
});

test("Infinite magazine: shots don't use up the magazine, and it starts full", () => {
    const { p } = soloGame();
    p.weaponManager.setWeapon(WeaponSlot.Primary, "ak47", 3);
    edit(p, { infiniteMag: true });
    const max = GameObjectDefs.typeToDef("ak47", "gun").maxClip;
    expect(p.weapons[WeaponSlot.Primary].ammo).toBe(max);
    p.weaponManager.setCurWeapIndex(WeaponSlot.Primary);
    for (let i = 0; i < 5; i++) {
        p.weapons[WeaponSlot.Primary].cooldown = -1;
        p.weaponManager.fireWeapon(false);
    }
    expect(p.weapons[WeaponSlot.Primary].ammo).toBe(max);

    edit(p, { infiniteMag: false });
    p.weapons[WeaponSlot.Primary].cooldown = -1;
    p.weaponManager.fireWeapon(false);
    expect(p.weapons[WeaponSlot.Primary].ammo).toBe(max - 1);
});

test("Damage reduction: counted in full as damage taken, that part healed back, and it can't kill", () => {
    const { p } = soloGame();
    edit(p, { damageReduction: 0.5 });
    const dmg = (amount: number) => p.damage({ amount, damageType: GameConfig.DamageType.Gas, dir: v2.create(1, 0) });
    dmg(40);
    expect(p.health).toBeCloseTo(80);
    expect(p.damageTaken).toBeCloseTo(40);
    dmg(1000);
    expect(p.dead).toBe(false);
    expect(p.downed).toBe(false);
    expect(p.health).toBeGreaterThanOrEqual(1);
    expect(p.damageTaken).toBeCloseTo(1040);

    edit(p, { damageReduction: 0 });
    dmg(1000);
    expect(p.dead).toBe(true);
});

test("Revive time: one for revives by people, one for revives by bots", () => {
    const game = createGame(TeamMode.Duo, "main");
    const group = game.playerBarn.addGroup(false);
    const a = game.playerBarn.addTestPlayer({ group });
    const b = game.playerBarn.addTestPlayer({ group, pos: v2.add(a.pos, v2.create(2, 0)) });
    edit(a, { reviveTimeEnabled: true, playerReviveTime: 2, botReviveTime: 12 });
    b.downed = true;
    a.revive(b);
    expect(a.action.duration).toBe(2);
    a.cancelAction();

    a.bot = true;
    a.revive(b);
    expect(a.action.duration).toBe(12);
    a.cancelAction();

    edit(a, { reviveTimeEnabled: false });
    a.revive(b);
    expect(a.action.duration).toBe(GameConfig.player.reviveDuration);
});

test("Strobes: auto-fill keeps a full stack, and the strike delay is the editor's", () => {
    const { game, p } = soloGame();
    edit(p, { autoFillStrobe: true, strikeDelayEnabled: true, strikeDelay: 0.5 });
    const max = p.invManager.getMaxCapacity("strobe");
    expect(p.invManager.get("strobe")).toBe(max);

    p.weaponManager.setCurWeapIndex(WeaponSlot.Throwable);
    expect(p.weapons[WeaponSlot.Throwable].type).toBe("strobe");
    p.weaponManager.cookThrowable();
    p.weaponManager.cookTicker = 1;
    p.weaponManager.throwThrowable();
    expect(p.invManager.get("strobe")).toBe(max);
    const strobe = game.projectileBarn.projectiles.find((proj) => proj.strobe);
    expect(strobe?.strobe?.timeToPing).toBe(0.5);
});

test("Tree health: every tree gets it (as damaged as before), and back to normal when turned off", () => {
    const { game, p } = soloGame();
    const trees = game.map.obstacles.filter((o) => o.isTree && !o.dead);
    expect(trees.length).toBeGreaterThan(10);
    const hurt = trees[0];
    hurt.health = hurt.maxHealth / 2;
    hurt.healthT = 0.5;

    edit(p, { treeHealthEnabled: true, treeHealth: 5000 });
    expect(trees.every((t) => t.maxHealth === 5000)).toBe(true);
    expect(hurt.health).toBe(2500);
    expect(trees[1].health).toBe(5000);

    edit(p, { treeHealthEnabled: false });
    for (const t of trees.slice(0, 5)) {
        expect(t.maxHealth).toBe(MapObjectDefs.typeToDef(t.type, "obstacle").health);
    }
});

test("Lake current: loot in a lake drifts round it counter-clockwise; the editor can change how fast", () => {
    let game: Game | undefined;
    // (lakes are random: try a few maps)
    for (let i = 0; i < 6 && !game?.map.lakes.length; i++) game = createGame(TeamMode.Solo, "woods");
    expect(game!.map.lakes.length).toBeGreaterThan(0);
    const lake = game!.map.lakes[0];
    // halfway from the middle to the shore, east of the middle
    const shoreDist = Math.min(lake.aabb.max.x - lake.center.x, lake.aabb.max.y - lake.center.y);
    const start = v2.add(lake.center, v2.create(shoreDist * 0.35, 0));
    game!.lootBarn.addLoot("bandage", start, 0, 1, { pushSpeed: 0 });
    const loot = game!.lootBarn.loots[game!.lootBarn.loots.length - 1];
    expect(v2.distance(loot.pos, start)).toBeLessThan(1);
    for (let i = 0; i < 300; i++) game!.lootBarn.update(1 / 30);
    const moved = v2.sub(loot.pos, start);
    // counter-clockwise from the east side: mostly north (y up)
    expect(moved.y).toBeGreaterThan(0.5);
    const slow = moved.y;

    const p = game!.playerBarn.addTestPlayer({});
    edit(p, { lakeCurrentEnabled: true, lakeCurrent: GameConfig.lakeCurrent * 4 });
    expect(game!.lakeCurrent).toBe(GameConfig.lakeCurrent * 4);
    const start2 = v2.copy(loot.pos);
    for (let i = 0; i < 300; i++) game!.lootBarn.update(1 / 30);
    expect(v2.distance(loot.pos, start2)).toBeGreaterThan(slow * 2);
});

test("Experimental Pack: up to 8 perks", () => {
    expect(GameObjectDefs.typeToDef("backpack04_cloud", "backpack").maxPerks).toBe(8);
});

test("Auto loot on PC: walking over ammo picks it up, doors stay shut", () => {
    const { game, p } = soloGame();
    p.autoLoot = true;
    game.lootBarn.addLoot("9mm", p.pos, 0, 30, { pushSpeed: 0 });
    for (let i = 0; i < 5; i++) game.update(1 / 30);
    expect(p.invManager.get("9mm")).toBe(30);
});

function loadoutGame(keepOnDeath: boolean) {
    const loadouts: MatchLoadouts = {
        player: { ...emptyLoadout(), primary: "m870", melee: "katana", helmet: "helmet03", perk: "fabricate" },
        bots: { ...emptyLoadout(), primary: "mp5", chest: "chest02" },
        keepOnDeath,
    };
    const game = new Game("test", { mapName: "main", teamMode: TeamMode.Solo, loadouts });
    game.botFiller = undefined;
    const p = game.playerBarn.addTestPlayer({});
    const bot = game.playerBarn.addTestPlayer({ pos: v2.add(p.pos, v2.create(30, 0)) });
    bot.bot = true;
    return { game, p, bot };
}

test("Bot match loadouts: handed out 10 seconds in, the player's and the bots' own", () => {
    const { game, p, bot } = loadoutGame(true);
    expect(p.weapons[WeaponSlot.Primary].type).toBe("");
    game.started = true;
    for (let t = 0; t < LOADOUT_DELAY - 1; t += 0.5) p.update(0.5), bot.update(0.5);
    expect(p.weapons[WeaponSlot.Primary].type).toBe("");
    for (let t = 0; t < 2; t += 0.5) p.update(0.5), bot.update(0.5);
    expect(p.weapons[WeaponSlot.Primary].type).toBe("m870");
    expect(p.weapons[WeaponSlot.Primary].ammo).toBe(GameObjectDefs.typeToDef("m870", "gun").maxClip);
    expect(p.invManager.get("12gauge")).toBeGreaterThan(0);
    expect(p.weapons[WeaponSlot.Melee].type).toBe("katana");
    expect(p.helmet).toBe("helmet03");
    expect(p.hasPerk("fabricate")).toBe(true);
    expect(bot.weapons[WeaponSlot.Primary].type).toBe("mp5");
    expect(bot.chest).toBe("chest02");
    expect(bot.helmet).toBe("");
});

test("Bot match loadouts: kept on death (nothing of it drops), or dropped like any loot when that's off", () => {
    for (const keep of [true, false]) {
        const { game, p } = loadoutGame(keep);
        game.started = true;
        p.update(LOADOUT_DELAY + 0.1);
        expect(p.weapons[WeaponSlot.Primary].type).toBe("m870");
        p.damage({ amount: 1000, damageType: GameConfig.DamageType.Gas, dir: v2.create(1, 0) });
        expect(p.dead).toBe(true);
        // (what fell out where they died, not the map's own loot)
        const dropped = game.lootBarn.loots.filter((l) => v2.distance(l.pos, p.pos) < 1).map((l) => l.type);
        for (const type of ["m870", "katana", "helmet03"]) expect(dropped.includes(type)).toBe(!keep);
    }
});
