import "./testHelpers.ts";
import fs from "node:fs";
import path from "node:path";
import { describe, expect, test } from "vitest";
import { Atlases } from "../../client/atlas-builder/atlasDefs.ts";
import { type MapDef, type MapDefKey, MapDefs } from "../../shared/defs/mapDefs.ts";
import { MapObjectDefs } from "../../shared/defs/register.ts";
import { Constants } from "../../shared/net/net.ts";
import { getAllAtlasSprites, getAllMapObjectTypes, getAllMapSprites } from "./spriteHelpers.ts";

const maps = Object.keys(MapDefs);

describe.for(maps)("Map %s", (map) => {
    const mapDef: MapDef = MapDefs[map as MapDefKey];

    describe("Loot Tables", () => {
        test.for(Object.entries(mapDef.lootTable))("Loot table $0", ([
            tableId,
            table,
        ]) => {
            const itemsSet = new Set();
            for (const item of table) {
                itemsSet.add(item.name);
                if (item.name.startsWith("tier_")) {
                    expect(item.name).toBeValidLootTier(mapDef.lootTable);
                } else if (item.name !== "") {
                    expect(item.name).toBeValidLoot();
                }
            }
            expect(itemsSet.size, "Loot table must not have duplicated items").toBe(
                table.length,
            );

            expect(tableId).toBeValidLootTier();
        });

        // the server looks tiers up in the map's own table only, and crashes on one it doesn't have
        test("Every object the map spawns only drops tiers from its loot table", () => {
            const missing: string[] = [];
            for (const type of getAllMapObjectTypes(map as MapDefKey)) {
                const def = MapObjectDefs.typeToDef(type);
                if (def.type !== "obstacle" && def.type !== "loot_spawner") continue;
                for (const loot of def.loot) {
                    if ("tier" in loot && loot.tier && !(loot.tier in mapDef.lootTable)) {
                        missing.push(`${type}: ${loot.tier}`);
                    }
                }
            }
            expect(missing, `missing loot tiers on ${map}`).toEqual([]);
        });
    });

    describe("Airdrop Crates", () => {
        test.for(mapDef.gameConfig.planes.crates)("Crate %$", (crate) => {
            expect(crate.name).toBeValidMapObj();
        });
    });

    if (mapDef.gameConfig.unlocks) {
        describe("Unlocks", () => {
            test.for(mapDef.gameConfig.unlocks!.timings)("Unlock %$", (unlock) => {
                expect(unlock.type).toBeValidMapObj();
            });
        });
    }

    describe("Map Gen", () => {
        const mapGen = mapDef.mapGen;

        test("Map Size", () => {
            const map = mapGen.map;

            const widthSmall = map.baseWidth * map.scale.small + map.extension;
            const heightSmall = map.baseHeight * map.scale.small + map.extension;

            const widthLarge = map.baseWidth * map.scale.large + map.extension;
            const heightLarge = map.baseHeight * map.scale.large + map.extension;

            expect(widthSmall).toBeLessThanOrEqual(Constants.MaxPosition);
            expect(heightSmall).toBeLessThanOrEqual(Constants.MaxPosition);
            expect(widthLarge).toBeLessThanOrEqual(Constants.MaxPosition);
            expect(heightLarge).toBeLessThanOrEqual(Constants.MaxPosition);
        });

        test("Bridge Types", () => {
            expect(mapGen.bridgeTypes.medium).toBeValidMapObjOrNone();
            expect(mapGen.bridgeTypes.large).toBeValidMapObjOrNone();
            expect(mapGen.bridgeTypes.xlarge).toBeValidMapObjOrNone();
        });

        test.for(mapGen.customSpawnRules.placeSpawns)("Place Spawn %$", (spawn) => {
            expect(spawn).toBeValidMapObj();
        });

        test.for(mapGen.customSpawnRules.locationSpawns)("Location Spawn %$", (spawn) => {
            expect(spawn.type).toBeValidMapObj();
        });

        test.for(Object.entries(mapGen.densitySpawns[0]))("Density Spawn $0", ([key]) => {
            expect(key).toBeValidMapObj();
        });

        test.for(Object.entries(mapGen.fixedSpawns[0]))("Fixed Spawn $0", ([key]) => {
            expect(key).toBeValidMapObj();
        });

        test.for(
            mapGen.randomSpawns.map((p) => p.spawns).flat(),
        )("Random Spawn %0", (spawn) => {
            expect(spawn).toBeValidMapObj();
        });

        test.for(Object.entries(mapGen.spawnReplacements[0]))("Spawn Replacement $0", ([
            key,
        ]) => {
            expect(key).toBeValidMapObj();
        });

        test.for(mapGen.importantSpawns)("Important Spawn $0", (spawn) => {
            expect(spawn).toBeValidMapObj();
        });
    });

    describe("No duplicated sprites", () => {
        const sprites = new Set<string>();

        test.for(mapDef.assets.atlases)("Atlas $0", (atlas) => {
            const atlasDef = Atlases[atlas];
            for (const sprite of atlasDef.images) {
                expect(sprites.has(sprite), `Duplicated sprite ${sprite}`).toBeFalsy();

                sprites.add(sprite);
            }
        });
    });

    test("Map has no missing sprites", () => {
        const atlasSprites = getAllAtlasSprites(map as MapDefKey);
        const mapSprites = getAllMapSprites(map as MapDefKey);

        const diff = mapSprites.difference(atlasSprites);

        expect(
            diff.size,
            `Map ${map} is missing ${[...diff].join(", ")} sprites on its atlases`,
        ).toBe(0);
    });

    test("splash img exists", () => {
        const file = path.join(import.meta.dirname, `../../client/public/${mapDef.desc.backgroundImg}`);
        expect(fs.existsSync(file), `File ${file} should exist`).toBeTruthy();
    });
});
