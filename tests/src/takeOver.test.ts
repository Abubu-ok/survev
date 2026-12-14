import { expect, test } from "vitest";
import { OfflineBotManager } from "../../client/src/offline/offlineBots.ts";
import { GameConfig, TeamMode } from "../../shared/gameConfig.ts";
import { v2 } from "../../shared/utils/v2.ts";
import { createGame } from "./gameTestHelpers.ts";
import "./testHelpers.ts";

const kill = { amount: 999, damageType: GameConfig.DamageType.Airdrop, dir: v2.create(1, 0) };

function setup() {
    const game = createGame(TeamMode.Squad, "test_faction");
    const bots = new OfflineBotManager(game, 5);
    const me = game.playerBarn.addTestPlayer({ team: game.playerBarn.teams[0] });
    bots.addBot("Near", 5, { teamId: me.teamId });
    bots.addBot("Far", 5, { teamId: me.teamId });
    bots.addBot("Enemy", 5, { teamId: game.playerBarn.teams[1].id });
    for (const b of bots.bots) b.player.bot = true;
    const [near, far, enemy] = bots.bots.map((b) => b.player);
    v2.set(near.pos, v2.add(me.pos, v2.create(5, 0)));
    v2.set(far.pos, v2.add(me.pos, v2.create(60, 0)));
    return { game, bots, me, near, far, enemy, client: me.client };
}

test("Take over: can't while alive, then gets the closest teammate bot after dying", () => {
    const { bots, me, near, far, enemy, client } = setup();
    expect(bots.takeOver(client)).toBeUndefined();

    me.kill(kill);
    expect(me.dead).toBeTruthy();
    // an enemy is never offered, even when asked for by id
    expect(bots.takeOver(client, enemy.__id)).toBe(near);

    expect(client.player).toBe(near);
    expect(near.client).toBe(client);
    expect(near.bot).toBeFalsy();
    expect(me.client).not.toBe(client);
    expect(me.client.player).toBe(me);
    // no bot AI drives it any more; the other bots still run
    expect(bots.bots.map((b) => b.player)).toEqual([far, enemy]);
    expect(client.startedSpectating).toBeTruthy();
    expect(client.spectating).toBeUndefined();
});

test("Take over: the watched teammate is picked, and it works again after the new player dies", () => {
    const { bots, me, far, near, client } = setup();
    me.kill(kill);
    expect(bots.takeOver(client, far.__id)).toBe(far);
    // not dead yet: no second takeover
    expect(bots.takeOver(client, near.__id)).toBeUndefined();

    far.kill(kill);
    expect(bots.takeOver(client)).toBe(near);
    expect(client.player).toBe(near);
    // downed teammates can't be taken over, so with nobody standing it does nothing
    near.kill(kill);
    expect(bots.takeOver(client)).toBeUndefined();
});

test("Take over: never in solo", () => {
    const game = createGame(TeamMode.Solo, "main");
    const bots = new OfflineBotManager(game, 5);
    const me = game.playerBarn.addTestPlayer({});
    bots.addBot("Other", 5);
    me.kill(kill);
    expect(bots.takeOver(me.client)).toBeUndefined();
});
