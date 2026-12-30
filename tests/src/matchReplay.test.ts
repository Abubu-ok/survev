import { expect, test } from "vitest";
import { GameConfig, TeamMode } from "../../shared/gameConfig.ts";
import { decodeReplay, gzipReplay, readReplayMeta, unzipReplay } from "../../shared/net/matchReplay.ts";
import * as net from "../../shared/net/net.ts";
import { v2 } from "../../shared/utils/v2.ts";
import { createGame } from "./gameTestHelpers.ts";
import "./testHelpers.ts";

function playMatch() {
    const game = createGame(TeamMode.Solo, "main");
    game.keepReplay = true;
    let saved: Uint8Array | undefined;
    game.saveReplay = (bytes) => {
        saved = bytes;
    };
    const mid = v2.create(game.map.width / 2, game.map.height / 2);
    const star = game.playerBarn.addTestPlayer({ pos: v2.copy(mid), name: "Star" });
    const victim = game.playerBarn.addTestPlayer({ pos: v2.add(mid, v2.create(10, 0)), name: "Victim" });
    // far off on the other side of the map: in the replay too
    const away = game.playerBarn.addTestPlayer({ pos: v2.create(60, 60), name: "Away" });
    star.weaponManager.setWeapon(GameConfig.WeaponSlot.Primary, "ak47", 30);
    star.weaponManager.setCurWeapIndex(GameConfig.WeaponSlot.Primary);
    game.started = true;

    const dt = 1 / 30;
    const run = (secs: number) => {
        for (let t = 0; t < secs; t += dt) game.update(dt);
    };
    run(2);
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
        // (as the weapon code does when it fires)
        game.matchRecorder.onShot(star);
        run(0.3);
    }
    victim.kill({ amount: 999, damageType: GameConfig.DamageType.Player, source: star, dir: v2.create(1, 0) });
    run(2);
    away.kill({ amount: 999, damageType: GameConfig.DamageType.Player, source: star, dir: v2.create(1, 0) });
    run(3);
    game.stop();
    return { game, saved, star, victim, away };
}

test("Whole-match replay: everyone, all over the map, from start to end, and the map to draw it on", async () => {
    const { game, saved, star, victim, away } = playMatch();
    expect(saved).toBeDefined();

    // what it is can be read without reading all of it (for lists)
    const meta = readReplayMeta(saved!);
    expect(meta.gameId).toBe(game.id);
    expect(meta.mapName).toBe("main");
    expect(meta.teamMode).toBe(TeamMode.Solo);
    // (until the match stopped itself, 1.8 s after the last kill)
    expect(meta.duration).toBeGreaterThan(6);
    expect(meta.starId).toBe(star.__id);

    // gzipped for saving, and back
    const zipped = await gzipReplay(saved!);
    expect(zipped.length).toBeLessThan(saved!.length);
    const { clip, board, map } = decodeReplay(await unzipReplay(zipped));

    expect(clip.whole).toBe(true);
    expect(clip.frameDt).toBeCloseTo(0.1);
    expect(clip.frames.length).toBeGreaterThan(60);
    // everyone, however far apart
    for (const p of [star, victim, away]) expect(clip.ids).toContain(p.__id);
    const a = clip.ids.indexOf(away.__id);
    const first = clip.frames[0].find((e) => e.idx === a)!;
    // (where they were put, give or take being nudged out of something)
    expect(Math.abs(first.x - 60)).toBeLessThan(3);
    expect(Math.abs(first.y - 60)).toBeLessThan(3);
    // dead players drop out of the frames after they die
    const v = clip.ids.indexOf(victim.__id);
    expect(clip.frames[clip.frames.length - 1].some((e) => e.idx === v)).toBe(false);
    // what the star held, and the shots
    const s = clip.ids.indexOf(star.__id);
    const e = clip.frames[5].find((e) => e.idx === s)!;
    expect(clip.strings[e.weapon]).toBe("ak47");
    expect(clip.bullets.length).toBeGreaterThanOrEqual(3);
    expect(clip.strings[clip.bullets[0].type]).toBe("bullet_ak47");
    expect(clip.frames.some((f) => f.some((e) => e.idx === s && e.fired))).toBe(true);
    // both kills, at the right moments
    expect(clip.events).toHaveLength(2);
    expect(clip.events.every((ev) => ev.killer === s)).toBe(true);
    expect(clip.events[0].frame).toBeGreaterThan(25);
    expect(clip.events[1].frame).toBeGreaterThan(clip.events[0].frame + 15);
    // the whole map, not just around the fight
    expect(clip.obstacles.length).toBeGreaterThan(500);
    expect(clip.buildings.length).toBeGreaterThan(10);
    const xs = clip.obstacles.map((o) => o.x);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(game.map.width * 0.7);
    // and the stats board
    expect(board.find((b) => b.id === star.__id)?.kills).toBe(2);
    expect(board.find((b) => b.id === victim.__id)?.dead).toBe(true);

    // the map the client draws it on
    const read = new net.MsgStream(map);
    expect(read.deserializeMsgType()).toBe(net.MsgType.Map);
    const mapMsg = new net.MapMsg();
    mapMsg.deserialize(read.getStream());
    expect(mapMsg.mapName).toBe("main");
    expect(mapMsg.width).toBe(game.map.width);
});

test("Whole-match replay: only kept when asked for", () => {
    const game = createGame(TeamMode.Solo, "main");
    let saved = false;
    game.saveReplay = () => {
        saved = true;
    };
    game.playerBarn.addTestPlayer({});
    game.playerBarn.addTestPlayer({});
    game.started = true;
    for (let i = 0; i < 60; i++) game.update(1 / 30);
    game.stop();
    expect(saved).toBe(false);
    expect(game.matchRecorder.whole).toBeUndefined();
});
