import { expect, test } from "vitest";
import { TeamMode } from "../../shared/gameConfig.ts";
import { v2, type Vec2 } from "../../shared/utils/v2.ts";
import { createGame } from "./gameTestHelpers.ts";
import "./testHelpers.ts";

/**
 * red: a group of 3 plus a straggler far away; blue: 12 spread over the other side of the map.
 * The comeback airdrops are for 25v25v25v25; 50v50 has the original golden airdrop (tested at the bottom).
 */
function setup(mapName: "test_multi_faction" | "test_faction" = "test_multi_faction") {
    const game = createGame(TeamMode.Squad, mapName);
    const [red, blue] = game.playerBarn.teams;
    const mid = v2.create(game.map.width / 2, game.map.height / 2);
    const groupAt = v2.add(mid, v2.create(-40, 0));
    const reds = [0, 1, 2].map((i) =>
        game.playerBarn.addTestPlayer({ team: red, pos: v2.add(groupAt, v2.create(i * 3, i * 2)) })
    );
    const straggler = game.playerBarn.addTestPlayer({ team: red, pos: v2.add(mid, v2.create(-40, 90)) });
    const blues = Array.from(
        { length: 12 },
        (_, i) =>
            game.playerBarn.addTestPlayer({ team: blue, pos: v2.add(mid, v2.create(60 + (i % 4) * 4, (i - 6) * 4)) }),
    );
    for (const p of [...reds, straggler, ...blues]) game.grid.updateObject(p);

    const gas = game.gas;
    gas.circleIdx = 1;
    v2.set(gas.posNew, mid);
    gas.radNew = 150;
    return { game, red, blue, reds, straggler, blues, groupAt, mid };
}

function airdropPlanes(game: ReturnType<typeof createGame>) {
    return game.planeBarn.planes.filter((p) => "airDrop" in p) as unknown as Array<
        { airDrop: { pos: Vec2; type: string } }
    >;
}

test("Comeback airdrop lands by the losing faction's main group, in the zone, away from the enemy", () => {
    const { game, red, blues, groupAt, mid } = setup();
    for (let i = 0; i < 20; i++) {
        game.planeBarn.planes.length = 0;
        game.planeBarn.comebackSent.clear();
        game.playerBarn.emotes.length = 0;
        game.planeBarn.checkComeback();

        const drops = airdropPlanes(game);
        expect(drops).toHaveLength(1);
        const pos = drops[0].airDrop.pos;
        const center = v2.add(groupAt, v2.create(3, 2));
        // by the group (not the straggler), not on top of it
        expect(v2.distance(pos, center)).toBeGreaterThan(10);
        expect(v2.distance(pos, center)).toBeLessThan(32);
        // inside the next zone
        expect(v2.distance(pos, mid)).toBeLessThan(150);
        // on the far side of the group from the enemy
        const nearestEnemy = Math.min(...blues.map((b) => v2.distance(b.pos, pos)));
        expect(nearestEnemy).toBeGreaterThan(v2.distance(center, blues[0].pos));

        // only red is told where it's going
        const ping = game.playerBarn.emotes.find((e) => e.type === "ping_airdrop");
        expect(ping?.teamId).toBe(red.id);
    }
});

test("Comeback airdrops: once per gas stage, twice per match, golden for a big gap (only once a match)", () => {
    const { game, red } = setup();
    game.planeBarn.checkComeback();
    expect(airdropPlanes(game)).toHaveLength(1);
    // 4 against 12 is a big gap: golden crate
    expect(airdropPlanes(game)[0].airDrop.type).toBe("airdrop_crate_04mf");

    game.planeBarn.checkComeback();
    expect(airdropPlanes(game)).toHaveLength(1);

    game.gas.circleIdx = 2;
    game.planeBarn.checkComeback();
    expect(airdropPlanes(game)).toHaveLength(2);
    // still a big gap, but the golden crate already went out: the map's regular crate this time
    expect(airdropPlanes(game)[1].airDrop.type).not.toBe("airdrop_crate_04mf");

    game.gas.circleIdx = 3;
    game.planeBarn.checkComeback();
    expect(airdropPlanes(game)).toHaveLength(2);
    expect(game.planeBarn.comebackSent.get(red.id)?.count).toBe(2);
});

test("Comeback airdrops: none before the first gas stage, for a small gap, or with nobody standing", () => {
    const { game, reds, straggler, blue } = setup();
    game.gas.circleIdx = 0;
    game.planeBarn.checkComeback();
    expect(airdropPlanes(game)).toHaveLength(0);

    game.gas.circleIdx = 1;
    // 4 against 5: close enough
    const gone = blue.livingPlayers.splice(5);
    game.planeBarn.checkComeback();
    expect(airdropPlanes(game)).toHaveLength(0);

    blue.livingPlayers.push(...gone);
    for (const r of [...reds, straggler]) r.downed = true;
    game.planeBarn.checkComeback();
    expect(airdropPlanes(game)).toHaveLength(0);
});

test("50v50: the original golden airdrop, once a match by the losing team's player furthest from the enemy", () => {
    const { game, straggler } = setup("test_faction");
    game.gas.circleIdx = 0;
    game.planeBarn.checkComeback();
    expect(airdropPlanes(game)).toHaveLength(0);

    game.gas.circleIdx = 1;
    game.planeBarn.checkComeback();
    const drops = airdropPlanes(game);
    expect(drops).toHaveLength(1);
    expect(drops[0].airDrop.type).toBe("airdrop_crate_04");
    expect(v2.distance(drops[0].airDrop.pos, straggler.pos)).toBeLessThan(12);
    // with an airstrike, and nobody is told where the crate is going
    expect(game.planeBarn.newAirstrikeZones).toHaveLength(1);
    expect(game.playerBarn.emotes.some((e) => e.type === "ping_airdrop")).toBe(false);

    // only one a match
    game.gas.circleIdx = 2;
    game.planeBarn.checkComeback();
    expect(airdropPlanes(game)).toHaveLength(1);

    // a lead of 10% (or 5 players) is enough: 4 against 5 is 11%
    const close = setup("test_faction");
    close.blue.livingPlayers.splice(5);
    close.game.planeBarn.checkComeback();
    expect(airdropPlanes(close.game)).toHaveLength(1);
    // but not an even fight
    const even = setup("test_faction");
    even.blue.livingPlayers.splice(4);
    even.game.planeBarn.checkComeback();
    expect(airdropPlanes(even.game)).toHaveLength(0);
});
