import { expect, test } from "vitest";
import { cleanSettings } from "../../client/src/host/hostSession.ts";
import { OfflineBotManager, START_PLAYERS } from "../../client/src/offline/offlineBots.ts";
import {
    aimDelayAt,
    type Archetype,
    archetypeOddsAt,
    cohesionAt,
    confusedTimeAt,
    dropWaitAt,
    earlyCalmMult,
    PROB_RULES,
    probAt,
    ProbBrain,
    type ProbRule,
} from "../../client/src/offline/probabilityBots.ts";
import type { Player } from "../../server/src/game/objects/player.ts";
import type { GunDef } from "../../shared/defs/gameObjects/gunDefs.ts";
import { GameObjectDefs } from "../../shared/defs/register.ts";
import { GameConfig, TeamMode } from "../../shared/gameConfig.ts";
import { v2 } from "../../shared/utils/v2.ts";
import { createGame } from "./gameTestHelpers.ts";
import "./testHelpers.ts";

const { WeaponSlot } = GameConfig;

function place(player: Player, x: number, y: number) {
    v2.set(player.pos, v2.create(x, y));
    player.game.grid.updateObject(player);
    player.setDirty();
}

test("Probability rules: the spec's chances at level 4-5, good play more likely and mistakes less likely higher up", () => {
    for (const [rule, { p, trend }] of Object.entries(PROB_RULES) as Array<[ProbRule, { p: number; trend: number }]>) {
        expect(probAt(rule, 4.5)).toBeCloseTo(p, 6);
        const low = probAt(rule, 1);
        const high = probAt(rule, 10);
        expect(low).toBeGreaterThan(0);
        expect(high).toBeLessThan(1);
        if (trend > 0) expect(high).toBeGreaterThan(low);
        else if (trend < 0) expect(high).toBeLessThan(low);
        else expect(high).toBe(low);
    }
    expect(probAt("cover", 4.5)).toBeCloseTo(0.5);
    expect(aimDelayAt(1)).toBeCloseTo(0.3);
    expect(aimDelayAt(5)).toBeCloseTo(0.15);
    expect(aimDelayAt(10)).toBeCloseTo(0.01);
});

test("Probability bots go into melee at close range as often as the melee matrix says", () => {
    const game = createGame(TeamMode.Solo, "test_normal");
    const bots = new OfflineBotManager(game, 5);
    bots.probability = true;
    bots.addBot("Prob", 5, { style: "balanced" });
    const bot = bots.bots[0] as any;
    const p: Player = bot.player;
    p.bot = true;
    expect(bot.prob).toBeDefined();
    p.weaponManager.setWeapon(WeaponSlot.Melee, "machete", 0);
    p.weaponManager.setWeapon(WeaponSlot.Primary, "mp5", 30);
    p.invManager.set("9mm", 120);
    const enemy = game.playerBarn.addTestPlayer({});
    const cx = game.map.width / 2;
    const cy = game.map.height / 2;
    place(p, cx, cy);
    place(enemy, cx + 3, cy);
    bot.target = enemy;
    bot.targetVisible = true;
    bot.retreating = false;

    const rate = (n: number) => {
        let yes = 0;
        for (let i = 0; i < n; i++) {
            bot.prob.melee = undefined;
            if (bot.prob.wantsMelee()) yes++;
        }
        return yes / n;
    };
    const n = 4000;
    // ammo in the gun, a melee weapon in hand
    expect(rate(n)).toBeCloseTo(probAt("meleeAmmoWithMelee", 5), 1);
    // the gun's empty (ammo left in the backpack)
    p.weapons[WeaponSlot.Primary].ammo = 0;
    expect(rate(n)).toBeCloseTo(probAt("meleeEmptyWithMelee", 5), 1);
    // only fists, gun empty
    p.weaponManager.setWeapon(WeaponSlot.Melee, "fists", 0);
    expect(rate(n)).toBeCloseTo(probAt("meleeEmptyFists", 5), 1);
});

test("Probability bots aim where the target was a moment ago: far behind at level 1, nearly on them at level 10", () => {
    const lag = (level: number) => {
        const game = createGame(TeamMode.Solo, "test_normal");
        const bots = new OfflineBotManager(game, level);
        bots.probability = true;
        bots.addBot("Prob", level, { style: "balanced" });
        const bot = bots.bots[0] as any;
        const p: Player = bot.player;
        p.bot = true;
        const enemy = game.playerBarn.addTestPlayer({});
        enemy.damage = () => {};
        const cx = game.map.width / 2;
        const cy = game.map.height / 2;
        place(p, cx, cy);
        const dt = 1 / 30;
        let err = 0;
        let n = 0;
        for (let t = 0; t < 2; t += dt) {
            // running across in front of them at 10 units a second
            place(enemy, cx + 15, cy - 10 + t * 10);
            enemy.moveVel = v2.create(0, 10);
            bots.update(dt);
            game.update(dt);
            // (a level 1 bot takes a while to notice anyone: this is only about the aim once it has)
            bot.target = enemy;
            bot.prob.update(0);
            if (t < 0.8) continue;
            // (every shot aimed true, leading the right way, for this)
            Object.assign(bot.prob, { aimTrue: true, aimRollAt: Infinity, leadWrong: false, leadRollAt: Infinity });
            bot.target = enemy;
            const point = bot.prob.aimPoint(enemy, undefined);
            err += v2.distance(point, enemy.pos);
            n++;
        }
        return err / n;
    };
    expect(lag(1)).toBeGreaterThan(2.4);
    expect(lag(10)).toBeLessThan(0.4);
});

test("Probability bots miss about a quarter of their aim on purpose", () => {
    const game = createGame(TeamMode.Solo, "test_normal");
    const bots = new OfflineBotManager(game, 5);
    bots.probability = true;
    bots.addBot("Prob", 5, { style: "balanced" });
    const bot = bots.bots[0] as any;
    const enemy = game.playerBarn.addTestPlayer({});
    const gun = GameObjectDefs.typeToDefSafe("mosin") as GunDef;
    place(bot.player, 100, 100);
    place(enemy, 120, 100);
    let off = 0;
    const n = 2000;
    for (let i = 0; i < n; i++) {
        bot.prob.aimRollAt = 0;
        bot.prob.update(0);
        const point = bot.prob.aimPoint(enemy, gun);
        if (v2.distance(point, enemy.pos) > enemy.rad) off++;
    }
    expect(off / n).toBeGreaterThan(0.2);
    expect(off / n).toBeLessThan(0.3);
});

test("Probability bots back off sideways from heavy melee damage (when the roll says so)", () => {
    const game = createGame(TeamMode.Solo, "test_normal");
    const bots = new OfflineBotManager(game, 5);
    bots.probability = true;
    bots.addBot("Prob", 5, { style: "balanced" });
    const bot = bots.bots[0] as any;
    const p: Player = bot.player;
    const enemy = game.playerBarn.addTestPlayer({});
    enemy.weaponManager.setCurWeapIndex(WeaponSlot.Melee);
    place(p, 100, 100);
    place(enemy, 102, 100);
    bot.prob.roll = () => true;
    bot.prob.update(1 / 30);
    expect(bot.prob.kiteUntil).toBe(0);
    // two big hits from them in quick succession
    for (const hit of [16, 16]) {
        p.health -= hit;
        p.lastDamagedBy = enemy;
        bot.prob.update(1 / 30);
    }
    expect(bot.prob.kiteUntil).toBeGreaterThan(bot.comms.time);
    const dir = v2.create(1, 0);
    const move = bot.prob.meleeMove(enemy, dir, 2, 2.5);
    expect(v2.dot(move, dir)).toBeLessThan(0);
});

test("Bots join over time like people do instead of all at once, and the rest of a party joins the same squad", () => {
    const game = createGame(TeamMode.Squad, "test_normal");
    game.playerBarn.addTestPlayer({});
    const bots = new OfflineBotManager(game, 5);
    bots.queueBots(40);
    bots.admit(0);
    // about 20 in (with the person) when it opens: a party can take it a few over
    const atStart = bots.bots.length;
    expect(atStart + 1).toBeGreaterThanOrEqual(START_PLAYERS);
    expect(atStart + 1).toBeLessThanOrEqual(START_PLAYERS + 3);
    for (let t = 0; t < 10; t += 0.5) bots.admit(0.5);
    const after10 = bots.bots.length;
    expect(after10).toBeGreaterThan(atStart);
    expect(after10).toBeLessThan(40);
    for (let t = 10; t < 30; t += 0.5) bots.admit(0.5);
    expect(bots.bots.length).toBeLessThan(40);
    for (let t = 30; t < 56; t += 0.5) bots.admit(0.5);
    expect(bots.bots.length).toBe(40);
    expect(bots.arriving).toBe(0);

    // a party of four arriving together: one squad
    const solo = new OfflineBotManager(game, 5);
    solo.queueParty(0, ["A", "B", "C", "D"].map((name) => ({ name, level: 5 })));
    solo.admit(0);
    const groups = new Set(solo.bots.map((b) => b.player.groupId));
    expect(solo.bots.length).toBe(4);
    expect(groups.size).toBe(1);
});

test("A match of probability bots plays out: they find each other and fight", () => {
    const game = createGame(TeamMode.Solo, "test_normal");
    const bots = new OfflineBotManager(game, 5);
    bots.probability = true;
    bots.addBots(16);
    for (const b of bots.bots) b.player.bot = true;
    expect(bots.bots.every((b) => !!b.prob)).toBe(true);
    const dt = 1 / 30;
    for (let t = 0; t < 40 && !game.over; t += dt) {
        bots.update(dt);
        game.update(dt);
    }
    const hurt = bots.bots.filter((b) => b.player.dead || b.player.health < 100).length;
    expect(hurt).toBeGreaterThan(2);
});

test("Hosting keeps the custom bots and probability bots settings", () => {
    expect(cleanSettings({}).customBots).toBe(false);
    expect(cleanSettings({}).probability).toBe(false);
    const s = cleanSettings({ customBots: true, probability: true });
    expect(s.customBots).toBe(true);
    expect(s.probability).toBe(true);
});

test("Probability bots get an archetype by level, which scales how often they push, back off and hide", () => {
    // (past the first minute's calm, see EARLY_CALM)
    const fake = { game: { isTeamMode: false, startedTime: 100 }, comms: { time: 0 } } as any;
    const share = (level: number) => {
        const brains = Array.from({ length: 3000 }, () => new ProbBrain(fake, level));
        const n = (a: Archetype) => brains.filter((b) => b.archetype === a).length / brains.length;
        return [n("aggressive"), n("tactical"), n("passive")];
    };
    expect(archetypeOddsAt(9)).toEqual([0.7, 0.3, 0]);
    expect(archetypeOddsAt(6)).toEqual([0.3, 0.5, 0.2]);
    expect(archetypeOddsAt(3)).toEqual([0.1, 0.4, 0.5]);
    for (const level of [2, 6, 9]) {
        const want = archetypeOddsAt(level);
        share(level).forEach((x, i) => expect(Math.abs(x - want[i])).toBeLessThan(0.04));
    }

    const brains = Array.from({ length: 400 }, () => new ProbBrain(fake, 5));
    const of = (a: Archetype) => brains.find((b) => b.archetype === a)!;
    const [agg, tac, pas] = [of("aggressive"), of("tactical"), of("passive")];
    // tactical: the rules as they are. Aggressive: 1.6x pushing, 0.4x backing off and hiding. Passive: the other way
    expect(tac.p("pushSquad")).toBeCloseTo(probAt("pushSquad", 5));
    expect(agg.p("pushOnReload")).toBeCloseTo(probAt("pushOnReload", 5) * 1.6);
    expect(agg.p("retreatHeal")).toBeCloseTo(probAt("retreatHeal", 5) * 0.4);
    expect(pas.p("retreatHeal")).toBeCloseTo(Math.min(0.95, probAt("retreatHeal", 5) * 2));
    expect(pas.p("cover")).toBeCloseTo(probAt("cover", 5) * 1.5);
    expect(pas.p("pushSquad")).toBeCloseTo(probAt("pushSquad", 5) * 0.4);
    // never quite certain either way...
    expect(pas.p("outnumberedRetreat")).toBe(0.95);
    expect(agg.p("hidPush")).toBe(0.95);
    // ...though a rule that's rare to begin with (a 2% bush camp) isn't pushed up to 5%, nor further down
    expect(pas.p("bushCamp")).toBeCloseTo(0.03);
    expect(agg.p("bushCamp")).toBeCloseTo(0.02);
    // (the melee matrix isn't scaled)
    expect(agg.p("meleeAmmoWithMelee")).toBe(pas.p("meleeAmmoWithMelee"));

    // in a real match: an aggressive bot takes fights it could leave and goes looking for trouble; a passive one
    // leaves fights be and loots, and early on stays well away from any (unless they come close: then it plays
    // the encounter tactical)
    const game = createGame(TeamMode.Solo, "test_normal");
    const bots = new OfflineBotManager(game, 5);
    bots.probability = true;
    bots.addBot("Killer", 5, { style: "balanced" });
    bots.addBot("Survivor", 5, { style: "balanced" });
    const [k, s] = bots.bots as any[];
    Object.defineProperty(k.prob, "archetype", { value: "aggressive" });
    Object.defineProperty(s.prob, "archetype", { value: "passive" });
    expect(k.prob.focus).toBe("kills");
    expect(s.prob.focus).toBe("survival");
    // (past the first minute's calm, see EARLY_CALM)
    game.startedTime = 100;
    expect(k.prob.passAdd()).toBeLessThan(0);
    game.startedTime = 0;
    const earlyPass = s.prob.passAdd();
    game.startedTime = 200;
    expect(s.prob.passAdd()).toBeGreaterThan(0);
    expect(earlyPass).toBeGreaterThan(s.prob.passAdd());
    const scores = () => new Map([["hunt", 40], ["chase", 40], ["loot", 40]]);
    const ks = scores();
    const ss = scores();
    k.prob.weigh(ks);
    s.prob.weigh(ss);
    expect(ks.get("hunt")!).toBeGreaterThan(ss.get("hunt")!);
    expect(ks.get("chase")!).toBeGreaterThan(ss.get("chase")!);
    expect(ss.get("loot")!).toBeGreaterThan(ks.get("loot")!);
    // early on, even less keen
    game.startedTime = 0;
    const early = scores();
    s.prob.weigh(early);
    expect(early.get("hunt")!).toBeLessThan(ss.get("hunt")!);
    // an enemy right on a passive bot early on: tactical for that encounter
    const enemy = game.playerBarn.addTestPlayer({});
    place(s.player, 100, 100);
    place(enemy, 108, 100);
    s.target = enemy;
    s.targetVisible = true;
    s.prob.update(0);
    expect(s.prob.mode()).toBe("tactical");
    // (with the first minute's calm on top, see EARLY_CALM)
    expect(s.prob.p("retreatHeal")).toBeCloseTo(probAt("retreatHeal", 5) * earlyCalmMult("retreat", 5, 0));
    // (later in the match it's its passive self whatever happens)
    game.startedTime = 200;
    expect(s.prob.mode()).toBe("passive");
});

test("Shot from far off, about 40% of probability bots stand there confused for about 2 seconds, scaled by level", () => {
    const game = createGame(TeamMode.Solo, "test_normal");
    const bots = new OfflineBotManager(game, 5);
    bots.probability = true;
    bots.addBot("Prob", 5, { style: "balanced" });
    const bot = bots.bots[0] as any;
    const p: Player = bot.player;
    p.bot = true;
    p.weaponManager.setWeapon(WeaponSlot.Primary, "mp5", 30);
    p.invManager.set("9mm", 120);
    const enemy = game.playerBarn.addTestPlayer({});
    enemy.weaponManager.setWeapon(WeaponSlot.Primary, "mp5", 30);
    const cx = game.map.width / 2;
    const cy = game.map.height / 2;
    place(p, cx, cy);

    const hit = (dist: number) => {
        place(enemy, cx + dist, cy);
        bot.prob.lastShotAt = -Infinity;
        bot.prob.confusedUntil = 0;
        p.health = 100;
        bot.prob.lastHealth = 100;
        p.health -= 10;
        p.lastDamagedBy = enemy;
        bot.prob.update(1 / 30);
        return bot.prob.confused() as boolean;
    };
    const n = 600;
    let far = 0;
    let close = 0;
    for (let i = 0; i < n; i++) if (hit(40)) far++;
    for (let i = 0; i < n; i++) if (hit(8)) close++;
    expect(Math.abs(far / n - probAt("confused", 5))).toBeLessThan(0.07);
    expect(close).toBe(0);
    // 40% at level 4-5, for 2 seconds: more often and longer at lower levels
    expect(probAt("confused", 4.5)).toBeCloseTo(0.4);
    expect(probAt("confused", 1)).toBeGreaterThan(0.5);
    expect(probAt("confused", 10)).toBeLessThan(0.25);
    expect(confusedTimeAt(4.5)).toBeCloseTo(2);
    expect(confusedTimeAt(1)).toBeGreaterThan(confusedTimeAt(4.5));
    expect(confusedTimeAt(10)).toBeLessThan(confusedTimeAt(4.5));

    // hit again in the same spell of being shot at: no new roll
    while (hit(40)) {}
    for (let i = 0; i < 50; i++) {
        p.health -= 1;
        bot.prob.update(1 / 30);
        expect(bot.prob.confused()).toBe(false);
    }

    // confused: no moving, no shooting, for confusedTimeAt
    while (!hit(40)) {}
    bot.target = enemy;
    bot.targetVisible = true;
    bot.intent = "fight";
    bot.reactionTimer = 0;
    for (let i = 0; i < 30; i++) {
        bot.update(1 / 30);
        bots.comms.time += 1 / 30;
        expect(bot.shoot).toBe(false);
        expect(v2.length(bot.moveDir)).toBe(0);
    }
    bots.comms.time += confusedTimeAt(5);
    expect(bot.prob.confused()).toBe(false);
});

test("Hosting keeps the loadouts setting (off unless the host turns it on)", () => {
    expect(cleanSettings({}).loadouts).toBe(false);
    expect(cleanSettings({ loadouts: true }).loadouts).toBe(true);
});

/** A probability bot of this level on its own in a solo match, at the given spot. */
function soloProb(level: number, x = 100, y = 100) {
    const game = createGame(TeamMode.Solo, "test_normal");
    const bots = new OfflineBotManager(game, level);
    bots.probability = true;
    bots.addBot("Prob", level, { style: "balanced" });
    const bot = bots.bots[0] as any;
    bot.player.bot = true;
    place(bot.player, x, y);
    return { game, bots, bot, p: bot.player as Player };
}

test("Probability bots back off from better gear and from being outnumbered, then leave that enemy be a while", () => {
    const { game, bots, bot, p } = soloProb(5);
    Object.defineProperty(bot.prob, "archetype", { value: "tactical" });
    // (past the first minute's calm, see EARLY_CALM)
    game.startedTime = 100;
    p.weaponManager.setWeapon(WeaponSlot.Primary, "m9", 15);
    p.invManager.set("9mm", 60);
    p.helmet = "helmet01";
    p.chest = "chest01";
    const enemy = game.playerBarn.addTestPlayer({});
    enemy.weaponManager.setWeapon(WeaponSlot.Primary, "ak47", 30);
    enemy.invManager.set("762mm", 90);
    enemy.helmet = "helmet03";
    enemy.chest = "chest02";
    place(enemy, 125, 100);
    bot.target = enemy;
    bot.targetVisible = true;
    bot.pressure = 0;
    // a pistol and level 1 against an AR and level 2-3
    expect(bot.gearScore(enemy) - bot.gearScore(p)).toBeGreaterThanOrEqual(3);
    const rate = (reset: () => void) => {
        let runs = 0;
        const n = 2000;
        for (let i = 0; i < n; i++) {
            reset();
            if (bot.prob.retreats(true, enemy)) runs++;
        }
        return runs / n;
    };
    expect(Math.abs(rate(() => (bot.prob.gearCalls = new WeakMap())) - bot.prob.p("gearRetreat"))).toBeLessThan(0.04);
    expect(bot.prob.p("gearRetreat")).toBeGreaterThan(0.75);
    // the same gear: no reason to
    enemy.weaponManager.setWeapon(WeaponSlot.Primary, "m9", 15);
    enemy.helmet = "helmet01";
    enemy.chest = "chest01";
    expect(rate(() => (bot.prob.gearCalls = new WeakMap()))).toBe(0);
    // two of them on us: rolled once per spell of it
    bot.pressure = 1;
    expect(Math.abs(rate(() => (bot.prob.swarm = undefined)) - bot.prob.p("outnumberedRetreat"))).toBeLessThan(0.04);

    // got away from them: leave them be for a while (unless they come close or hit us)
    bot.prob.swarm = { run: true, until: Infinity };
    bot.retreating = bot.prob.retreats(true, enemy);
    expect(bot.retreating).toBe(true);
    bot.prob.update(0);
    bot.retreating = false;
    bot.prob.update(0);
    const scores = () => new Map([["chase", 50], ["fight", 70], ["loot", 40]]);
    const away = scores();
    bot.prob.weigh(away);
    expect(away.get("chase")!).toBeLessThan(10);
    expect(away.get("fight")!).toBeLessThan(away.get("loot")! + 5);
    place(enemy, 110, 100);
    const close = scores();
    bot.prob.weigh(close);
    expect(close.get("fight")!).toBe(70);
    bots.comms.time += 11;
    place(enemy, 125, 100);
    const later = scores();
    bot.prob.weigh(later);
    expect(later.get("chase")!).toBe(50);
});

test("Two players with nothing yet: about half the time a probability bot leaves the other be, until it's hit", () => {
    const { game, bots, bot, p } = soloProb(5);
    const enemy = game.playerBarn.addTestPlayer({});
    place(enemy, 106, 100);
    bot.target = enemy;
    bot.targetVisible = true;
    let ignored = 0;
    const n = 1000;
    for (let i = 0; i < n; i++) {
        bot.prob.standoffs = new WeakMap();
        bot.prob.special = undefined;
        bot.prob.think();
        if (bot.prob.ignoring === enemy) ignored++;
    }
    expect(Math.abs(ignored / n - probAt("standoffIgnore", 5))).toBeLessThan(0.05);
    // ignoring: no fight, no chase
    while (bot.prob.ignoring !== enemy) {
        bot.prob.standoffs = new WeakMap();
        bot.prob.think();
    }
    const scores = new Map([["fight", 70], ["chase", 40], ["loot", 30]]);
    bot.prob.weigh(scores);
    expect(scores.has("fight")).toBe(false);
    expect(scores.has("chase")).toBe(false);
    // the same decision holds (no new roll every think)
    for (let i = 0; i < 20; i++) {
        bot.prob.think();
        expect(bot.prob.ignoring).toBe(enemy);
    }
    // they hit us: that's over, we run or fight back
    p.lastDamagedBy = enemy;
    bot.hurtAt = bots.comms.time;
    bot.prob.special = undefined;
    bot.prob.think();
    expect(bot.prob.ignoring).toBeUndefined();
    const fled = bot.prob.special?.kind === "flee";
    const fights = bot.prob.brawl?.fight === true;
    expect(fled || fights).toBe(true);
    // (a gun or armor on either side: no standoff)
    bot.hurtAt = -Infinity;
    bot.prob.standoffs = new WeakMap();
    enemy.weaponManager.setWeapon(WeaponSlot.Primary, "mp5", 30);
    for (let i = 0; i < 50; i++) {
        bot.prob.think();
        expect(bot.prob.ignoring).toBeUndefined();
    }
});

test("Probability bots pause like people at loot and doors: by level, never with an enemy about, and a hit cuts it short", () => {
    // a container's drop: a second always at level 1-4, half a second mostly at 5-7, none at 8-10
    expect(dropWaitAt(2)).toEqual({ chance: 1, wait: 1 });
    expect(dropWaitAt(6)).toEqual({ chance: 0.8, wait: 0.5 });
    expect(dropWaitAt(9).wait).toBe(0);
    const low = soloProb(2);
    const now = () => low.bots.comms.time;
    const loot = { pos: v2.create(101, 100) } as any;
    low.bot.prob.drop = { pos: v2.create(100, 100), at: now() };
    expect(low.bot.prob.holdsPickup(loot)).toBe(true);
    low.bots.comms.time += 0.5;
    expect(low.bot.prob.holdsPickup(loot)).toBe(true);
    low.bots.comms.time += 0.6;
    expect(low.bot.prob.holdsPickup(loot)).toBe(false);
    // hit while waiting: pick it up now
    low.bot.prob.drop = { pos: v2.create(100, 100), at: now() };
    expect(low.bot.prob.holdsPickup(loot)).toBe(true);
    low.bot.hurtAt = now() + 0.01;
    expect(low.bot.prob.holdsPickup(loot)).toBe(false);
    // ...and never starts with an enemy in view
    const enemy = low.game.playerBarn.addTestPlayer({});
    place(enemy, 120, 100);
    low.bot.target = enemy;
    low.bot.targetVisible = true;
    low.bot.hurtAt = -Infinity;
    low.bot.prob.drop = { pos: v2.create(100, 100), at: now() };
    expect(low.bot.prob.holdsPickup(loot)).toBe(false);
    low.bot.target = undefined;
    low.bot.targetVisible = false;
    low.bot.lastThreatAt = -Infinity;

    // a door: levels 1-2 stand a second at it first (once per door for a while)
    const door = { __id: 77 } as any;
    expect(low.bot.prob.waitsAtDoor(door)).toBe(true);
    low.bots.comms.time += 0.5;
    expect(low.bot.prob.waitsAtDoor(door)).toBe(true);
    low.bots.comms.time += 0.6;
    expect(low.bot.prob.waitsAtDoor(door)).toBe(false);
    expect(low.bot.prob.waitsAtDoor(door)).toBe(false);
    expect(soloProb(5).bot.prob.waitsAtDoor(door)).toBe(false);

    // reading something on the ground: stands still looking at it, until a hit
    const at = v2.create(103, 100);
    low.bot.prob.pause = { until: now() + 2, from: now(), look: at };
    const still = low.bot.prob.act(1 / 30);
    expect(v2.length(still.move)).toBe(0);
    expect(v2.dot(still.aim, v2.create(1, 0))).toBeGreaterThan(0.99);
    low.bot.hurtAt = now() + 0.01;
    expect(low.bot.prob.act(1 / 30)).toBeUndefined();
    // (levels 7-10 never stop to read)
    const high = soloProb(8);
    high.bot.prob.checkRead = () => {
        throw new Error("level 8 reading loot");
    };
    high.bot.prob.update(1 / 30);
});

test("Probability bots running under 20 health without shooting back sometimes drop grenades behind them", () => {
    const { game, bots, bot, p } = soloProb(5);
    const enemy = game.playerBarn.addTestPlayer({});
    place(enemy, 120, 100);
    p.invManager.set("smoke", 1);
    p.invManager.set("frag", 3);
    p.health = 15;
    bot.target = enemy;
    bot.retreating = true;
    bot.retreatShoots = false;
    bot.prob.roll = () => true;
    bot.prob.update(1 / 30);
    // smoke first, at our feet
    expect(bot.throwPlan?.type).toBe("smoke");
    expect(v2.distance(bot.throwPlan.at, p.pos)).toBeLessThan(0.6);
    // thrown: the next one 0.3-0.5 seconds later, frags once the smoke's gone
    bot.throwPlan = undefined;
    p.invManager.set("smoke", 0);
    bot.prob.update(1 / 30);
    expect(bot.throwPlan).toBeUndefined();
    bots.comms.time += 0.55;
    bot.prob.update(1 / 30);
    expect(bot.throwPlan?.type).toBe("frag");
    // three at most per retreat
    for (let i = 0; i < 6; i++) {
        bot.throwPlan = undefined;
        bot.prob.update(1 / 30);
        bots.comms.time += 0.55;
        bot.prob.update(1 / 30);
    }
    expect(bot.prob.denial.left).toBe(0);
    // shooting back on the way, or not low: none
    const other = soloProb(5);
    other.p.invManager.set("frag", 3);
    other.p.health = 15;
    other.bot.target = enemy;
    other.bot.retreating = true;
    other.bot.retreatShoots = true;
    other.bot.prob.roll = () => true;
    other.bot.prob.update(1 / 30);
    expect(other.bot.throwPlan).toBeUndefined();
});

test("Probability bots never snap back the way they're going: dodges go sideways, wrong turns stay under 120 degrees", () => {
    const { bot } = soloProb(5);
    const ahead = v2.create(1, 0);
    // a dodge pointing back against where we're going: straight sideways instead
    const back = bot.prob.dodgeDir(v2.create(-0.8, 0.6), ahead);
    expect(v2.dot(back, ahead)).toBeCloseTo(0);
    expect(back.y).toBeGreaterThan(0);
    // one that's already on our way: as it is
    const fine = v2.create(0.6, -0.8);
    expect(bot.prob.dodgeDir(fine, ahead)).toEqual(fine);
    // the quarter second the wrong way: well off our line, never back along it
    let worst = 1;
    for (let i = 0; i < 300; i++) {
        bot.prob.wrongUntil = 0;
        bot.prob.wrongNext = 0;
        bot.prob.misstep(ahead, 1000);
        const wrong = bot.prob.misstep(ahead, 1 / 30);
        worst = Math.min(worst, v2.dot(v2.normalize(wrong), ahead));
    }
    expect(worst).toBeLessThan(0.5);
    expect(worst).toBeGreaterThan(-0.5);
    // ...and none at all while dodging
    bot.dodgeTimer = 0.3;
    bot.prob.wrongNext = 0;
    expect(bot.prob.misstep(ahead, 1000)).toEqual(ahead);
});

test("Probability bots in squads keep loosely with the squad from a minute in", () => {
    const game = createGame(TeamMode.Squad, "test_normal");
    const bots = new OfflineBotManager(game, 3);
    bots.probability = true;
    bots.addBots(4);
    const [bot, ...mates] = bots.bots as any[];
    expect(new Set(bots.bots.map((b) => b.player.groupId)).size).toBe(1);
    Object.defineProperty(bot.prob, "loner", { value: false });
    mates.forEach((m: any, i: number) => place(m.player, 100 + i * 4, 100));
    place(bot.player, 160, 130);
    // the first minute: no
    game.startedTime = 30;
    bot.prob.think();
    expect(bot.regroup).toBeUndefined();
    game.startedTime = 70;
    bot.prob.cohesionRollAt = Infinity;
    bot.prob.cohesive = true;
    bot.prob.think();
    // a few steps out from the middle of them, on our side
    const mid = v2.create(104, 100);
    expect(bot.regroup).toBeDefined();
    expect(v2.distance(bot.regroup, mid)).toBeCloseTo(5);
    expect(bot.regroup.x).toBeGreaterThan(mid.x);
    const scores = new Map<string, number>();
    bot.prob.weigh(scores);
    expect(scores.get("regroup")).toBeGreaterThan(50);
    // back with them: done
    place(bot.player, 110, 104);
    bot.prob.think();
    expect(bot.regroup).toBeUndefined();
    // a bot not keeping with the squad this time round: no
    place(bot.player, 160, 130);
    bot.prob.cohesive = false;
    bot.prob.think();
    expect(bot.regroup).toBeUndefined();
    // lower levels stick together more
    expect(cohesionAt(2)).toBe(0.7);
    expect(cohesionAt(6)).toBe(0.6);
    expect(cohesionAt(9)).toBe(0.3);
});
