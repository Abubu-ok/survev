import { expect, test } from "vitest";
import { OfflineBotManager, rallyDelayAt } from "../../client/src/offline/offlineBots.ts";
import type { Player } from "../../server/src/game/objects/player.ts";
import { PerkProperties } from "../../shared/defs/gameObjects/perkDefs.ts";
import { GameObjectDefs, MapObjectDefs } from "../../shared/defs/register.ts";
import { GameConfig, TeamMode } from "../../shared/gameConfig.ts";
import { v2 } from "../../shared/utils/v2.ts";
import { createGame } from "./gameTestHelpers.ts";
import "./testHelpers.ts";

const { WeaponSlot } = GameConfig;

function setup() {
    const game = createGame(TeamMode.Squad, "test_faction");
    const [red, blue] = game.playerBarn.teams;
    const cx = game.map.width / 2;
    const cy = game.map.height / 2;
    const flagMan = game.playerBarn.addTestPlayer({ team: red, pos: v2.create(cx, cy) });
    const mate = game.playerBarn.addTestPlayer({ team: red, pos: v2.create(cx + 10, cy) });
    const farMate = game.playerBarn.addTestPlayer({ team: red, pos: v2.create(cx + 60, cy) });
    const enemy = game.playerBarn.addTestPlayer({ team: blue, pos: v2.create(cx - 6, cy) });
    flagMan.promoteToRole("flag_man");
    return { game, flagMan, mate, farMate, enemy };
}

/** One swing of whatever melee they hold (as if they clicked once). */
function swing(p: Player) {
    p.weaponManager.setCurWeapIndex(WeaponSlot.Melee);
    p.weapons[WeaponSlot.Melee].cooldown = -1;
    p.animType = GameConfig.Anim.None;
    p.shootStart = true;
    p.weaponManager.meleeUpdate(0.01);
    p.shootStart = false;
}

test("Flag Man: a team-coloured flag (a naginata) that can't be dropped or swapped, and the two perks", () => {
    const { flagMan } = setup();
    expect(flagMan.role).toBe("flag_man");
    expect(flagMan.weapons[WeaponSlot.Melee].type).toBe("flag_red");
    expect(GameObjectDefs.typeToDef("flag_red", "melee").baseType).toBe("naginata");
    expect(flagMan.hasPerk("rally")).toBe(true);
    expect(flagMan.hasPerk("planted_flag")).toBe(true);

    flagMan.weaponManager.dropMelee();
    expect(flagMan.weapons[WeaponSlot.Melee].type).toBe("flag_red");
});

test("Flag Man with the flag out: faster than anyone with no adrenaline, slower than anyone at full, fastest at full", () => {
    const { flagMan, mate } = setup();
    mate.weaponManager.setWeapon(WeaponSlot.Melee, "naginata", 0);
    const speedOf = (p: Player, boost: number) => {
        p.weaponManager.setCurWeapIndex(WeaponSlot.Melee);
        p.boost = boost;
        p.recalculateSpeed(false, false);
        return p.speed;
    };
    const plain = speedOf(mate, 0);
    const plainFull = speedOf(mate, 100);
    const flag = speedOf(flagMan, 0);
    const flagFull = speedOf(flagMan, 100);
    expect(flag).toBeGreaterThan(plain);
    expect(flag).toBeLessThan(plainFull);
    expect(flagFull).toBeGreaterThan(plainFull);
    // (but not by much)
    expect(flagFull / plainFull).toBeLessThan(1.1);
});

test("Rally: a swing of the flag speeds up nearby allies' swings and gun fire by 1.25x for 8 seconds, every 14", () => {
    const { game, flagMan, mate, farMate, enemy } = setup();
    const props = PerkProperties.rally;
    expect(props.attackSpeedMult).toBe(1.25);
    expect(props.duration).toBe(8);
    expect(props.cooldown).toBe(14);

    mate.boost = 10;
    swing(flagMan);
    // and 20 adrenaline each
    expect(mate.boost).toBe(10 + props.boost);
    expect(farMate.boost).toBe(0);
    expect(enemy.boost).toBe(0);
    // the rally shows over the Flag Man's head too, not only over the allies'
    const rallied = game.playerBarn.emotes.filter((e) => e.type === "emote_flag_rally_red").map((e) => e.playerId);
    expect(rallied).toContain(flagMan.__id);
    expect(rallied).toContain(mate.__id);
    expect(flagMan.rallyCooldown).toBe(props.cooldown);
    expect(mate.rallyTicker).toBe(props.duration);
    expect(flagMan.rallyTicker).toBe(props.duration);
    // out of reach, or the other side: nothing
    expect(farMate.rallyTicker).toBe(0);
    expect(enemy.rallyTicker).toBe(0);
    expect(mate.attackSpeedMult()).toBeCloseTo(1.25);
    // everyone sees it on them (flag particles) for as long as it lasts
    expect(mate.rallied).toBe(true);
    expect(enemy.rallied).toBe(false);
    // the enemy in reach switches weapons 1.5x slower for a while; the Flag Man's side doesn't
    expect(enemy.switchSlowTicker).toBe(props.enemySwitchDelayDuration);
    expect(mate.switchSlowTicker).toBe(0);
    const switchDelay = (p: Player) => {
        p.weaponManager.setWeapon(WeaponSlot.Primary, "m870", 5);
        p.weaponManager.setWeapon(WeaponSlot.Secondary, "mosin", 5);
        p.weaponManager.setCurWeapIndex(WeaponSlot.Primary);
        p.freeSwitchTimer = 1;
        p.weaponManager.setCurWeapIndex(WeaponSlot.Secondary);
        return p.weapons[WeaponSlot.Secondary].cooldown;
    };
    const mosin = GameObjectDefs.typeToDef("mosin", "gun");
    expect(switchDelay(enemy)).toBeCloseTo(mosin.switchDelay * props.enemySwitchDelayMult);
    expect(switchDelay(farMate)).toBeCloseTo(mosin.switchDelay);

    // a gun fires 1.25x as often, and so does a melee swing
    mate.weaponManager.setWeapon(WeaponSlot.Primary, "ak47", 30);
    mate.weaponManager.setCurWeapIndex(WeaponSlot.Primary);
    mate.weaponManager.fireWeapon(false);
    const ak = GameObjectDefs.typeToDef("ak47", "gun");
    expect(mate.weapons[WeaponSlot.Primary].cooldown).toBeCloseTo(ak.fireDelay / 1.25);
    swing(mate);
    expect(mate.weapons[WeaponSlot.Melee].cooldown).toBeCloseTo(
        GameObjectDefs.typeToDef(mate.weapons[WeaponSlot.Melee].type, "melee").attack.cooldownTime / 1.25,
    );

    // still cooling down: another swing rallies nobody
    mate.rallyTicker = 0;
    swing(flagMan);
    expect(mate.rallyTicker).toBe(0);

    // wears off
    for (let i = 0; i < 90; i++) flagMan.game.playerBarn.update(0.1);
    expect(flagMan.attackSpeedMult()).toBe(1);
    expect(mate.rallied).toBe(false);
    expect(enemy.switchSlowTicker).toBeLessThanOrEqual(0);
});

test("Hold the Line: the flag is planted where they die; allies inside its circle attack 1.25x as fast until an enemy's melee cuts it down", () => {
    const { game, flagMan, mate, farMate, enemy } = setup();
    const at = v2.copy(flagMan.pos);
    flagMan.kill({ amount: 999, damageType: GameConfig.DamageType.Player, dir: v2.create(1, 0) });

    const flags = game.playerBarn.plantedFlags;
    expect(flags.length).toBe(1);
    const flag = flags[0];
    expect(flag.type).toBe("flag_planted_red");
    expect(v2.distance(flag.pos, at)).toBeLessThan(0.01);
    // (not dropped as loot)
    expect(game.lootBarn.loots.some((l) => l.type === "flag_red")).toBe(false);

    const zone = MapObjectDefs.typeToDef(flag.type, "obstacle").flagZone!;
    expect(zone.attackSpeedMult).toBe(1.25);
    expect(zone.radius).toBe(18);
    expect(flag.health).toBe(400);
    for (const p of [mate, farMate, enemy]) p.update(0.01);
    expect(mate.attackSpeedMult()).toBeCloseTo(1.25);
    expect(farMate.attackSpeedMult()).toBe(1);
    expect(enemy.attackSpeedMult()).toBe(1);

    // gunfire, explosions and a teammate's melee don't hurt it
    const dir = v2.create(1, 0);
    const health = flag.health;
    flag.damage({ amount: 50, damageType: GameConfig.DamageType.Player, source: enemy, gameSourceType: "ak47", dir });
    flag.damage({ amount: 50, damageType: GameConfig.DamageType.Player, source: enemy, gameSourceType: "frag", dir });
    flag.damage({ amount: 50, damageType: GameConfig.DamageType.Player, source: mate, gameSourceType: "fists", dir });
    expect(flag.health).toBe(health);

    // an enemy's melee does
    for (let i = 0; i < 20 && !flag.dead; i++) {
        flag.damage({
            amount: 50,
            damageType: GameConfig.DamageType.Player,
            source: enemy,
            gameSourceType: "fists",
            dir,
        });
    }
    expect(flag.dead).toBe(true);
    mate.update(0.01);
    expect(mate.attackSpeedMult()).toBe(1);
    expect(game.playerBarn.plantedFlags.length).toBe(0);
});

test("A Flag Man can't swap the flag for a melee off the ground", () => {
    const { game, flagMan } = setup();
    game.lootBarn.addLoot("katana", v2.copy(flagMan.pos), flagMan.layer, 1, {});
    const loot = game.lootBarn.loots.find((l) => l.type === "katana")!;
    flagMan.pickupLoot(loot);
    expect(flagMan.weapons[WeaponSlot.Melee].type).toBe("flag_red");
    // (put back on the ground, like any loot that can't be picked up)
    expect(game.lootBarn.loots.some((l) => l.type === "katana" && !l.destroyed)).toBe(true);
});

test("Flag Man bots spot a moment to rally sooner the higher their level", () => {
    expect(rallyDelayAt(1)).toBeCloseTo(2.5);
    expect(rallyDelayAt(4.5)).toBeCloseTo(0.8);
    expect(rallyDelayAt(10)).toBeCloseTo(0.2);
    for (let l = 1; l < 10; l++) expect(rallyDelayAt(l + 1)).toBeLessThan(rallyDelayAt(l));
});

function place(player: Player, x: number, y: number) {
    v2.set(player.pos, v2.create(x, y));
    player.game.grid.updateObject(player);
    player.setDirty();
}

test("A Flag Man bot swings the flag (rallies) when a teammate nearby is in a fight", () => {
    const game = createGame(TeamMode.Squad, "test_faction");
    const bots = new OfflineBotManager(game, 8);
    bots.addBot("Flag", 8, { teamId: 1 });
    bots.addBot("Mate", 8, { teamId: 1 });
    for (const b of bots.bots) b.player.bot = true;
    const [flagMan, mate] = bots.bots.map((b) => b.player);
    // an unarmed enemy in plain view, who never moves or shoots
    const enemy = game.playerBarn.addTestPlayer({ team: game.playerBarn.teams[1] });
    enemy.weaponManager.setWeapon(WeaponSlot.Secondary, "", 0);
    const cx = game.map.width / 2;
    const cy = game.map.height / 2;
    place(flagMan, cx, cy);
    place(mate, cx + 4, cy);
    flagMan.promoteToRole("flag_man");
    mate.weaponManager.setWeapon(WeaponSlot.Primary, "ak47", 30);

    const dt = 1 / 30;
    let rallied = false;
    for (let t = 0; t < 10 && !rallied; t += dt) {
        place(enemy, cx + 20, cy);
        enemy.health = 100;
        bots.update(dt);
        game.update(dt);
        rallied = mate.rallyTicker > 0;
    }
    expect(rallied).toBe(true);
});

test("Bots go and cut down an enemy's planted flag", () => {
    const game = createGame(TeamMode.Squad, "test_faction");
    const bots = new OfflineBotManager(game, 8);
    bots.addBot("Cutter", 8, { teamId: 1 });
    for (const b of bots.bots) b.player.bot = true;
    const [bot] = bots.bots.map((b) => b.player);
    const cx = game.map.width / 2;
    const cy = game.map.height / 2;
    place(bot, cx, cy);
    const flag = game.map.genObstacle("flag_planted_blue", v2.create(cx + 15, cy), 0, 0, 1);
    game.playerBarn.plantedFlags.push(flag);

    const dt = 1 / 30;
    for (let t = 0; t < 30 && !flag.dead; t += dt) {
        bots.update(dt);
        game.update(dt);
    }
    expect(flag.dead).toBe(true);
});

test("Flag Man is opt-in with the Paramedic and Lone Nukr: only those who ticked the box, and bots if anyone did", () => {
    expect(GameObjectDefs.typeToDef("flag_man", "role").optIn).toBe(true);
    const run = (optedIn: boolean) => {
        const game = createGame(TeamMode.Squad, "test_faction");
        const team = game.playerBarn.teams[0];
        const person = game.playerBarn.addTestPlayer({ team });
        const notOptedIn = game.playerBarn.addTestPlayer({ team });
        const bot = game.playerBarn.addTestPlayer({ team });
        bot.bot = true;
        person.paramedicRole = optedIn;
        game.playerBarn.scheduledRoles.push({ role: "flag_man", time: 0 });
        game.playerBarn.update(0.1);
        return { person, notOptedIn, bot };
    };
    // nobody ticked it: no Flag Man at all, not even a bot
    const off = run(false);
    expect([off.person, off.notOptedIn, off.bot].some((p) => p.role === "flag_man")).toBe(false);
    for (let i = 0; i < 20; i++) {
        const on = run(true);
        expect(on.notOptedIn.role).toBe("");
        expect([on.person, on.bot].filter((p) => p.role === "flag_man")).toHaveLength(1);
    }
});
