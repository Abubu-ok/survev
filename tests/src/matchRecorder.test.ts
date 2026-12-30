import { expect, test } from "vitest";
import { ClientSocket } from "../../server/src/game/socket.ts";
import { GunDefs } from "../../shared/defs/gameObjects/gunDefs.ts";
import { GameConfig, TeamMode } from "../../shared/gameConfig.ts";
import * as net from "../../shared/net/net.ts";
import { v2, type Vec2 } from "../../shared/utils/v2.ts";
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

    const h = game.matchRecorder.makeMsg(false).clips[0];
    expect(h).toBeDefined();
    expect(h.starId).toBe(star.__id);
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
    expect(h.gas.length).toBe(Math.ceil(h.frames.length / net.GAS_EVERY));
    expect(h.gas[0].rad).toBeGreaterThan(0);

    // the smoke is in it, as puffs that grow
    const smokeFrames = h.props.filter((f) => f.some((p) => p.type === -1));
    expect(smokeFrames.length).toBeGreaterThan(10);
    expect(h.props).toHaveLength(h.frames.length);

    const msg = roundTrip(game.matchRecorder.makeMsg(true));
    const back = msg.clips[0];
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
    expect(back.gas).toHaveLength(h.gas.length);
    expect(back.gas[0].rad).toBeCloseTo(h.gas[0].rad, 0);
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

    const h = game.matchRecorder.makeMsg(false).clips[0];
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

/** A connection to a real person, which remembers the boards it was sent. */
class PersonSocket extends ClientSocket<any> {
    boards: net.MatchSummaryMsg[] = [];
    open = true;
    ip() {
        return "127.0.0.1";
    }
    closed() {
        return !this.open;
    }
    send(data: Uint8Array<ArrayBuffer>) {
        const read = new net.MsgStream(data);
        if (read.deserializeMsgType() !== net.MsgType.MatchSummary) return;
        const msg = new net.MatchSummaryMsg();
        msg.deserialize(read.getStream());
        this.boards.push(msg);
    }
    close() {
        this.open = false;
    }
}

test("Each person gets their own best moment and how they died, and the board says who killed whom with what", () => {
    const game = createGame(TeamMode.Solo, "main");
    const mid = v2.create(game.map.width / 2, game.map.height / 2);
    const add = (name: string, x: number, y: number) =>
        game.playerBarn.addTestPlayer({ pos: v2.add(mid, v2.create(x, y)), name });
    const star = add("Star", 0, 0);
    const me = add("Me", 20, 0);
    const victims = [0, 1, 2].map((i) => add(`V${i}`, 10, i * 4));
    add("Away", 300, 300);
    const socket = new PersonSocket();
    me.client.socket = socket;
    game.started = true;
    const dt = 1 / 30;
    const run = (secs: number) => {
        for (let t = 0; t < secs; t += dt) game.update(dt);
    };
    const kill = (victim: typeof me, source: typeof me, weapon: string) =>
        victim.kill({
            amount: 999,
            damageType: GameConfig.DamageType.Player,
            source,
            gameSourceType: weapon,
            dir: v2.create(1, 0),
        });
    run(2);
    // one kill by us, two by the star, then the star gets us
    kill(victims[0], me, "mp5");
    run(5);
    kill(victims[1], star, "ak47");
    run(1);
    kill(victims[2], star, "ak47");
    run(4);
    const dist = v2.distance(star.pos, me.pos);
    kill(me, star, "mosin");
    expect(socket.boards).toHaveLength(0);
    run(3);

    expect(socket.boards).toHaveLength(1);
    const msg = socket.boards[0];
    expect(msg.final).toBe(false);
    expect(msg.clips.map((c) => c.kind)).toEqual([
        net.HighlightKind.Match,
        net.HighlightKind.Mine,
        net.HighlightKind.Death,
    ]);
    const [match, mine, death] = msg.clips;
    expect(match.starId).toBe(star.__id);
    expect(match.kills).toBe(2);
    expect(mine.starId).toBe(me.__id);
    expect(mine.kills).toBe(1);
    // the last seconds before we died and a moment after, with the killer in it
    expect(death.starId).toBe(me.__id);
    expect(death.ids).toContain(star.__id);
    const ev = death.events.at(-1)!;
    expect(death.ids[ev.victim]).toBe(me.__id);
    expect(death.ids[ev.killer]).toBe(star.__id);
    expect(death.frames.length * death.frameDt).toBeGreaterThan(6);
    expect((death.frames.length - ev.frame) * death.frameDt).toBeGreaterThan(0.9);
    for (const c of msg.clips) expect(c.obstacles.length).toBeGreaterThan(0);

    const row = (id: number) => msg.players.find((p) => p.id === id)!;
    expect(row(me.__id)).toMatchObject({ dead: true, kills: 1, killedBy: star.__id, killedWith: "mosin" });
    expect(row(star.__id)).toMatchObject({ dead: false, kills: 3, killedBy: 0, topWeapon: "ak47" });
    expect(row(star.__id).longestKill).toBeGreaterThanOrEqual(Math.floor(dist));
});

test("Doors are as they were, what breaks later is still whole, and bunkers come along when someone's in one", () => {
    const game = createGame(TeamMode.Solo, "main");
    const door = game.map.obstacles.find((o) => o.isDoor && o.layer === 0 && o.door!.canUse && !o.door!.slideToOpen)!;
    expect(door).toBeDefined();
    const add = (name: string, x: number, y: number) =>
        game.playerBarn.addTestPlayer({ pos: v2.add(door.pos, v2.create(x, y)), name });
    const star = add("Star", 3, 0);
    const victim = add("V", 8, 0);
    game.playerBarn.addTestPlayer({ pos: v2.create(50, 50), name: "Away" });
    game.started = true;
    const run = (secs: number) => {
        for (let t = 0; t < secs; t += 1 / 30) game.update(1 / 30);
    };
    const closed = door.ori;
    // open when it starts, shut halfway through, open again when it's over
    door.openDoor(star);
    const opened = door.ori;
    run(6);
    door.closeDoor(star);
    run(1);
    const layer = victim.layer;
    victim.layer = 1;
    run(0.2);
    victim.layer = layer;
    victim.kill({
        amount: 999,
        damageType: GameConfig.DamageType.Player,
        source: star,
        gameSourceType: "ak47",
        dir: v2.create(1, 0),
    });
    run(3);
    door.openDoor(star);
    const later = game.map.obstacles.find((o) =>
        o.layer === 0 && o.destructible && !o.dead && o.minScale < o.maxScale && v2.distance(o.pos, door.pos) < 40
    )!;
    expect(later).toBeDefined();
    later.kill({ amount: 999, damageType: GameConfig.DamageType.Player, dir: v2.create(1, 0) });
    run(0.5);

    const h = roundTrip(game.matchRecorder.makeMsg(false)).clips[0];
    const at = h.obstacles.findIndex((o) => h.strings[o.type] === door.type && v2.distance(o, door.pos) < 0.2);
    expect(h.obstacles[at].ori).toBe(((opened % 4) + 4) % 4);
    const moves = h.doors.filter((d) => d.obstacle === at);
    expect(moves.map((d) => [d.open, d.ori])).toEqual([[false, closed]]);
    expect(moves[0].t).toBeGreaterThan(1);
    const whole = h.obstacles.find((o) => h.strings[o.type] === later.type && v2.distance(o, later.pos) < 0.1)!;
    expect(whole.deadAt).toBe(Infinity);
    expect(whole.scale).toBeCloseTo(later.maxScale, 1);
    // what did it, and the level below (someone was there for a moment)
    expect(h.strings[h.events[0].weapon]).toBe("ak47");
    expect(h.frames.flat().some((e) => e.layer === 1)).toBeTruthy();
});

test("Your best moment isn't sent twice when it's the match's best too", () => {
    const game = createGame(TeamMode.Solo, "main");
    const mid = v2.create(game.map.width / 2, game.map.height / 2);
    const me = game.playerBarn.addTestPlayer({ pos: v2.copy(mid), name: "Me" });
    const victim = game.playerBarn.addTestPlayer({ pos: v2.add(mid, v2.create(10, 0)), name: "V" });
    game.playerBarn.addTestPlayer({ pos: v2.add(mid, v2.create(300, 300)), name: "Away" });
    me.client.socket = new PersonSocket();
    game.started = true;
    for (let i = 0; i < 30; i++) game.update(1 / 30);
    victim.kill({ amount: 999, damageType: GameConfig.DamageType.Player, source: me, dir: v2.create(1, 0) });
    for (let i = 0; i < 120; i++) game.update(1 / 30);
    const clips = game.matchRecorder.makeMsg(false, me.client).clips;
    expect(clips.map((c) => c.kind)).toEqual([net.HighlightKind.Match]);
    expect(clips[0].starId).toBe(me.__id);
});

test("Once you have the board it keeps up with the match: who dies after you, and when", () => {
    const game = createGame(TeamMode.Solo, "main");
    const mid = v2.create(game.map.width / 2, game.map.height / 2);
    const add = (name: string, x: number, y: number) =>
        game.playerBarn.addTestPlayer({ pos: v2.add(mid, v2.create(x, y)), name });
    const star = add("Star", 0, 0);
    const me = add("Me", 20, 0);
    const later = add("Later", 10, 4);
    add("Away", 300, 300);
    add("Away2", -300, 300);
    const socket = new PersonSocket();
    me.client.socket = socket;
    game.started = true;
    const run = (secs: number) => {
        for (let t = 0; t < secs; t += 1 / 30) game.update(1 / 30);
    };
    const kill = (victim: typeof me) =>
        victim.kill({
            amount: 999,
            damageType: GameConfig.DamageType.Player,
            source: star,
            gameSourceType: "ak47",
            dir: v2.create(1, 0),
        });
    run(1);
    kill(me);
    run(3);
    expect(socket.boards).toHaveLength(1);
    expect(socket.boards[0].players.find((p) => p.id === later.__id)!.dead).toBe(false);

    // nothing changes: nothing more is sent
    run(5);
    expect(socket.boards).toHaveLength(1);

    run(3);
    kill(later);
    const diedAt = later.timeAlive;
    run(2.5);
    expect(socket.boards).toHaveLength(2);
    const update = roundTrip(socket.boards[1]);
    expect(update.boardOnly).toBe(true);
    expect(update.final).toBe(false);
    expect(update.clips).toHaveLength(0);
    const row = update.players.find((p) => p.id === later.__id)!;
    expect(row).toMatchObject({ dead: true, killedBy: star.__id, killedWith: "ak47" });
    expect(row.timeAlive).toBe(Math.round(diedAt));
    expect(update.players.find((p) => p.id === star.__id)!.kills).toBe(2);

    // a closed connection is dropped
    socket.open = false;
    kill(add("Gone", 12, 8));
    run(2.5);
    expect(socket.boards).toHaveLength(2);
    expect(game.matchRecorder.watchers.size).toBe(0);
});

test("The board counts how many bullets each player fired and how many hit someone on another side", () => {
    const game = createGame(TeamMode.Solo, "main");
    const mid = v2.create(game.map.width / 2, game.map.height / 2);
    const add = (name: string, x: number, y: number) =>
        game.playerBarn.addTestPlayer({ pos: v2.add(mid, v2.create(x, y)), name });
    const shooter = add("Shooter", 0, 0);
    const target = add("Target", 5, 0);
    add("Away", 300, 300);
    game.started = true;
    const run = (secs: number) => {
        for (let t = 0; t < secs; t += 1 / 30) game.update(1 / 30);
    };
    // nothing but open ground between them, whatever the map put there
    for (const o of game.map.obstacles) {
        if (v2.distance(o.pos, mid) < 12) {
            o.kill({ amount: 9999, damageType: GameConfig.DamageType.Player, dir: v2.create(1, 0) });
        }
    }
    target.health = 100;
    const fire = (gun: string, dir: Vec2) => {
        shooter.weaponManager.setWeapon(GameConfig.WeaponSlot.Primary, gun, 30);
        shooter.weaponManager.setCurWeapIndex(GameConfig.WeaponSlot.Primary);
        shooter.dir = dir;
        shooter.weaponManager.fireWeapon(false, true);
        run(0.5);
        target.health = 100;
    };
    run(0.5);
    fire("m9", v2.create(1, 0));
    fire("m9", v2.create(-1, 0));
    // a shotgun: each pellet counts
    fire("m870", v2.create(1, 0));

    const row = game.matchRecorder.boardPlayers().find((p) => p.id === shooter.__id)!;
    const pellets = GunDefs.m870.bulletCount;
    expect(row.shots).toBe(2 + pellets);
    // the one fired the other way missed; up close most of the shotgun's pellets land
    expect(row.hits).toBeGreaterThanOrEqual(2);
    expect(row.hits).toBeLessThanOrEqual(1 + pellets);
    const sent = roundTrip(game.matchRecorder.makeMsg(false)).players.find((p) => p.id === shooter.__id)!;
    expect(sent).toMatchObject({ shots: row.shots, hits: row.hits });
});
