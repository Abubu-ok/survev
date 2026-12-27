import { expect, test } from "vitest";
import { OfflineBotManager } from "../../client/src/offline/offlineBots.ts";
import { TeamMode } from "../../shared/gameConfig.ts";
import * as net from "../../shared/net/net.ts";
import { createGame } from "./gameTestHelpers.ts";
import "./testHelpers.ts";

// Matches with thousands of bots (the bot count has no real limit any more)

test("A growable message stream doubles its buffer instead of throwing when a message doesn't fit", () => {
    const stream = new net.MsgStream(new ArrayBuffer(16), true);
    for (let i = 0; i < 3000; i++) {
        const msg = new net.KillMsg();
        msg.itemSourceType = "mp5";
        msg.damageType = 1;
        msg.targetId = i + 1;
        msg.killerId = 7;
        msg.killCreditId = 7;
        msg.killerKills = i % 200;
        msg.downed = false;
        msg.killed = true;
        stream.serializeMsg(net.MsgType.Kill, msg);
    }
    // and raw bytes copied in after (the map, the shared per-tick stream)
    const extra = new net.MsgStream(new ArrayBuffer(5000));
    for (let i = 0; i < 4000; i++) extra.stream.writeUint8(i & 255);
    stream.reserve(extra.stream.byteIndex);
    stream.stream.writeBytes(extra.stream, 0, extra.stream.byteIndex);
    expect(stream.arrayBuf.byteLength).toBeGreaterThan(16);

    const read = new net.MsgStream(stream.getBuffer());
    for (let i = 0; i < 3000; i++) {
        expect(read.deserializeMsgType()).toBe(net.MsgType.Kill);
        const msg = new net.KillMsg();
        msg.deserialize(read.stream);
        read.stream.readAlignToNextByte();
        expect(msg.targetId).toBe(i + 1);
        expect(msg.killerKills).toBe(i % 200);
    }
    expect(read.stream.readUint8()).toBe(0);
    expect(read.stream.readUint8()).toBe(1);
});

test("A fixed-size message stream still throws when it's full", () => {
    const stream = new net.MsgStream(new ArrayBuffer(16));
    expect(() => {
        for (let i = 0; i < 100; i++) stream.serializeMsg(net.MsgType.AliveCounts, new net.AliveCountsMsg());
    }).toThrow();
});

test("Alive counts go past 255", () => {
    const stream = new net.MsgStream(new ArrayBuffer(64));
    const msg = new net.AliveCountsMsg();
    msg.teamAliveCounts = [3000, 256, 1];
    stream.serializeMsg(net.MsgType.AliveCounts, msg);
    const read = new net.MsgStream(stream.getBuffer());
    expect(read.deserializeMsgType()).toBe(net.MsgType.AliveCounts);
    const out = new net.AliveCountsMsg();
    out.deserialize(read.stream);
    expect(out.teamAliveCounts).toEqual([3000, 256, 1]);
});

test("The end of match board lists everyone, past 1023 players", () => {
    const msg = new net.MatchSummaryMsg();
    msg.players = Array.from({ length: 1500 }, (_, i) => ({
        id: i + 1,
        name: `Bot ${i}`,
        teamId: i + 1,
        groupId: i + 1,
        kills: 0,
        damage: 0,
        damageTaken: 0,
        timeAlive: 0,
        dead: true,
        killedBy: 0,
        killedWith: "",
        topWeapon: "",
        longestKill: 0,
        shots: 0,
        hits: 0,
    }));
    const stream = new net.MsgStream(new ArrayBuffer(1024), true);
    stream.serializeMsg(net.MsgType.MatchSummary, msg);
    const read = new net.MsgStream(stream.getBuffer());
    read.deserializeMsgType();
    const out = new net.MatchSummaryMsg();
    out.deserialize(read.stream);
    expect(out.players.length).toBe(1500);
    expect(out.players[1499].name).toBe("Bot 1499");
});

test("A solo match takes more than 1023 bots (each its own group)", () => {
    const game = createGame(TeamMode.Solo, "main");
    game.map.mapDef.gameMode.maxPlayers = 1200;
    const bots = new OfflineBotManager(game, 5);
    bots.queueBots(1100, undefined, 0);
    bots.admit(0);
    expect(bots.bots.length).toBe(1100);
    expect(new Set(bots.bots.map((b) => b.player.groupId)).size).toBe(1100);
    for (let i = 0; i < 10; i++) {
        bots.update(1 / 30);
        game.update(1 / 30);
    }
    expect(game.playerBarn.livingPlayers.length).toBeGreaterThan(1000);
}, 60_000);
