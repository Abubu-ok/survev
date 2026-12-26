import { expect, test } from "vitest";
import { Gas } from "../../server/src/game/objects/gas.ts";
import { TeamMode } from "../../shared/gameConfig.ts";
import { math } from "../../shared/utils/math.ts";
import { v2, type Vec2 } from "../../shared/utils/v2.ts";
import { createGame } from "./gameTestHelpers.ts";
import "./testHelpers.ts";

// generating a full map can take a few seconds
const TIMEOUT = 30000;

/** Closes the gas completely and returns the spot it ended on. */
function closeGas(gas: Gas) {
    gas.advanceGasStage();
    while (gas.radNew > 0) gas.update(gas.duration);
    return gas.posNew;
}

test.each(["faction", "faction_potato"] as const)("%s: the gas closes over a bunker or the club", (mapName) => {
    const game = createGame(TeamMode.Squad, mapName);
    const bunkers = game.map.structures
        .filter((s) => /^(bunker|club)_structure/.test(s.type))
        .map((s) => v2.add(s.pos, v2.mul(v2.add(s.bounds.min, s.bounds.max), 0.5)));
    expect(bunkers.length).toBeGreaterThan(0);

    for (let i = 0; i < 20; i++) {
        game.gas = new Gas(game);
        const end = closeGas(game.gas);
        expect(Math.min(...bunkers.map((b) => v2.distance(end, b)))).toBeLessThan(10);
    }
}, TIMEOUT);

test.each(
    ["faction_multi", "faction_multi_spring", "faction_multi_snow", "faction_multi_potato", "faction_multi_turkey"] as const,
)("%s: the gas closes over the center, slower after two closures", (mapName) => {
    const { map, gas } = createGame(TeamMode.Squad, mapName);
    const end = closeGas(gas);
    expect(v2.distance(end, v2.create(map.width / 2, map.height / 2))).toBeLessThan(10);
    // the last stage normally takes 15 seconds
    expect(gas.duration).toBe(15 * 1.25);
}, TIMEOUT);

test("50v50: the hydra bunker is on red's side and the crimson ring club on blue's", () => {
    for (let i = 0; i < 3; i++) {
        const game = createGame(TeamMode.Squad, "faction");
        const { map } = game;
        const center = v2.create(map.width / 2, map.height / 2);
        const across = math.rad2Direction(math.oriToRad(map.factionModeSplitOri ^ 1));
        const side = (pos: Vec2) => Math.sign(v2.dot(v2.sub(pos, center), across));
        const red = side(map.getSpawnPos(undefined, game.playerBarn.teams[0]));
        const blue = side(map.getSpawnPos(undefined, game.playerBarn.teams[1]));
        expect(red).toBe(-blue);

        const hydra = map.structures.filter((s) => s.type === "bunker_structure_02");
        const club = map.structures.filter((s) => s.type === "club_structure_01f");
        expect(hydra.length).toBe(1);
        expect(club.length).toBe(1);
        expect(side(hydra[0].pos)).toBe(red);
        expect(side(club[0].pos)).toBe(blue);
    }
}, TIMEOUT);

test("50v50: the crossing bunker goes across the middle river, between the town and the side bridges", () => {
    let fits = 0;
    for (let i = 0; i < 4; i++) {
        const { map } = createGame(TeamMode.Squad, "faction");
        const crossing = map.structures.filter((s) => s.type === "bunker_structure_05");
        expect(crossing.length).toBeLessThanOrEqual(1);
        if (!crossing.length) continue;
        fits++;
        const t = map.normalRivers[0].spline.getClosestTtoPoint(crossing[0].pos);
        expect(t).toBeGreaterThanOrEqual(0.29);
        expect(t).toBeLessThanOrEqual(0.71);
    }
    // it doesn't fit on every map, but most
    expect(fits).toBeGreaterThan(0);
}, TIMEOUT);
