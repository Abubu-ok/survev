import { expect, test } from "vitest";
import type { Client } from "../../server/src/game/client.ts";
import { Game } from "../../server/src/game/game.ts";
import type { Player } from "../../server/src/game/objects/player.ts";
import { GameObjectDefs } from "../../shared/defs/register.ts";
import { GameConfig, TeamMode } from "../../shared/gameConfig.ts";
import { BitStream } from "../../shared/net/net.ts";
import { SpectateAction, SpectateMsg } from "../../shared/net/spectateMsg.ts";
import { v2 } from "../../shared/utils/v2.ts";
import { createGame } from "./gameTestHelpers.ts";
import "./testHelpers.ts";

const { WeaponSlot } = GameConfig;

function kill(p: Player) {
    p.kill({ amount: 999, damageType: GameConfig.DamageType.Player, dir: v2.create(1, 0) });
}

test("Faction teams get more of every role the more players they have (the commander stays one)", () => {
    const rolesFor = (perTeam: number, role: string) => {
        const game = createGame(TeamMode.Squad, "test_faction");
        const [red, blue] = game.playerBarn.teams;
        for (let i = 0; i < perTeam; i++) {
            game.playerBarn.addTestPlayer({ team: red });
            game.playerBarn.addTestPlayer({ team: blue });
        }
        game.playerBarn.scheduledRoles.push({ role, time: 0 });
        game.playerBarn.update(0.1);
        return [red, blue].map((t) => t.players.filter((p) => p.role === role).length);
    };
    expect(rolesFor(10, "medic")).toEqual([1, 1]);
    expect(rolesFor(50, "medic")).toEqual([2, 2]);
    expect(rolesFor(100, "medic")).toEqual([4, 4]);
    expect(rolesFor(100, "leader")).toEqual([1, 1]);
});

test("Geared start: everyone starts with level 3 armor and two different loaded guns from the map's loot", () => {
    // (createGame has no options: made by hand)
    const game = new Game("test", { mapName: "test_normal", teamMode: TeamMode.Solo, gearedStart: true });
    game.botFiller = undefined;
    for (let i = 0; i < 30; i++) {
        const p = game.playerBarn.addTestPlayer({});
        expect(p.helmet).toBe("helmet03");
        expect(p.chest).toBe("chest03");
        const [a, b] = [WeaponSlot.Primary, WeaponSlot.Secondary].map((s) => p.weapons[s]);
        expect(a.type).not.toBe("");
        expect(b.type).not.toBe("");
        expect(a.type).not.toBe(b.type);
        for (const w of [a, b]) {
            const def = GameObjectDefs.typeToDef(w.type, "gun");
            expect(def.ammo).not.toBe("flare");
            expect(w.ammo).toBe(def.maxClip);
            if (p.invManager.isValid(def.ammo)) expect(p.invManager.get(def.ammo)).toBeGreaterThan(0);
        }
    }
    // off: the usual start
    const plain = createGame(TeamMode.Solo, "test_normal").playerBarn.addTestPlayer({});
    expect(plain.helmet).not.toBe("helmet03");
});

test("Free camera: the dead can fly it once nobody alive on their side is a person, and the server sends what's around it", () => {
    const game = createGame(TeamMode.Squad, "test_normal");
    const group = game.playerBarn.addGroup(false);
    const cx = game.map.width / 2;
    const cy = game.map.height / 2;
    const me = game.playerBarn.addTestPlayer({ group, pos: v2.create(cx, cy) });
    const mate = game.playerBarn.addTestPlayer({ group, pos: v2.create(cx + 5, cy) });
    const far = game.playerBarn.addTestPlayer({ pos: v2.create(cx + 150, cy + 150) });
    const client: Client = me.client;
    const freecam = (x: number, y: number, zoom = 40) => {
        const msg = new SpectateMsg();
        msg.action = SpectateAction.Freecam;
        msg.camPos = v2.create(x, y);
        msg.camZoom = zoom;
        client.handleSpectateMsg(msg);
    };

    // alive: no
    freecam(far.pos.x, far.pos.y);
    expect(client.freecam).toBeUndefined();

    // dead, with a person alive on our side (they could be told what it sees): no
    kill(me);
    (mate.client as any).socket = { closed: () => false, send() {}, close() {} };
    freecam(far.pos.x, far.pos.y);
    expect(client.freecam).toBeUndefined();

    // dead, and only bots left on our side: yes
    (mate.client as any).socket = (far.client as any).socket;
    freecam(far.pos.x, far.pos.y);
    expect(client.freecam).toBeDefined();
    expect(client.spectating).toBe(mate);
    for (let i = 0; i < 20; i++) client.update(0.1);
    client.sendMsgs();
    expect(client.visibleObjects.has(far)).toBe(true);

    // (silly numbers are kept inside the map and the zoom limits)
    freecam(-1e9, 1e9, 1e9);
    expect(client.freecam!.pos.x).toBe(0);
    expect(client.freecam!.pos.y).toBe(game.map.height);
    expect(client.freecam!.zoom).toBeLessThanOrEqual(200);

    // back to following the player we watch
    const end = new SpectateMsg();
    end.action = SpectateAction.FreecamEnd;
    client.handleSpectateMsg(end);
    expect(client.freecam).toBeUndefined();
    for (let i = 0; i < 20; i++) client.update(0.1);
    client.sendMsgs();
    expect(client.visibleObjects.has(far)).toBe(false);
});

test("The free camera message carries the camera only when there is one", () => {
    const msg = new SpectateMsg();
    msg.action = SpectateAction.Freecam;
    msg.camPos = v2.create(123.5, 456.25);
    msg.camZoom = 64;
    const back = roundTrip(msg);
    expect(back.action).toBe(SpectateAction.Freecam);
    expect(back.camPos.x).toBeCloseTo(123.5);
    expect(back.camPos.y).toBeCloseTo(456.25);
    expect(back.camZoom).toBeCloseTo(64);
    const next = new SpectateMsg();
    next.action = SpectateAction.Next;
    expect(roundTrip(next).action).toBe(SpectateAction.Next);
});

function roundTrip(msg: SpectateMsg): SpectateMsg {
    // (the same bit stream the game's messages go through)
    const s = new BitStream(new ArrayBuffer(64));
    msg.serialize(s);
    s.index = 0;
    const out = new SpectateMsg();
    out.deserialize(s);
    return out;
}
