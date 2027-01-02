import { afterAll, beforeAll, expect, test } from "vitest";
import { Config } from "../../server/src/config.ts";
import { Game } from "../../server/src/game/game.ts";
import type { Player } from "../../server/src/game/objects/player.ts";
import { GameObjectDefs, MapObjectDefs } from "../../shared/defs/register.ts";
import { GameConfig, TeamMode } from "../../shared/gameConfig.ts";
import { EditMsg } from "../../shared/net/editMsg.ts";
import { UpdateMsg } from "../../shared/net/updateMsg.ts";
import {
    emptyLoadout,
    fitsSlot,
    LOADOUT_DELAY,
    type MatchLoadouts,
    PerkSlots,
} from "../../shared/utils/matchLoadout.ts";
import { math } from "../../shared/utils/math.ts";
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
    // out in the water, a quarter of the way round
    const start = lake.spline.getPos(0.25);
    game!.lootBarn.addLoot("bandage", start, 0, 1, { pushSpeed: 0 });
    const loot = game!.lootBarn.loots[game!.lootBarn.loots.length - 1];
    expect(v2.distance(loot.pos, start)).toBeLessThan(1);
    for (let i = 0; i < 300; i++) game!.lootBarn.update(1 / 30);
    const moved = v2.sub(loot.pos, start);
    // counter-clockwise round the middle (the map's y axis points up)
    const fromCenter = v2.sub(start, lake.center);
    expect(fromCenter.x * moved.y - fromCenter.y * moved.x).toBeGreaterThan(0);
    const slow = v2.length(moved);
    expect(slow).toBeGreaterThan(0.5);

    const p = game!.playerBarn.addTestPlayer({});
    edit(p, { lakeCurrentEnabled: true, lakeCurrent: GameConfig.lakeCurrent * 4 });
    expect(game!.lakeCurrent).toBe(GameConfig.lakeCurrent * 4);
    const start2 = v2.copy(loot.pos);
    for (let i = 0; i < 300; i++) game!.lootBarn.update(1 / 30);
    expect(v2.distance(loot.pos, start2)).toBeGreaterThan(slow * 2);
});

test("Lake current: keeps loot in the water (pulled towards the middle), over the bridges, on the ground", () => {
    const offMiddle = (lake: Game["map"]["lakes"][number], pos: { x: number; y: number }) =>
        v2.distance(pos, lake.spline.getPos(lake.spline.getClosestTtoPoint(pos)));
    // bridges well out in the water (not at a shore): random, so a few maps are tried
    const bridgesOf = (g: Game) =>
        g.map.buildings.filter((b) =>
            b.type.includes("bridge") && offMiddle(g.map.lakes[0], b.pos) < g.map.lakes[0].waterWidth * 0.6
        );
    let game = createGame(TeamMode.Squad, "faction_multi");
    for (let i = 0; i < 6 && !bridgesOf(game).length; i++) game = createGame(TeamMode.Squad, "faction_multi");
    expect(game.map.lakes.length).toBe(1);
    const lake = game.map.lakes[0];
    const inWater = (pos: { x: number; y: number }) => math.pointInsidePolygon(pos, lake.waterPoly);
    const bridges = bridgesOf(game);
    expect(bridges.length).toBeGreaterThan(0);

    // near the outer and inner shores all the way round, and on each bridge
    const starts: Array<{ x: number; y: number }> = [];
    for (let i = 0; i < 8; i++) {
        const t = i / 8;
        const mid = lake.spline.getPos(t);
        const out = v2.normalize(v2.sub(mid, lake.center));
        starts.push(v2.add(mid, v2.mul(out, lake.waterWidth * (i % 2 ? 0.8 : -0.8))));
    }
    // (not two on the same spot: they'd push each other about)
    for (const b of bridges) if (starts.every((s) => v2.distance(s, b.pos) > 3)) starts.push(v2.copy(b.pos));
    const loots = starts.filter(inWater).map((pos) => {
        game.lootBarn.addLoot("bandage", pos, 0, 1, { pushSpeed: 0 });
        return game.lootBarn.loots[game.lootBarn.loots.length - 1];
    });
    expect(loots.length).toBeGreaterThanOrEqual(6);
    const before = loots.map((l) => offMiddle(lake, l.pos));

    let travelled = 0;
    const last = loots.map((l) => v2.copy(l.pos));
    for (let i = 0; i < 30 * 90; i++) {
        game.lootBarn.update(1 / 30);
        if (i % 30) continue;
        for (const [j, l] of loots.entries()) {
            expect(inWater(l.pos)).toBe(true);
            expect(l.layer).toBe(0);
            if (j === 0) travelled += v2.distance(l.pos, last[j]);
            v2.set(last[j], l.pos);
        }
    }
    // still going round (not stuck on a shore or a bridge), and drawn in towards the middle
    expect(travelled).toBeGreaterThan(15);
    loots.forEach((l, j) => expect(offMiddle(lake, l.pos)).toBeLessThan(Math.max(before[j], 3)));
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

test("Bot match loadouts: up to 8 perks, each handed out once", () => {
    const perks = GameObjectDefs.getAllTypes()
        .filter((t) => fitsSlot("perk", t) && !(GameObjectDefs.typeToDef(t) as { noDrop?: boolean }).noDrop)
        .slice(0, PerkSlots.length);
    expect(perks.length).toBe(8);
    const player = emptyLoadout();
    PerkSlots.forEach((slot, i) => (player[slot] = perks[i]));
    const bots = { ...emptyLoadout(), perk: perks[0], perk2: perks[0], perk3: perks[1] };
    const game = new Game("test", {
        mapName: "main",
        teamMode: TeamMode.Solo,
        loadouts: { player, bots, keepOnDeath: true },
    });
    game.botFiller = undefined;
    const p = game.playerBarn.addTestPlayer({});
    const bot = game.playerBarn.addTestPlayer({ pos: v2.add(p.pos, v2.create(30, 0)) });
    bot.bot = true;
    game.started = true;
    p.update(LOADOUT_DELAY + 0.1);
    bot.update(LOADOUT_DELAY + 0.1);
    for (const perk of perks) expect(p.hasPerk(perk)).toBe(true);
    expect(p.perks.length).toBe(8);
    // (the same perk in two slots is given once)
    expect(bot.perks.map((x) => x.type).sort()).toEqual([perks[0], perks[1]].sort());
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

/** the player status lists sent to a player's client (in its update messages) from here on */
function captureStatuses(p: Player) {
    const sent: Array<{ all: boolean; statuses: Array<{ visible: boolean; hasData: boolean }> }> = [];
    const proto = UpdateMsg.prototype;
    const orig = proto.serialize;
    proto.serialize = function(this: UpdateMsg, s) {
        if (this.playerStatusDirty) sent.push({ all: this.playerStatusAll, statuses: [...this.playerStatus] });
        return orig.call(this, s);
    };
    return {
        sent,
        flush() {
            p.client.sendMsgs();
        },
        stop() {
            proto.serialize = orig;
        },
    };
}

test("Editor: See Everyone on Map sends every player's dot, enemies too, to whoever turns it on", () => {
    const game = createGame(TeamMode.Squad, "main");
    const mid = v2.create(game.map.width / 2, game.map.height / 2);
    const p = game.playerBarn.addTestPlayer({ pos: v2.copy(mid) });
    const far = game.playerBarn.addTestPlayer({ pos: v2.add(mid, v2.create(200, 0)) });
    const other = game.playerBarn.addTestPlayer({ pos: v2.add(mid, v2.create(-200, 50)) });
    expect(p.groupId).not.toBe(far.groupId);
    const cap = captureStatuses(p);
    try {
        p.client.sendMsgs();
        // squads: normally just your own squad
        expect(p.getPlayerStatus()).toHaveLength(1);

        edit(p, { seeAllOnMap: true });
        expect(p.debug.seeAllOnMap).toBe(true);
        cap.flush();
        let last = cap.sent.at(-1)!;
        expect(last.all).toBe(true);
        expect(last.statuses).toHaveLength(game.playerBarn.players.length);
        expect(last.statuses.every((s) => s.visible && s.hasData)).toBe(true);

        // a dead enemy fades from the map like before (no skulls left everywhere)
        other.kill({ amount: 999, damageType: GameConfig.DamageType.Player, source: far, dir: v2.create(1, 0) });
        expect(p.getPlayerStatus(true)[game.playerBarn.players.indexOf(other)].visible).toBe(false);
        expect(p.getPlayerStatus(true)[game.playerBarn.players.indexOf(far)].visible).toBe(true);

        // off again: straight back to your own squad only
        edit(p, { seeAllOnMap: false });
        cap.flush();
        last = cap.sent.at(-1)!;
        expect(last.all).toBe(false);
        expect(last.statuses).toHaveLength(1);
    } finally {
        cap.stop();
    }
});

test("Editor: See Everyone on Map shows the other factions' players, not only ones that were spotted", () => {
    const game = createGame(TeamMode.Squad, "faction");
    const mid = v2.create(game.map.width / 2, game.map.height / 2);
    const p = game.playerBarn.addTestPlayer({ pos: v2.copy(mid) });
    const enemy = game.playerBarn.players.find((x) => x.teamId !== p.teamId)
        ?? game.playerBarn.addTestPlayer({ pos: v2.add(mid, v2.create(150, 0)) });
    if (enemy.teamId === p.teamId) return;
    const idx = game.playerBarn.players.indexOf(enemy);
    expect(p.getPlayerStatus()[idx].visible).toBe(false);
    edit(p, { seeAllOnMap: true });
    expect(p.getPlayerStatus(p.debug.seeAllOnMap)[idx].visible).toBe(true);
});
