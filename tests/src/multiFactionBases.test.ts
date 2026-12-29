import { expect, test } from "vitest";
import type { MapDefKey } from "../../shared/defs/mapDefs.ts";
import { TeamMode } from "../../shared/gameConfig.ts";
import { createGame } from "./gameTestHelpers.ts";
import "./testHelpers.ts";

const maps: MapDefKey[] = [
    "faction_multi",
    "faction_multi_snow",
    "faction_multi_spring",
    "faction_multi_potato",
    "faction_multi_turkey",
    "faction_multi_savannah",
];

// team 1 top-left, 2 top-right, 3 bottom-left, 4 bottom-right (where its players spawn: see GameMap.getSpawnPos)
const corners: Record<string, { right: boolean; bottom: boolean }> = {
    red: { right: false, bottom: false },
    blue: { right: true, bottom: false },
    green: { right: false, bottom: true },
    orange: { right: true, bottom: true },
};

test.each(maps)("%s: every side's base is built, in that side's corner of the map", (mapName) => {
    for (let run = 0; run < 3; run++) {
        const warns: string[] = [];
        const warn = console.warn;
        console.warn = (...args: unknown[]) => warns.push(args.join(" "));
        const game = createGame(TeamMode.Squad, mapName);
        console.warn = warn;

        const { width, height } = game.map;
        const objs = game.objectRegister.objects.filter(Boolean) as Array<
            { type?: string; pos: { x: number; y: number } }
        >;
        for (const [team, corner] of Object.entries(corners)) {
            const bases = objs.filter((o) => new RegExp(`^faction_base_${team}(_|$)`).test(o.type ?? ""));
            expect(bases.length, `${mapName} ${team} base`).toBe(1);
            const { x, y } = bases[0].pos;
            expect(x > width / 2, `${mapName} ${team} base x`).toBe(corner.right);
            expect(y > height / 2, `${mapName} ${team} base y`).toBe(corner.bottom);
        }
        expect(objs.filter((o) => /^club_complex_01f/.test(o.type ?? "")).length, `${mapName} club`).toBe(1);
        expect(warns.filter((w) => /faction_base|club_complex|logging_complex/.test(w)), mapName).toEqual([]);
    }
}, 300_000);
