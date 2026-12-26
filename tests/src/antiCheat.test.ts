import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { Config } from "../../server/src/config.ts";
import { AntiCheatSettings } from "../../server/src/game/antiCheat.ts";
import { AntiCheatMemory } from "../../server/src/game/antiCheatMemory.ts";
import type { Game } from "../../server/src/game/game.ts";
import type { Player } from "../../server/src/game/objects/player.ts";
import { ClientSocket } from "../../server/src/game/socket.ts";
import { GameConfig, TeamMode } from "../../shared/gameConfig.ts";
import * as net from "../../shared/net/net.ts";
import type { GameWsDisconnectReason } from "../../shared/types/api.ts";
import { math } from "../../shared/utils/math.ts";
import { v2, type Vec2 } from "../../shared/utils/v2.ts";
import { createGame } from "./gameTestHelpers.ts";

/** a socket that isn't the bots' NoOpSocket, so the anti-cheat treats the player as a person */
class FakeSocket extends ClientSocket<object> {
    closedWith?: GameWsDisconnectReason;
    ip() {
        return "127.0.0.1";
    }
    closed() {
        return this.closedWith !== undefined;
    }
    send() {}
    close(reason?: GameWsDisconnectReason) {
        this.closedWith = reason ?? "host_closed";
    }
}

const TICK = 0.01;

function makeHuman(game: Game, pos: Vec2) {
    const player = game.playerBarn.addTestPlayer({ pos });
    const socket = new FakeSocket();
    player.client.socket = socket as any;
    socket.setUserData(player.client);
    return { player, socket };
}

function giveGun(player: Player, type: string) {
    player.weaponManager.setWeapon(GameConfig.WeaponSlot.Primary, type, 30);
    player.weaponManager.setCurWeapIndex(GameConfig.WeaponSlot.Primary, true);
}

/** send an input the way the real client does: serialized, so the aim gets the same 10 bit rounding */
function sendInput(game: Game, socket: FakeSocket, input: Partial<net.InputMsg>) {
    const msg = Object.assign(new net.InputMsg(), input);
    const stream = new net.MsgStream(new ArrayBuffer(128));
    stream.serializeMsg(net.MsgType.Input, msg);
    const bytes = stream.getBuffer();
    game.clientBarn.handleMsg(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), socket as any);
}

function step(game: Game, seconds = TICK) {
    vi.advanceTimersByTime(seconds * 1000);
    game.step(seconds);
}

/** a target strafing left and right in front of the shooter (moved directly so walls can't block it) */
function strafe(target: Player, t: number, center: Vec2) {
    target.pos = v2.add(center, v2.create(Math.sin(t * 1.3) * 8, 15));
    target.game.grid.updateObject(target);
    target.setDirty();
}

function score(game: Game, player: Player, category?: keyof typeof AntiCheatSettings.weights) {
    const summary = game.antiCheat.summary(player);
    if (!summary) return 0;
    return category ? (summary.reasons[category] ?? 0) : summary.score;
}

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
    vi.useFakeTimers({ toFake: ["performance", "Date"] });
    Config.debug.allowEditMsg = false;
    // keep the anti-cheat's report lines out of the test output
    warn = vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
    vi.useRealTimers();
    warn.mockRestore();
});

function duel() {
    const game = createGame(TeamMode.Solo, "test_normal");
    const center = v2.create(game.map.width / 2, game.map.height / 2);
    const shooter = makeHuman(game, center);
    const target = game.playerBarn.addTestPlayer({ pos: v2.add(center, v2.create(0, 15)) });
    target.debug.godMode = true;
    shooter.player.debug.godMode = true;
    return { game, shooter, target, center };
}

test("Anti-cheat: aimbot locked onto a moving target is flagged", () => {
    const { game, shooter, target, center } = duel();
    giveGun(shooter.player, "mp5");

    for (let t = 0; t < 20; t += TICK) {
        strafe(target, t, center);
        shooter.player.weapons[GameConfig.WeaponSlot.Primary].ammo = 30;
        const toTarget = v2.sub(target.pos, shooter.player.pos);
        sendInput(game, shooter.socket, {
            toMouseDir: v2.normalize(toTarget),
            toMouseLen: Math.min(v2.length(toTarget), net.Constants.MouseMaxDist),
            shootHold: true,
        });
        step(game);
    }

    expect(score(game, shooter.player, "aimlock")).toBeGreaterThan(0);
}, 20_000);

test("Anti-cheat: a human tracking the same target is not flagged", () => {
    const { game, shooter, target, center } = duel();
    giveGun(shooter.player, "mp5");

    // people aim slightly behind a moving target, and wobble around it
    const lagged: Vec2[] = [];
    let wobble = 0;
    for (let t = 0; t < 20; t += TICK) {
        strafe(target, t, center);
        shooter.player.weapons[GameConfig.WeaponSlot.Primary].ammo = 30;
        lagged.push(v2.copy(target.pos));
        const aimAt = lagged[Math.max(0, lagged.length - 12)];
        wobble = wobble * 0.9 + (Math.random() - 0.5) * 0.4;
        const toTarget = v2.add(v2.sub(aimAt, shooter.player.pos), v2.create(wobble, 0));
        sendInput(game, shooter.socket, {
            toMouseDir: v2.normalize(toTarget),
            toMouseLen: Math.min(v2.length(toTarget), net.Constants.MouseMaxDist),
            shootHold: true,
        });
        step(game);
    }

    // they really were shooting and hitting, so the checks had something to judge
    const summary = game.antiCheat.summary(shooter.player)!;
    expect(summary.shots).toBeGreaterThan(100);
    expect(summary.hits).toBeGreaterThan(50);
    expect(score(game, shooter.player, "aimlock")).toBe(0);
    expect(score(game, shooter.player, "trigger")).toBe(0);
    expect(score(game, shooter.player, "snap")).toBe(0);
    expect(score(game, shooter.player, "spin")).toBe(0);
});

test("Anti-cheat: perfectly timed clicking is flagged as a macro, human clicking isn't", () => {
    for (const human of [false, true]) {
        const { game, shooter } = duel();
        giveGun(shooter.player, "m9");
        let next = 0;
        for (let t = 0; t < 6; t += TICK) {
            shooter.player.weapons[GameConfig.WeaponSlot.Primary].ammo = 15;
            const click = t >= next;
            if (click) next = t + (human ? 0.17 + Math.random() * 0.08 : 0.2);
            sendInput(game, shooter.socket, {
                toMouseDir: v2.create(1, 0),
                toMouseLen: 10,
                shootStart: click,
                shootHold: click,
            });
            step(game);
        }
        if (human) expect(score(game, shooter.player, "macro")).toBe(0);
        else expect(score(game, shooter.player, "macro")).toBeGreaterThan(0);
    }
});

test("Anti-cheat: packets a real client can't send are dropped and flagged", () => {
    const { game, shooter } = duel();
    const input = new net.InputMsg();
    input.inputs = [
        GameConfig.Input.Interact,
        GameConfig.Input.Interact,
        GameConfig.Input.Reload,
        GameConfig.Input.Reload,
        GameConfig.Input.Reload,
        GameConfig.Input.Reload,
        GameConfig.Input.Reload,
        GameConfig.Input.Reload,
        GameConfig.Input.Reload,
    ];
    // bypass the client's own limit of 7 different inputs
    expect(game.antiCheat.onMsg(shooter.player.client, net.MsgType.Input, input)).toBe(false);
    expect(score(game, shooter.player, "packets")).toBeGreaterThan(0);

    const emote = new net.EmoteMsg();
    emote.type = "mp5";
    expect(game.antiCheat.onMsg(shooter.player.client, net.MsgType.Emote, emote)).toBe(false);

    // a normal input still goes through
    expect(game.antiCheat.onMsg(shooter.player.client, net.MsgType.Input, new net.InputMsg())).toBe(true);
});

test("Anti-cheat: a message flood is kicked, a 360Hz monitor isn't", () => {
    const { game, shooter } = duel();
    // a fast monitor: 360 inputs a second for 5 seconds
    for (let i = 0; i < 360 * 5; i++) {
        sendInput(game, shooter.socket, { toMouseDir: v2.create(1, 0), toMouseLen: 5 + (i % 2) });
        vi.advanceTimersByTime(1000 / 360);
    }
    expect(shooter.socket.closedWith).toBeUndefined();
    expect(score(game, shooter.player, "flood")).toBe(0);

    // a flood: thousands at once
    for (let i = 0; i < 5000 && !shooter.socket.closedWith; i++) {
        sendInput(game, shooter.socket, { toMouseDir: v2.create(1, 0), toMouseLen: 5 + (i % 2) });
    }
    expect(shooter.socket.closedWith).toBe("rate_limited");
});

test("Anti-cheat: bots and dev servers are left alone", () => {
    const { game, target } = duel();
    const input = new net.InputMsg();
    input.inputs = new Array(9).fill(GameConfig.Input.Reload);
    // target is a NoOpSocket bot
    expect(game.antiCheat.onMsg(target.client, net.MsgType.Input, input)).toBe(true);

    Config.debug.allowEditMsg = true;
    const human = makeHuman(game, target.pos);
    expect(game.antiCheat.onMsg(human.player.client, net.MsgType.Input, input)).toBe(true);
});

test("Anti-cheat: joystick flicks on mobile aren't flagged, the same flicks with a mouse are", () => {
    for (const mobile of [false, true]) {
        const { game, shooter, target } = duel();
        giveGun(shooter.player, "m9");

        // every 0.3s: look 90 degrees away, then flick onto the target and fire in the same input
        for (let frame = 0; frame < 1200; frame++) {
            shooter.player.weapons[GameConfig.WeaponSlot.Primary].ammo = 15;
            const toTarget = v2.sub(target.pos, shooter.player.pos);
            const phase = frame % 30;
            const away = phase === 0;
            const fire = phase === 1;
            const dir = away ? v2.perp(v2.normalize(toTarget)) : v2.normalize(toTarget);
            sendInput(game, shooter.socket, {
                toMouseDir: dir,
                // on mobile this is how far the aim stick is pushed, not a cursor distance
                toMouseLen: mobile ? 20 : Math.min(v2.length(toTarget), net.Constants.MouseMaxDist),
                touchMoveActive: mobile,
                touchMoveLen: 0,
                shootStart: fire,
                shootHold: fire,
            });
            step(game);
        }

        if (mobile) {
            expect(score(game, shooter.player, "snap")).toBe(0);
            expect(score(game, shooter.player, "trigger")).toBe(0);
        } else {
            expect(score(game, shooter.player, "snap")).toBeGreaterThan(0);
        }
    }
});

test("Anti-cheat: a mobile player's aim following their movement doesn't count as aiming", () => {
    const { game, shooter, target } = duel();
    const toTarget = v2.normalize(v2.sub(target.pos, shooter.player.pos));
    // running toward the target with the aim stick let go: the client points the aim where they run
    sendInput(game, shooter.socket, {
        toMouseDir: toTarget,
        toMouseLen: 0,
        touchMoveActive: true,
        touchMoveDir: toTarget,
        touchMoveLen: 255,
    });
    sendInput(game, shooter.socket, {
        toMouseDir: toTarget,
        toMouseLen: 0,
        touchMoveActive: true,
        touchMoveDir: toTarget,
        touchMoveLen: 255,
    });
    // reach into the private aim history: the latest sample should be marked as following movement
    const suspect = (game.antiCheat as any).suspects.get(shooter.player);
    expect(suspect.mobile).toBe(true);
    expect(suspect.aim.latest().followsMove).toBe(true);
});

/** aim at this angle (radians), the way the client sends it */
function aimInput(angle: number, extra: Partial<net.InputMsg> = {}): Partial<net.InputMsg> {
    return { toMouseDir: v2.create(Math.cos(angle), Math.sin(angle)), toMouseLen: 20, ...extra };
}

test("Anti-cheat: a spinbot (aim spinning round, turning onto the target to shoot) is flagged", () => {
    const { game, shooter, target, center } = duel();
    giveGun(shooter.player, "m9");
    let angle = 0;
    for (let t = 0; t < 12; t += TICK) {
        strafe(target, t, center);
        shooter.player.weapons[GameConfig.WeaponSlot.Primary].ammo = 15;
        // 4 turns a second, and every quarter second one input on the target with the trigger pulled
        angle += Math.PI * 2 * 4 * TICK;
        const shoot = Math.round(t / TICK) % 25 === 0;
        const toTarget = v2.sub(target.pos, shooter.player.pos);
        sendInput(
            game,
            shooter.socket,
            shoot
                ? aimInput(Math.atan2(toTarget.y, toTarget.x), { shootStart: true, shootHold: true })
                : aimInput(angle),
        );
        step(game);
    }
    expect(score(game, shooter.player, "spin")).toBeGreaterThan(0);
});

test("Anti-cheat: spinning for fun isn't flagged, and neither is turning round to shoot someone", () => {
    const { game, shooter, target, center } = duel();
    giveGun(shooter.player, "m9");
    let angle = 0;
    for (let t = 0; t < 30; t += TICK) {
        strafe(target, t, center);
        shooter.player.weapons[GameConfig.WeaponSlot.Primary].ammo = 15;
        const toTarget = v2.sub(target.pos, shooter.player.pos);
        const at = Math.atan2(toTarget.y, toTarget.x);
        // 5 seconds out of every 10: spin round (and fire away, mostly at nothing);
        // the rest: a quick turn round onto the target, aim a moment, then shoot
        const phase = t % 10;
        if (phase < 5) {
            angle += Math.PI * 2 * 3 * TICK;
            const click = Math.round(t / TICK) % 20 === 0;
            sendInput(game, shooter.socket, aimInput(angle, { shootStart: click, shootHold: click }));
        } else {
            const turning = Math.min((phase - 5) / 0.4, 1);
            const aim = angle + math.angleDiff(angle, at) * turning;
            const click = phase > 5.6 && Math.round(t / TICK) % 30 === 0;
            sendInput(game, shooter.socket, aimInput(aim, { shootStart: click, shootHold: click }));
            if (turning >= 1) angle = at;
        }
        step(game);
    }
    const summary = game.antiCheat.summary(shooter.player)!;
    expect(summary.shots).toBeGreaterThan(50);
    expect(score(game, shooter.player, "spin")).toBe(0);
});

test("Anti-cheat: someone who scored high in an earlier match starts this one with part of it", () => {
    const { game, shooter } = duel();
    const recorded: unknown[] = [];
    game.recordAntiCheat = (rec) => recorded.push(rec);
    // earlier: score 80 and kicked once -> half of 80, plus 15 for the kick, capped under the report score
    game.antiCheat.carryOver(shooter.player, { score: 80, kicks: 1 });
    const cfg = AntiCheatSettings.repeat;
    expect(cfg.maxFloor).toBeLessThan(AntiCheatSettings.reportScore);
    expect(score(game, shooter.player)).toBe(cfg.maxFloor);

    // it doesn't decay away, and on its own it never reports anyone
    step(game, 120);
    expect(score(game, shooter.player)).toBe(cfg.maxFloor);
    expect(warn).not.toHaveBeenCalled();

    // so a little fresh evidence is enough this time
    game.antiCheat.flag(shooter.player, "macro", AntiCheatSettings.weights.macro, "test");
    const reported = warn.mock.calls.map((args: unknown[]) => args.join(" ")).join("\n");
    expect(reported).toContain("suspected of cheating");
    expect(reported).toContain("kicked 1x before");
    // the game server already has their 80; it hears again once they go past it, for the match after this
    expect(recorded).toEqual([]);
    for (let i = 0; i < 2; i++) game.antiCheat.flag(shooter.player, "macro", AntiCheatSettings.weights.macro, "test");
    // (that's past the kick score too: kicked and banned)
    expect(recorded).toEqual([
        expect.objectContaining({ score: cfg.maxFloor + AntiCheatSettings.weights.macro * 3, kicked: true }),
    ]);
    expect(shooter.socket.closedWith).toBe("ip_banned");

    // a clean record carries nothing; bots never do
    const other = makeHuman(game, v2.create(10, 10));
    game.antiCheat.carryOver(other.player, undefined);
    expect(score(game, other.player)).toBe(0);
    const bot = game.playerBarn.addTestPlayer({ pos: v2.create(20, 20) });
    game.antiCheat.carryOver(bot, { score: 90, kicks: 2 });
    expect(game.antiCheat.summary(bot)).toBeUndefined();
});

test("Anti-cheat memory: kept by account and by address for half an hour, kicks add up", () => {
    let now = 0;
    // (kicks without bans here: see the next test for those)
    const memory = new AntiCheatMemory(30 * 60 * 1000, () => now, []);
    memory.record({ userId: "acct", ip: "1.2.3.4", score: 60, kicked: false });
    memory.record({ userId: "acct", ip: "1.2.3.4", score: 40, kicked: true });
    expect(memory.priorFor("acct", "9.9.9.9")).toEqual({ score: 60, kicks: 1 });
    // logged out, same address
    expect(memory.priorFor(null, "1.2.3.4")).toEqual({ score: 60, kicks: 1 });
    // a new account from a new address in the same session: found by the address it shares
    memory.record({ userId: "alt", ip: "1.2.3.4", score: 30, kicked: true });
    expect(memory.priorFor("alt", "5.5.5.5")).toEqual({ score: 60, kicks: 2 });
    expect(memory.priorFor("someone", "8.8.8.8")).toBeUndefined();
    now += 31 * 60 * 1000;
    expect(memory.priorFor("acct", "1.2.3.4")).toBeUndefined();
});

test("Anti-cheat: one stray touch packet doesn't make a mouse player count as mobile", () => {
    const { game, shooter } = duel();
    const suspect = () => (game.antiCheat as any).suspects.get(shooter.player);
    sendInput(game, shooter.socket, { toMouseDir: v2.create(1, 0), toMouseLen: 10, touchMoveActive: true });
    for (let i = 0; i < 40; i++) {
        sendInput(game, shooter.socket, { toMouseDir: v2.create(1, 0), toMouseLen: 10 + (i % 2) });
    }
    expect(suspect().mobile).toBe(false);
    // joined on a phone: mobile whatever they send
    shooter.player.isMobile = true;
    sendInput(game, shooter.socket, { toMouseDir: v2.create(1, 0), toMouseLen: 10 });
    expect(suspect().mobile).toBe(true);
});

test("Anti-cheat bans: a kick bans the account and address, longer each time, and the server refuses them", () => {
    let now = 0;
    const hour = 60 * 60 * 1000;
    const memory = new AntiCheatMemory(30 * 60 * 1000, () => now, [24, 24 * 7, 24 * 30]);
    const cheater = { userId: "acct", ip: "1.2.3.4" };
    // a high score alone isn't a ban
    expect(memory.record({ ...cheater, score: 70, kicked: false })).toBeUndefined();
    expect(memory.banFor("acct", "1.2.3.4")).toBeUndefined();

    const first = memory.record({ ...cheater, score: 110, kicked: true })!;
    expect(first.hours).toBe(24);
    expect(new Date(first.expiresIn).getTime()).toBe(now + 24 * hour);
    // by account from anywhere, by address logged out; a team with them in it is refused too
    expect(memory.banFor("acct", "5.5.5.5")).toMatchObject({ permanent: false, reason: AntiCheatSettings.ban.reason });
    expect(memory.banFor(null, "1.2.3.4")).toBeDefined();
    expect(memory.banForAny([{ userId: null, ip: "9.9.9.9" }, { userId: "acct", ip: "8.8.8.8" }])).toBeDefined();
    expect(memory.banForAny([{ userId: "friend", ip: "9.9.9.9" }])).toBeUndefined();

    // over after a day; caught again soon after: a week, then a month
    now += 24 * hour + 1;
    expect(memory.banFor("acct", "1.2.3.4")).toBeUndefined();
    expect(memory.record({ ...cheater, score: 105, kicked: true })!.hours).toBe(24 * 7);
    now += 24 * 7 * hour + 1;
    expect(memory.record({ ...cheater, score: 105, kicked: true })!.hours).toBe(24 * 30);
    expect(memory.record({ ...cheater, score: 105, kicked: true })!.hours).toBe(24 * 30);
    // and in their next match (after the ban) they start well up
    now += 24 * 30 * hour + 1;
    expect(memory.banFor("acct", "1.2.3.4")).toBeUndefined();
    expect(memory.priorFor("acct", "1.2.3.4")).toEqual({ score: 110, kicks: 4 });

    // with bans off (ANTICHEAT_ACTION=kick or log) kicks don't ban
    const noBans = new AntiCheatMemory(30 * 60 * 1000, () => now, []);
    expect(noBans.record({ ...cheater, score: 110, kicked: true })).toBeUndefined();
    expect(noBans.banFor("acct", "1.2.3.4")).toBeUndefined();
});

test("Anti-cheat: \"log\" only reports, \"kick\" kicks without a ban, a message flood never bans", () => {
    const before = AntiCheatSettings.action;
    try {
        for (const action of ["log", "kick"] as const) {
            AntiCheatSettings.action = action;
            const { game, shooter } = duel();
            for (let i = 0; i < 6; i++) game.antiCheat.flag(shooter.player, "macro", 20, "test");
            expect(shooter.socket.closedWith).toBe(action === "log" ? undefined : "invalid_packet");
        }
    } finally {
        AntiCheatSettings.action = before;
    }
    // lag spikes dropping inputs: reported, never scored
    const { game, shooter } = duel();
    for (let i = 0; i < 1000; i++) {
        sendInput(game, shooter.socket, { toMouseDir: v2.create(1, 0), toMouseLen: 5 + (i % 2) });
    }
    expect(score(game, shooter.player, "flood")).toBeGreaterThan(0);
    expect(score(game, shooter.player)).toBe(0);
    expect(shooter.socket.closedWith).toBeUndefined();
});
