import { expect, test } from "vitest";
import { OfflineBotManager } from "../../client/src/offline/offlineBots.ts";
import { probAt, reviveGear } from "../../client/src/offline/probabilityBots.ts";
import type { Player } from "../../server/src/game/objects/player.ts";
import type { GunDef } from "../../shared/defs/gameObjects/gunDefs.ts";
import { GameObjectDefs } from "../../shared/defs/register.ts";
import { GameConfig, TeamMode } from "../../shared/gameConfig.ts";
import { v2 } from "../../shared/utils/v2.ts";
import { createGame } from "./gameTestHelpers.ts";
import "./testHelpers.ts";

const { WeaponSlot } = GameConfig;

function gunDef(type: string): GunDef {
    return GameObjectDefs.typeToDef(type, "gun") as GunDef;
}

function place(player: Player, x: number, y: number) {
    player.pos = v2.create(x, y);
    player.layer = 0;
    player.game.grid.updateObject(player);
}

/** A level `level` probability bot in a squad, with a knocked teammate next to it. */
function squadBot(level = 5) {
    const game = createGame(TeamMode.Squad, "test_normal");
    const bots = new OfflineBotManager(game, level);
    bots.probability = true;
    bots.addBot("Bot", level, { style: "balanced" });
    const bot = bots.bots[0] as any;
    const p: Player = bot.player;
    p.bot = true;
    const { width, height } = game.map;
    place(p, width / 2, height / 2);
    const down = game.playerBarn.addTestPlayer({ group: p.group });
    place(down, p.pos.x + 6, p.pos.y);
    down.downed = true;
    return { game, bots, bot, p, down, prob: bot.prob };
}

function arm(p: Player, guns: string[], armor = 0) {
    p.weaponManager.setWeapon(WeaponSlot.Primary, "", 0);
    p.weaponManager.setWeapon(WeaponSlot.Secondary, "", 0);
    guns.forEach((g, i) => {
        p.weaponManager.setWeapon(i === 0 ? WeaponSlot.Primary : WeaponSlot.Secondary, g, 30);
    });
    p.invManager.set("9mm", 120);
    p.invManager.set("762mm", 120);
    p.helmet = armor ? `helmet0${armor}` : "";
    p.chest = armor ? `chest0${armor}` : "";
}

test("Probability bots go for a knocked teammate by their gear: 30% with bad loot, 60% with mid loot, always well geared", () => {
    const { p, down, prob } = squadBot();
    expect(reviveGear(p)).toBe("bad");
    arm(p, ["mp5"]);
    expect(reviveGear(p)).toBe("bad");
    arm(p, ["mp5"], 1);
    expect(reviveGear(p)).toBe("mid");
    arm(p, ["mp5", "ak47"]);
    expect(reviveGear(p)).toBe("mid");
    arm(p, ["mp5"], 2);
    expect(reviveGear(p)).toBe("good");

    // (the user's numbers are the level 4-5 ones; better bots help more)
    expect(probAt("reviveBadLoot", 4.5)).toBeCloseTo(0.3);
    expect(probAt("reviveMidLoot", 4.5)).toBeCloseTo(0.6);
    for (const rule of ["reviveBadLoot", "reviveMidLoot"] as const) {
        expect(probAt(rule, 1)).toBeLessThan(probAt(rule, 5));
        expect(probAt(rule, 5)).toBeLessThan(probAt(rule, 10));
    }

    // rolled once per knock, at about the rule's rate
    const rate = (gear: () => void, n = 600) => {
        gear();
        let yes = 0;
        for (let i = 0; i < n; i++) {
            prob.knocks.clear();
            if (prob.mayRevive(down)) yes++;
        }
        return yes / n;
    };
    const bad = rate(() => arm(p, ["mp5"]));
    expect(bad).toBeGreaterThan(prob.p("reviveBadLoot") - 0.08);
    expect(bad).toBeLessThan(prob.p("reviveBadLoot") + 0.08);
    const mid = rate(() => arm(p, ["mp5"], 1));
    expect(mid).toBeGreaterThan(prob.p("reviveMidLoot") - 0.08);
    expect(mid).toBeLessThan(prob.p("reviveMidLoot") + 0.08);
    expect(rate(() => arm(p, ["mp5"], 2), 50)).toBe(1);
    // the same knock keeps its roll
    arm(p, ["mp5"]);
    prob.knocks.clear();
    const first = prob.mayRevive(down);
    for (let i = 0; i < 20; i++) expect(prob.mayRevive(down)).toBe(first);
});

test("A probability bot that rolled no for a knock doesn't go for them", () => {
    const { bot, down, prob } = squadBot();
    prob.p = () => 0;
    bot.pickReviveTarget();
    expect(bot.reviveTarget).toBeUndefined();
    // picked up and knocked again: a new roll
    down.downed = false;
    prob.think();
    down.downed = true;
    prob.p = () => 1;
    bot.pickReviveTarget();
    expect(bot.reviveTarget).toBe(down);
});

test("Probability bots don't run into danger for a revive: shot in the open, enemies nobody's on, low health, the gas", () => {
    const { game, bot, p, down, prob } = squadBot();
    prob.p = () => 1;
    const now = () => bot.comms.time;
    bot.hurtAt = -Infinity;
    expect(prob.reviveDanger(down)).toBe(false);

    // an enemy 15 units from the knock that nobody is fighting: no
    const enemy = game.playerBarn.addTestPlayer({});
    place(enemy, down.pos.x + 15, down.pos.y);
    bot.comms.report(p, enemy);
    expect(prob.reviveDanger(down)).toBe(true);
    // a teammate is on them: go
    const mate = game.playerBarn.addTestPlayer({ group: p.group });
    place(mate, enemy.pos.x, enemy.pos.y + 6);
    expect(bot.groupmates()).toContain(mate);
    expect(prob.reviveDanger(down)).toBe(false);
    // ...but not with the enemy right on top of us
    place(enemy, p.pos.x + 5, p.pos.y);
    place(mate, enemy.pos.x, enemy.pos.y + 4);
    bot.comms.report(p, enemy);
    expect(prob.reviveDanger(down)).toBe(true);
    // enemy gone
    enemy.dead = true;
    expect(prob.reviveDanger(down)).toBe(false);

    // just shot by someone who can see us: no; by someone who can't (a wall between us): go
    const shooter = game.playerBarn.addTestPlayer({});
    place(shooter, p.pos.x - 60, p.pos.y);
    p.lastDamagedBy = shooter;
    bot.hurtAt = now();
    expect(prob.reviveDanger(down)).toBe(true);
    const wall = game.map.genObstacle("stone_01", v2.create(p.pos.x - 30, p.pos.y), 0, 0, 1);
    expect(bot.hasLineOfSight(shooter.pos)).toBe(false);
    expect(prob.reviveDanger(down)).toBe(false);
    wall.dead = true;
    bot.hurtAt = -Infinity;

    // nearly dead with an enemy about (40 units off): heal first
    const far = game.playerBarn.addTestPlayer({});
    place(far, p.pos.x, p.pos.y + 40);
    bot.comms.report(p, far);
    p.health = 15;
    expect(prob.reviveDanger(down)).toBe(true);
    p.health = 100;
    expect(prob.reviveDanger(down)).toBe(false);

    // lying in a gas that would kill us on the way and during the revive
    const gas = game.gas as any;
    const inGas = gas.isInGas;
    const dmg = gas.damage;
    gas.isInGas = (pos: any) => v2.distance(pos, down.pos) < 1;
    gas.damage = 7.5;
    p.health = 60;
    expect(prob.reviveDanger(down)).toBe(true);
    gas.damage = 1.4;
    expect(prob.reviveDanger(down)).toBe(false);
    gas.isInGas = inGas;
    gas.damage = dmg;
});

test("Probability bots driven off a revive wait before going back, and give up on that knock after two tries", () => {
    const { game, bot, p, down, prob } = squadBot();
    prob.p = () => 1;
    bot.reviveTarget = down;
    bot.intent = "revive";
    expect(prob.mayRevive(down)).toBe(true);
    // shot on the way there
    const shooter = game.playerBarn.addTestPlayer({});
    place(shooter, p.pos.x - 30, p.pos.y);
    p.lastDamagedBy = shooter;
    bot.hurtAt = bot.comms.time;
    expect(prob.reviveDanger(down)).toBe(true);
    expect(prob.knocks.get(down).fails).toBe(1);
    expect(prob.mayRevive(down)).toBe(false);
    // (asked again the same moment: still one try)
    prob.reviveDanger(down);
    expect(prob.knocks.get(down).fails).toBe(1);
    // a while later: back for them
    prob.knocks.get(down).retryAt = bot.comms.time;
    expect(prob.mayRevive(down)).toBe(true);
    // driven off again: that's it for this knock
    bot.hurtAt = bot.comms.time;
    prob.reviveDanger(down);
    prob.knocks.get(down).retryAt = bot.comms.time;
    expect(prob.mayRevive(down)).toBe(false);
    bot.pickReviveTarget();
    expect(bot.reviveTarget).toBeUndefined();
    // not on the way (doing something else): doesn't count
    const other = squadBot();
    other.prob.p = () => 1;
    other.prob.mayRevive(other.down);
    other.bot.intent = "loot";
    other.bot.hurtAt = other.bot.comms.time;
    other.p.lastDamagedBy = other.game.playerBarn.addTestPlayer({});
    place(other.p.lastDamagedBy!, other.p.pos.x + 30, other.p.pos.y);
    other.prob.reviveDanger(other.down);
    expect(other.prob.knocks.get(other.down).fails).toBe(0);
});

/** A probability bot with an AK and an enemy who just ducked behind `type`. */
function hiding(type: string, gun = "ak47", ammo = 30, spare = 120, distance = 16) {
    const game = createGame(TeamMode.Solo, "test_normal");
    const bots = new OfflineBotManager(game, 5);
    bots.probability = true;
    bots.addBot("Bot", 5, { style: "balanced" });
    const bot = bots.bots[0] as any;
    const p: Player = bot.player;
    p.bot = true;
    const { width, height } = game.map;
    place(p, width / 2, height / 2);
    p.weaponManager.setWeapon(WeaponSlot.Primary, gun, ammo);
    p.weaponManager.setCurWeapIndex(WeaponSlot.Primary);
    p.invManager.set("762mm", spare);
    p.invManager.set("12gauge", spare);
    const enemy = game.playerBarn.addTestPlayer({});
    place(enemy, p.pos.x + distance + 2.5, p.pos.y);
    const obj = game.map.genObstacle(type, v2.create(p.pos.x + distance, p.pos.y), 0, 0, 1);
    bot.target = enemy;
    bot.targetVisible = false;
    bot.lastSeenPos = v2.copy(enemy.pos);
    bot.lastSeenAt = bot.comms.time;
    bot.prob.p = () => 1;
    // (a passive bot keeps out of fights for the first few minutes)
    bot.prob.archetype = "tactical";
    return { game, bots, bot, p, enemy, obj, prob: bot.prob };
}

test("Probability bots shoot open breakable cover an enemy hides behind (80% at level 4-5, more for better bots)", () => {
    expect(probAt("breakCover", 4.5)).toBeCloseTo(0.8);
    expect(probAt("breakCover", 1)).toBeLessThan(probAt("breakCover", 10));

    const { game, bots, bot, enemy, obj, prob } = hiding("crate_01");
    expect(bot.hasLineOfSight(enemy.pos)).toBe(false);
    expect(prob.coverToBreak(enemy, gunDef("ak47"))).toBe(obj);
    // and actually does it: the crate breaks within a few seconds
    const start = obj.health;
    for (let i = 0; i < 150 && !obj.dead; i++) {
        bot.lastSeenAt = bot.comms.time;
        bot.targetVisible = false;
        bots.update(1 / 30);
        game.update(1 / 30);
    }
    expect(obj.health).toBeLessThan(start);
    expect(obj.dead).toBe(true);

    // rolled no: leaves it
    const no = hiding("crate_01");
    no.prob.p = () => 0;
    expect(no.prob.coverToBreak(no.enemy, gunDef("ak47"))).toBeUndefined();
    // they've moved off since we saw them: nothing to shoot at
    const moved = hiding("crate_01");
    moved.bot.lastSeenPos = v2.add(moved.enemy.pos, v2.create(0, 10));
    expect(moved.prob.coverToBreak(moved.enemy, gunDef("ak47"))).toBeUndefined();
});

test("...but not without the ammo to break it, not plated cover, and never a barrel close enough to blow us up", () => {
    // a stone takes far more than a few bullets... a whole magazine and a half at most
    const stone = hiding("stone_01", "ak47", 2, 0);
    expect(stone.prob.coverToBreak(stone.enemy, gunDef("ak47"))).toBeUndefined();
    // no ammo at all
    const dry = hiding("crate_01", "ak47", 0, 0);
    expect(dry.prob.coverToBreak(dry.enemy, gunDef("ak47"))).toBeUndefined();
    // an explosive barrel right next to us: no; far enough off: yes
    const close = hiding("barrel_01", "ak47", 30, 120, 6);
    expect(close.prob.coverToBreak(close.enemy, gunDef("ak47"))).toBeUndefined();
    const far = hiding("barrel_01", "ak47", 30, 120, 22);
    expect(far.prob.coverToBreak(far.enemy, gunDef("ak47"))).toBe(far.obj);
    // something else behind it still hides them
    const two = hiding("crate_01");
    two.game.map.genObstacle("stone_01", v2.create(two.p.pos.x + 8, two.p.pos.y), 0, 0, 1);
    expect(two.prob.coverToBreak(two.enemy, gunDef("ak47"))).toBeUndefined();
});
