import { expect, test } from "vitest";
import type { MapDefKey } from "../../shared/defs/mapDefs.ts";
import { TeamMode } from "../../shared/gameConfig.ts";
import { v2 } from "../../shared/utils/v2.ts";
import { createGame } from "./gameTestHelpers.ts";
import "./testHelpers.ts";

/** Runs the gas to the end; returns the size and middle of each safe zone in order. */
function runGas(mapName: MapDefKey) {
    const game = createGame(TeamMode.Squad, mapName);
    const { gas, map } = game;
    const zones = [{ pos: gas.posNew, rad: gas.radNew }];
    gas.advanceGasStage();
    while (gas.radNew > 0) {
        if (gas.radNew !== zones.at(-1)!.rad) {
            zones.push({ pos: v2.copy(gas.posNew), rad: gas.radNew });
        }
        gas.update(gas.duration);
    }
    return { map, gas, zones, end: gas.posNew };
}

test.each(["faction", "faction_potato"] as const)("%s: the gas closes over a bunker", (mapName) => {
    for (let i = 0; i < 4; i++) {
        const { map, end } = runGas(mapName);
        const dists = map.structures
            .filter((s) => s.type.startsWith("bunker_structure"))
            .map((s) => {
                const middle = v2.mul(v2.add(s.bounds.min, s.bounds.max), 0.5);
                return v2.distance(end, v2.add(s.pos, middle));
            });
        expect(Math.min(...dists)).toBeLessThan(10);
    }
});

test.each(
    ["faction_multi", "faction_multi_spring", "faction_multi_snow", "faction_multi_potato"] as const,
)("%s: the gas closes over the center, slower after two closures", (mapName) => {
    const { map, gas, end } = runGas(mapName);
    expect(v2.distance(end, v2.create(map.width / 2, map.height / 2))).toBeLessThan(10);
    // the last stage normally takes 15 seconds
    expect(gas.duration).toBe(15 * 1.25);
});
