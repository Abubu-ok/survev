import { expect, test } from "vitest";
import { GameConfig, TeamMode } from "../../shared/gameConfig.ts";
import * as net from "../../shared/net/net.ts";
import { v2 } from "../../shared/utils/v2.ts";
import { createGame } from "./gameTestHelpers.ts";
import "./testHelpers.ts";

function roundTrip(msg: net.MatchSummaryMsg) {
    const stream = new net.MsgStream(new ArrayBuffer(1 << 20));
    stream.serializeMsg(net.MsgType.MatchSummary, msg);
    const read = new net.MsgStream(stream.getBuffer());
    expect(read.deserializeMsgType()).toBe(net.MsgType.MatchSummary);
    const out = new net.MatchSummaryMsg();
    out.deserialize(read.getStream());
    return out;
}

test("The best moment is recorded with enough to draw it like the game, and survives the trip to the client", () => {
    const game = createGame(TeamMode.Solo, "main");
    const mid = v2.create(game.map.width / 2, game.map.height / 2);
    const star = game.playerBarn.addTestPlayer({ pos: v2.copy(mid), name: "Star" });
    const victims = [0, 1].map((i) =>
        game.playerBarn.addTestPlayer({ pos: v2.add(mid, v2.create(10, i * 4)), name: `V${i}` })
    );
    // someone far off, so the match doesn't end with the kills
    game.playerBarn.addTestPlayer({ pos: v2.add(mid, v2.create(300, 300)), name: "Away" });
    star.weaponManager.setWeapon(GameConfig.WeaponSlot.Primary, "ak47", 30);
    star.weaponManager.setCurWeapIndex(GameConfig.WeaponSlot.Primary);
    star.helmet = "helmet02";
    star.backpack = "backpack02";
    game.started = true;

    const dt = 1 / 30;
    const run = (secs: number) => {
        for (let t = 0; t < secs; t += dt) game.update(dt);
    };
    run(1);
    // a few shots, then two kills a second apart
    for (let i = 0; i < 3; i++) {
        game.bulletBarn.fireBullet({
            bulletType: "bullet_ak47",
            gameSourceType: "ak47",
            pos: v2.copy(star.pos),
            dir: v2.create(1, 0),
            layer: 0,
            damageMult: 1,
            damageType: GameConfig.DamageType.Player,
            playerId: star.__id,
        });
        run(0.2);
    }
    // a smoke grenade goes off next to them
    game.smokeBarn.addEmitter(v2.add(star.pos, v2.create(-6, 0)), 0);
    for (const v of victims) {
        v.kill({ amount: 999, damageType: GameConfig.DamageType.Player, source: star, dir: v2.create(1, 0) });
        run(1);
    }
    run(3);

    const h = game.matchRecorder.highlight!;
    expect(h).toBeDefined();
    expect(h.killerId).toBe(star.__id);
    expect(h.kills).toBe(2);
    expect(h.events).toHaveLength(2);
    // smooth enough to look like a video
    expect(h.frameDt).toBeLessThanOrEqual(0.05);
    expect(h.frames.length).toBeGreaterThan(80);
    // how the star looked: their gun, helmet, backpack and outfit
    const s = h.ids.indexOf(star.__id);
    const entry = h.frames[0].find((e) => e.idx === s)!;
    expect(h.strings[entry.weapon]).toBe("ak47");
    expect(h.strings[entry.helmet]).toBe("helmet02");
    expect(entry.bag).toBe(2);
    expect(entry.health).toBe(100);
    expect(h.strings[h.outfits[s]]).toBe(star.outfit);
    // the bullets' flights, and the map around it
    expect(h.bullets.length).toBeGreaterThanOrEqual(3);
    expect(h.strings[h.bullets[0].type]).toBe("bullet_ak47");
    expect(h.bullets[0].dur).toBeGreaterThan(0);
    expect(h.obstacles.length + h.buildings.length).toBeGreaterThan(0);
    expect(h.gas.rad).toBeGreaterThan(0);

    // the smoke is in it, as puffs that grow
    const smokeFrames = h.props.filter((f) => f.some((p) => p.type === -1));
    expect(smokeFrames.length).toBeGreaterThan(10);
    expect(h.props).toHaveLength(h.frames.length);

    const msg = roundTrip(game.matchRecorder.makeMsg(true));
    const back = msg.highlight!;
    expect(back.ids).toEqual(h.ids);
    expect(back.strings).toEqual(h.strings);
    expect(back.outfits).toEqual(h.outfits);
    expect(back.frames.length).toBe(h.frames.length);
    const e2 = back.frames[0].find((e) => e.idx === s)!;
    expect(e2.weapon).toBe(entry.weapon);
    expect(e2.helmet).toBe(entry.helmet);
    expect(e2.bag).toBe(2);
    expect(e2.x).toBeCloseTo(entry.x, 1);
    expect(back.bullets.length).toBe(h.bullets.length);
    expect(back.props.map((f) => f.length)).toEqual(h.props.map((f) => f.length));
    const puffs = back.props.flat();
    expect(puffs.every((p) => p.type === -1)).toBeTruthy();
    expect(Math.max(...puffs.map((p) => p.z))).toBeGreaterThan(3);
    expect(back.bullets[0].x0).toBeCloseTo(h.bullets[0].x0, 1);
    expect(back.bullets[0].dur).toBeCloseTo(h.bullets[0].dur, 1);
    expect(back.obstacles.length).toBe(h.obstacles.length);
    expect(back.buildings.length).toBe(h.buildings.length);
    expect(back.events.map((e) => [e.frame, e.killer, e.victim])).toEqual(
        h.events.map((e) => [e.frame, e.killer, e.victim]),
    );
    expect(back.gas.rad).toBeCloseTo(h.gas.rad, 0);
});

test("Obstacles destroyed during the replay break at that moment; ones already broken stay broken", () => {
    const game = createGame(TeamMode.Solo, "main");
    const mid = v2.create(game.map.width / 2, game.map.height / 2);
    const star = game.playerBarn.addTestPlayer({ pos: v2.copy(mid), name: "Star" });
    const victim = game.playerBarn.addTestPlayer({ pos: v2.add(mid, v2.create(10, 0)), name: "V" });
    game.playerBarn.addTestPlayer({ pos: v2.add(mid, v2.create(300, 300)), name: "Away" });
    game.started = true;
    const near = game.map.obstacles.filter((o) => o.layer === 0 && v2.distance(o.pos, mid) < 40 && o.destructible);
    expect(near.length).toBeGreaterThan(1);
    const [before, during] = near;
    const dt = 1 / 30;
    const run = (secs: number) => {
        for (let t = 0; t < secs; t += dt) game.update(dt);
    };
    before.kill({ amount: 999, damageType: GameConfig.DamageType.Player, dir: v2.create(1, 0) });
    run(6);
    during.kill({ amount: 999, damageType: GameConfig.DamageType.Player, dir: v2.create(1, 0) });
    run(1);
    victim.kill({ amount: 999, damageType: GameConfig.DamageType.Player, source: star, dir: v2.create(1, 0) });
    run(3);

    const h = game.matchRecorder.highlight!;
    const find = (o: typeof before) =>
        h.obstacles.find((r) =>
            h.strings[r.type] === o.type && Math.abs(r.x - o.pos.x) < 0.1 && Math.abs(r.y - o.pos.y) < 0.1
        )!;
    expect(find(before).deadAt).toBe(0);
    const at = find(during).deadAt;
    expect(at).toBeGreaterThan(0);
    expect(Number.isFinite(at)).toBeTruthy();
    const alive = h.obstacles.find((r) => !Number.isFinite(r.deadAt));
    expect(alive).toBeDefined();
});
